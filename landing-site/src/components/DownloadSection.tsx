"use client";

import { useState } from "react";
import {
  Check,
  Copy,
  HardDrive,
  IndianRupee,
  Mail,
  MessageCircle,
  Monitor,
  QrCode,
  ShieldCheck,
} from "lucide-react";
import { DOWNLOAD_CONFIG, PAYMENT_CONFIG } from "@/lib/landingConfig";
import { ClocheLogo } from "./ClocheLogo";

export function DownloadSection() {
  const [copied, setCopied] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const hasQr = Boolean(PAYMENT_CONFIG.qrImagePath) && !imgFailed;
  const whatsappUrl = PAYMENT_CONFIG.whatsappNumber
    ? `https://wa.me/${PAYMENT_CONFIG.whatsappNumber.replace(/\D/g, "")}?text=${encodeURIComponent(
        `Hi, I have paid ${PAYMENT_CONFIG.priceFormatted} via UPI for CATNESS Desktop v${DOWNLOAD_CONFIG.version}. Here is my payment screenshot:`
      )}`
    : null;
  const mailtoUrl = PAYMENT_CONFIG.contactEmail
    ? `mailto:${PAYMENT_CONFIG.contactEmail}?subject=${encodeURIComponent(
        `CATNESS v${DOWNLOAD_CONFIG.version} Payment Proof (${PAYMENT_CONFIG.priceFormatted})`
      )}&body=${encodeURIComponent(
        `Hi,\n\nI have paid ${PAYMENT_CONFIG.priceFormatted} via UPI for CATNESS Desktop v${DOWNLOAD_CONFIG.version}.\nPlease attach your payment screenshot or enter your UTR/reference number below.\n\nUTR / Reference Number: `
      )}`
    : null;

  const copyUpiId = async () => {
    if (!PAYMENT_CONFIG.upiId) return;
    try {
      await navigator.clipboard.writeText(PAYMENT_CONFIG.upiId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard may be blocked in non-HTTPS contexts */
    }
  };

  return (
    <section
      id="download"
      className="py-20 sm:py-24 px-5 sm:px-6 lg:px-8 scroll-mt-16"
    >
      <div className="max-w-5xl mx-auto">
        <div className="rounded-2xl border border-line bg-card shadow-[0_12px_36px_rgba(24,36,30,0.06)] overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-12">
            {/* Left: Pricing & Instructions */}
            <div className="lg:col-span-7 p-8 sm:p-10 lg:p-12 flex flex-col justify-between gap-7">
              <div className="space-y-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-14 h-14 rounded-2xl bg-white border border-line flex items-center justify-center shrink-0 shadow-[0_6px_18px_rgba(24,36,30,0.08)] p-1.5">
                    <ClocheLogo size={42} />
                  </div>
                  <div>
                    <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
                      Buy {DOWNLOAD_CONFIG.appName} — {PAYMENT_CONFIG.priceFormatted}
                    </h2>
                    <p className="text-sm text-ink-muted mt-0.5">
                      One-time payment via UPI QR · Windows desktop software
                    </p>
                  </div>
                </div>

                <p className="text-sm sm:text-base text-ink-secondary leading-relaxed max-w-xl">
                  Pay once using any UPI app (Google Pay, PhonePe, Paytm, BHIM) and share
                  your payment screenshot to receive the {DOWNLOAD_CONFIG.appName} Windows
                  installer.
                </p>
              </div>

              {/* 3 Simple Steps */}
              <ol className="space-y-3 text-sm text-ink-secondary">
                <li className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-forest-soft text-forest text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                    1
                  </span>
                  <span>
                    Scan the QR code and pay{" "}
                    <strong className="text-ink font-semibold">
                      {PAYMENT_CONFIG.priceFormatted}
                    </strong>{" "}
                    via any UPI app.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-forest-soft text-forest text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </span>
                  <span>
                    Take a screenshot or note the{" "}
                    <strong className="text-ink font-semibold">
                      UTR / Reference Number
                    </strong>
                    .
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-forest-soft text-forest text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                    3
                  </span>
                  <span>
                    Send your payment confirmation to receive your{" "}
                    <strong className="text-ink font-semibold">
                      {DOWNLOAD_CONFIG.installerFilename}
                    </strong>{" "}
                    download link.
                  </span>
                </li>
              </ol>

              {/* Contact / Send Proof Actions (shown only when configured) */}
              {(whatsappUrl || mailtoUrl) && (
                <div className="flex flex-wrap items-center gap-3">
                  {whatsappUrl && (
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-primary !px-5 !py-2.5 text-sm"
                    >
                      <MessageCircle size={16} />
                      Send Screenshot on WhatsApp
                    </a>
                  )}
                  {mailtoUrl && (
                    <a
                      href={mailtoUrl}
                      className="btn-secondary !px-5 !py-2.5 text-sm"
                    >
                      <Mail size={16} />
                      Email Payment Proof
                    </a>
                  )}
                </div>
              )}

              {/* Release Specs Row */}
              <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-5 border-t border-line text-xs">
                <div>
                  <dt className="text-ink-muted flex items-center gap-1">
                    <IndianRupee size={12} />
                    Price
                  </dt>
                  <dd className="font-semibold text-forest mt-1 tabular-nums">
                    {PAYMENT_CONFIG.priceFormatted}
                  </dd>
                </div>
                <div>
                  <dt className="text-ink-muted">Version</dt>
                  <dd className="font-medium text-ink font-mono mt-1 tabular-nums">
                    v{DOWNLOAD_CONFIG.version}
                  </dd>
                </div>
                <div>
                  <dt className="text-ink-muted flex items-center gap-1">
                    <Monitor size={12} />
                    Platform
                  </dt>
                  <dd className="font-medium text-ink mt-1">Windows 10/11</dd>
                </div>
                <div>
                  <dt className="text-ink-muted flex items-center gap-1">
                    <HardDrive size={12} />
                    Size
                  </dt>
                  <dd className="font-medium text-ink mt-1 tabular-nums">
                    {DOWNLOAD_CONFIG.fileSize}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Right: QR Code Panel */}
            <div className="lg:col-span-5 border-t lg:border-t-0 lg:border-l border-line bg-sidebar p-8 sm:p-10 flex flex-col items-center justify-center gap-5 text-center">
              <div className="text-sm font-semibold text-ink">Scan &amp; Pay with UPI</div>

              {hasQr ? (
                <div className="rounded-2xl bg-white p-3.5 border border-line shadow-[0_6px_20px_rgba(24,36,30,0.06)]">
                  {/* Using <img> so user-supplied QR images of any aspect ratio render crisply without layout cropping */}
                  <img
                    src={PAYMENT_CONFIG.qrImagePath!}
                    alt={`UPI QR code to pay ${PAYMENT_CONFIG.priceFormatted} for ${DOWNLOAD_CONFIG.appName}`}
                    onError={() => setImgFailed(true)}
                    className="w-52 h-52 object-contain"
                  />
                </div>
              ) : (
                <div className="w-56 h-56 rounded-2xl bg-white border border-dashed border-line-strong flex flex-col items-center justify-center gap-2.5 p-5 text-center">
                  <div className="w-11 h-11 rounded-xl bg-forest-soft text-forest flex items-center justify-center">
                    <QrCode size={22} />
                  </div>
                  <p className="text-xs font-semibold text-ink">
                    Add your UPI QR image
                  </p>
                  <p className="text-[11px] text-ink-muted leading-4">
                    Save it as{" "}
                    <code className="font-mono bg-subtle px-1 py-0.5 rounded">
                      public/images/payment-qr.png
                    </code>{" "}
                    and set <code className="font-mono bg-subtle px-1 py-0.5 rounded">qrImagePath</code>{" "}
                    in <code className="font-mono bg-subtle px-1 py-0.5 rounded">landingConfig.ts</code>.
                  </p>
                </div>
              )}

              <div className="space-y-1.5">
                <div className="text-lg font-semibold text-forest tabular-nums">
                  {PAYMENT_CONFIG.priceFormatted}
                </div>
                {PAYMENT_CONFIG.payeeName && (
                  <div className="text-xs text-ink-secondary">
                    Payee: {PAYMENT_CONFIG.payeeName}
                  </div>
                )}
                {PAYMENT_CONFIG.upiId && (
                  <button
                    type="button"
                    onClick={copyUpiId}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-white px-3 py-1.5 text-xs font-mono text-ink hover:bg-subtle transition-colors cursor-pointer"
                  >
                    <span>{PAYMENT_CONFIG.upiId}</span>
                    {copied ? (
                      <Check size={13} className="text-forest" />
                    ) : (
                      <Copy size={13} className="text-ink-muted" />
                    )}
                  </button>
                )}
              </div>

              <div className="w-full rounded-lg bg-forest-soft/65 border border-[#cbd8ce] px-3.5 py-2.5 flex items-center justify-center gap-2 text-xs text-forest">
                <ShieldCheck size={15} className="shrink-0" />
                <span>Offline-first · Data stays on your PC</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
