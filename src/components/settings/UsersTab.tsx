"use client";

import { useEffect, useState, useCallback } from "react";
import { Users, UserPlus, KeyRound, Power, Loader2, Shield } from "lucide-react";
import { useToast } from "@/components/Toast";

interface UserRow {
  id: number;
  username: string;
  displayName: string;
  role: "Admin" | "Owner" | "NormalUser";
  isActive: boolean;
  createdAt: string;
}

export default function UsersTab() {
  const { showToast } = useToast();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Add user form
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"Admin" | "Owner" | "NormalUser">("NormalUser");

  // Password reset modal-like inline state
  const [resetUserId, setResetUserId] = useState<number | null>(null);
  const [resetPassword, setResetPassword] = useState("");

  const fetchUsers = useCallback(async () => {
    try {
      const res = await fetch("/api/users");
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        showToast(d.error || "Failed to load users", "error");
        return;
      }
      setUsers(await res.json());
    } catch {
      showToast("Failed to load users", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    let active = true;
    fetch("/api/users")
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        if (active) {
          setUsers(Array.isArray(data) ? data : []);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || password.length < 4) {
      showToast("Enter username and password (min 4 characters)", "error");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: username.trim(),
          displayName: displayName.trim() || username.trim(),
          password,
          role,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || "Failed to create user", "error");
      } else {
        showToast(`Created user "${data.username}" (${data.role})`);
        setUsername("");
        setDisplayName("");
        setPassword("");
        setRole("NormalUser");
        await fetchUsers();
      }
    } finally {
      setSaving(false);
    }
  };

  const updateUser = async (
    id: number,
    patch: { role?: string; isActive?: boolean; resetPassword?: string }
  ) => {
    setSaving(true);
    try {
      const res = await fetch(`/api/users/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || "Failed to update user", "error");
      } else {
        showToast("User updated");
        setResetUserId(null);
        setResetPassword("");
        await fetchUsers();
      }
    } finally {
      setSaving(false);
    }
  };

  const activeAdminCount = users.filter((u) => u.role === "Admin" && u.isActive).length;

  return (
    <div className="space-y-6">
      {/* Add User Form */}
      <form onSubmit={handleAddUser} className="glass-card p-6 space-y-4">
        <div className="flex items-center gap-2">
          <UserPlus size={18} className="text-forest" />
          <h2 className="text-base font-semibold text-ink">Add New User</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="form-label">Username *</label>
            <input
              className="form-input"
              placeholder="e.g. manager1"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="form-label">Display Name</label>
            <input
              className="form-input"
              placeholder="e.g. Rajesh"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
          </div>
          <div>
            <label className="form-label">Password *</label>
            <input
              type="password"
              className="form-input"
              placeholder="Min 4 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="form-label">Role</label>
            <select
              className="form-input"
              value={role}
              onChange={(e) => setRole(e.target.value as "Admin" | "Owner" | "NormalUser")}
            >
              <option value="NormalUser">Normal User (daily entry)</option>
              <option value="Owner">Owner (view both + reports)</option>
              <option value="Admin">Admin (full access)</option>
            </select>
          </div>
        </div>
        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="btn-primary text-sm">
            <UserPlus size={15} />
            {saving ? "Adding..." : "Add User"}
          </button>
        </div>
      </form>

      {/* Users Table */}
      <div className="glass-card p-6">
        <div className="flex items-center gap-2 mb-4">
          <Users size={18} className="text-forest" />
          <h2 className="text-base font-semibold text-ink">Existing Users ({users.length})</h2>
        </div>

        {loading ? (
          <div className="py-6 flex items-center gap-2 text-ink-secondary text-sm">
            <Loader2 size={16} className="animate-spin" /> Loading users...
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Username</th>
                  <th>Name</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const isLastAdmin = u.role === "Admin" && u.isActive && activeAdminCount <= 1;
                  return (
                    <tr key={u.id}>
                      <td className="font-mono text-ink">{u.username}</td>
                      <td className="text-ink">{u.displayName || u.username}</td>
                      <td>
                        <select
                          className="form-input !py-1 !text-xs !w-auto"
                          value={u.role}
                          disabled={saving || isLastAdmin}
                          onChange={(e) => updateUser(u.id, { role: e.target.value })}
                          title={isLastAdmin ? "Cannot demote the last active Admin" : "Change role"}
                        >
                          <option value="Admin">Admin</option>
                          <option value="Owner">Owner</option>
                          <option value="NormalUser">NormalUser</option>
                        </select>
                      </td>
                      <td>
                        <span
                          className={`badge text-xs ${
                            u.isActive
                              ? "bg-success-bg text-success-fg border border-success-border"
                              : "bg-danger-bg text-danger-fg border border-danger-border"
                          }`}
                        >
                          {u.isActive ? "Active" : "Disabled"}
                        </span>
                      </td>
                      <td>
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            className="btn-secondary !py-1 !px-2 text-xs"
                            onClick={() => {
                              setResetUserId(resetUserId === u.id ? null : u.id);
                              setResetPassword("");
                            }}
                          >
                            <KeyRound size={13} />
                            Reset Password
                          </button>
                          <button
                            type="button"
                            disabled={saving || isLastAdmin}
                            className="btn-secondary !py-1 !px-2 text-xs"
                            style={{ color: u.isActive ? "#fca5a5" : "#86efac" }}
                            title={isLastAdmin ? "Cannot disable the last active Admin" : undefined}
                            onClick={() => updateUser(u.id, { isActive: !u.isActive })}
                          >
                            <Power size={13} />
                            {u.isActive ? "Disable" : "Enable"}
                          </button>
                        </div>
                        {resetUserId === u.id && (
                          <div className="mt-2 flex items-center justify-end gap-2">
                            <input
                              type="password"
                              className="form-input !py-1 !text-xs !w-40"
                              placeholder="New password"
                              value={resetPassword}
                              onChange={(e) => setResetPassword(e.target.value)}
                            />
                            <button
                              type="button"
                              disabled={saving || resetPassword.length < 4}
                              className="btn-primary !py-1 !px-2.5 text-xs"
                              onClick={() => updateUser(u.id, { resetPassword })}
                            >
                              Save
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <p className="mt-4 text-xs text-ink-muted flex items-center gap-1.5">
          <Shield size={13} className="text-forest" />
          Permissions: <strong>Admin</strong> = full access · <strong>Owner</strong> = view both businesses &amp; reports (no users/restore) · <strong>Normal User</strong> = daily entry (no reports/settings/backup/delete).
        </p>
      </div>
    </div>
  );
}
