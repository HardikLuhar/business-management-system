const { app, BrowserWindow, dialog, ipcMain, shell } = require("electron");
const { spawn } = require("child_process");
const fs = require("fs");
const http = require("http");
const net = require("net");
const path = require("path");
const { runMigrations } = require("./migrate.cjs");

const APP_NAME = "CatNess";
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
  const appData = process.env.APPDATA || app.getPath("appData");
  return path.join(appData, APP_NAME);
}

const dataDir = getCatnessDataDir();
const dbPath = path.join(dataDir, "catness.db");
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
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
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
      finish(new Error(`Server process exited unexpectedly (code=${code}, signal=${signal}). Check ${path.join(logsDir, "catness.log")}`));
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
    return parsed.hostname === SERVER_HOST && String(parsed.port) === String(serverPort);
  } catch {
    return false;
  }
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

function createLoadingHtml() {
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>CatNess</title>
  <style>
    body {
      margin: 0;
      height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      background: #0d0d14;
      color: #f8fafc;
      font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    }
    .spinner {
      width: 34px;
      height: 34px;
      border: 3px solid rgba(255,255,255,0.15);
      border-top-color: #e11d48;
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
      margin-bottom: 16px;
    }
    h1 { margin: 0 0 6px; font-size: 20px; font-weight: 700; }
    p { margin: 0; font-size: 13px; color: #94a3b8; }
    @keyframes spin { to { transform: rotate(360deg); } }
  </style>
</head>
<body>
  <div class="spinner"></div>
  <h1>CatNess</h1>
  <p>Starting local server...</p>
</body>
</html>`;
  return `data:text/html;charset=utf-8,${encodeURIComponent(html)}`;
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 960,
    minHeight: 640,
    title: APP_NAME,
    backgroundColor: "#0d0d14",
    autoHideMenuBar: true,
    show: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isAllowedExternalUrl(url) && !isInternalUrl(url)) {
      shell.openExternal(url).catch((err) => log(`Failed to open external URL: ${err.message}`));
    }
    return { action: "deny" };
  });

  mainWindow.webContents.on("will-navigate", (event, url) => {
    if (url.startsWith("data:")) return;
    if (!isInternalUrl(url) && isAllowedExternalUrl(url)) {
      event.preventDefault();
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

// IPC handlers
ipcMain.handle("catness:open-external", async (_event, rawUrl) => {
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

ipcMain.handle("catness:get-info", async () => {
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

  createWindow();

  const { standaloneDir, migrationsDir } = getStandalonePaths();
  const serverJsPath = path.join(standaloneDir, "server.js");
  const betterSqlite3Path = path.join(standaloneDir, "node_modules", "better-sqlite3");

  if (!fs.existsSync(serverJsPath)) {
    throw new Error(`Bundled Next.js server not found at ${serverJsPath}`);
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
