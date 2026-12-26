"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  Home,
  Plus,
  MapPin,
  Users,
  IndianRupee,
  Wrench,
  CalendarOff,
} from "lucide-react";
import { useToast } from "@/components/Toast";
import { useAuth } from "@/components/AuthContext";
import { useBusiness } from "@/components/BusinessContext";
import {
  PageHeader,
  Modal,
  Button,
  FormField,
  Input,
  Badge,
  EmptyState,
  Skeleton,
} from "@/components/ui";

interface Facility {
  id: number;
  name: string;
  isAvailable: boolean;
  extraCharge: number;
  underMaintenance: boolean;
}

interface Photo {
  filename: string;
  url: string;
  caption?: string;
}

interface BlockedDate {
  id: number;
  startDate: string;
  endDate: string;
  reason: string;
}

interface PropertyRow {
  id: number;
  name: string;
  address: string;
  description: string;
  capacity: number;
  pricePerDay: number;
  isActive: boolean;
  photos: Photo[];
  facilities: Facility[];
  blockedDates: BlockedDate[];
}

export default function FarmhousePropertiesPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const { canWrite } = useAuth();
  const { forceSetBusinessId } = useBusiness();

  const [properties, setProperties] = useState<PropertyRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);

  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [capacity, setCapacity] = useState("50");
  const [pricePerDay, setPricePerDay] = useState("15000");
  const [isActive, setIsActive] = useState(true);

  const loadProperties = useCallback(async () => {
    try {
      const res = await fetch("/api/farmhouse/properties");
      if (!res.ok) return;
      const data = await res.json();
      setProperties(Array.isArray(data.properties) ? data.properties : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    forceSetBusinessId(2);
    loadProperties();
  }, [forceSetBusinessId, loadProperties]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast("Property name is required", "error");
      return;
    }
    setCreating(true);
    try {
      const res = await fetch("/api/farmhouse/properties", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          address: address.trim(),
          capacity: Number(capacity) || 0,
          pricePerDay: Number(pricePerDay) || 0,
          isActive,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create property");
      showToast(`Property "${data.property.name}" created with default facilities`);
      setShowCreate(false);
      setName("");
      setAddress("");
      router.push(`/farmhouse/properties/${data.property.id}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to create property", "error");
    } finally {
      setCreating(false);
    }
  };

  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="p-5 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-5">
      <PageHeader
        title="Farmhouse Properties"
        description="Manage properties, photos (included in backups), facilities, and blocked dates."
        actions={
          <>
            <Link href="/farmhouse/availability" className="btn-secondary btn-sm">
              <CalendarOff size={14} />
              Blocked Dates
            </Link>
            {canWrite && (
              <Button variant="primary" size="sm" icon={<Plus size={15} />} onClick={() => setShowCreate(true)}>
                Add Property
              </Button>
            )}
          </>
        }
      />

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((k) => (
            <div key={k} className="card overflow-hidden">
              <Skeleton className="h-44 rounded-none" />
              <div className="p-4 space-y-2.5">
                <Skeleton className="h-5 w-40" />
                <Skeleton className="h-4 w-56" />
                <Skeleton className="h-4 w-32" />
              </div>
            </div>
          ))}
        </div>
      ) : properties.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<Home size={20} />}
            title="No farmhouse properties yet"
            description="Add your first property to configure pricing, facilities, and bookings."
            action={
              canWrite ? (
                <Button variant="primary" size="sm" icon={<Plus size={14} />} onClick={() => setShowCreate(true)}>
                  Add First Property
                </Button>
              ) : undefined
            }
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {properties.map((prop) => {
            const cover = prop.photos[0];
            const upcomingBlocks = prop.blockedDates.filter((b) => b.endDate >= today).length;
            return (
              <Link
                key={prop.id}
                href={`/farmhouse/properties/${prop.id}`}
                className="card card-hover overflow-hidden flex flex-col"
              >
                <div className="relative h-44 bg-subtle flex items-center justify-center border-b border-line">
                  {cover ? (
                    <Image
                      src={cover.url}
                      alt={prop.name}
                      fill
                      unoptimized
                      className="object-cover"
                    />
                  ) : (
                    <Home size={36} className="text-ink-muted/50" />
                  )}
                  <div className="absolute top-3 right-3">
                    <Badge variant={prop.isActive ? "success" : "neutral"} dot>
                      {prop.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </div>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <h2 className="text-base font-semibold text-ink">{prop.name}</h2>
                    {prop.address && (
                      <p className="text-xs text-ink-muted flex items-center gap-1">
                        <MapPin size={12} className="shrink-0" />
                        <span className="truncate">{prop.address}</span>
                      </p>
                    )}
                    <div className="flex items-center gap-4 text-xs text-ink-secondary pt-1 tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Users size={13} className="text-farmhouse" />
                        {prop.capacity} guests
                      </span>
                      <span className="inline-flex items-center gap-0.5 font-semibold text-ink">
                        <IndianRupee size={12} className="text-success-fg" />
                        {prop.pricePerDay.toLocaleString("en-IN")}/day
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-1.5">
                      {prop.facilities.map((f) => (
                        <span
                          key={f.id}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] border ${
                            f.underMaintenance
                              ? "bg-warning-bg text-warning-fg border-warning-border"
                              : f.isAvailable
                              ? "bg-subtle text-ink-secondary border-line"
                              : "bg-subtle/50 text-ink-muted border-line line-through"
                          }`}
                        >
                          {f.underMaintenance && <Wrench size={10} />}
                          {f.name}
                          {f.extraCharge > 0 ? ` (+₹${f.extraCharge})` : ""}
                        </span>
                      ))}
                    </div>
                    {upcomingBlocks > 0 && (
                      <div className="text-[11px] font-medium text-warning-fg flex items-center gap-1 tabular-nums">
                        <CalendarOff size={11} />
                        {upcomingBlocks} upcoming blocked range{upcomingBlocks === 1 ? "" : "s"}
                      </div>
                    )}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      <Modal
        open={showCreate}
        onClose={() => setShowCreate(false)}
        title="Add Farmhouse Property"
        description="Default facilities (Pool, Garden, Parking, Games, Kitchen) are added automatically."
        maxWidth="max-w-md"
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setShowCreate(false)}>
              Cancel
            </Button>
            <Button type="submit" form="create-fh-prop" variant="primary" size="sm" loading={creating}>
              Create &amp; Manage
            </Button>
          </>
        }
      >
        <form id="create-fh-prop" onSubmit={handleCreate} className="space-y-3.5">
          <FormField label="Property Name" htmlFor="fh-prop-name" required>
            <Input
              id="fh-prop-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Green Valley Farmhouse"
              required
            />
          </FormField>
          <FormField label="Address" htmlFor="fh-prop-addr">
            <Input
              id="fh-prop-addr"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Full location / landmark"
            />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Capacity (Guests)" htmlFor="fh-prop-cap">
              <Input
                id="fh-prop-cap"
                type="number"
                min="0"
                className="tabular-nums"
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
              />
            </FormField>
            <FormField label="Price / Day (₹)" htmlFor="fh-prop-price">
              <Input
                id="fh-prop-price"
                type="number"
                min="0"
                className="tabular-nums"
                value={pricePerDay}
                onChange={(e) => setPricePerDay(e.target.value)}
              />
            </FormField>
          </div>
          <label className="flex items-center gap-2 text-sm text-ink-secondary cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="rounded border-line-strong accent-farmhouse"
            />
            Active (available for bookings)
          </label>
        </form>
      </Modal>
    </div>
  );
}
