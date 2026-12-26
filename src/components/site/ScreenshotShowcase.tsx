"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, Maximize2, X } from "lucide-react";
import { APP_SCREENSHOTS } from "@/lib/landingConfig";

export function ScreenshotShowcase() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const current = APP_SCREENSHOTS[activeIndex];

  const prev = () =>
    setActiveIndex((i) => (i - 1 + APP_SCREENSHOTS.length) % APP_SCREENSHOTS.length);
  const next = () => setActiveIndex((i) => (i + 1) % APP_SCREENSHOTS.length);

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxOpen(false);
      if (e.key === "ArrowLeft")
        setActiveIndex((i) => (i - 1 + APP_SCREENSHOTS.length) % APP_SCREENSHOTS.length);
      if (e.key === "ArrowRight")
        setActiveIndex((i) => (i + 1) % APP_SCREENSHOTS.length);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [lightboxOpen]);

  return (
    <div className="space-y-6">
      {/* Selector Pills */}
      <div
        role="tablist"
        aria-label="Application screens"
        className="flex flex-wrap items-center justify-center gap-2"
      >
        {APP_SCREENSHOTS.map((shot, idx) => {
          const isActive = idx === activeIndex;
          return (
            <button
              key={shot.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveIndex(idx)}
              className={`px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-medium transition-colors cursor-pointer border ${
                isActive
                  ? "bg-forest text-white border-forest"
                  : "bg-card text-ink-secondary border-line hover:border-line-strong hover:text-ink"
              }`}
            >
              {shot.label}
            </button>
          );
        })}
      </div>

      {/* Desktop Window Mockup */}
      <div className="rounded-2xl border border-line bg-card shadow-[0_18px_45px_rgba(24,36,30,0.08)] overflow-hidden">
        {/* Window Chrome Bar */}
        <div className="h-10 px-4 border-b border-line bg-sidebar flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span className="w-2.5 h-2.5 rounded-full bg-[#d4d9cf]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#d4d9cf]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#d4d9cf]" />
          </div>
          <div className="text-xs font-medium text-ink-muted truncate">
            CATNESS — {current.title}
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={prev}
              className="btn-icon !p-1"
              aria-label="Previous screenshot"
            >
              <ChevronLeft size={15} />
            </button>
            <button
              type="button"
              onClick={next}
              className="btn-icon !p-1"
              aria-label="Next screenshot"
            >
              <ChevronRight size={15} />
            </button>
            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              className="btn-icon !p-1"
              aria-label="Expand screenshot"
            >
              <Maximize2 size={14} />
            </button>
          </div>
        </div>

        {/* Screenshot Image */}
        <button
          type="button"
          onClick={() => setLightboxOpen(true)}
          className="block w-full text-left cursor-zoom-in bg-app"
          aria-label={`View larger preview of ${current.title}`}
        >
          <div className="relative aspect-[16/10] w-full">
            <Image
              src={current.src}
              alt={current.alt}
              fill
              sizes="(max-width: 1024px) 100vw, 1080px"
              className="object-cover object-top"
            />
          </div>
        </button>

        {/* Caption Bar */}
        <div className="px-5 sm:px-6 py-4 border-t border-line bg-card flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-ink">{current.title}</h3>
            <p className="text-xs sm:text-sm text-ink-muted mt-0.5 leading-5">
              {current.description}
            </p>
          </div>
          <span className="text-xs text-ink-muted tabular-nums shrink-0">
            {activeIndex + 1} / {APP_SCREENSHOTS.length}
          </span>
        </div>
      </div>

      {/* Honest demo data note */}
      <p className="text-center text-xs text-ink-muted">
        Actual CATNESS application screens captured with sample demonstration data.
      </p>

      {/* Lightbox Modal */}
      {lightboxOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#18241e]/80 flex items-center justify-center p-4 sm:p-6 animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-label={current.title}
          onClick={() => setLightboxOpen(false)}
        >
          <div
            className="relative w-full max-w-6xl bg-card rounded-2xl border border-line overflow-hidden shadow-[0_24px_60px_rgba(0,0,0,0.28)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-line bg-sidebar flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-semibold text-ink truncate">
                  {current.title}
                </div>
                <div className="text-xs text-ink-muted truncate">
                  Sample demonstration data
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={prev}
                  className="btn-icon"
                  aria-label="Previous screenshot"
                >
                  <ChevronLeft size={18} />
                </button>
                <button
                  type="button"
                  onClick={next}
                  className="btn-icon"
                  aria-label="Next screenshot"
                >
                  <ChevronRight size={18} />
                </button>
                <button
                  type="button"
                  onClick={() => setLightboxOpen(false)}
                  className="btn-icon"
                  aria-label="Close preview"
                >
                  <X size={18} />
                </button>
              </div>
            </div>
            <div className="relative w-full aspect-[16/10] bg-app">
              <Image
                src={current.src}
                alt={current.alt}
                fill
                sizes="100vw"
                className="object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
