"use client";

import { useState } from "react";
import { Download, HardDrive, Info, Monitor, ShieldCheck, X } from "lucide-react";
import { DOWNLOAD_CONFIG } from "@/lib/landingConfig";
import { ClocheLogo } from "./ClocheLogo";

export function DownloadSection() {
  const [noticeOpen, setNoticeOpen] = useState(false);
  const hasInstaller = Boolean(DOWNLOAD_CONFIG.downloadUrl);

  return (
    <section
      id="download"
      className="py-20 sm:py-24 px-5 sm:px-6 lg:px-8 scroll-mt-16"
    >
      <div className="max-w-5xl mx-auto">
        <div className="rounded-2xl border border-line bg-card shadow-[0_12px_36px_rgba(24,36,30,0.06)] overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-12">
            {/* Left: Primary CTA */}
            <div className="lg:col-span-7 p-8 sm:p-10 lg:p-12 flex flex-col justify-between gap-8">
              <div className="space-y-5">
                <div className="flex items-center gap-3.5">
                  <div className="w-14 h-14 rounded-2xl bg-white border border-line flex items-center justify-center shrink-0 shadow-[0_6px_18px_rgba(24,36,30,0.08)] p-1.5">
                    <ClocheLogo size={42} />
                  </div>
                  <div>
                    <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
                      Download {DOWNLOAD_CONFIG.appName}
                    </h2>
                    <p className="text-sm text-ink-muted mt-0.5">
                      Offline-first desktop software for Catering &amp; Farmhouse businesses
                    </p>
                  </div>
                </div>

                <p className="text-sm sm:text-base text-ink-secondary leading-relaxed max-w-xl">
                  Keep your quotations, events, bills, cash book, employee records, and
                  backups stored directly on your own computer with optional Google Drive
                  backup sync.
                </p>
              </div>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-3">
                  {hasInstaller ? (
                    <a
                      href={DOWNLOAD_CONFIG.downloadUrl!}
                      download={DOWNLOAD_CONFIG.installerFilename}
                      className="btn-primary !px-6 !py-3 text-sm sm:text-base"
                    >
                      <Download size={17} />
                      Download for Windows
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setNoticeOpen(true)}
                      className="btn-primary !px-6 !py-3 text-sm sm:text-base"
                    >
                      <Download size={17} />
                      Download for Windows
                    </button>
                  )}

                  <a href="#screenshots" className="btn-secondary !px-5 !py-3 text-sm">
                    View Screenshots
                  </a>
                </div>

                <p className="text-xs text-ink-muted leading-5">
                  If Windows SmartScreen shows a prompt for this unsigned installer, click{" "}
                  <strong className="text-ink-secondary">More info</strong> →{" "}
                  <strong className="text-ink-secondary">Run anyway</strong>.
                </p>
              </div>

              {!hasInstaller && (
                <div className="rounded-lg border border-warning-border bg-warning-bg px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-warning-fg leading-5">
                  <Info size={15} className="shrink-0 mt-0.5" />
                  <span>
                    Windows installer link is not yet configured. Set{" "}
                    <code className="font-mono text-[11px] bg-white/70 px-1 py-0.5 rounded border border-warning-border">
                      downloadUrl
                    </code>{" "}
                    in{" "}
                    <code className="font-mono text-[11px] bg-white/70 px-1 py-0.5 rounded border border-warning-border">
                      src/lib/landingConfig.ts
                    </code>
                    .
                  </span>
                </div>
              )}
            </div>

            {/* Right: Verified Specs Panel */}
            <div className="lg:col-span-5 border-t lg:border-t-0 lg:border-l border-line bg-sidebar p-8 sm:p-10 flex flex-col justify-center gap-6">
              <h3 className="text-sm font-semibold text-ink">Release Information</h3>

              <dl className="space-y-4 text-sm">
                <div className="flex items-start justify-between gap-4 pb-3 border-b border-line">
                  <dt className="text-ink-muted">Version</dt>
                  <dd className="font-medium text-ink font-mono tabular-nums">
                    v{DOWNLOAD_CONFIG.version}
                  </dd>
                </div>

                <div className="flex items-start justify-between gap-4 pb-3 border-b border-line">
                  <dt className="text-ink-muted">File size</dt>
                  <dd className="font-medium text-ink tabular-nums">
                    {DOWNLOAD_CONFIG.fileSize || "Pending release"}
                  </dd>
                </div>

                <div className="flex items-start justify-between gap-4 pb-3 border-b border-line">
                  <dt className="text-ink-muted flex items-center gap-1.5">
                    <Monitor size={14} className="shrink-0" />
                    Platform
                  </dt>
                  <dd className="font-medium text-ink text-right max-w-[200px]">
                    {DOWNLOAD_CONFIG.supportedOs}
                  </dd>
                </div>

                <div className="flex items-start justify-between gap-4">
                  <dt className="text-ink-muted flex items-center gap-1.5">
                    <HardDrive size={14} className="shrink-0" />
                    Data storage
                  </dt>
                  <dd className="font-medium text-ink text-right">
                    Local SQLite on your PC
                  </dd>
                </div>
              </dl>

              <div className="rounded-lg bg-forest-soft/65 border border-[#cbd8ce] px-3.5 py-2.5 flex items-center gap-2 text-xs text-forest">
                <ShieldCheck size={15} className="shrink-0" />
                <span>Works offline with built-in local backup and restore.</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {noticeOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#18241e]/60 flex items-center justify-center p-4 animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-label="Windows installer not yet published"
          onClick={() => setNoticeOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-line bg-card p-6 shadow-[0_20px_50px_rgba(24,36,30,0.2)] space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-base font-semibold text-ink">
                Windows installer not yet published
              </h3>
              <button
                type="button"
                onClick={() => setNoticeOpen(false)}
                className="btn-icon -mt-1 -mr-1"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>
            <p className="text-sm text-ink-secondary leading-6">
              Set <code className="font-mono text-xs bg-subtle px-1 py-0.5 rounded">downloadUrl</code>{" "}
              in <code className="font-mono text-xs bg-subtle px-1 py-0.5 rounded">src/lib/landingConfig.ts</code>{" "}
              after uploading <code className="font-mono text-xs bg-subtle px-1 py-0.5 rounded">{DOWNLOAD_CONFIG.installerFilename}</code>{" "}
              to GitHub Releases.
            </p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setNoticeOpen(false)}
                className="btn-primary btn-sm"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
