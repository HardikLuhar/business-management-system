"use client";

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Home,
  UtensilsCrossed,
  Layers,
  Check,
} from "lucide-react";
import { useAppConfig } from "@/components/AppConfigContext";
import { useToast } from "@/components/Toast";
import { Button, Input, AlertBanner } from "@/components/ui";

type BusinessChoice = "catering" | "farmhouse" | "both";

const COMMON = [
  { key: "customers", label: "Customers" },
  { key: "cashbook", label: "Cash Book" },
  { key: "employees", label: "Employees" },
  { key: "calendar", label: "Calendar" },
  { key: "reports", label: "Reports" },
  { key: "settings", label: "Settings (always on)", locked: true },
];

const CATERING = [
  { key: "catering_quotations", label: "Quotations" },
  { key: "catering_bills", label: "Bills" },
  { key: "catering_menu", label: "Menu (food items, categories, templates)" },
  { key: "catering_events", label: "Catering Events" },
];

const FARMHOUSE = [
  { key: "farmhouse_quotations", label: "Quotations" },
  { key: "farmhouse_bills", label: "Bills" },
  { key: "farmhouse_events", label: "Farmhouse Events" },
  { key: "farmhouse_properties", label: "Properties" },
  { key: "farmhouse_facilities", label: "Facilities" },
  { key: "farmhouse_availability", label: "Availability" },
  { key: "farmhouse_checkinout", label: "Check-in / Check-out" },
  { key: "farmhouse_deposits", label: "Security Deposits" },
];

const STEPS = [
  { id: 1 as const, label: "Business Type" },
  { id: 2 as const, label: "Select Modules" },
  { id: 3 as const, label: "Review & Save" },
];

export default function SetupWizardPage() {
  const router = useRouter();
  const { refreshConfig } = useAppConfig();
  const { showToast } = useToast();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [businessType, setBusinessType] = useState<BusinessChoice>("catering");
  const [selected, setSelected] = useState<Set<string>>(
    new Set([...COMMON.map((m) => m.key), ...CATERING.map((m) => m.key)])
  );
  const [maxEvents, setMaxEvents] = useState(3);
  const [saving, setSaving] = useState(false);

  const cateringEnabled = businessType === "catering" || businessType === "both";
  const farmhouseEnabled = businessType === "farmhouse" || businessType === "both";

  const pickBusinessType = (choice: BusinessChoice) => {
    setBusinessType(choice);
    const next = new Set(COMMON.map((m) => m.key));
    if (choice === "catering" || choice === "both") {
      CATERING.forEach((m) => next.add(m.key));
    }
    if (choice === "farmhouse" || choice === "both") {
      FARMHOUSE.forEach((m) => next.add(m.key));
    }
    setSelected(next);
  };

  const toggleModule = (key: string, locked?: boolean) => {
    if (locked) return;
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const saveSetup = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/app-config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cateringEnabled,
          farmhouseEnabled,
          enabledModules: Array.from(selected),
          maxCateringEventsPerDay: maxEvents,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || "Failed to save setup", "error");
        setSaving(false);
        return;
      }
      await refreshConfig();
      showToast("Setup saved. Welcome to CatNess.");
      router.replace("/");
      router.refresh();
    } catch {
      showToast("Failed to save setup", "error");
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-5 bg-app">
      <div className="card w-full max-w-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 sm:px-8 pt-7 pb-5 border-b border-line bg-sidebar/50">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-10 h-10 rounded-xl bg-white border border-line flex items-center justify-center shrink-0 p-1">
              <Image
                src="/images/catness-logo.png"
                alt="CATNESS logo"
                width={32}
                height={32}
                priority
                className="object-contain"
              />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-ink leading-6">Set up CatNess</h1>
              <p className="text-xs text-ink-muted">
                Choose the businesses and modules you want active on this workspace.
              </p>
            </div>
          </div>

          {/* Stepper */}
          <ol className="flex items-center gap-2 sm:gap-4 text-xs">
            {STEPS.map((s, idx) => {
              const done = step > s.id;
              const current = step === s.id;
              return (
                <li key={s.id} className="flex items-center gap-2 flex-1 min-w-0">
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center font-semibold shrink-0 border transition-colors ${
                      done
                        ? "bg-forest border-forest text-white"
                        : current
                        ? "bg-forest-soft border-forest text-forest"
                        : "bg-card border-line-strong text-ink-muted"
                    }`}
                  >
                    {done ? <Check size={12} /> : s.id}
                  </span>
                  <span
                    className={`truncate font-medium ${
                      current ? "text-ink" : done ? "text-forest" : "text-ink-muted"
                    }`}
                  >
                    {s.label}
                  </span>
                  {idx < STEPS.length - 1 && (
                    <span className="hidden sm:block flex-1 h-px bg-line ml-1" aria-hidden="true" />
                  )}
                </li>
              );
            })}
          </ol>
        </div>

        {/* Body */}
        <div className="p-6 sm:p-8">
          {step === 1 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              {[
                {
                  id: "catering" as const,
                  title: "Catering",
                  desc: "Quotations, bills, menu items & catering events.",
                  icon: UtensilsCrossed,
                },
                {
                  id: "farmhouse" as const,
                  title: "Farmhouse",
                  desc: "Properties, facilities, bookings & deposits.",
                  icon: Home,
                },
                {
                  id: "both" as const,
                  title: "Both",
                  desc: "Switch between Catering and Farmhouse anytime.",
                  icon: Layers,
                },
              ].map((opt) => {
                const isSelected = businessType === opt.id;
                const Icon = opt.icon;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => pickBusinessType(opt.id)}
                    aria-pressed={isSelected}
                    className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                      isSelected
                        ? opt.id === "farmhouse"
                          ? "bg-farmhouse-soft border-farmhouse text-ink"
                          : "bg-forest-soft border-forest text-ink"
                        : "bg-card border-line hover:border-line-strong text-ink-secondary"
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center mb-3 border ${
                        isSelected
                          ? opt.id === "farmhouse"
                            ? "bg-farmhouse text-white border-farmhouse"
                            : "bg-forest text-white border-forest"
                          : "bg-subtle text-ink-secondary border-line"
                      }`}
                    >
                      <Icon size={18} />
                    </div>
                    <div className="font-semibold text-sm text-ink">{opt.title}</div>
                    <div className="text-xs text-ink-muted mt-1 leading-4">{opt.desc}</div>
                  </button>
                );
              })}
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-xs font-semibold text-ink-secondary mb-2.5">Common Modules</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {COMMON.map((m) => (
                    <label
                      key={m.key}
                      className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg border text-sm transition-colors ${
                        selected.has(m.key)
                          ? "bg-forest-soft/55 border-[#cbd8ce] text-ink"
                          : "bg-card border-line text-ink-secondary hover:bg-subtle/40"
                      } ${m.locked ? "opacity-75 cursor-not-allowed" : "cursor-pointer"}`}
                    >
                      <input
                        type="checkbox"
                        checked={selected.has(m.key)}
                        disabled={m.locked}
                        onChange={() => toggleModule(m.key, m.locked)}
                        className="rounded border-line-strong accent-forest"
                      />
                      <span>{m.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              {cateringEnabled && (
                <div>
                  <h2 className="text-xs font-semibold text-forest mb-2.5">Catering Modules</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {CATERING.map((m) => (
                      <label
                        key={m.key}
                        className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg border text-sm cursor-pointer transition-colors ${
                          selected.has(m.key)
                            ? "bg-forest-soft/55 border-[#cbd8ce] text-ink"
                            : "bg-card border-line text-ink-secondary hover:bg-subtle/40"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={selected.has(m.key)}
                          onChange={() => toggleModule(m.key)}
                          className="rounded border-line-strong accent-forest"
                        />
                        <span>{m.label}</span>
                      </label>
                    ))}
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <label htmlFor="max-events" className="text-xs text-ink-secondary">
                      Max Catering events per day (warning threshold):
                    </label>
                    <Input
                      id="max-events"
                      type="number"
                      min={1}
                      max={50}
                      className="!w-20 !py-1.5 tabular-nums"
                      value={maxEvents}
                      onChange={(e) => setMaxEvents(Math.max(1, parseInt(e.target.value, 10) || 3))}
                    />
                  </div>
                </div>
              )}

              {farmhouseEnabled && (
                <div>
                  <h2 className="text-xs font-semibold text-farmhouse mb-2.5">Farmhouse Modules</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {FARMHOUSE.map((m) => (
                      <label
                        key={m.key}
                        className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg border text-sm cursor-pointer transition-colors ${
                          selected.has(m.key)
                            ? "bg-farmhouse-soft/70 border-[#bddcd7] text-ink"
                            : "bg-card border-line text-ink-secondary hover:bg-subtle/40"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={selected.has(m.key)}
                          onChange={() => toggleModule(m.key)}
                          className="rounded border-line-strong accent-farmhouse"
                        />
                        <span>{m.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="rounded-xl p-4 bg-subtle/60 border border-line space-y-3 text-sm">
                <div className="flex flex-wrap justify-between gap-2 pb-2.5 border-b border-line">
                  <span className="text-ink-muted">Enabled Businesses</span>
                  <span className="font-semibold text-ink">
                    {cateringEnabled && farmhouseEnabled
                      ? "Catering & Farmhouse"
                      : cateringEnabled
                      ? "Catering"
                      : "Farmhouse"}
                  </span>
                </div>
                <div className="flex flex-wrap justify-between gap-2 pb-2.5 border-b border-line">
                  <span className="text-ink-muted">Active Modules</span>
                  <span className="font-semibold text-ink tabular-nums">{selected.size} selected</span>
                </div>
                {cateringEnabled && (
                  <div className="flex flex-wrap justify-between gap-2 pb-2.5 border-b border-line">
                    <span className="text-ink-muted">Max Catering Events / Day</span>
                    <span className="font-semibold text-ink tabular-nums">{maxEvents}</span>
                  </div>
                )}
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {Array.from(selected).map((mod) => (
                    <span key={mod} className="badge badge-neutral">
                      {mod.replace(/_/g, " ")}
                    </span>
                  ))}
                </div>
              </div>

              <AlertBanner tone="info">
                You can update these settings anytime in <strong>Settings → Modules</strong>. Turning a module off never deletes existing data.
              </AlertBanner>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 sm:px-8 py-4 border-t border-line bg-sidebar/60 flex items-center justify-between">
          <Button
            variant="secondary"
            disabled={step === 1}
            onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
            icon={<ArrowLeft size={15} />}
          >
            Back
          </Button>

          {step < 3 ? (
            <Button
              variant="primary"
              onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
            >
              Next <ArrowRight size={15} />
            </Button>
          ) : (
            <Button
              variant="primary"
              loading={saving}
              icon={<CheckCircle2 size={15} />}
              onClick={saveSetup}
            >
              {saving ? "Saving..." : "Save & Open CatNess"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
