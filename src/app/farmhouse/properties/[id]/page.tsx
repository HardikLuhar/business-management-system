"use client";

import { useEffect, useState, use, useRef } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  Save,
  Trash2,
  Upload,
  Plus,
  Wrench,
  CalendarOff,
  Loader2,
  ImageIcon,
  ShieldCheck,
} from "lucide-react";
import { useToast } from "@/components/Toast";
import { useAuth } from "@/components/AuthContext";
import { useBusiness } from "@/components/BusinessContext";
import {
  PageHeader,
  Tabs,
  Badge,
  Button,
  FormField,
  Input,
  Select,
  Textarea,
  Skeleton,
  useConfirm,
} from "@/components/ui";

interface Photo {
  filename: string;
  url: string;
  caption?: string;
}

interface FacilityForm {
  id?: number;
  name: string;
  isAvailable: boolean;
  extraCharge: number;
  underMaintenance: boolean;
  notes: string;
}

interface BlockedDate {
  id: number;
  startDate: string;
  endDate: string;
  reason: string;
  notes: string;
}

const REASON_PRESETS = ["Maintenance", "Personal Use", "Renovation", "Deep Cleaning", "Other"];

export default function FarmhousePropertyDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const { showToast } = useToast();
  const confirm = useConfirm();
  const { canWrite, canDelete } = useAuth();
  const { forceSetBusinessId } = useBusiness();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [tab, setTab] = useState<"details" | "facilities" | "blocked">("details");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [description, setDescription] = useState("");
  const [capacity, setCapacity] = useState("0");
  const [pricePerDay, setPricePerDay] = useState("0");
  const [isActive, setIsActive] = useState(true);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [facilities, setFacilities] = useState<FacilityForm[]>([]);
  const [newFacilityName, setNewFacilityName] = useState("");

  const [blockedDates, setBlockedDates] = useState<BlockedDate[]>([]);
  const [blockStart, setBlockStart] = useState("");
  const [blockEnd, setBlockEnd] = useState("");
  const [blockReason, setBlockReason] = useState("Maintenance");
  const [blockNotes, setBlockNotes] = useState("");
  const [addingBlock, setAddingBlock] = useState(false);

  useEffect(() => {
    forceSetBusinessId(2);
    let active = true;
    fetch(`/api/farmhouse/properties/${id}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active) return;
        if (!data?.property) {
          showToast("Property not found", "error");
          router.push("/farmhouse/properties");
          return;
        }
        const p = data.property;
        setName(p.name || "");
        setAddress(p.address || "");
        setDescription(p.description || "");
        setCapacity(String(p.capacity ?? 0));
        setPricePerDay(String(p.pricePerDay ?? 0));
        setIsActive(Boolean(p.isActive));
        setPhotos(Array.isArray(p.photos) ? p.photos : []);
        setFacilities(
          Array.isArray(p.facilities)
            ? p.facilities.map((f: FacilityForm) => ({
                id: f.id,
                name: f.name,
                isAvailable: Boolean(f.isAvailable),
                extraCharge: Number(f.extraCharge) || 0,
                underMaintenance: Boolean(f.underMaintenance),
                notes: f.notes || "",
              }))
            : []
        );
        setBlockedDates(Array.isArray(p.blockedDates) ? p.blockedDates : []);
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, forceSetBusinessId, router, showToast]);

  const handleSave = async () => {
    if (!name.trim()) {
      showToast("Property name is required", "error");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/farmhouse/properties/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          address: address.trim(),
          description: description.trim(),
          capacity: Number(capacity) || 0,
          pricePerDay: Number(pricePerDay) || 0,
          isActive,
          photos,
          facilities,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save property");
      setFacilities(data.property.facilities || []);
      setPhotos(data.property.photos || []);
      showToast("Property saved");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to save property", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleUploadPhotos = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    const uploaded: Photo[] = [];
    try {
      for (const file of Array.from(files)) {
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch("/api/farmhouse/properties/upload", {
          method: "POST",
          body: fd,
        });
        const data = await res.json();
        if (!res.ok) {
          showToast(data.error || `Failed to upload ${file.name}`, "error");
          continue;
        }
        uploaded.push({ filename: data.filename, url: data.url, caption: "" });
      }
      if (uploaded.length > 0) {
        const nextPhotos = [...photos, ...uploaded];
        setPhotos(nextPhotos);
        await fetch(`/api/farmhouse/properties/${id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ photos: nextPhotos }),
        });
        showToast(`Uploaded ${uploaded.length} photo${uploaded.length === 1 ? "" : "s"}`);
      }
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const removePhoto = (index: number) => {
    setPhotos((prev) => prev.filter((_, i) => i !== index));
  };

  const updateFacility = (index: number, patch: Partial<FacilityForm>) => {
    setFacilities((prev) => prev.map((f, i) => (i === index ? { ...f, ...patch } : f)));
  };

  const addCustomFacility = () => {
    const trimmed = newFacilityName.trim();
    if (!trimmed) return;
    if (facilities.some((f) => f.name.toLowerCase() === trimmed.toLowerCase())) {
      showToast("Facility already exists", "error");
      return;
    }
    setFacilities((prev) => [
      ...prev,
      { name: trimmed, isAvailable: true, extraCharge: 0, underMaintenance: false, notes: "" },
    ]);
    setNewFacilityName("");
  };

  const removeFacility = (index: number) => {
    setFacilities((prev) => prev.filter((_, i) => i !== index));
  };

  const handleAddBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!blockStart) {
      showToast("Start date is required", "error");
      return;
    }
    setAddingBlock(true);
    try {
      const res = await fetch("/api/farmhouse/blocked-dates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          propertyId: Number(id),
          startDate: blockStart,
          endDate: blockEnd || blockStart,
          reason: blockReason,
          notes: blockNotes.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to block dates");
      setBlockedDates((prev) =>
        [...prev, data.blockedDate].sort((a, b) => a.startDate.localeCompare(b.startDate))
      );
      setBlockStart("");
      setBlockEnd("");
      setBlockNotes("");
      showToast("Dates blocked");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to block dates", "error");
    } finally {
      setAddingBlock(false);
    }
  };

  const handleDeleteBlock = async (blockId: number) => {
    const ok = await confirm({
      title: "Remove blocked dates",
      message: "Remove this blocked date range?",
      confirmLabel: "Remove",
      tone: "danger",
    });
    if (!ok) return;
    try {
      const res = await fetch(`/api/farmhouse/blocked-dates/${blockId}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete");
      setBlockedDates((prev) => prev.filter((b) => b.id !== blockId));
      showToast("Blocked dates removed");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to remove block", "error");
    }
  };

  const handleDeleteProperty = async () => {
    const ok = await confirm({
      title: "Delete property",
      message: `Delete property "${name}"?`,
      confirmLabel: "Delete",
      tone: "danger",
    });
    if (!ok) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/farmhouse/properties/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete property");
      showToast("Property deleted");
      router.push("/farmhouse/properties");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to delete property", "error");
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="p-5 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-5">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="p-5 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-5">
      <PageHeader
        title={name}
        breadcrumbs={[
          { label: "Properties", href: "/farmhouse/properties" },
          { label: name },
        ]}
        badge={
          <Badge variant={isActive ? "success" : "neutral"} dot>
            {isActive ? "Active" : "Inactive"}
          </Badge>
        }
        description={address || undefined}
        actions={
          <>
            {canWrite && (
              <Button variant="primary" size="sm" loading={saving} icon={<Save size={14} />} onClick={handleSave}>
                Save Changes
              </Button>
            )}
            {canDelete && (
              <Button variant="danger" size="sm" loading={deleting} icon={<Trash2 size={14} />} onClick={handleDeleteProperty}>
                Delete
              </Button>
            )}
          </>
        }
      />

      <Tabs
        active={tab}
        onChange={setTab}
        items={[
          { key: "details", label: "Details & Photos", count: photos.length, icon: <ImageIcon size={15} /> },
          { key: "facilities", label: "Facilities", count: facilities.length, icon: <Wrench size={15} /> },
          { key: "blocked", label: "Blocked Dates", count: blockedDates.length, icon: <CalendarOff size={15} /> },
        ]}
      />

      {tab === "details" && (
        <div className="space-y-5">
          <section className="card p-5 space-y-4">
            <h2 className="text-sm font-semibold text-ink">Property Details</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField label="Property Name" required>
                <Input value={name} onChange={(e) => setName(e.target.value)} disabled={!canWrite} />
              </FormField>
              <FormField label="Address">
                <Input value={address} onChange={(e) => setAddress(e.target.value)} disabled={!canWrite} />
              </FormField>
              <FormField label="Guest Capacity">
                <Input
                  type="number"
                  min="0"
                  className="tabular-nums"
                  value={capacity}
                  onChange={(e) => setCapacity(e.target.value)}
                  disabled={!canWrite}
                />
              </FormField>
              <FormField label="Price per Day (₹)">
                <Input
                  type="number"
                  min="0"
                  className="tabular-nums"
                  value={pricePerDay}
                  onChange={(e) => setPricePerDay(e.target.value)}
                  disabled={!canWrite}
                />
              </FormField>
              <FormField label="Description" className="md:col-span-2">
                <Textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  disabled={!canWrite}
                  placeholder="Optional description, check-in rules, landmarks..."
                />
              </FormField>
            </div>
            <label className="flex items-center gap-2 text-sm text-ink-secondary cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                disabled={!canWrite}
                onChange={(e) => setIsActive(e.target.checked)}
                className="rounded border-line-strong accent-farmhouse"
              />
              Active (available for quotations and bookings)
            </label>
          </section>

          <section className="card p-5 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div>
                <h2 className="text-sm font-semibold text-ink">Photos</h2>
                <p className="text-xs text-ink-muted flex items-center gap-1 mt-0.5">
                  <ShieldCheck size={13} className="text-success-fg" />
                  Stored in uploads/ — included automatically in local and Google Drive backups.
                </p>
              </div>
              {canWrite && (
                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    multiple
                    className="hidden"
                    onChange={(e) => handleUploadPhotos(e.target.files)}
                  />
                  <Button
                    variant="secondary"
                    size="sm"
                    loading={uploading}
                    icon={<Upload size={14} />}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    {uploading ? "Uploading..." : "Upload Photos"}
                  </Button>
                </div>
              )}
            </div>

            {photos.length === 0 ? (
              <div className="text-center py-8 border border-dashed border-line-strong rounded-lg text-sm text-ink-muted">
                No photos uploaded yet.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {photos.map((photo, idx) => (
                  <div
                    key={photo.filename}
                    className="rounded-lg overflow-hidden border border-line bg-subtle relative group"
                  >
                    <div className="relative h-32">
                      <Image
                        src={photo.url}
                        alt={photo.caption || name}
                        fill
                        unoptimized
                        className="object-cover"
                      />
                    </div>
                    {canWrite && (
                      <button
                        type="button"
                        onClick={() => removePhoto(idx)}
                        className="absolute top-1.5 right-1.5 p-1.5 rounded-md bg-white/95 border border-line text-danger-fg hover:bg-danger-bg shadow-sm opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                        title="Remove photo"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {tab === "facilities" && (
        <section className="card p-5 space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <h2 className="text-sm font-semibold text-ink">Facilities &amp; Amenities</h2>
              <p className="text-xs text-ink-muted">
                Configure availability, extra charge, and maintenance status. Click Save Changes to persist.
              </p>
            </div>
            {canWrite && (
              <div className="flex gap-2">
                <Input
                  value={newFacilityName}
                  onChange={(e) => setNewFacilityName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addCustomFacility();
                    }
                  }}
                  className="!w-44 !py-1.5"
                  placeholder="Add facility..."
                />
                <Button variant="secondary" size="sm" icon={<Plus size={14} />} onClick={addCustomFacility}>
                  Add
                </Button>
              </div>
            )}
          </div>

          <div className="space-y-2.5">
            {facilities.map((fac, idx) => (
              <div
                key={`${fac.name}-${idx}`}
                className={`rounded-lg border p-3.5 grid grid-cols-1 md:grid-cols-12 gap-3 items-center ${
                  fac.underMaintenance
                    ? "bg-warning-bg/60 border-warning-border"
                    : "bg-sidebar/60 border-line"
                }`}
              >
                <div className="md:col-span-2 text-sm font-semibold text-ink">{fac.name}</div>
                <label className="md:col-span-2 flex items-center gap-2 text-xs text-ink-secondary cursor-pointer">
                  <input
                    type="checkbox"
                    checked={fac.isAvailable}
                    disabled={!canWrite}
                    onChange={(e) => updateFacility(idx, { isAvailable: e.target.checked })}
                    className="rounded border-line-strong accent-farmhouse"
                  />
                  Available
                </label>
                <label className="md:col-span-2 flex items-center gap-2 text-xs font-medium text-warning-fg cursor-pointer">
                  <input
                    type="checkbox"
                    checked={fac.underMaintenance}
                    disabled={!canWrite}
                    onChange={(e) => updateFacility(idx, { underMaintenance: e.target.checked })}
                    className="rounded border-line-strong accent-amber-600"
                  />
                  Maintenance
                </label>
                <div className="md:col-span-2">
                  <Input
                    type="number"
                    min="0"
                    className="!py-1.5 text-sm tabular-nums"
                    value={fac.extraCharge}
                    disabled={!canWrite}
                    onChange={(e) =>
                      updateFacility(idx, {
                        extraCharge: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    placeholder="Extra ₹"
                    title="Extra charge (₹)"
                  />
                </div>
                <div className="md:col-span-3">
                  <Input
                    value={fac.notes}
                    disabled={!canWrite}
                    onChange={(e) => updateFacility(idx, { notes: e.target.value })}
                    className="!py-1.5 text-sm"
                    placeholder="Notes (optional)"
                  />
                </div>
                <div className="md:col-span-1 flex justify-end">
                  {canWrite && (
                    <button
                      type="button"
                      onClick={() => removeFacility(idx)}
                      className="btn-icon text-danger-fg hover:!bg-danger-bg"
                      title="Remove facility"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {tab === "blocked" && (
        <div className="space-y-4">
          {canWrite && (
            <form onSubmit={handleAddBlock} className="card p-5 space-y-3.5">
              <h2 className="text-sm font-semibold text-ink">Block Dates</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <FormField label="Start Date" required>
                  <Input
                    type="date"
                    value={blockStart}
                    onChange={(e) => {
                      setBlockStart(e.target.value);
                      if (!blockEnd) setBlockEnd(e.target.value);
                    }}
                    required
                  />
                </FormField>
                <FormField label="End Date">
                  <Input
                    type="date"
                    value={blockEnd}
                    min={blockStart}
                    onChange={(e) => setBlockEnd(e.target.value)}
                  />
                </FormField>
                <FormField label="Reason">
                  <Select value={blockReason} onChange={(e) => setBlockReason(e.target.value)}>
                    {REASON_PRESETS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </Select>
                </FormField>
                <FormField label="Notes">
                  <Input
                    value={blockNotes}
                    onChange={(e) => setBlockNotes(e.target.value)}
                    placeholder="Optional note"
                  />
                </FormField>
              </div>
              <div className="flex justify-end">
                <Button type="submit" variant="primary" size="sm" loading={addingBlock} icon={<Plus size={14} />}>
                  {addingBlock ? <Loader2 size={14} className="animate-spin" /> : null}
                  Block Date Range
                </Button>
              </div>
            </form>
          )}

          <section className="card overflow-hidden">
            <div className="px-5 py-3.5 border-b border-line">
              <h2 className="text-sm font-semibold text-ink">Blocked Ranges</h2>
            </div>
            {blockedDates.length === 0 ? (
              <p className="px-5 py-6 text-sm text-ink-muted">No blocked dates for this property.</p>
            ) : (
              <div className="divide-y divide-line">
                {blockedDates.map((b) => (
                  <div
                    key={b.id}
                    className="px-5 py-3.5 flex items-center justify-between gap-3 flex-wrap"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-sm font-medium text-ink tabular-nums">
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
                        onClick={() => handleDeleteBlock(b.id)}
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
      )}
    </div>
  );
}
