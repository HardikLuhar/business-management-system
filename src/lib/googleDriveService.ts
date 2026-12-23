import { google, Auth, type drive_v3 } from "googleapis";
import { prisma } from "./prisma";
import { isDesktopMode } from "./paths";
import crypto from "crypto";
import fs from "fs";
import dns from "dns";

// ─── Constants ─────────────────────────────────────────────────────────────────

const SCOPES = [
  "https://www.googleapis.com/auth/drive.file",
  "https://www.googleapis.com/auth/userinfo.email",
];

const ROOT_FOLDER_NAME = "CatNess";

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const OAUTH_STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes

interface PendingOAuthState {
  codeVerifier: string;
  redirectUri: string;
  createdAt: number;
  mode: "desktop" | "web";
}

const globalForOAuth = globalThis as unknown as {
  __catnessPendingOAuthStates?: Map<string, PendingOAuthState>;
};

function getPendingStates(): Map<string, PendingOAuthState> {
  if (!globalForOAuth.__catnessPendingOAuthStates) {
    globalForOAuth.__catnessPendingOAuthStates = new Map();
  }
  const map = globalForOAuth.__catnessPendingOAuthStates;
  const now = Date.now();
  for (const [key, entry] of map.entries()) {
    if (now - entry.createdAt > OAUTH_STATE_TTL_MS) {
      map.delete(key);
    }
  }
  return map;
}

/** Consumes and deletes a one-time OAuth state entry (returns null if missing/expired). */
export function consumeOAuthState(state: string | null | undefined): PendingOAuthState | null {
  if (!state || typeof state !== "string") return null;
  const map = getPendingStates();
  const entry = map.get(state) || null;
  // Always delete on first lookup (one-time use)
  map.delete(state);
  if (!entry) return null;
  if (Date.now() - entry.createdAt > OAUTH_STATE_TTL_MS) return null;
  return entry;
}

// ─── OAuth2 Client ─────────────────────────────────────────────────────────────

/** Resolves the OAuth callback redirect URI for desktop loopback or web mode. */
export function getDefaultRedirectUri(): string {
  if (process.env.GOOGLE_REDIRECT_URI) {
    return process.env.GOOGLE_REDIRECT_URI;
  }
  if (isDesktopMode() && process.env.PORT) {
    return `http://127.0.0.1:${process.env.PORT}/api/backup/oauth/callback`;
  }
  return "http://localhost:3000/api/backup/oauth/callback";
}

/** Creates an OAuth2 client from environment variables */
export function getOAuth2Client(redirectUri?: string) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET || undefined;
  const resolvedRedirectUri = redirectUri || getDefaultRedirectUri();

  if (!clientId) {
    throw new Error(
      isDesktopMode()
        ? "Google OAuth credentials not configured. Add googleClientId (and googleClientSecret if issued) to %APPDATA%\\CatNess\\config.json."
        : "Google OAuth credentials not configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env"
    );
  }
  if (!isDesktopMode() && !clientSecret) {
    throw new Error("Google OAuth credentials not configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env");
  }

  return new google.auth.OAuth2(clientId, clientSecret, resolvedRedirectUri);
}

/** Check if Google OAuth credentials are configured in environment */
export function isGoogleConfigured(): boolean {
  if (isDesktopMode()) {
    return !!process.env.GOOGLE_CLIENT_ID;
  }
  return !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

/** Generates the Google consent URL with one-time state and PKCE (S256). */
export function getAuthUrl(options?: {
  redirectUri?: string;
  mode?: "desktop" | "web";
}): string {
  const mode = options?.mode ?? (isDesktopMode() ? "desktop" : "web");
  const redirectUri = options?.redirectUri || getDefaultRedirectUri();
  const oauth2Client = getOAuth2Client(redirectUri);

  const state = crypto.randomBytes(32).toString("base64url");
  const codeVerifier = crypto.randomBytes(32).toString("base64url");
  const codeChallenge = crypto
    .createHash("sha256")
    .update(codeVerifier)
    .digest("base64url");

  const pendingStates = getPendingStates();
  pendingStates.set(state, {
    codeVerifier,
    redirectUri,
    createdAt: Date.now(),
    mode,
  });

  return oauth2Client.generateAuthUrl({
    access_type: "offline",
    scope: SCOPES,
    prompt: "consent", // Force consent to always get refresh_token
    state,
    code_challenge: codeChallenge,
    code_challenge_method: Auth.CodeChallengeMethod.S256,
  });
}

// ─── OAuth Callback ────────────────────────────────────────────────────────────

/**
 * Validates and consumes the one-time OAuth state, exchanges the authorization
 * code with the stored PKCE code_verifier, and persists the refresh token,
 * connected email, and root folder ID in the database.
 */
export async function handleOAuthCallback(
  code: string,
  state: string | null | undefined
): Promise<{
  email: string;
  folderId: string;
  mode: "desktop" | "web";
}> {
  const pending = consumeOAuthState(state);
  if (!pending) {
    throw new Error("Invalid, expired, or already-used sign-in state. Please start Google sign-in again from CatNess.");
  }

  const oauth2Client = getOAuth2Client(pending.redirectUri);

  // Exchange code for tokens using PKCE code_verifier
  const { tokens } = await oauth2Client.getToken({
    code,
    codeVerifier: pending.codeVerifier,
    redirect_uri: pending.redirectUri,
  });
  if (!tokens.refresh_token) {
    throw new Error("No refresh token received. Please revoke access and try again.");
  }

  oauth2Client.setCredentials(tokens);

  // Get user email
  const oauth2 = google.oauth2({ version: "v2", auth: oauth2Client });
  const userInfo = await oauth2.userinfo.get();
  const email = userInfo.data.email || "unknown@gmail.com";

  // Ensure root backup folder exists on Google Drive
  const drive = google.drive({ version: "v3", auth: oauth2Client });
  const folderId = await ensureRootFolder(drive);

  // Store in database: only the refresh token (never store access tokens)
  const tokenData = JSON.stringify({ refresh_token: tokens.refresh_token });

  await prisma.backupSettings.upsert({
    where: { id: 1 },
    update: {
      googleDriveTokens: tokenData,
      googleDriveFolderId: folderId,
      googleConnected: true,
      connectedEmail: email,
      cloudEnabled: true,
      cloudProvider: "google_drive",
    },
    create: {
      id: 1,
      googleDriveTokens: tokenData,
      googleDriveFolderId: folderId,
      googleConnected: true,
      connectedEmail: email,
      cloudEnabled: true,
      cloudProvider: "google_drive",
    },
  });

  console.log(`[GoogleDrive] Connected successfully as ${email}`);
  return { email, folderId, mode: pending.mode };
}

// ─── Access Token Management ───────────────────────────────────────────────────

/**
 * Gets an authenticated OAuth2 client using the stored refresh token.
 * Generates a fresh access token each time (never stored).
 */
async function getAuthenticatedClient() {
  const settings = await prisma.backupSettings.findFirst({ where: { id: 1 } });
  if (!settings?.googleDriveTokens) {
    throw new Error("Google Drive not connected. No refresh token found.");
  }

  const tokenData = JSON.parse(settings.googleDriveTokens);
  if (!tokenData.refresh_token) {
    throw new Error("Invalid stored token data. Please reconnect Google Drive.");
  }

  const oauth2Client = getOAuth2Client();
  oauth2Client.setCredentials({ refresh_token: tokenData.refresh_token });

  // Force a token refresh to verify the refresh token is still valid
  try {
    await oauth2Client.getAccessToken();
  } catch {
    // If refresh token is expired/revoked, mark as disconnected
    await prisma.backupSettings.update({
      where: { id: 1 },
      data: {
        googleConnected: false,
        googleDriveTokens: null,
        connectedEmail: null,
        googleDriveFolderId: null,
      },
    });
    throw new Error("Google Drive refresh token expired. Please reconnect.");
  }

  return oauth2Client;
}

// ─── Folder Management ─────────────────────────────────────────────────────────

/** Ensures the root "Business Management Backups" folder exists */
async function ensureRootFolder(drive: drive_v3.Drive): Promise<string> {
  // Search for existing folder
  const response = await drive.files.list({
    q: `name='${ROOT_FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false`,
    fields: "files(id, name)",
    spaces: "drive",
  });

  if (response.data.files && response.data.files.length > 0) {
    return response.data.files[0].id!;
  }

  // Create the folder
  const folder = await drive.files.create({
    requestBody: {
      name: ROOT_FOLDER_NAME,
      mimeType: "application/vnd.google-apps.folder",
    },
    fields: "id",
  });

  console.log(`[GoogleDrive] Created root folder: ${ROOT_FOLDER_NAME}`);
  return folder.data.id!;
}

/** Ensures the Year/Month subfolder exists: Business Management Backups / YYYY / MonthName */
async function ensureMonthFolder(
  drive: drive_v3.Drive,
  rootFolderId: string,
  year: number,
  month: number
): Promise<string> {
  // 1. Ensure Year folder exists
  const yearStr = String(year);
  const yearFolderId = await findOrCreateSubFolder(drive, rootFolderId, yearStr);

  // 2. Ensure Month folder exists inside Year folder
  const monthName = MONTH_NAMES[month]; // 0-indexed
  const monthFolderId = await findOrCreateSubFolder(drive, yearFolderId, monthName);

  return monthFolderId;
}

/** Find or create a subfolder inside a parent folder */
async function findOrCreateSubFolder(
  drive: drive_v3.Drive,
  parentFolderId: string,
  folderName: string
): Promise<string> {
  const response = await drive.files.list({
    q: `name='${folderName}' and '${parentFolderId}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`,
    fields: "files(id, name)",
    spaces: "drive",
  });

  if (response.data.files && response.data.files.length > 0) {
    return response.data.files[0].id!;
  }

  const folder = await drive.files.create({
    requestBody: {
      name: folderName,
      mimeType: "application/vnd.google-apps.folder",
      parents: [parentFolderId],
    },
    fields: "id",
  });

  return folder.data.id!;
}

// ─── Upload ────────────────────────────────────────────────────────────────────

/** Result returned from a successful Google Drive upload */
export interface DriveUploadResult {
  fileId: string;
  folderPath: string; // e.g. "CatNess/2026/July/"
}

/**
 * Uploads a backup ZIP to Google Drive.
 * Places it in the correct Year/Month subfolder:
 *   CatNess / YYYY / MonthName / filename.zip
 * Returns the Google Drive file ID and the full folder path.
 */
export async function uploadBackupToDrive(
  filePath: string,
  fileName: string
): Promise<DriveUploadResult> {
  const oauth2Client = await getAuthenticatedClient();
  const drive = google.drive({ version: "v3", auth: oauth2Client });

  // Get the root folder ID from settings
  const settings = await prisma.backupSettings.findFirst({ where: { id: 1 } });
  let rootFolderId = settings?.googleDriveFolderId;

  if (!rootFolderId) {
    // Re-create root folder if missing
    rootFolderId = await ensureRootFolder(drive);
    await prisma.backupSettings.update({
      where: { id: 1 },
      data: { googleDriveFolderId: rootFolderId },
    });
  }

  // Determine year and month from the filename (format: YYYY-MM-DD_HHMMSS.zip)
  const now = new Date();
  let year = now.getFullYear();
  let month = now.getMonth(); // 0-indexed

  // Try to parse from filename for accuracy
  const dateMatch = fileName.match(/^(\d{4})-(\d{2})-/);
  if (dateMatch) {
    year = parseInt(dateMatch[1], 10);
    month = parseInt(dateMatch[2], 10) - 1; // Convert to 0-indexed
  }

  // Ensure the month folder exists: CatNess / YYYY / MonthName
  const monthFolderId = await ensureMonthFolder(drive, rootFolderId, year, month);

  // Build the human-readable folder path for storage
  const folderPath = `${ROOT_FOLDER_NAME}/${year}/${MONTH_NAMES[month]}/`;

  // Upload the file into the month folder
  const fileStream = fs.createReadStream(filePath);
  const response = await drive.files.create({
    requestBody: {
      name: fileName,
      parents: [monthFolderId],
    },
    media: {
      mimeType: "application/zip",
      body: fileStream,
    },
    fields: "id, name, size",
  });

  const fileId = response.data.id!;
  console.log(`[GoogleDrive] Uploaded ${fileName} (ID: ${fileId}) to ${folderPath}`);

  return { fileId, folderPath };
}

// ─── Download ──────────────────────────────────────────────────────────────────

/**
 * Downloads a backup ZIP from Google Drive to a local path.
 */
export async function downloadBackupFromDrive(
  cloudFileId: string,
  destPath: string
): Promise<void> {
  const oauth2Client = await getAuthenticatedClient();
  const drive = google.drive({ version: "v3", auth: oauth2Client });

  const response = await drive.files.get(
    { fileId: cloudFileId, alt: "media" },
    { responseType: "stream" }
  );

  return new Promise<void>((resolve, reject) => {
    const dest = fs.createWriteStream(destPath);
    (response.data as NodeJS.ReadableStream)
      .on("end", () => {
        console.log(`[GoogleDrive] Downloaded ${cloudFileId} to ${destPath}`);
        resolve();
      })
      .on("error", (err: Error) => {
        console.error(`[GoogleDrive] Download failed:`, err);
        reject(err);
      })
      .pipe(dest);
  });
}

// ─── Delete ────────────────────────────────────────────────────────────────────

/**
 * Deletes a backup file from Google Drive.
 */
export async function deleteBackupFromDrive(cloudFileId: string): Promise<void> {
  try {
    const oauth2Client = await getAuthenticatedClient();
    const drive = google.drive({ version: "v3", auth: oauth2Client });

    await drive.files.delete({ fileId: cloudFileId });
    console.log(`[GoogleDrive] Deleted file ${cloudFileId}`);
  } catch (err) {
    // Don't throw on delete failures — the file may already be gone
    console.error(`[GoogleDrive] Failed to delete file ${cloudFileId}:`, err);
  }
}

// ─── Disconnect ────────────────────────────────────────────────────────────────

/**
 * Disconnects Google Drive: clears all tokens and connection info.
 */
export async function disconnectGoogleDrive(): Promise<void> {
  // Try to revoke the token
  try {
    const settings = await prisma.backupSettings.findFirst({ where: { id: 1 } });
    if (settings?.googleDriveTokens) {
      const tokenData = JSON.parse(settings.googleDriveTokens);
      if (tokenData.refresh_token) {
        const oauth2Client = getOAuth2Client();
        await oauth2Client.revokeToken(tokenData.refresh_token).catch(() => {
          // Revoke may fail if token is already invalid — that's fine
        });
      }
    }
  } catch {
    // Ignore revocation errors
  }

  // Clear all Google-related data from DB
  await prisma.backupSettings.update({
    where: { id: 1 },
    data: {
      googleDriveTokens: null,
      googleDriveFolderId: null,
      googleConnected: false,
      connectedEmail: null,
      cloudEnabled: false,
    },
  });

  console.log("[GoogleDrive] Disconnected successfully");
}

// ─── Internet Check ────────────────────────────────────────────────────────────

/**
 * Quick connectivity check by resolving googleapis.com via DNS.
 */
export function checkInternetConnection(): Promise<boolean> {
  return new Promise((resolve) => {
    dns.lookup("googleapis.com", (err) => {
      resolve(!err);
    });
  });
}

// ─── Upload Pending Backups ────────────────────────────────────────────────────

/**
 * Finds all backups with cloudStatus = "Pending" and retries uploading them.
 * Called on application startup and after creating new backups.
 */
export async function uploadPendingBackups(): Promise<void> {
  try {
    const settings = await prisma.backupSettings.findFirst({ where: { id: 1 } });
    if (!settings?.cloudEnabled || !settings.googleConnected || !settings.googleDriveTokens) {
      return; // Cloud not enabled or not connected
    }

    // Check internet first
    const hasInternet = await checkInternetConnection();
    if (!hasInternet) {
      console.log("[GoogleDrive] No internet connection. Pending uploads will retry later.");
      return;
    }

    // Find all pending uploads
    const pendingBackups = await prisma.backupHistory.findMany({
      where: {
        cloudStatus: "Pending",
        status: "Success", // Only upload successful local backups
      },
      orderBy: { backupDate: "asc" },
    });

    if (pendingBackups.length === 0) return;

    console.log(`[GoogleDrive] Found ${pendingBackups.length} pending uploads. Retrying...`);

    for (const backup of pendingBackups) {
      try {
        // Verify the local file still exists
        if (!fs.existsSync(backup.filepath)) {
          await prisma.backupHistory.update({
            where: { id: backup.id },
            data: {
              cloudStatus: "Failed",
              errorMessage: "Local backup file not found",
              lastUploadAttempt: new Date(),
            },
          });
          continue;
        }

        const { fileId, folderPath } = await uploadBackupToDrive(backup.filepath, backup.filename);

        await prisma.backupHistory.update({
          where: { id: backup.id },
          data: {
            cloudSynced: true,
            cloudStatus: "Uploaded",
            cloudProvider: "google_drive",
            cloudFileId: fileId,
            cloudFolderPath: folderPath,
            lastUploadAttempt: new Date(),
            errorMessage: null,
          },
        });

        console.log(`[GoogleDrive] Pending upload completed: ${backup.filename} → ${folderPath}`);
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : "Upload failed";
        await prisma.backupHistory.update({
          where: { id: backup.id },
          data: {
            retryCount: { increment: 1 },
            lastUploadAttempt: new Date(),
            errorMessage: errorMsg,
            // If retried too many times, mark as failed
            cloudStatus: backup.retryCount >= 4 ? "Failed" : "Pending",
          },
        });
        console.error(`[GoogleDrive] Retry failed for ${backup.filename}:`, errorMsg);
      }
    }
  } catch (err) {
    console.error("[GoogleDrive] Error processing pending uploads:", err);
  }
}

/**
 * Attempts to upload a single backup to Google Drive.
 * If internet is unavailable, marks as Pending.
 * Called after local backup creation.
 */
export async function tryCloudUpload(backupId: number): Promise<void> {
  try {
    const settings = await prisma.backupSettings.findFirst({ where: { id: 1 } });
    if (!settings?.cloudEnabled || !settings.googleConnected || !settings.googleDriveTokens) {
      return; // Cloud not enabled
    }

    const backup = await prisma.backupHistory.findUnique({ where: { id: backupId } });
    if (!backup || backup.status !== "Success") return;

    // Check internet
    const hasInternet = await checkInternetConnection();
    if (!hasInternet) {
      await prisma.backupHistory.update({
        where: { id: backupId },
        data: { cloudStatus: "Pending" },
      });
      console.log(`[GoogleDrive] No internet. Marked ${backup.filename} as pending upload.`);
      return;
    }

    // Upload
    const { fileId, folderPath } = await uploadBackupToDrive(backup.filepath, backup.filename);

    await prisma.backupHistory.update({
      where: { id: backupId },
      data: {
        cloudSynced: true,
        cloudStatus: "Uploaded",
        cloudProvider: "google_drive",
        cloudFileId: fileId,
        cloudFolderPath: folderPath,
        lastUploadAttempt: new Date(),
        errorMessage: null,
      },
    });

    console.log(`[GoogleDrive] Upload completed: ${backup.filename} → ${folderPath}`);
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : "Upload failed";
    await prisma.backupHistory.update({
      where: { id: backupId },
      data: {
        cloudStatus: "Pending",
        lastUploadAttempt: new Date(),
        errorMessage: errorMsg,
        retryCount: { increment: 1 },
      },
    });
    console.error(`[GoogleDrive] Upload failed for backup ${backupId}:`, errorMsg);
  }
}
