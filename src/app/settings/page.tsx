"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import {
  Save,
  Upload,
  Building2,
  Phone,
  FileText,
  X,
  Landmark,
  PenLine,
  QrCode,
  ShieldCheck,
  KeyRound,
  LayoutGrid,
  Users,
  DatabaseBackup,
} from "lucide-react";
import { useToast } from "@/components/Toast";
import Image from "next/image";
import BackupRestore from "@/components/BackupRestore";
import UsersTab from "@/components/settings/UsersTab";
import ModulesTab from "@/components/settings/ModulesTab";
import { useAuth } from "@/components/AuthContext";
import { useAppConfig } from "@/components/AppConfigContext";
import { PageHeader, Tabs, AlertBanner, Skeleton } from "@/components/ui";

interface SettingsForm {
  companyName: string;
  logo: string | null;
  address: string;
  contact1: string;
  contact2: string;
  gst: string;
  footerText: string;
  terms: string;
  bankName: string;
  accountHolderName: string;
  accountNumber: string;
  ifscCode: string;
  branchName: string;
  upiId: string;
  signatureImage: string | null;
  paymentQrCode: string | null;
  paymentInstructions: string;
}

type SettingsSection = "company" | "modules" | "users" | "backup" | "security";

export default function SettingsPage() {
  const { user, isAdmin, loading: authLoading } = useAuth();
  const { config: appConfig } = useAppConfig();
  const { register, handleSubmit, reset, setValue, watch } = useForm<SettingsForm>();
  const { showToast } = useToast();
  const [section, setSection] = useState<SettingsSection>("company");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [secUsername, setSecUsername] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const logo = watch("logo");
  const signatureImage = watch("signatureImage");
  const paymentQrCode = watch("paymentQrCode");

  useEffect(() => {
    fetch("/api/settings")
      .then((res) => res.json())
      .then((data) => {
        reset({
          companyName: data.companyName || "",
          logo: data.logo || null,
          address: data.address || "",
          contact1: data.contact1 || "",
          contact2: data.contact2 || "",
          gst: data.gst || "",
          footerText: data.footerText || "",
          terms: data.terms || "",
          bankName: data.bankName || "",
          accountHolderName: data.accountHolderName || "",
          accountNumber: data.accountNumber || "",
          ifscCode: data.ifscCode || "",
          branchName: data.branchName || "",
          upiId: data.upiId || "",
          signatureImage: data.signatureImage || null,
          paymentQrCode: data.paymentQrCode || null,
          paymentInstructions: data.paymentInstructions || "",
        });
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [reset]);

  const onSubmit = async (data: SettingsForm) => {
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (res.ok) {
        showToast("Settings saved successfully");
      } else {
        showToast("Failed to save settings", "error");
      }
    } catch {
      showToast("Failed to save settings", "error");
    }
    setSaving(false);
  };

  const handleImageUpload = (
    field: "logo" | "signatureImage" | "paymentQrCode",
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setValue(field, reader.result as string);
    reader.readAsDataURL(file);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword || !newPassword) {
      showToast("Enter current and new password", "error");
      return;
    }
    setSavingPassword(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword,
          newPassword,
          newUsername: secUsername.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Failed to update credentials", "error");
      } else {
        showToast("Login credentials updated");
        setCurrentPassword("");
        setNewPassword("");
        setSecUsername("");
      }
    } catch {
      showToast("Failed to update credentials", "error");
    }
    setSavingPassword(false);
  };

  const activeSection: SettingsSection = !authLoading && !isAdmin ? "security" : section;

  const tabs = isAdmin
    ? [
        { key: "company" as const, label: "Company", icon: <Building2 size={15} /> },
        { key: "modules" as const, label: "Modules", icon: <LayoutGrid size={15} /> },
        { key: "users" as const, label: "Users & Roles", icon: <Users size={15} /> },
        { key: "backup" as const, label: "Backup & Restore", icon: <DatabaseBackup size={15} /> },
        { key: "security" as const, label: "Security", icon: <ShieldCheck size={15} /> },
      ]
    : [{ key: "security" as const, label: "Security", icon: <ShieldCheck size={15} /> }];

  return (
    <div className="p-5 sm:p-6 lg:p-8 max-w-4xl mx-auto space-y-5">
      <PageHeader
        title="Settings"
        description="Configure company details, enabled modules, users, backups, and login security."
      />

      {!authLoading && !isAdmin && (
        <AlertBanner tone="warning">
          Signed in as <strong>{user?.username}</strong> ({user?.role}). Company settings, backups, and user management are restricted to <strong>Admin</strong> accounts.
        </AlertBanner>
      )}

      <Tabs items={tabs} active={activeSection} onChange={setSection} />

      {loading && activeSection === "company" ? (
        <div className="space-y-4">
          <Skeleton className="h-44 w-full" />
          <Skeleton className="h-36 w-full" />
        </div>
      ) : activeSection === "company" && isAdmin ? (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          <section className="card p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Building2 size={16} className="text-forest" />
              <h2 className="text-sm font-semibold text-ink">Company Information</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="form-label">Company Name</label>
                <input {...register("companyName")} className="form-input" placeholder="Enter company name" />
              </div>

              <div className="md:col-span-2">
                <label className="form-label">Company Logo</label>
                <div className="flex items-center gap-4">
                  {logo ? (
                    <div className="relative w-20 h-20 rounded-lg overflow-hidden border border-line bg-white">
                      <Image src={logo} alt="Logo" fill className="object-contain p-1" />
                      <button
                        type="button"
                        onClick={() => setValue("logo", null)}
                        className="absolute top-1 right-1 w-5 h-5 rounded-full bg-danger-solid text-white flex items-center justify-center cursor-pointer"
                        aria-label="Remove logo"
                      >
                        <X size={11} />
                      </button>
                    </div>
                  ) : (
                    <div className="w-20 h-20 rounded-lg border border-dashed border-line-strong bg-subtle/50 flex items-center justify-center text-ink-muted">
                      <Upload size={18} />
                    </div>
                  )}
                  <label className="btn-secondary btn-sm cursor-pointer">
                    <Upload size={14} />
                    Upload Logo
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => handleImageUpload("logo", e)} />
                  </label>
                </div>
              </div>

              <div className="md:col-span-2">
                <label className="form-label">Address</label>
                <textarea {...register("address")} className="form-textarea" placeholder="Enter company address" rows={2} />
              </div>
            </div>
          </section>

          <section className="card p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Phone size={16} className="text-forest" />
              <h2 className="text-sm font-semibold text-ink">Contact Details</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="form-label">Contact Number 1</label>
                <input {...register("contact1")} className="form-input" placeholder="Primary contact" />
              </div>
              <div>
                <label className="form-label">Contact Number 2</label>
                <input {...register("contact2")} className="form-input" placeholder="Secondary contact" />
              </div>
              <div>
                <label className="form-label">GST Number (Optional)</label>
                <input {...register("gst")} className="form-input" placeholder="GST Number" />
              </div>
            </div>
          </section>

          <section className="card p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Landmark size={16} className="text-forest" />
              <h2 className="text-sm font-semibold text-ink">Bank / Payment Details</h2>
            </div>
            <p className="text-ink-muted text-xs -mt-2">
              Printed on every generated bill and invoice.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="form-label">Bank Name</label>
                <input {...register("bankName")} className="form-input" placeholder="e.g. State Bank of India" />
              </div>
              <div>
                <label className="form-label">Account Holder Name</label>
                <input {...register("accountHolderName")} className="form-input" placeholder="Name on bank account" />
              </div>
              <div>
                <label className="form-label">Account Number</label>
                <input {...register("accountNumber")} className="form-input tabular-nums" placeholder="Bank account number" />
              </div>
              <div>
                <label className="form-label">IFSC Code</label>
                <input {...register("ifscCode")} className="form-input font-mono" placeholder="e.g. SBIN0001234" />
              </div>
              <div>
                <label className="form-label">Branch Name</label>
                <input {...register("branchName")} className="form-input" placeholder="Branch name" />
              </div>
              <div>
                <label className="form-label">UPI ID (Optional)</label>
                <input {...register("upiId")} className="form-input" placeholder="e.g. name@upi" />
              </div>
            </div>
          </section>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <section className="card p-5 space-y-3">
              <div className="flex items-center gap-2">
                <PenLine size={16} className="text-forest" />
                <h2 className="text-sm font-semibold text-ink">Authorized Signature</h2>
              </div>
              <p className="text-ink-muted text-xs">PNG recommended. Appears on printed bills.</p>
              <div className="flex items-center gap-3">
                {signatureImage ? (
                  <div className="relative w-36 h-16 rounded-lg overflow-hidden border border-line bg-white">
                    <Image src={signatureImage} alt="Signature" fill className="object-contain p-1.5" />
                    <button
                      type="button"
                      onClick={() => setValue("signatureImage", null)}
                      className="absolute top-1 right-1 w-5 h-5 rounded-full bg-danger-solid text-white flex items-center justify-center cursor-pointer"
                    >
                      <X size={11} />
                    </button>
                  </div>
                ) : (
                  <div className="w-36 h-16 rounded-lg border border-dashed border-line-strong bg-subtle/50 flex items-center justify-center text-ink-muted">
                    <PenLine size={18} />
                  </div>
                )}
                <label className="btn-secondary btn-sm cursor-pointer">
                  <Upload size={14} /> Upload
                  <input type="file" accept="image/png,image/*" className="hidden" onChange={(e) => handleImageUpload("signatureImage", e)} />
                </label>
              </div>
            </section>

            <section className="card p-5 space-y-3">
              <div className="flex items-center gap-2">
                <QrCode size={16} className="text-forest" />
                <h2 className="text-sm font-semibold text-ink">Payment QR Code</h2>
              </div>
              <p className="text-ink-muted text-xs">UPI QR code shown at the bottom of bills.</p>
              <div className="flex items-center gap-3">
                {paymentQrCode ? (
                  <div className="relative w-20 h-20 rounded-lg overflow-hidden border border-line bg-white">
                    <Image src={paymentQrCode} alt="Payment QR Code" fill className="object-contain p-1" />
                    <button
                      type="button"
                      onClick={() => setValue("paymentQrCode", null)}
                      className="absolute top-1 right-1 w-5 h-5 rounded-full bg-danger-solid text-white flex items-center justify-center cursor-pointer"
                    >
                      <X size={11} />
                    </button>
                  </div>
                ) : (
                  <div className="w-20 h-20 rounded-lg border border-dashed border-line-strong bg-subtle/50 flex items-center justify-center text-ink-muted">
                    <QrCode size={20} />
                  </div>
                )}
                <label className="btn-secondary btn-sm cursor-pointer">
                  <Upload size={14} /> Upload QR
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => handleImageUpload("paymentQrCode", e)} />
                </label>
              </div>
            </section>
          </div>

          <section className="card p-5 space-y-4">
            <div className="flex items-center gap-2">
              <FileText size={16} className="text-forest" />
              <h2 className="text-sm font-semibold text-ink">Payment Instructions, Footer &amp; Terms</h2>
            </div>
            <div>
              <label className="form-label">Payment Instructions</label>
              <textarea
                {...register("paymentInstructions")}
                className="form-textarea"
                placeholder="e.g. Scan QR code or use bank details to pay."
                rows={2}
              />
            </div>
            <div>
              <label className="form-label">Footer Text</label>
              <input {...register("footerText")} className="form-input" placeholder="Text displayed at the bottom of quotations" />
            </div>
            <div>
              <label className="form-label">Terms &amp; Conditions</label>
              <textarea {...register("terms")} className="form-textarea" placeholder="Default terms for quotations" rows={5} />
            </div>
          </section>

          <div className="flex justify-end">
            <button type="submit" className="btn-primary" disabled={saving}>
              <Save size={15} />
              {saving ? "Saving..." : "Save Settings"}
            </button>
          </div>
        </form>
      ) : activeSection === "modules" && isAdmin ? (
        <ModulesTab
          key={`${appConfig.cateringEnabled}-${appConfig.farmhouseEnabled}-${appConfig.maxCateringEventsPerDay}-${appConfig.enabledModules.join(",")}`}
        />
      ) : activeSection === "users" && isAdmin ? (
        <UsersTab />
      ) : activeSection === "backup" && isAdmin ? (
        <BackupRestore />
      ) : (
        <form onSubmit={handleChangePassword} className="card p-5 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck size={16} className="text-forest" />
            <h2 className="text-sm font-semibold text-ink">Update Login Credentials</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="form-label">New Username (Optional)</label>
              <input
                type="text"
                className="form-input"
                placeholder="Keep existing"
                value={secUsername}
                onChange={(e) => setSecUsername(e.target.value)}
              />
            </div>
            <div>
              <label className="form-label">Current Password *</label>
              <input
                type="password"
                className="form-input"
                placeholder="Current password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="form-label">New Password *</label>
              <input
                type="password"
                className="form-input"
                placeholder="Min 4 characters"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button type="submit" className="btn-primary btn-sm" disabled={savingPassword}>
              <KeyRound size={14} />
              {savingPassword ? "Updating..." : "Update Password"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
