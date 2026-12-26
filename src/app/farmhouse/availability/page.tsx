"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { Plus, Trash2, Home, CalendarOff } from "lucide-react";
import { useToast } from "@/components/Toast";
import { useAuth } from "@/components/AuthContext";
import { useBusiness } from "@/components/BusinessContext";
import {
  PageHeader,
  Button,
  FormField,
  Input,
  Select,
  Badge,
  EmptyState,
  Skeleton,
  useConfirm,
} from "@/components/ui";

interface PropertyOption {
  id: number;
  name: string;
  isActive: boolean;
}

interface BlockedDateRow {
  id: number;
  propertyId: number;
  startDate: string;
  endDate: string;
  reason: string;
  notes: string;
  property: PropertyOption;
}

const REASON_PRESETS = ["Maintenance", "Personal Use", "Renovation", "Deep Cleaning", "Other"];

export default function FarmhouseAvailabilityPage() {
  const { showToast } = useToast();
  const confirm = useConfirm();
  const { canWrite, canDelete } = useAuth();
  const { forceSetBusinessId } = useBusiness();

  const [properties, setProperties] = useState<PropertyOption[]>([]);
  const [blockedDates, setBlockedDates] = useState<BlockedDateRow[]>([]);
  const [filterPropertyId, setFilterPropertyId] = useState("");
  const [loading, setLoading] = useState(true);

  const [propertyId, setPropertyId] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [reason, setReason] = useState("Maintenance");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(
    async (propFilter: string) => {
      try {
        const [propsRes, blocksRes] = await Promise.all([
          fetch("/api/farmhouse/properties"),
          fetch(`/api/farmhouse/blocked-dates${propFilter ? `?propertyId=${propFilter}` : ""}`),
        ]);
        if (propsRes.ok) {
          const pd = await propsRes.json();
          const list = Array.isArray(pd.properties) ? pd.properties : [];
          setProperties(list);
          if (!propertyId && list.length > 0) setPropertyId(String(list[0].id));
        }
        if (blocksRes.ok) {
          const bd = await blocksRes.json();
          setBlockedDates(Array.isArray(bd.blockedDates) ? bd.blockedDates : []);
        }
      } finally {
        setLoading(false);
      }
    },
    [propertyId]
  );

  useEffect(() => {
    forceSetBusinessId(2);
    loadData(filterPropertyId);
  }, [forceSetBusinessId, filterPropertyId, loadData]);

  const handleBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!propertyId || !startDate) {
      showToast("Select a property and start date", "error");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/farmhouse/blocked-dates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          propertyId: Number(propertyId),
          startDate,
          endDate: endDate || startDate,
          reason,
          notes: notes.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to block dates");
      showToast("Dates blocked");
      setStartDate("");
      setEndDate("");
      setNotes("");
      await loadData(filterPropertyId);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to block dates", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    const ok = await confirm({
      title: "Remove blocked dates",
      message: "Remove this blocked date range?",
      confirmLabel: "Remove",
      tone: "danger",
    });
    if (!ok) return;
    try {
      const res = await fetch(`/api/farmhouse/blocked-dates/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete");
      setBlockedDates((prev) => prev.filter((b) => b.id !== id));
      showToast("Blocked range removed");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to delete", "error");
    }
  };

  return (
    <div className="p-5 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-5">
      <PageHeader
        title="Availability & Blocked Dates"
        description="Block maintenance or personal dates. Blocked ranges appear on the Calendar and prevent double bookings."
        actions={
          <Link href="/farmhouse/properties" className="btn-secondary btn-sm">
            <Home size={14} />
            Properties
          </Link>
        }
      />

      {canWrite && properties.length > 0 && (
        <form onSubmit={handleBlock} className="card p-5 space-y-4">
          <h2 className="text-sm font-semibold text-ink">Block Property Dates</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <FormField label="Property" required>
              <Select value={propertyId} onChange={(e) => setPropertyId(e.target.value)} required>
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            </FormField>
            <FormField label="Start Date" required>
              <Input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  if (!endDate) setEndDate(e.target.value);
                }}
                required
              />
            </FormField>
            <FormField label="End Date">
              <Input
                type="date"
                value={endDate}
                min={startDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </FormField>
            <FormField label="Reason">
              <Select value={reason} onChange={(e) => setReason(e.target.value)}>
                {REASON_PRESETS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </Select>
            </FormField>
            <FormField label="Notes">
              <Input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional note"
              />
            </FormField>
          </div>
          <div className="flex justify-end">
            <Button type="submit" variant="primary" size="sm" loading={submitting} icon={<Plus size={14} />}>
              Block Dates
            </Button>
          </div>
        </form>
      )}

      <section className="card overflow-hidden">
        <div className="px-5 py-3.5 border-b border-line flex items-center justify-between flex-wrap gap-3">
          <h2 className="text-sm font-semibold text-ink">Blocked Date Ranges</h2>
          <Select
            value={filterPropertyId}
            onChange={(e) => setFilterPropertyId(e.target.value)}
            className="!w-auto min-w-[180px] !py-1.5 text-xs"
          >
            <option value="">All Properties</option>
            {properties.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </div>

        {loading ? (
          <div className="p-5 space-y-2.5">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : properties.length === 0 ? (
          <EmptyState
            icon={<CalendarOff size={20} />}
            title="No properties yet"
            description="Add a farmhouse property before blocking dates."
          />
        ) : blockedDates.length === 0 ? (
          <EmptyState
            icon={<CalendarOff size={20} />}
            title="No blocked dates"
            description="All dates are currently open for booking."
          />
        ) : (
          <div className="divide-y divide-line">
            {blockedDates.map((b) => (
              <div
                key={b.id}
                className="px-5 py-3.5 flex items-center justify-between gap-3 flex-wrap hover:bg-subtle/35 transition-colors"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <Link
                      href={`/farmhouse/properties/${b.propertyId}`}
                      className="text-sm font-semibold text-ink hover:text-forest hover:underline"
                    >
                      {b.property.name}
                    </Link>
                    <span className="font-mono text-xs text-ink-secondary tabular-nums">
                      {b.startDate === b.endDate
                        ? b.startDate
                        : `${b.startDate} → ${b.endDate}`}
                    </span>
                    <Badge variant="warning">{b.reason}</Badge>
                  </div>
                  {b.notes && <p className="text-xs text-ink-muted">{b.notes}</p>}
                </div>
                {canDelete && (
                  <button
                    type="button"
                    onClick={() => handleDelete(b.id)}
                    className="btn-icon text-danger-fg hover:!bg-danger-bg"
                    title="Remove blocked range"
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
