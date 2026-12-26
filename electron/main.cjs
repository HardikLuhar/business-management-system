const { app, BrowserWindow, Menu, dialog, ipcMain, shell } = require("electron");
const { spawn } = require("child_process");
const fs = require("fs");
const http = require("http");
const net = require("net");
const path = require("path");
const { runMigrations } = require("./migrate.cjs");

const APP_NAME = "CatNess";
const APP_TITLE = "CATNESS";
const APP_USER_MODEL_ID = "com.luharhardik.catness";
const PREFERRED_PORT = 47831;
const SERVER_HOST = "127.0.0.1";
const SERVER_READY_TIMEOUT_MS = 35000;

let mainWindow = null;
let serverProcess = null;
let serverPort = null;
let isQuitting = false;
let logStream = null;

// Enforce single running instance
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
  process.exit(0);
}

app.setName(APP_NAME);
if (process.platform === "win32") {
  app.setAppUserModelId(APP_USER_MODEL_ID);
}

function getCatnessDataDir() {
  if (process.env.CATNESS_DATA_DIR && process.env.CATNESS_DATA_DIR.trim()) {
    return path.resolve(process.env.CATNESS_DATA_DIR.trim());
  }
  const appData = process.env.APPDATA || app.getPath("appData");
  return path.join(appData, APP_NAME);
}

const dataDir = getCatnessDataDir();
const dbPath = process.env.DATABASE_PATH
  ? path.resolve(process.env.DATABASE_PATH)
  : path.join(dataDir, "catness.db");
const uploadsDir = path.join(dataDir, "uploads");
const backupsDir = path.join(dataDir, "Backups");
const logsDir = path.join(dataDir, "logs");
const configPath = path.join(dataDir, "config.json");
const electronDataDir = path.join(dataDir, "electron");

// Keep Electron's internal cache/cookies inside %APPDATA%\CatNess\electron
fs.mkdirSync(electronDataDir, { recursive: true });
app.setPath("userData", electronDataDir);

function ensureDataDirs() {
  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(uploadsDir, { recursive: true });
  fs.mkdirSync(backupsDir, { recursive: true });
  fs.mkdirSync(logsDir, { recursive: true });

  if (!fs.existsSync(configPath)) {
    const template = {
      googleClientId: "",
      googleClientSecret: "",
    };
    fs.writeFileSync(configPath, JSON.stringify(template, null, 2) + "\n", "utf8");
  }
}

function initLogger() {
  const logFile = path.join(logsDir, "catness.log");
  try {
    if (fs.existsSync(logFile) && fs.statSync(logFile).size > 5 * 1024 * 1024) {
      const oldLog = path.join(logsDir, "catness.prev.log");
      if (fs.existsSync(oldLog)) fs.unlinkSync(oldLog);
      fs.renameSync(logFile, oldLog);
    }
    logStream = fs.createWriteStream(logFile, { flags: "a" });
  } catch {
    logStream = null;
  }
}

function log(message) {
  const line = `[${new Date().toISOString()}] ${message}\n`;
  if (logStream) {
    logStream.write(line);
  }
  if (!app.isPackaged) {
    process.stdout.write(line);
  }
}

/** Parses simple KEY=VALUE lines from an optional .env file in %APPDATA%\CatNess\.env */
function loadOptionalEnvFile(envFilePath) {
  const vars = {};
  if (!fs.existsSync(envFilePath)) return vars;
  try {
    const content = fs.readFileSync(envFilePath, "utf8");
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#")) continue;
      const eqIdx = line.indexOf("=");
      if (eqIdx === -1) continue;
      const key = line.slice(0, eqIdx).trim();
      let val = line.slice(eqIdx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      vars[key] = val;
    }
  } catch (err) {
    log(`Warning: could not parse ${envFilePath}: ${err.message}`);
  }
  return vars;
}

/** Loads Google OAuth config from %APPDATA%\CatNess\config.json (or optional .env). */
function loadDesktopConfig() {
  const envFallback = loadOptionalEnvFile(path.join(dataDir, ".env"));
  let json = {};
  try {
    if (fs.existsSync(configPath)) {
      json = JSON.parse(fs.readFileSync(configPath, "utf8"));
    }
  } catch (err) {
    log(`Warning: failed to read config.json: ${err.message}`);
  }

  // Support both flat keys and Google Cloud Console's downloaded Desktop JSON ({ installed: { ... } })
  const installed = json && typeof json.installed === "object" ? json.installed : {};

  return {
    googleClientId:
      (typeof json.googleClientId === "string" && json.googleClientId.trim()) ||
      (typeof installed.client_id === "string" && installed.client_id.trim()) ||
      envFallback.GOOGLE_CLIENT_ID ||
      process.env.GOOGLE_CLIENT_ID ||
      "",
    googleClientSecret:
      (typeof json.googleClientSecret === "string" && json.googleClientSecret.trim()) ||
      (typeof installed.client_secret === "string" && installed.client_secret.trim()) ||
      envFallback.GOOGLE_CLIENT_SECRET ||
      process.env.GOOGLE_CLIENT_SECRET ||
      "",
    googleRedirectUri:
      (typeof json.googleRedirectUri === "string" && json.googleRedirectUri.trim()) ||
      envFallback.GOOGLE_REDIRECT_URI ||
      "",
  };
}

function getStandalonePaths() {
  if (app.isPackaged) {
    return {
      standaloneDir: path.join(process.resourcesPath, "standalone"),
      migrationsDir: path.join(process.resourcesPath, "prisma", "migrations"),
    };
  }
  return {
    standaloneDir: path.join(__dirname, "..", "dist-electron", "standalone"),
    migrationsDir: path.join(__dirname, "..", "prisma", "migrations"),
  };
}

function tryListenPort(port) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.once("error", () => resolve(null));
    server.once("listening", () => {
      const addr = server.address();
      const chosen = typeof addr === "object" && addr ? addr.port : port;
      server.close(() => resolve(chosen));
    });
    server.listen(port, SERVER_HOST);
  });
}

async function pickPort() {
  const preferred = await tryListenPort(PREFERRED_PORT);
  if (preferred) return preferred;
  const ephemeral = await tryListenPort(0);
  if (ephemeral) return ephemeral;
  throw new Error("Could not bind a local port on 127.0.0.1");
}

function waitForServer(port, timeoutMs, proc) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (err) => {
      if (settled) return;
      settled = true;
      if (err) reject(err);
      else resolve();
    };

    const onExit = (code, signal) => {
      finish(
        new Error(
          `Server process exited unexpectedly (code=${code}, signal=${signal}). Check ${path.join(logsDir, "catness.log")}`
        )
      );
    };
    proc.once("exit", onExit);

    const probe = () => {
      if (settled) return;
      if (Date.now() - start > timeoutMs) {
        proc.removeListener("exit", onExit);
        finish(new Error(`Timed out waiting for local server on http://${SERVER_HOST}:${port}`));
        return;
      }

      const req = http.get(
        {
          hostname: SERVER_HOST,
          port,
          path: "/api/auth/status",
          timeout: 2000,
        },
        (res) => {
          res.resume();
          if (res.statusCode && res.statusCode >= 200 && res.statusCode < 500) {
            proc.removeListener("exit", onExit);
            finish();
          } else {
            setTimeout(probe, 250);
          }
        }
      );
      req.on("error", () => setTimeout(probe, 250));
      req.on("timeout", () => {
        req.destroy();
        setTimeout(probe, 250);
      });
    };

    probe();
  });
}

function isAllowedExternalUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function isInternalUrl(rawUrl) {
  if (!serverPort) return false;
  try {
    const parsed = new URL(rawUrl);
    return (
      parsed.protocol === "http:" &&
      parsed.hostname === SERVER_HOST &&
      String(parsed.port) === String(serverPort)
    );
  } catch {
    return false;
  }
}

function isValidIpcSender(event) {
  const senderUrl = event?.senderFrame?.url || "";
  return isInternalUrl(senderUrl);
}

function stopServer() {
  if (!serverProcess) return;
  const proc = serverProcess;
  serverProcess = null;
  try {
    if (!proc.killed) {
      log(`Stopping local server (pid=${proc.pid})`);
      proc.kill();
    }
  } catch (err) {
    log(`Warning while stopping server: ${err.message}`);
  }
}

function buildAppMenu() {
  const template = [
    {
      label: "File",
      submenu: [
        {
          label: "Open Data Folder",
          click: () => {
            shell.openPath(dataDir).catch((err) => log(`Failed to open data dir: ${err.message}`));
          },
        },
        {
          label: "Open Backups Folder",
          click: () => {
            shell
              .openPath(backupsDir)
              .catch((err) => log(`Failed to open backups dir: ${err.message}`));
          },
        },
        { type: "separator" },
        { role: "quit" },
      ],
    },
    {
      label: "Edit",
      submenu: [
        { role: "undo" },
        { role: "redo" },
        { type: "separator" },
        { role: "cut" },
        { role: "copy" },
        { role: "paste" },
        { role: "selectAll" },
      ],
    },
    {
      label: "View",
      submenu: [
        { role: "reload" },
        { role: "forceReload" },
        { type: "separator" },
        { role: "resetZoom" },
        { role: "zoomIn" },
        { role: "zoomOut" },
        { type: "separator" },
        { role: "togglefullscreen" },
        ...(!app.isPackaged ? [{ type: "separator" }, { role: "toggleDevTools" }] : []),
      ],
    },
    {
      label: "Help",
      submenu: [
        {
          label: "About CatNess",
          click: () => {
            dialog.showMessageBox(mainWindow || undefined, {
              type: "info",
              title: "About CatNess",
              message: `CatNess v${app.getVersion()}`,
              detail: `Offline-first Catering & Farmhouse Business Management.\n\nData folder:\n${dataDir}`,
            });
          },
        },
      ],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createLoadingHtml() {
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${APP_TITLE}</title>
  <style>
    body {
      margin: 0;
      height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      background: #F6F7F3;
      color: #16261E;
      font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
    }
    .card {
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 36px 48px;
      background: #FFFFFF;
      border: 1px solid #E5E8E1;
      border-radius: 16px;
      box-shadow: 0 12px 32px rgba(32, 63, 48, 0.08);
    }
    .spinner {
      width: 32px;
      height: 32px;
      border: 3px solid #E5E8E1;
      border-top-color: #203F30;
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
      margin-bottom: 18px;
    }
    h1 {
      margin: 0 0 6px;
      font-size: 20px;
      font-weight: 700;
      letter-spacing: -0.02em;
      color: #203F30;
    }
    p {
      margin: 0;
      font-size: 13px;
      color: #5C6B62;
    }
    @keyframes spin { to { transform: rotate(360deg); } }
  </style>
</head>
<body>
  <div class="card">
    <div class="spinner"></div>
    <h1>CATNESS</h1>
    <p>Starting local workspace...</p>
  </div>
</body>
</html>`;
  return `data:text/html;charset=utf-8,${encodeURIComponent(html)}`;
}

function getWindowIconPath() {
  const icoPath = path.join(__dirname, "icon.ico");
  if (fs.existsSync(icoPath)) return icoPath;
  const pngPath = path.join(__dirname, "..", "public", "images", "catness-logo.png");
  if (fs.existsSync(pngPath)) return pngPath;
  return undefined;
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 960,
    minHeight: 640,
    title: APP_TITLE,
    icon: getWindowIconPath(),
    backgroundColor: "#F6F7F3",
    autoHideMenuBar: true,
    show: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.on("page-title-updated", (event) => {
    // Keep clean desktop window title unless a print dialog is temporarily setting filename
    const current = mainWindow?.webContents.getTitle() || "";
    if (!current) {
      event.preventDefault();
      mainWindow?.setTitle(APP_TITLE);
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isInternalUrl(url)) {
      try {
        const parsed = new URL(url);
        if (parsed.pathname.startsWith("/api/")) {
          // Trigger native Save dialog for internal export/download links
          mainWindow?.webContents.downloadURL(url);
        } else {
          mainWindow?.loadURL(url).catch((err) => log(`Failed to navigate internally: ${err.message}`));
        }
      } catch (err) {
        log(`Invalid internal window.open URL: ${err.message}`);
      }
      return { action: "deny" };
    }

    if (isAllowedExternalUrl(url)) {
      shell.openExternal(url).catch((err) => log(`Failed to open external URL: ${err.message}`));
    }
    return { action: "deny" };
  });

  mainWindow.webContents.on("will-navigate", (event, url) => {
    if (url.startsWith("data:")) return;
    if (isInternalUrl(url)) return;
    event.preventDefault();
    if (isAllowedExternalUrl(url)) {
      shell.openExternal(url).catch((err) => log(`Failed to open external URL: ${err.message}`));
    }
  });

  // Always let exports (PDF, Word, Excel, Backup ZIP) prompt with a Save dialog
  mainWindow.webContents.session.on("will-download", (_event, item) => {
    const defaultFilename = item.getFilename();
    const savePath = path.join(app.getPath("downloads"), defaultFilename);
    item.setSaveDialogOptions({
      title: "Save File",
      defaultPath: savePath,
    });
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });

  mainWindow.loadURL(createLoadingHtml());
}

// IPC handlers (strictly validated against internal loopback origin)
ipcMain.handle("catness:open-external", async (event, rawUrl) => {
  if (!isValidIpcSender(event)) {
    return { ok: false, error: "Unauthorized IPC sender" };
  }
  if (typeof rawUrl !== "string" || !isAllowedExternalUrl(rawUrl)) {
    return { ok: false, error: "Blocked invalid URL" };
  }
  if (isInternalUrl(rawUrl)) {
    return { ok: false, error: "Internal URLs must open inside CatNess" };
  }
  try {
    await shell.openExternal(rawUrl);
    return { ok: true };
  } catch (err) {
    log(`shell.openExternal failed: ${err.message}`);
    return { ok: false, error: err.message };
  }
});

ipcMain.handle("catness:get-info", async (event) => {
  if (!isValidIpcSender(event)) {
    throw new Error("Unauthorized IPC sender");
  }
  return {
    version: app.getVersion(),
    dataDir,
    configPath,
  };
});

app.on("second-instance", () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  }
});

async function bootstrap() {
  ensureDataDirs();
  initLogger();
  log(`Starting ${APP_NAME} v${app.getVersion()} (packaged=${app.isPackaged})`);
  log(`Data directory: ${dataDir}`);
  log(`Database path: ${dbPath}`);

  buildAppMenu();
  createWindow();

  const { standaloneDir, migrationsDir } = getStandalonePaths();
  const serverJsPath = path.join(standaloneDir, "server.js");
  const betterSqlite3Path = path.join(standaloneDir, "node_modules", "better-sqlite3");

  if (!fs.existsSync(serverJsPath)) {
    throw new Error(
      `Bundled Next.js server not found at ${serverJsPath}. Run "npm run desktop:prepare" first.`
    );
  }
  if (!fs.existsSync(betterSqlite3Path)) {
    throw new Error(`Bundled better-sqlite3 module not found at ${betterSqlite3Path}`);
  }

  // 1. Create empty database from Prisma migrations on first start, or back up and migrate on updates
  const migrationResult = runMigrations({
    dbPath,
    migrationsDir,
    backupsDir,
    betterSqlite3Path,
    logger: log,
  });
  log(
    `Migrations complete (applied=${migrationResult.applied.length}, backup=${migrationResult.backupPath || "none"})`
  );

  // 2. Pick local loopback port and spawn Next.js standalone server using Electron's embedded Node runtime
  serverPort = await pickPort();
  const config = loadDesktopConfig();

  const serverEnv = {
    ...process.env,
    ELECTRON_RUN_AS_NODE: "1",
    NODE_ENV: "production",
    HOSTNAME: SERVER_HOST,
    PORT: String(serverPort),
    CATNESS_DESKTOP: "1",
    CATNESS_DATA_DIR: dataDir,
    DATABASE_PATH: dbPath,
    CATNESS_UPLOADS_DIR: uploadsDir,
    CATNESS_BACKUPS_DIR: backupsDir,
    CATNESS_CONFIG_PATH: configPath,
    NEXT_TELEMETRY_DISABLED: "1",
  };

  if (config.googleClientId) {
    serverEnv.GOOGLE_CLIENT_ID = config.googleClientId;
  } else {
    delete serverEnv.GOOGLE_CLIENT_ID;
  }
  if (config.googleClientSecret) {
    serverEnv.GOOGLE_CLIENT_SECRET = config.googleClientSecret;
  } else {
    delete serverEnv.GOOGLE_CLIENT_SECRET;
  }
  if (config.googleRedirectUri) {
    serverEnv.GOOGLE_REDIRECT_URI = config.googleRedirectUri;
  } else {
    delete serverEnv.GOOGLE_REDIRECT_URI;
  }

  log(`Spawning Next.js server on http://${SERVER_HOST}:${serverPort}`);
  serverProcess = spawn(process.execPath, [serverJsPath], {
    cwd: standaloneDir,
    env: serverEnv,
    windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"],
  });

  serverProcess.stdout?.on("data", (chunk) => {
    log(`[server] ${String(chunk).trimEnd()}`);
  });
  serverProcess.stderr?.on("data", (chunk) => {
    log(`[server:err] ${String(chunk).trimEnd()}`);
  });
  serverProcess.on("exit", (code, signal) => {
    log(`Server exited (code=${code}, signal=${signal})`);
    if (!isQuitting && mainWindow) {
      dialog.showErrorBox(
        `${APP_NAME} Server Stopped`,
        `The local CatNess server stopped unexpectedly (code=${code}). See logs at:\n${path.join(logsDir, "catness.log")}`
      );
      app.quit();
    }
  });

  await waitForServer(serverPort, SERVER_READY_TIMEOUT_MS, serverProcess);
  log(`Server ready at http://${SERVER_HOST}:${serverPort}`);

  if (mainWindow) {
    await mainWindow.loadURL(`http://${SERVER_HOST}:${serverPort}`);
  }
}

app.whenReady().then(() => {
  bootstrap().catch((err) => {
    const message = err instanceof Error ? err.message : String(err);
    log(`Fatal startup error: ${message}`);
    dialog.showErrorBox(
      `Failed to Start ${APP_NAME}`,
      `${message}\n\nLogs: ${path.join(logsDir, "catness.log")}`
    );
    stopServer();
    app.quit();
  });
});

app.on("before-quit", () => {
  isQuitting = true;
  stopServer();
});

app.on("window-all-closed", () => {
  isQuitting = true;
  stopServer();
  app.quit();
});
