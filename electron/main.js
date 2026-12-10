const { app, BrowserWindow } = require("electron");
const { exec } = require("child_process");
const path = require("path");
const fs = require("fs");
const os = require("os");

// ─── Paths ──────────────────────────────────────────────────────────────────────

const APP_DATA_DIR = path.join(os.homedir(), "AppData", "Roaming", "BusinessManager");
const DB_PATH = path.join(APP_DATA_DIR, "business.db");
const isDev = !app.isPackaged;

// ─── Ensure Data Directory ──────────────────────────────────────────────────────

function ensureDataDir() {
  if (!fs.existsSync(APP_DATA_DIR)) {
    fs.mkdirSync(APP_DATA_DIR, { recursive: true });
  }
  // On first run after install, copy the seed database if it doesn't exist
  if (!fs.existsSync(DB_PATH)) {
    const seedDb = isDev
      ? path.join(__dirname, "..", "dev.db")
      : path.join(process.resourcesPath, "dev.db");
    if (fs.existsSync(seedDb)) {
      fs.copyFileSync(seedDb, DB_PATH);
      console.log("[Electron] Copied seed database to:", DB_PATH);
    }
  }
}

// ─── Next.js Server ─────────────────────────────────────────────────────────────

let serverProcess = null;
let mainWindow = null;

function startNextServer() {
  return new Promise((resolve, reject) => {
    const serverDir = isDev
      ? path.join(__dirname, "..")
      : path.join(process.resourcesPath, "app");

    // Set environment for production
    const env = {
      ...process.env,
      NODE_ENV: "production",
      ELECTRON: "true",
      PORT: "3456",
    };

    if (isDev) {
      // In development, use `next dev`
      env.NODE_ENV = "development";
      serverProcess = exec("npx next dev --port 3456", { cwd: serverDir, env });
    } else {
      // In production, use `next start` on the standalone build
      const nextBin = path.join(serverDir, "node_modules", ".bin", "next");
      serverProcess = exec(`"${nextBin}" start --port 3456`, { cwd: serverDir, env });
    }

    serverProcess.stdout.on("data", (data) => {
      console.log(`[Next.js] ${data}`);
      if (data.includes("Ready") || data.includes("started")) {
        resolve();
      }
    });

    serverProcess.stderr.on("data", (data) => {
      console.error(`[Next.js] ${data}`);
    });

    serverProcess.on("error", reject);

    // Fallback resolve after 10 seconds
    setTimeout(resolve, 10000);
  });
}

// ─── Window ─────────────────────────────────────────────────────────────────────

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    title: "Business Manager",
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
    autoHideMenuBar: true,
    show: false,
  });

  mainWindow.loadURL("http://localhost:3456");

  mainWindow.once("ready-to-show", () => {
    mainWindow.show();
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

// ─── App Lifecycle ──────────────────────────────────────────────────────────────

app.on("ready", async () => {
  ensureDataDir();
  await startNextServer();
  createWindow();
});

app.on("window-all-closed", () => {
  if (serverProcess) {
    serverProcess.kill();
    serverProcess = null;
  }
  app.quit();
});

app.on("before-quit", () => {
  if (serverProcess) {
    serverProcess.kill();
    serverProcess = null;
  }
});

app.on("activate", () => {
  if (mainWindow === null) {
    createWindow();
  }
});
