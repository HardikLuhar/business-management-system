"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Save, Upload, Building2, Phone, FileText, X, Landmark, PenLine, QrCode, ShieldCheck, KeyRound, Languages } from "lucide-react";
import { useToast } from "@/components/Toast";
import { GujaratiTextInput } from "@/components/GujaratiTextInput";
import { useGujaratiTyping } from "@/components/GujaratiTypingContext";
import Image from "next/image";
import BackupRestore from "@/components/BackupRestore";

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
  gujaratiTyping: boolean;
}

export default function SettingsPage() {
  const { register, handleSubmit, reset, setValue, watch, getValues } = useForm<SettingsForm>();
  const { showToast } = useToast();
  const { setGujaratiTypingEnabled } = useGujaratiTyping();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [secUsername, setSecUsername] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const logo = watch("logo");
  const signatureImage = watch("signatureImage");
  const paymentQrCode = watch("paymentQrCode");
  const gujaratiTyping = watch("gujaratiTyping");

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
          gujaratiTyping: Boolean(data.gujaratiTyping),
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
        setGujaratiTypingEnabled(Boolean(data.gujaratiTyping));
        showToast("Settings saved successfully!");
      } else {
        showToast("Failed to save settings", "error");
      }
    } catch {
      showToast("Failed to save settings", "error");
    }
    setSaving(false);
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setValue("logo", reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleSignatureUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setValue("signatureImage", reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleQrCodeUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setValue("paymentQrCode", reader.result as string);
    };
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
        showToast("Admin login credentials updated!");
        setCurrentPassword("");
        setNewPassword("");
        setSecUsername("");
      }
    } catch {
      showToast("Failed to update credentials", "error");
    }
    setSavingPassword(false);
  };

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center h-full">
        <div className="text-surface-200">Loading settings...</div>
      </div>
    );
  }

  return (
    <div className="p-8 max-w-4xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-2 h-8 rounded-full bg-gradient-to-b from-purple-400 to-purple-600" />
          <h1 className="text-2xl font-bold text-white">Company Settings</h1>
        </div>
        <p className="text-surface-200 ml-5 text-sm">
          Configure your company information for quotations and bills
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {/* Company Info Card */}
        <div className="glass-card p-6">
          <div className="flex items-center gap-2 mb-5">
            <Building2 size={18} className="text-brand-400" />
            <h2 className="text-base font-semibold text-white">Company Information</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="md:col-span-2">
              <label className="form-label">Company Name</label>
              <GujaratiTextInput
                value={watch("companyName") || ""}
                onValueChange={(val) => setValue("companyName", val, { shouldDirty: true })}
                className="form-input"
                placeholder="Enter company name"
              />
            </div>

            {/* Logo Upload */}
            <div className="md:col-span-2">
              <label className="form-label">Company Logo</label>
              <div className="flex items-center gap-4">
                {logo ? (
                  <div className="relative w-20 h-20 rounded-xl overflow-hidden border border-surface-400">
                    <Image src={logo} alt="Logo" fill className="object-contain" />
                    <button
                      type="button"
                      onClick={() => setValue("logo", null)}
                      className="absolute top-1 right-1 w-5 h-5 rounded-full bg-red-500/80 flex items-center justify-center"
                    >
                      <X size={12} className="text-white" />
                    </button>
                  </div>
                ) : (
                  <div className="w-20 h-20 rounded-xl border-2 border-dashed border-surface-400 flex items-center justify-center">
                    <Upload size={20} className="text-surface-300" />
                  </div>
                )}
                <label className="btn-secondary cursor-pointer">
                  <Upload size={16} />
                  Upload Logo
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleLogoUpload}
                  />
                </label>
              </div>
            </div>

            <div className="md:col-span-2">
              <label className="form-label">Address</label>
              <GujaratiTextInput
                as="textarea"
                value={watch("address") || ""}
                onValueChange={(val) => setValue("address", val, { shouldDirty: true })}
                className="form-textarea"
                placeholder="Enter company address"
                rows={2}
              />
            </div>
          </div>
        </div>

        {/* Contact Card */}
        <div className="glass-card p-6">
          <div className="flex items-center gap-2 mb-5">
            <Phone size={18} className="text-brand-400" />
            <h2 className="text-base font-semibold text-white">Contact Details</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="form-label">Contact Number 1</label>
              <input
                {...register("contact1")}
                className="form-input"
                placeholder="Primary contact"
              />
            </div>
            <div>
              <label className="form-label">Contact Number 2</label>
              <input
                {...register("contact2")}
                className="form-input"
                placeholder="Secondary contact"
              />
            </div>
            <div>
              <label className="form-label">GST Number (Optional)</label>
              <input
                {...register("gst")}
                className="form-input"
                placeholder="GST Number"
              />
            </div>
          </div>
        </div>

        {/* Bank Details Card */}
        <div className="glass-card p-6">
          <div className="flex items-center gap-2 mb-5">
            <Landmark size={18} className="text-brand-400" />
            <h2 className="text-base font-semibold text-white">Bank / Payment Details</h2>
          </div>
          <p className="text-surface-200 text-xs mb-4">
            These details will appear on every generated bill/invoice.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="form-label">Bank Name</label>
              <input
                {...register("bankName")}
                className="form-input"
                placeholder="e.g. State Bank of India"
              />
            </div>
            <div>
              <label className="form-label">Account Holder Name</label>
              <input
                {...register("accountHolderName")}
                className="form-input"
                placeholder="Name on bank account"
              />
            </div>
            <div>
              <label className="form-label">Account Number</label>
              <input
                {...register("accountNumber")}
                className="form-input"
                placeholder="Bank account number"
              />
            </div>
            <div>
              <label className="form-label">IFSC Code</label>
              <input
                {...register("ifscCode")}
                className="form-input"
                placeholder="e.g. SBIN0001234"
              />
            </div>
            <div>
              <label className="form-label">Branch Name</label>
              <input
                {...register("branchName")}
                className="form-input"
                placeholder="Branch name"
              />
            </div>
            <div>
              <label className="form-label">UPI ID (Optional)</label>
              <input
                {...register("upiId")}
                className="form-input"
                placeholder="e.g. name@upi"
              />
            </div>
          </div>
        </div>

        {/* Signature Card */}
        <div className="glass-card p-6">
          <div className="flex items-center gap-2 mb-5">
            <PenLine size={18} className="text-brand-400" />
            <h2 className="text-base font-semibold text-white">Authorized Signature</h2>
          </div>
          <p className="text-surface-200 text-xs mb-4">
            Upload a signature image (PNG recommended). This will appear on bills.
          </p>

          <div className="flex items-center gap-4">
            {signatureImage ? (
              <div className="relative w-40 h-20 rounded-xl overflow-hidden border border-surface-400 bg-white flex items-center justify-center">
                <Image src={signatureImage} alt="Signature" fill className="object-contain p-2" />
                <button
                  type="button"
                  onClick={() => setValue("signatureImage", null)}
                  className="absolute top-1 right-1 w-5 h-5 rounded-full bg-red-500/80 flex items-center justify-center"
                >
                  <X size={12} className="text-white" />
                </button>
              </div>
            ) : (
              <div className="w-40 h-20 rounded-xl border-2 border-dashed border-surface-400 flex items-center justify-center">
                <PenLine size={20} className="text-surface-300" />
              </div>
            )}
            <label className="btn-secondary cursor-pointer">
              <Upload size={16} />
              Upload Signature
              <input
                type="file"
                accept="image/png,image/*"
                className="hidden"
                onChange={handleSignatureUpload}
              />
            </label>
          </div>
        </div>

        {/* Payment QR Code & Instructions Card */}
        <div className="glass-card p-6">
          <div className="flex items-center gap-2 mb-5">
            <QrCode size={18} className="text-brand-400" />
            <h2 className="text-base font-semibold text-white">Payment QR Code & Instructions</h2>
          </div>
          <p className="text-surface-200 text-xs mb-4">
            Upload your payment QR Code (Google Pay, PhonePe, Paytm, etc.) and write payment terms to show at the bottom of bills.
          </p>

          <div className="space-y-5">
            <div className="flex items-center gap-4">
              {paymentQrCode ? (
                <div className="relative w-32 h-32 rounded-xl overflow-hidden border border-surface-400 bg-white flex items-center justify-center">
                  <Image src={paymentQrCode} alt="Payment QR Code" fill className="object-contain p-2" />
                  <button
                    type="button"
                    onClick={() => setValue("paymentQrCode", null)}
                    className="absolute top-1 right-1 w-5 h-5 rounded-full bg-red-500/80 flex items-center justify-center"
                  >
                    <X size={12} className="text-white" />
                  </button>
                </div>
              ) : (
                <div className="w-32 h-32 rounded-xl border-2 border-dashed border-surface-400 flex items-center justify-center">
                  <QrCode size={24} className="text-surface-300" />
                </div>
              )}
              <label className="btn-secondary cursor-pointer">
                <Upload size={16} />
                Upload QR Code
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleQrCodeUpload}
                />
              </label>
            </div>

            <div>
              <label className="form-label">Payment Instructions</label>
              <GujaratiTextInput
                as="textarea"
                value={watch("paymentInstructions") || ""}
                onValueChange={(val) => setValue("paymentInstructions", val, { shouldDirty: true })}
                className="form-textarea"
                placeholder="e.g. Please scan the QR code or use bank details to make payment. Send screenshot once paid."
                rows={3}
              />
            </div>
          </div>
        </div>

        {/* Footer & Terms Card */}
        <div className="glass-card p-6">
          <div className="flex items-center gap-2 mb-5">
            <FileText size={18} className="text-brand-400" />
            <h2 className="text-base font-semibold text-white">Footer & Terms</h2>
          </div>

          <div className="space-y-5">
            <div>
              <label className="form-label">Footer Text</label>
              <GujaratiTextInput
                value={watch("footerText") || ""}
                onValueChange={(val) => setValue("footerText", val, { shouldDirty: true })}
                className="form-input"
                placeholder="Text displayed at the bottom of quotations"
              />
            </div>
            <div>
              <label className="form-label">Terms & Conditions</label>
              <GujaratiTextInput
                as="textarea"
                value={watch("terms") || ""}
                onValueChange={(val) => setValue("terms", val, { shouldDirty: true })}
                className="form-textarea"
                placeholder="Default terms and conditions for quotations"
                rows={6}
              />
            </div>
          </div>
        </div>

        {/* Typing Preferences Card */}
        <div className="glass-card p-6">
          <div className="flex items-center gap-2 mb-4">
            <Languages size={18} className="text-brand-400" />
            <h2 className="text-base font-semibold text-white">Typing Preferences</h2>
          </div>

          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-white">English to Gujarati typing</p>
              <p className="text-xs text-surface-200 mt-1">
                Show phonetic Gujarati suggestions below quotation free-text fields (e.g. typing &quot;kem cho&quot; suggests &quot;કેમ છો&quot;). Normal typing always works when off or offline.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={Boolean(gujaratiTyping)}
              aria-label="English to Gujarati typing"
              onClick={async () => {
                const next = !gujaratiTyping;
                setValue("gujaratiTyping", next, { shouldDirty: true });
                setGujaratiTypingEnabled(next);
                try {
                  const res = await fetch("/api/settings", {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ ...getValues(), gujaratiTyping: next }),
                  });
                  if (res.ok) {
                    showToast(
                      next
                        ? "English to Gujarati typing turned ON"
                        : "English to Gujarati typing turned OFF"
                    );
                  }
                } catch {
                  // Form Save button can still persist later if offline
                }
              }}
              className={`w-12 h-6 rounded-full transition-all relative shrink-0 ${
                gujaratiTyping ? "bg-brand-500" : "bg-surface-500"
              }`}
            >
              <div
                className={`w-5 h-5 rounded-full bg-white absolute top-0.5 transition-all ${
                  gujaratiTyping ? "left-6" : "left-0.5"
                }`}
              />
            </button>
          </div>
        </div>

        {/* Save Button */}
        <div className="flex justify-end">
          <button type="submit" className="btn-primary" disabled={saving}>
            <Save size={16} />
            {saving ? "Saving..." : "Save Settings"}
          </button>
        </div>
      </form>

      {/* ─── Backup & Restore Section ─────────────────────────────────── */}
      <div className="mt-10 pt-8" style={{ borderTop: "1px solid rgba(82,82,107,0.2)" }}>
        <div className="flex items-center gap-3 mb-6">
          <div className="w-2 h-8 rounded-full bg-gradient-to-b from-emerald-400 to-emerald-600" />
          <h1 className="text-2xl font-bold text-white">Backup & Restore</h1>
        </div>
        <p className="text-surface-200 ml-5 text-sm mb-6">
          Automatically back up your data and restore it anytime. Never lose business data.
        </p>
        <BackupRestore />
      </div>

      {/* ─── Account Security Section ─────────────────────────────────── */}
      <div className="mt-10 pt-8" style={{ borderTop: "1px solid rgba(82,82,107,0.2)" }}>
        <div className="flex items-center gap-3 mb-6">
          <div className="w-2 h-8 rounded-full bg-gradient-to-b from-amber-400 to-amber-600" />
          <h1 className="text-2xl font-bold text-white">Account Security</h1>
        </div>
        <form onSubmit={handleChangePassword} className="glass-card p-6 space-y-4">
          <div className="flex items-center gap-2 mb-2">
            <ShieldCheck size={18} className="text-brand-400" />
            <h2 className="text-base font-semibold text-white">Update Admin Login</h2>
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
            <button type="submit" className="btn-secondary" disabled={savingPassword}>
              <KeyRound size={16} />
              {savingPassword ? "Updating..." : "Update Password"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
