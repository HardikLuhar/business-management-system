"use client";

import { useState } from "react";
import { Save, Layers } from "lucide-react";
import { useAppConfig } from "@/components/AppConfigContext";
import { useToast } from "@/components/Toast";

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

export default function ModulesTab() {
  const { config, refreshConfig } = useAppConfig();
  const { showToast } = useToast();
  const [cateringEnabled, setCateringEnabled] = useState(config.cateringEnabled);
  const [farmhouseEnabled, setFarmhouseEnabled] = useState(config.farmhouseEnabled);
  const [selected, setSelected] = useState<Set<string>>(new Set(config.enabledModules));
  const [maxEvents, setMaxEvents] = useState(config.maxCateringEventsPerDay);
  const [saving, setSaving] = useState(false);

  const toggle = (key: string, locked?: boolean) => {
    if (locked) return;
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleSave = async () => {
    if (!cateringEnabled && !farmhouseEnabled) {
      showToast("At least one business must stay enabled.", "error");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/app-config", {
        method: "PUT",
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
        showToast(data.error || "Failed to save module settings", "error");
      } else {
        await refreshConfig();
        showToast("Businesses & modules updated (no data deleted).");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="glass-card p-6 space-y-5">
      <div className="flex items-center gap-2">
        <Layers size={18} className="text-forest" />
        <h2 className="text-base font-semibold text-ink">Enabled Businesses &amp; Modules</h2>
      </div>
      <p className="text-xs text-ink-muted">
        Turning a business or module off hides it and blocks its pages/APIs without deleting any saved data.
      </p>

      <div className="flex flex-wrap gap-4">
        <label className="flex items-center gap-2 text-sm text-ink cursor-pointer">
          <input
            type="checkbox"
            checked={cateringEnabled}
            onChange={(e) => {
              const checked = e.target.checked;
              setCateringEnabled(checked);
              if (checked) {
                setSelected((prev) => {
                  const next = new Set(prev);
                  CATERING.forEach((m) => next.add(m.key));
                  return next;
                });
              }
            }}
          />
          Catering Business
        </label>
        <label className="flex items-center gap-2 text-sm text-ink cursor-pointer">
          <input
            type="checkbox"
            checked={farmhouseEnabled}
            onChange={(e) => {
              const checked = e.target.checked;
              setFarmhouseEnabled(checked);
              if (checked) {
                setSelected((prev) => {
                  const next = new Set(prev);
                  FARMHOUSE.forEach((m) => next.add(m.key));
                  return next;
                });
              }
            }}
          />
          Farmhouse Business
        </label>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-secondary mb-2">Common</h3>
          <div className="space-y-1.5">
            {COMMON.map((m) => (
              <label key={m.key} className="flex items-center gap-2 text-sm text-ink cursor-pointer">
                <input type="checkbox" checked={selected.has(m.key)} disabled={m.locked} onChange={() => toggle(m.key, m.locked)} />
                {m.label}
              </label>
            ))}
          </div>
        </div>

        {cateringEnabled && (
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-forest mb-2">Catering</h3>
            <div className="space-y-1.5">
              {CATERING.map((m) => (
                <label key={m.key} className="flex items-center gap-2 text-sm text-ink cursor-pointer">
                  <input type="checkbox" checked={selected.has(m.key)} onChange={() => toggle(m.key)} />
                  {m.label}
                </label>
              ))}
            </div>
            <div className="mt-3">
              <label className="form-label text-xs">Max Catering events/day (warn above)</label>
              <input
                type="number"
                min={1}
                max={50}
                className="form-input !w-24 !py-1 text-sm"
                value={maxEvents}
                onChange={(e) => setMaxEvents(Math.max(1, parseInt(e.target.value, 10) || 3))}
              />
            </div>
          </div>
        )}

        {farmhouseEnabled && (
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-success-fg mb-2">Farmhouse</h3>
            <div className="space-y-1.5">
              {FARMHOUSE.map((m) => (
                <label key={m.key} className="flex items-center gap-2 text-sm text-ink cursor-pointer">
                  <input type="checkbox" checked={selected.has(m.key)} onChange={() => toggle(m.key)} />
                  {m.label}
                </label>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="flex justify-end">
        <button type="button" disabled={saving} onClick={handleSave} className="btn-primary text-sm">
          <Save size={15} />
          {saving ? "Saving..." : "Save Module Settings"}
        </button>
      </div>
    </div>
  );
}
