"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import {
  HardDrive,
  Cloud,
  Download,
  Trash2,
  RotateCcw,
  Plus,
  CheckCircle2,
  XCircle,
  Clock,
  Shield,
  RefreshCw,
  AlertTriangle,
  Settings2,
  ChevronDown,
  ChevronUp,
  Loader2,
  CloudOff,
  CloudUpload,
  Link2,
  Link2Off,
  ExternalLink,
  Mail,
  FolderOpen,
  Upload,
} from "lucide-react";
import { useToast } from "@/components/Toast";

// ─── Types ─────────────────────────────────────────────────────────────────────

interface BackupHistoryItem {
  id: number;
  filename: string;
  filepath: string;
  backupDate: string;
  backupType: string;
  status: string;
  sizeBytes: number;
  cloudSynced: boolean;
  cloudProvider: string | null;
  cloudFileId: string | null;
  cloudStatus: string;
  softwareVersion: string;
  errorMessage: string | null;
  retryCount: number;
}

interface BackupSettingsData {
  cloudEnabled: boolean;
  cloudProvider: string;
  backupFrequency: string;
  backupTime: string;
  retainDailyCount: number;
  retainMonthlyCount: number;
  hasGoogleDriveToken: boolean;
  googleConnected: boolean;
  connectedEmail: string | null;
  googleDriveFolderId: string | null;
  isGoogleConfigured: boolean;
}

interface BackupData {
  history: BackupHistoryItem[];
  settings: BackupSettingsData;
  nextBackup: string | null;
}

// ─── Helpers ────────────────────────────────────────────────────────────────────

function formatDate(dateStr: string) {
  const d = new Date(dateStr);
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatTime(dateStr: string) {
  const d = new Date(dateStr);
  return d.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function formatSize(bytes: number) {
  if (bytes === 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function timeAgo(dateStr: string) {
  const now = new Date();
  const d = new Date(dateStr);
  const diffMs = now.getTime() - d.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  const diffHr = Math.floor(diffMs / 3600000);
  const diffDay = Math.floor(diffMs / 86400000);

  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHr < 24) return `${diffHr}h ago`;
  if (diffDay < 7) return `${diffDay}d ago`;
  return formatDate(dateStr);
}

// ─── Cloud Status Badge ─────────────────────────────────────────────────────────

function CloudStatusBadge({ status }: { status: string }) {
  switch (status) {
    case "Uploaded":
      return (
        <div className="flex items-center gap-1.5">
          <Cloud size={14} className="text-sky-400" />
          <span className="text-sky-400 text-xs">Uploaded</span>
        </div>
      );
    case "Pending":
      return (
        <div className="flex items-center gap-1.5">
          <CloudUpload size={14} className="text-amber-400" />
          <span className="text-amber-400 text-xs">Pending</span>
        </div>
      );
    case "Failed":
      return (
        <div className="flex items-center gap-1.5">
          <CloudOff size={14} className="text-red-400" />
          <span className="text-red-400 text-xs">Failed</span>
        </div>
      );
    default:
      return <span className="text-surface-300 text-xs">Local</span>;
  }
}

// ─── Component ──────────────────────────────────────────────────────────────────

export default function BackupRestore() {
  const { showToast } = useToast();
  const [data, setData] = useState<BackupData | null>(null);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [restoring, setRestoring] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<number | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [confirmRestore, setConfirmRestore] = useState<BackupHistoryItem | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [uploadingPending, setUploadingPending] = useState(false);
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    setIsDesktop(Boolean(window.catnessDesktop?.isDesktop));
    return () => {
      if (pollTimerRef.current) {
        clearInterval(pollTimerRef.current);
        pollTimerRef.current = null;
      }
    };
  }, []);

  // Settings form state
  const [frequency, setFrequency] = useState("daily");
  const [backupTime, setBackupTime] = useState("02:00");
  const [cloudEnabled, setCloudEnabled] = useState(false);
  const [retainDaily, setRetainDaily] = useState(30);
  const [retainMonthly, setRetainMonthly] = useState(12);

  // ─── Fetch Data ─────────────────────────────────────────────────────────────

  const fetchData = useCallback(async () => {
    try {
      const res = await fetch("/api/backup");
      const json = await res.json();
      setData(json);

      if (json.settings) {
        setFrequency(json.settings.backupFrequency);
        setBackupTime(json.settings.backupTime);
        setCloudEnabled(json.settings.cloudEnabled);
        setRetainDaily(json.settings.retainDailyCount);
        setRetainMonthly(json.settings.retainMonthlyCount);
      }
    } catch {
      showToast("Failed to load backup data", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    const onFocus = () => {
      fetchData();
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [fetchData]);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams(window.location.search);
    if (params.get("googleConnected") === "true") {
      const email = params.get("email") || "";
      showToast(`Google Drive connected: ${email}`);
      window.history.replaceState({}, "", "/settings");
    } else if (params.get("googleError")) {
      showToast(`Google Drive error: ${params.get("googleError")}`, "error");
      window.history.replaceState({}, "", "/settings");
    }

    fetch("/api/backup")
      .then((res) => res.json())
      .then((json) => {
        if (!active) return;
        setData(json);
        if (json.settings) {
          setFrequency(json.settings.backupFrequency);
          setBackupTime(json.settings.backupTime);
          setCloudEnabled(json.settings.cloudEnabled);
          setRetainDaily(json.settings.retainDailyCount);
          setRetainMonthly(json.settings.retainMonthlyCount);
        }
        setLoading(false);
      })
      .catch(() => {
        if (active) {
          showToast("Failed to load backup data", "error");
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [showToast]);

  // ─── Create Backup ─────────────────────────────────────────────────────────

  const handleCreateBackup = async () => {
    setCreating(true);
    try {
      const res = await fetch("/api/backup/create", { method: "POST" });
      const json = await res.json();
      if (res.ok && json.success) {
        showToast(`Backup created: ${json.filename} (${formatSize(json.sizeBytes)})`);
        await fetchData();
      } else {
        showToast(json.error || "Backup failed", "error");
      }
    } catch {
      showToast("Failed to create backup", "error");
    } finally {
      setCreating(false);
    }
  };

  // ─── Restore Backup ────────────────────────────────────────────────────────

  const handleRestore = async (backup: BackupHistoryItem) => {
    setRestoring(backup.id);
    try {
      const res = await fetch("/api/backup/restore", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          backupId: backup.id,
          source: backup.cloudFileId ? "cloud" : "local",
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        showToast("Backup restored! Please restart the application.");
        setConfirmRestore(null);
      } else {
        showToast(json.error || "Restore failed", "error");
      }
    } catch {
      showToast("Failed to restore backup", "error");
    } finally {
      setRestoring(null);
    }
  };

  // ─── Delete Backup ──────────────────────────────────────────────────────────

  const handleDelete = async (id: number) => {
    setDeleting(id);
    try {
      const res = await fetch(`/api/backup/delete?id=${id}`, { method: "DELETE" });
      const json = await res.json();
      if (res.ok && json.success) {
        showToast("Backup deleted");
        await fetchData();
      } else {
        showToast(json.error || "Delete failed", "error");
      }
    } catch {
      showToast("Failed to delete backup", "error");
    } finally {
      setDeleting(null);
    }
  };

  // ─── Download Backup ────────────────────────────────────────────────────────

  const handleDownload = (id: number, filename: string) => {
    const link = document.createElement("a");
    link.href = `/api/backup/download?id=${id}`;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // ─── Save Settings ─────────────────────────────────────────────────────────

  const handleSaveSettings = async () => {
    setSavingSettings(true);
    try {
      const res = await fetch("/api/backup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          backupFrequency: frequency,
          backupTime,
          cloudEnabled,
          retainDailyCount: retainDaily,
          retainMonthlyCount: retainMonthly,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        showToast("Backup settings saved");
        await fetchData();
      } else {
        showToast(json.error || "Failed to save settings", "error");
      }
    } catch {
      showToast("Failed to save settings", "error");
    } finally {
      setSavingSettings(false);
    }
  };

  // ─── Google Drive Connect ───────────────────────────────────────────────────

  const handleConnectGoogle = async () => {
    setConnecting(true);
    try {
      const res = await fetch("/api/backup/connect-google", { method: "POST" });
      const json = await res.json();
      if (res.ok && json.authUrl) {
        if (window.catnessDesktop?.isDesktop) {
          const openRes = await window.catnessDesktop.openExternal(json.authUrl);
          if (!openRes.ok) {
            showToast(openRes.error || "Failed to open system browser", "error");
            setConnecting(false);
            return;
          }
          showToast("Complete Google sign-in in your browser, then return to CatNess.");
          const previousEmail = data?.settings.connectedEmail || null;
          const wasConnected = Boolean(data?.settings.googleConnected);
          const startedAt = Date.now();
          if (pollTimerRef.current) clearInterval(pollTimerRef.current);
          pollTimerRef.current = setInterval(async () => {
            if (Date.now() - startedAt > 3 * 60 * 1000) {
              if (pollTimerRef.current) clearInterval(pollTimerRef.current);
              pollTimerRef.current = null;
              setConnecting(false);
              return;
            }
            try {
              const pollRes = await fetch("/api/backup");
              const pollJson = await pollRes.json();
              if (
                pollJson?.settings?.googleConnected &&
                (!wasConnected || pollJson.settings.connectedEmail !== previousEmail)
              ) {
                if (pollTimerRef.current) clearInterval(pollTimerRef.current);
                pollTimerRef.current = null;
                setData(pollJson);
                setCloudEnabled(Boolean(pollJson.settings.cloudEnabled));
                setConnecting(false);
                showToast(`Google Drive connected: ${pollJson.settings.connectedEmail || ""}`);
              }
            } catch {
              /* retry on next tick */
            }
          }, 2000);
          setConnecting(false);
        } else {
          window.open(json.authUrl, "_self");
        }
      } else {
        showToast(json.error || "Failed to connect Google Drive", "error");
        setConnecting(false);
      }
    } catch {
      showToast("Failed to connect Google Drive", "error");
      setConnecting(false);
    }
  };

  // ─── Google Drive Disconnect ────────────────────────────────────────────────

  const handleDisconnectGoogle = async () => {
    setDisconnecting(true);
    try {
      const res = await fetch("/api/backup/disconnect", { method: "POST" });
      const json = await res.json();
      if (res.ok && json.success) {
        showToast("Google Drive disconnected");
        await fetchData();
      } else {
        showToast(json.error || "Failed to disconnect", "error");
      }
    } catch {
      showToast("Failed to disconnect Google Drive", "error");
    } finally {
      setDisconnecting(false);
    }
  };

  // ─── Upload Pending ─────────────────────────────────────────────────────────

  const handleUploadPending = async () => {
    setUploadingPending(true);
    try {
      const res = await fetch("/api/backup/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        showToast("Pending uploads processed");
        await fetchData();
      } else {
        showToast(json.error || "Upload failed", "error");
      }
    } catch {
      showToast("Failed to upload pending backups", "error");
    } finally {
      setUploadingPending(false);
    }
  };

  // ─── Render ──────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 size={24} className="animate-spin text-surface-200" />
        <span className="ml-3 text-surface-200">Loading backup data...</span>
      </div>
    );
  }

  const lastSuccessful = data?.history.find((b) => b.status === "Success");
  const lastCloudUploaded = data?.history.find((b) => b.cloudStatus === "Uploaded");
  const pendingCount = data?.history.filter((b) => b.cloudStatus === "Pending").length || 0;

  return (
    <div className="space-y-6">
      {/* ─── Backup Status Card ─────────────────────────────────────────── */}
      <div className="glass-card p-6">
        <div className="flex items-center gap-2 mb-5">
          <Shield size={18} className="text-brand-400" />
          <h2 className="text-base font-semibold text-white">Backup Status</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {/* Local Backup */}
          <div className="rounded-xl p-4" style={{ background: "rgba(17,17,24,0.6)", border: "1px solid rgba(82,82,107,0.2)" }}>
            <div className="flex items-center gap-1.5 mb-2">
              <HardDrive size={12} className="text-surface-200" />
              <span className="text-xs text-surface-200 uppercase tracking-wider">Local Backup</span>
            </div>
            {lastSuccessful ? (
              <>
                <div className="flex items-center gap-1.5 mb-1">
                  <CheckCircle2 size={14} className="text-green-400" />
                  <span className="text-green-400 font-semibold text-sm">Success</span>
                </div>
                <div className="text-surface-100 text-xs">
                  {formatDate(lastSuccessful.backupDate)} · {formatTime(lastSuccessful.backupDate)}
                </div>
              </>
            ) : (
              <div className="text-surface-200 text-sm">No backups yet</div>
            )}
          </div>

          {/* Cloud Backup */}
          <div className="rounded-xl p-4" style={{ background: "rgba(17,17,24,0.6)", border: "1px solid rgba(82,82,107,0.2)" }}>
            <div className="flex items-center gap-1.5 mb-2">
              <Cloud size={12} className="text-surface-200" />
              <span className="text-xs text-surface-200 uppercase tracking-wider">Cloud Backup</span>
            </div>
            {!data?.settings.cloudEnabled ? (
              <div className="text-surface-300 text-sm">Not enabled</div>
            ) : !data?.settings.googleConnected ? (
              <div className="flex items-center gap-1.5">
                <CloudOff size={14} className="text-surface-300" />
                <span className="text-surface-300 text-sm">Not connected</span>
              </div>
            ) : lastCloudUploaded ? (
              <>
                <div className="flex items-center gap-1.5 mb-1">
                  <CheckCircle2 size={14} className="text-sky-400" />
                  <span className="text-sky-400 font-semibold text-sm">Uploaded</span>
                </div>
                <div className="text-surface-100 text-xs">
                  {formatDate(lastCloudUploaded.backupDate)} · {formatTime(lastCloudUploaded.backupDate)}
                </div>
              </>
            ) : pendingCount > 0 ? (
              <div className="flex items-center gap-1.5">
                <CloudUpload size={14} className="text-amber-400" />
                <span className="text-amber-400 font-semibold text-sm">
                  {pendingCount} Pending
                </span>
              </div>
            ) : (
              <div className="text-surface-300 text-sm">No cloud backups</div>
            )}
          </div>

          {/* Status */}
          <div className="rounded-xl p-4" style={{ background: "rgba(17,17,24,0.6)", border: "1px solid rgba(82,82,107,0.2)" }}>
            <div className="text-xs text-surface-200 uppercase tracking-wider mb-2">Status</div>
            {lastSuccessful ? (
              <div className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-green-400" />
                <span className="text-green-400 font-semibold text-sm">Healthy</span>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <AlertTriangle size={16} className="text-amber-400" />
                <span className="text-amber-400 font-semibold text-sm">No backup</span>
              </div>
            )}
            {lastSuccessful && (
              <div className="text-surface-200 text-xs mt-1">
                {formatSize(lastSuccessful.sizeBytes)} · {timeAgo(lastSuccessful.backupDate)}
              </div>
            )}
          </div>

          {/* Next Backup */}
          <div className="rounded-xl p-4" style={{ background: "rgba(17,17,24,0.6)", border: "1px solid rgba(82,82,107,0.2)" }}>
            <div className="text-xs text-surface-200 uppercase tracking-wider mb-2">Next Backup</div>
            {data?.nextBackup ? (
              <>
                <div className="text-white font-semibold text-sm">
                  {formatDate(data.nextBackup)}
                </div>
                <div className="text-surface-100 text-xs mt-0.5">
                  {formatTime(data.nextBackup)} · {data.settings.backupFrequency}
                </div>
              </>
            ) : (
              <div className="text-surface-200 text-sm">Manual only</div>
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap gap-3 mt-5">
          <button
            onClick={handleCreateBackup}
            disabled={creating}
            className="btn-primary"
          >
            {creating ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Creating...
              </>
            ) : (
              <>
                <Plus size={16} />
                Create Backup
              </>
            )}
          </button>
          {pendingCount > 0 && data?.settings.googleConnected && (
            <button
              onClick={handleUploadPending}
              disabled={uploadingPending}
              className="btn-secondary"
            >
              {uploadingPending ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  Uploading...
                </>
              ) : (
                <>
                  <Upload size={16} />
                  Upload Pending ({pendingCount})
                </>
              )}
            </button>
          )}
          <button
            onClick={() => setShowSettings(!showSettings)}
            className="btn-secondary"
          >
            <Settings2 size={16} />
            Settings
            {showSettings ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
        </div>
      </div>

      {/* ─── Settings Panel ─────────────────────────────────────────────── */}
      {showSettings && (
        <div className="glass-card p-6 animate-slide-up">
          <div className="flex items-center gap-2 mb-5">
            <Settings2 size={18} className="text-brand-400" />
            <h2 className="text-base font-semibold text-white">Backup Settings</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Frequency */}
            <div>
              <label className="form-label">Backup Frequency</label>
              <select
                className="form-select"
                value={frequency}
                onChange={(e) => setFrequency(e.target.value)}
              >
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="manual">Manual Only</option>
              </select>
            </div>

            {/* Time */}
            <div>
              <label className="form-label">Backup Time</label>
              <input
                type="time"
                className="form-input"
                value={backupTime}
                onChange={(e) => setBackupTime(e.target.value)}
                disabled={frequency === "manual"}
              />
            </div>

            {/* Retain Daily */}
            <div>
              <label className="form-label">Keep Daily Backups</label>
              <input
                type="number"
                className="form-input"
                value={retainDaily}
                onChange={(e) => setRetainDaily(parseInt(e.target.value) || 30)}
                min={1}
                max={365}
              />
              <p className="text-surface-300 text-xs mt-1">Last N daily backups to keep</p>
            </div>

            {/* Retain Monthly */}
            <div>
              <label className="form-label">Keep Monthly Backups</label>
              <input
                type="number"
                className="form-input"
                value={retainMonthly}
                onChange={(e) => setRetainMonthly(parseInt(e.target.value) || 12)}
                min={1}
                max={120}
              />
              <p className="text-surface-300 text-xs mt-1">Oldest monthly backups to keep</p>
            </div>
          </div>

          {/* ─── Google Drive Cloud Backup Section ──────────────────────── */}
          <div className="mt-6 pt-5" style={{ borderTop: "1px solid rgba(82,82,107,0.2)" }}>
            <div className="flex items-center gap-3 mb-4">
              <Cloud size={18} className="text-brand-400" />
              <h3 className="text-sm font-semibold text-white">Google Drive Cloud Backup</h3>
            </div>

            {/* Cloud Enable Toggle */}
            <label className="flex items-center gap-3 cursor-pointer group mb-4">
              <div
                className="relative w-10 h-5 rounded-full transition-colors"
                style={{
                  background: cloudEnabled
                    ? "linear-gradient(135deg, var(--color-brand-600), var(--color-brand-500))"
                    : "rgba(45,45,61,0.8)",
                  border: "1px solid rgba(82,82,107,0.3)",
                }}
                onClick={() => setCloudEnabled(!cloudEnabled)}
              >
                <div
                  className="absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all shadow-sm"
                  style={{ left: cloudEnabled ? "calc(100% - 18px)" : "2px" }}
                />
              </div>
              <span className="text-sm text-surface-100 group-hover:text-white transition-colors">
                Enable Cloud Backup (Google Drive)
              </span>
            </label>

            {cloudEnabled && (
              <div className="rounded-xl p-5" style={{ background: "rgba(17,17,24,0.4)", border: "1px solid rgba(82,82,107,0.15)" }}>
                {!data?.settings.isGoogleConfigured ? (
                  /* Not configured in .env */
                  <div className="flex items-center gap-2 text-amber-400 text-xs">
                    <AlertTriangle size={14} />
                    <span>
                      {isDesktop
                        ? "Google OAuth credentials not configured. Add googleClientId (and googleClientSecret if issued) from a Desktop app OAuth client to %APPDATA%\\CatNess\\config.json and restart CatNess."
                        : "Google OAuth credentials not configured. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to your .env file."}
                    </span>
                  </div>
                ) : data?.settings.googleConnected ? (
                  /* Connected */
                  <div className="space-y-4">
                    {/* Connection Status */}
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                      <span className="text-green-400 font-medium text-sm">Connected</span>
                    </div>

                    {/* Info Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="flex items-center gap-2 text-sm">
                        <Mail size={14} className="text-surface-200" />
                        <span className="text-surface-200">Account:</span>
                        <span className="text-white font-medium">
                          {data.settings.connectedEmail || "Unknown"}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-sm">
                        <FolderOpen size={14} className="text-surface-200" />
                        <span className="text-surface-200">Folder:</span>
                        <span className="text-white font-medium">CatNess</span>
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex flex-wrap gap-2 pt-2">
                      <button
                        onClick={handleConnectGoogle}
                        disabled={connecting}
                        className="btn-secondary text-xs"
                      >
                        {connecting ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : (
                          <Link2 size={14} />
                        )}
                        Reconnect
                      </button>
                      <button
                        onClick={handleDisconnectGoogle}
                        disabled={disconnecting}
                        className="btn-secondary text-xs"
                        style={{ color: "#fca5a5" }}
                      >
                        {disconnecting ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : (
                          <Link2Off size={14} />
                        )}
                        Disconnect
                      </button>
                      {data.settings.googleDriveFolderId && (
                        <a
                          href={`https://drive.google.com/drive/folders/${data.settings.googleDriveFolderId}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-secondary text-xs"
                        >
                          <ExternalLink size={14} />
                          Open Google Drive
                        </a>
                      )}
                    </div>
                  </div>
                ) : (
                  /* Not connected — show connect button */
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-surface-200 text-sm">
                      <CloudOff size={14} />
                      <span>Google Drive is not connected.</span>
                    </div>
                    <button
                      onClick={handleConnectGoogle}
                      disabled={connecting}
                      className="btn-primary text-sm"
                    >
                      {connecting ? (
                        <>
                          <Loader2 size={16} className="animate-spin" />
                          Connecting...
                        </>
                      ) : (
                        <>
                          <Cloud size={16} />
                          Connect Google Drive
                        </>
                      )}
                    </button>
                    <p className="text-surface-300 text-xs">
                      You will be redirected to Google to sign in and grant permission.
                      You only need to do this once.
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Save Button */}
          <div className="flex justify-end mt-5">
            <button
              onClick={handleSaveSettings}
              disabled={savingSettings}
              className="btn-primary"
            >
              {savingSettings ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <CheckCircle2 size={16} />
                  Save Settings
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* ─── Backup History ─────────────────────────────────────────────── */}
      <div className="glass-card p-6">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <Clock size={18} className="text-brand-400" />
            <h2 className="text-base font-semibold text-white">Backup History</h2>
            {data?.history && (
              <span className="text-xs text-surface-200 ml-1">
                ({data.history.length})
              </span>
            )}
          </div>
          <button
            onClick={fetchData}
            className="btn-icon"
            title="Refresh"
          >
            <RefreshCw size={16} />
          </button>
        </div>

        {!data?.history || data.history.length === 0 ? (
          <div className="empty-state">
            <HardDrive size={40} className="mx-auto mb-3 text-surface-300" />
            <p className="text-surface-200 text-sm">No backups yet</p>
            <p className="text-surface-300 text-xs mt-1">
              Click &quot;Create Backup&quot; to create your first backup
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Size</th>
                  <th>Type</th>
                  <th>Local</th>
                  <th>Cloud</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.history.map((backup) => (
                  <tr key={backup.id}>
                    <td>
                      <div className="font-medium text-sm">{formatDate(backup.backupDate)}</div>
                      <div className="text-xs text-surface-200">{formatTime(backup.backupDate)}</div>
                    </td>
                    <td>
                      <span className="text-sm">{formatSize(backup.sizeBytes)}</span>
                    </td>
                    <td>
                      <span
                        className="badge"
                        style={
                          backup.backupType === "Automatic"
                            ? {
                                background: "rgba(59,130,246,0.15)",
                                color: "#93c5fd",
                                border: "1px solid rgba(59,130,246,0.3)",
                              }
                            : {
                                background: "rgba(168,85,247,0.15)",
                                color: "#c4b5fd",
                                border: "1px solid rgba(168,85,247,0.3)",
                              }
                        }
                      >
                        {backup.backupType}
                      </span>
                    </td>
                    <td>
                      {backup.status === "Success" ? (
                        <div className="flex items-center gap-1.5">
                          <CheckCircle2 size={14} className="text-green-400" />
                          <span className="text-green-400 text-sm">Success</span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5" title={backup.errorMessage || ""}>
                          <XCircle size={14} className="text-red-400" />
                          <span className="text-red-400 text-sm">Failed</span>
                        </div>
                      )}
                    </td>
                    <td>
                      <CloudStatusBadge status={backup.cloudStatus} />
                    </td>
                    <td>
                      <div className="flex items-center justify-end gap-1">
                        {backup.status === "Success" && (
                          <>
                            <button
                              onClick={() => setConfirmRestore(backup)}
                              className="btn-icon"
                              title="Restore this backup"
                            >
                              <RotateCcw size={15} />
                            </button>
                            <button
                              onClick={() => handleDownload(backup.id, backup.filename)}
                              className="btn-icon"
                              title="Download backup"
                            >
                              <Download size={15} />
                            </button>
                          </>
                        )}
                        <button
                          onClick={() => handleDelete(backup.id)}
                          disabled={deleting === backup.id}
                          className="btn-icon"
                          title="Delete backup"
                          style={{ color: "#fca5a5" }}
                        >
                          {deleting === backup.id ? (
                            <Loader2 size={15} className="animate-spin" />
                          ) : (
                            <Trash2 size={15} />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ─── Restore Confirmation Modal ─────────────────────────────────── */}
      {confirmRestore && (
        <div className="modal-overlay" onClick={() => setConfirmRestore(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: "rgba(234,179,8,0.15)" }}>
                <AlertTriangle size={20} className="text-amber-400" />
              </div>
              <div>
                <h3 className="text-white font-semibold">Confirm Restore</h3>
                <p className="text-surface-200 text-xs">This action will overwrite your current data</p>
              </div>
            </div>

            <div className="rounded-xl p-4 mb-4" style={{ background: "rgba(17,17,24,0.6)", border: "1px solid rgba(82,82,107,0.2)" }}>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-surface-200">Backup:</span>
                  <span className="text-white font-medium">{confirmRestore.filename}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-surface-200">Date:</span>
                  <span className="text-white">
                    {formatDate(confirmRestore.backupDate)} {formatTime(confirmRestore.backupDate)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-surface-200">Size:</span>
                  <span className="text-white">{formatSize(confirmRestore.sizeBytes)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-surface-200">Source:</span>
                  <span className="text-white">
                    {confirmRestore.cloudFileId ? "Cloud + Local" : "Local"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-surface-200">Version:</span>
                  <span className="text-white">{confirmRestore.softwareVersion}</span>
                </div>
              </div>
            </div>

            <div className="rounded-xl p-3 mb-5" style={{ background: "rgba(220,38,38,0.1)", border: "1px solid rgba(220,38,38,0.2)" }}>
              <p className="text-red-300 text-xs">
                <strong>Warning:</strong> This will replace the current database and all uploaded files
                with the data from this backup. A safety backup of your current data will be created first.
                The application will need to be restarted after restore.
              </p>
            </div>

            <div className="flex justify-end gap-3">
              <button
                onClick={() => setConfirmRestore(null)}
                className="btn-secondary"
              >
                Cancel
              </button>
              <button
                onClick={() => handleRestore(confirmRestore)}
                disabled={restoring !== null}
                className="btn-primary"
                style={{
                  background: "linear-gradient(135deg, rgba(234,179,8,0.8), rgba(245,158,11,0.8))",
                }}
              >
                {restoring !== null ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Restoring...
                  </>
                ) : (
                  <>
                    <RotateCcw size={16} />
                    Restore Backup
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
