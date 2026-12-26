"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Contact,
  Link2,
  Search,
  UserPlus,
  RefreshCw,
  Pencil,
  Trash2,
  Eye,
  Save,
} from "lucide-react";
import { useToast } from "@/components/Toast";
import { useAuth } from "@/components/AuthContext";
import {
  CustomerConflictModal,
  type CustomerConflictState,
} from "@/components/CustomerConflictModal";
import {
  PageHeader,
  Tabs,
  DataTable,
  Drawer,
  Button,
  FormField,
  Input,
  Select,
  Textarea,
  Badge,
  AlertBanner,
  EmptyState,
  Skeleton,
  useConfirm,
  type ColumnDef,
} from "@/components/ui";

interface AuditClient {
  id: number;
  name: string;
  contact: string;
  address: string;
  quotationCount: number;
  billCount: number;
}

interface PossibleMergedItem extends AuditClient {
  distinctAddresses: string[];
  distinctBillNames: string[];
  quotations: { id: number; quotationNumber: string; eventAddress: string; venue: string }[];
}

interface AuditData {
  totalClients: number;
  unlinkedBillCount: number;
  duplicatePhones: { normalizedPhone: string; clients: AuditClient[] }[];
  duplicateNames: { normalizedName: string; clients: AuditClient[] }[];
  possibleMerged: PossibleMergedItem[];
}

interface ClientRecord {
  id: number;
  name: string;
  contact: string;
  altContact?: string | null;
  email?: string | null;
  address: string;
  notes?: string;
  _count?: {
    quotations: number;
    bills: number;
  };
}

interface UnlinkedBill {
  id: number;
  billNumber: string;
  billDate: string;
  customerName: string;
  customerAddress: string;
  finalAmount: number;
  business?: { id: number; name: string };
}

export default function ClientsPage() {
  const { showToast } = useToast();
  const confirm = useConfirm();
  const { canWrite, canDelete, canViewReports } = useAuth();
  const [tab, setTab] = useState<"customers" | "audit" | "unlinked">(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("tab") === "unlinked") return "unlinked";
      if (params.get("tab") === "audit") return "audit";
    }
    return "customers";
  });

  const [audit, setAudit] = useState<AuditData | null>(null);
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [unlinkedBills, setUnlinkedBills] = useState<UnlinkedBill[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedClientByBill, setSelectedClientByBill] = useState<Record<number, string>>({});
  const [newPhoneByBill, setNewPhoneByBill] = useState<Record<number, string>>({});
  const [linkingBillId, setLinkingBillId] = useState<number | null>(null);
  const [conflict, setConflict] = useState<CustomerConflictState | null>(null);
  const [pendingCreateBill, setPendingCreateBill] = useState<UnlinkedBill | null>(null);

  // Add / Edit Customer Drawer state
  const [showDrawer, setShowDrawer] = useState(false);
  const [editingClient, setEditingClient] = useState<ClientRecord | null>(null);
  const [form, setForm] = useState({
    name: "",
    contact: "",
    altContact: "",
    email: "",
    address: "",
    notes: "",
  });
  const [phoneMatches, setPhoneMatches] = useState<{ id: number; name: string; contact: string }[]>([]);
  const [savingClient, setSavingClient] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const reqs: Promise<Response>[] = [
        fetch("/api/clients?all=true"),
        fetch("/api/bills?unlinkedOnly=true&allBusinesses=true"),
      ];
      if (canViewReports) reqs.push(fetch("/api/clients/audit"));
      const responses = await Promise.all(reqs);
      if (responses[0].ok) {
        const list = await responses[0].json();
        setClients(Array.isArray(list) ? list : []);
      }
      if (responses[1].ok) {
        const list = await responses[1].json();
        setUnlinkedBills(Array.isArray(list) ? list : []);
      }
      if (responses[2]?.ok) {
        setAudit(await responses[2].json());
      }
    } catch {
      showToast("Failed to load customers", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast, canViewReports]);

  useEffect(() => {
    let active = true;
    const reqs: Promise<Response>[] = [
      fetch("/api/clients?all=true"),
      fetch("/api/bills?unlinkedOnly=true&allBusinesses=true"),
    ];
    if (canViewReports) reqs.push(fetch("/api/clients/audit"));

    Promise.all(reqs)
      .then(async (responses) => {
        if (!active) return;
        if (responses[0].ok) {
          const list = await responses[0].json();
          setClients(Array.isArray(list) ? list : []);
        }
        if (responses[1].ok) {
          const list = await responses[1].json();
          setUnlinkedBills(Array.isArray(list) ? list : []);
        }
        if (responses[2]?.ok) {
          setAudit(await responses[2].json());
        }
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        showToast("Failed to load customers", "error");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [showToast, canViewReports]);

  useEffect(() => {
    if (!showDrawer) return;
    const phone = form.contact.trim();
    if (phone.replace(/\D/g, "").length < 6) {
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const exclude = editingClient ? `&excludeId=${editingClient.id}` : "";
        const res = await fetch(`/api/clients?checkPhone=${encodeURIComponent(phone)}${exclude}`);
        if (res.ok) {
          const data = await res.json();
          setPhoneMatches(Array.isArray(data.matches) ? data.matches : []);
        }
      } catch {
        /* ignore */
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [showDrawer, form.contact, editingClient]);

  const openAddDrawer = () => {
    setEditingClient(null);
    setForm({ name: "", contact: "", altContact: "", email: "", address: "", notes: "" });
    setPhoneMatches([]);
    setShowDrawer(true);
  };

  const openEditDrawer = useCallback((c: ClientRecord) => {
    setEditingClient(c);
    setForm({
      name: c.name || "",
      contact: c.contact || "",
      altContact: c.altContact || "",
      email: c.email || "",
      address: c.address || "",
      notes: c.notes || "",
    });
    setPhoneMatches([]);
    setShowDrawer(true);
  }, []);

  const saveCustomer = async (forceSave = false) => {
    if (!form.name.trim()) {
      showToast("Customer name is required", "error");
      return;
    }
    setSavingClient(true);
    try {
      const url = editingClient ? `/api/clients/${editingClient.id}` : "/api/clients";
      const method = editingClient ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          directCreate: !editingClient,
          forceSave,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 409 && data.code === "PHONE_EXISTS") {
        const ok = await confirm({
          title: "Phone number already exists",
          message: `${data.error}\n\nDo you still want to save this customer?`,
          confirmLabel: "Save anyway",
          cancelLabel: "Review number",
        });
        if (ok) {
          await saveCustomer(true);
        }
        return;
      }
      if (!res.ok) {
        showToast(data.error || "Failed to save customer", "error");
        return;
      }
      showToast(editingClient ? "Customer updated" : "Customer added");
      setShowDrawer(false);
      await loadAll();
    } finally {
      setSavingClient(false);
    }
  };

  const deleteCustomer = useCallback(
    async (c: ClientRecord) => {
      const ok = await confirm({
        title: "Delete customer",
        message: `Delete customer "${c.name}"? This cannot be undone if no records are linked.`,
        confirmLabel: "Delete customer",
        tone: "danger",
      });
      if (!ok) return;
      try {
        const res = await fetch(`/api/clients/${c.id}`, { method: "DELETE" });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          showToast(data.error || "Cannot delete customer", "error");
          return;
        }
        showToast("Customer deleted");
        await loadAll();
      } catch {
        showToast("Failed to delete customer", "error");
      }
    },
    [confirm, showToast, loadAll]
  );

  const linkExistingClient = async (bill: UnlinkedBill) => {
    const clientId = selectedClientByBill[bill.id];
    if (!clientId) {
      showToast("Select a customer first", "error");
      return;
    }
    setLinkingBillId(bill.id);
    try {
      const res = await fetch(`/api/bills/${bill.id}/link-client`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId: Number(clientId) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || "Failed to link bill", "error");
      } else {
        showToast(`Linked ${bill.billNumber} (printed snapshot unchanged)`);
        await loadAll();
      }
    } finally {
      setLinkingBillId(null);
    }
  };

  const createAndLinkClient = async (
    bill: UnlinkedBill,
    clientResolution?: "use_existing" | "update_name" | "create_new"
  ) => {
    setLinkingBillId(bill.id);
    try {
      const res = await fetch(`/api/bills/${bill.id}/link-client`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          createNew: true,
          name: bill.customerName,
          contact: newPhoneByBill[bill.id] || "",
          address: bill.customerAddress || "",
          clientResolution,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 409 && data.code === "PHONE_NAME_CONFLICT") {
        setPendingCreateBill(bill);
        setConflict({
          message: data.error,
          existingClient: data.existingClient,
          incoming: data.incoming,
        });
        return;
      }
      if (!res.ok) {
        showToast(data.error || "Failed to create & link customer", "error");
      } else {
        setConflict(null);
        setPendingCreateBill(null);
        showToast(`Created customer & linked ${bill.billNumber}`);
        await loadAll();
      }
    } finally {
      setLinkingBillId(null);
    }
  };

  const filteredClients = useMemo(() => {
    if (!search.trim()) return clients;
    const q = search.toLowerCase();
    const digits = search.replace(/\D/g, "");
    return clients.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.contact.toLowerCase().includes(q) ||
        (c.altContact || "").toLowerCase().includes(q) ||
        (c.email || "").toLowerCase().includes(q) ||
        c.address.toLowerCase().includes(q) ||
        (digits.length >= 3 && c.contact.replace(/\D/g, "").includes(digits))
    );
  }, [clients, search]);

  const issueCount =
    (audit?.duplicatePhones.length || 0) +
    (audit?.duplicateNames.length || 0) +
    (audit?.possibleMerged.length || 0);

  const columns: ColumnDef<ClientRecord>[] = useMemo(
    () => [
      {
        key: "name",
        header: "Name",
        sortValue: (c) => c.name,
        render: (c) => (
          <Link
            href={`/clients/${c.id}`}
            className="font-medium text-ink hover:text-forest hover:underline"
          >
            {c.name}
          </Link>
        ),
      },
      {
        key: "phone",
        header: "Phone",
        sortValue: (c) => c.contact,
        render: (c) => (
          <div className="tabular-nums text-sm">
            <div className="text-ink">{c.contact || "—"}</div>
            {c.altContact && <div className="text-xs text-ink-muted">{c.altContact}</div>}
          </div>
        ),
      },
      {
        key: "email",
        header: "Email",
        sortValue: (c) => c.email || "",
        render: (c) => <span className="text-sm text-ink-secondary">{c.email || "—"}</span>,
      },
      {
        key: "address",
        header: "Address",
        render: (c) => (
          <span className="text-xs text-ink-muted max-w-[220px] block truncate">
            {c.address || "—"}
          </span>
        ),
      },
      {
        key: "records",
        header: "Records",
        sortValue: (c) => (c._count?.quotations || 0) + (c._count?.bills || 0),
        render: (c) => (
          <span className="text-xs text-ink-secondary tabular-nums">
            {c._count?.quotations || 0} Q · {c._count?.bills || 0} B
          </span>
        ),
      },
      {
        key: "actions",
        header: "Actions",
        align: "right",
        render: (c) => {
          const hasRecords = (c._count?.quotations || 0) > 0 || (c._count?.bills || 0) > 0;
          return (
            <div className="flex items-center justify-end gap-1">
              <Link href={`/clients/${c.id}`} className="btn-icon" title="View profile" aria-label={`View ${c.name}`}>
                <Eye size={15} />
              </Link>
              {canWrite && (
                <button
                  type="button"
                  className="btn-icon"
                  title="Edit customer"
                  aria-label={`Edit ${c.name}`}
                  onClick={() => openEditDrawer(c)}
                >
                  <Pencil size={15} />
                </button>
              )}
              {canDelete && (
                <button
                  type="button"
                  className="btn-icon text-danger-fg hover:!bg-danger-bg disabled:opacity-30"
                  title={
                    hasRecords
                      ? "Cannot delete customer with linked records"
                      : "Delete customer"
                  }
                  aria-label={`Delete ${c.name}`}
                  disabled={hasRecords}
                  onClick={() => deleteCustomer(c)}
                >
                  <Trash2 size={15} />
                </button>
              )}
            </div>
          );
        },
      },
    ],
    [canWrite, canDelete, openEditDrawer, deleteCustomer]
  );

  const tabItems = [
    { key: "customers" as const, label: "Customers", count: clients.length, icon: <Contact size={15} /> },
    ...(canViewReports
      ? [
          {
            key: "audit" as const,
            label: "Duplicate Review",
            count: issueCount,
            icon: <AlertTriangle size={15} />,
          },
        ]
      : []),
    {
      key: "unlinked" as const,
      label: "Unlinked Bills",
      count: unlinkedBills.length,
      icon: <Link2 size={15} />,
    },
  ];

  return (
    <div className="p-5 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-5">
      <PageHeader
        title="Customers"
        description={`Shared directory for Catering and Farmhouse (${clients.length} total)`}
        actions={
          <>
            <Button variant="secondary" size="sm" icon={<RefreshCw size={14} />} onClick={loadAll}>
              Refresh
            </Button>
            {canWrite && (
              <Button variant="primary" size="sm" icon={<UserPlus size={14} />} onClick={openAddDrawer}>
                Add Customer
              </Button>
            )}
          </>
        }
      />

      <Tabs items={tabItems} active={tab} onChange={setTab} />

      {loading && tab !== "customers" ? (
        <div className="card p-6 space-y-3">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-20 w-full" />
        </div>
      ) : tab === "customers" ? (
        <DataTable
          data={filteredClients}
          columns={columns}
          rowKey={(c) => c.id}
          loading={loading}
          defaultSort={{ key: "name", dir: "asc" }}
          emptyTitle="No customers found"
          emptyDescription={
            search ? "Try searching by another name, phone, or email." : "Add your first customer to get started."
          }
          emptyAction={
            canWrite && !search ? (
              <Button variant="primary" size="sm" icon={<UserPlus size={14} />} onClick={openAddDrawer}>
                Add Customer
              </Button>
            ) : undefined
          }
          toolbar={
            <div className="relative w-full sm:max-w-sm">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 !py-1.5"
                placeholder="Search name, phone, email, address..."
              />
            </div>
          }
        />
      ) : tab === "audit" ? (
        <div className="space-y-4">
          <AlertBanner tone="warning">
            Read-only review. Existing customer records are never merged or modified automatically.
          </AlertBanner>

          <section className="card overflow-hidden">
            <div className="px-5 py-3.5 border-b border-line flex items-center justify-between">
              <h2 className="text-sm font-semibold text-ink">Same Phone Number</h2>
              <Badge variant={audit?.duplicatePhones.length ? "warning" : "success"}>
                {audit?.duplicatePhones.length || 0} groups
              </Badge>
            </div>
            <div className="p-5 space-y-3">
              {!audit?.duplicatePhones.length ? (
                <p className="text-sm text-ink-muted">No duplicate normalised phone numbers found.</p>
              ) : (
                audit.duplicatePhones.map((g) => (
                  <div key={g.normalizedPhone} className="rounded-lg p-3.5 bg-subtle/60 border border-line space-y-1.5">
                    <div className="text-xs font-mono text-warning-fg font-medium">
                      Normalised phone: {g.normalizedPhone}
                    </div>
                    {g.clients.map((c) => (
                      <div key={c.id} className="text-sm flex justify-between gap-2">
                        <Link href={`/clients/${c.id}`} className="text-ink hover:text-forest hover:underline">
                          <span className="font-medium">#{c.id} {c.name}</span> · {c.contact || "No phone"}
                        </Link>
                        <span className="text-xs text-ink-muted tabular-nums">
                          {c.quotationCount} Q · {c.billCount} B
                        </span>
                      </div>
                    ))}
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="card overflow-hidden">
            <div className="px-5 py-3.5 border-b border-line flex items-center justify-between">
              <h2 className="text-sm font-semibold text-ink">Same Name</h2>
              <Badge variant={audit?.duplicateNames.length ? "warning" : "success"}>
                {audit?.duplicateNames.length || 0} groups
              </Badge>
            </div>
            <div className="p-5 space-y-3">
              {!audit?.duplicateNames.length ? (
                <p className="text-sm text-ink-muted">No customers share the same name.</p>
              ) : (
                audit.duplicateNames.map((g) => (
                  <div key={g.normalizedName} className="rounded-lg p-3.5 bg-subtle/60 border border-line space-y-1.5">
                    <div className="text-xs font-medium text-warning-fg">Name: {g.normalizedName}</div>
                    {g.clients.map((c) => (
                      <div key={c.id} className="text-sm flex justify-between gap-2">
                        <Link href={`/clients/${c.id}`} className="text-ink hover:text-forest hover:underline">
                          <span className="font-medium">#{c.id} {c.name}</span> · {c.contact || "No phone"}
                        </Link>
                        <span className="text-xs text-ink-muted tabular-nums">
                          {c.quotationCount} Q · {c.billCount} B
                        </span>
                      </div>
                    ))}
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="card overflow-hidden">
            <div className="px-5 py-3.5 border-b border-line flex items-center justify-between">
              <h2 className="text-sm font-semibold text-ink">Possible Already-Merged Records</h2>
              <Badge variant={audit?.possibleMerged.length ? "warning" : "success"}>
                {audit?.possibleMerged.length || 0} flagged
              </Badge>
            </div>
            <div className="p-5 space-y-3">
              {!audit?.possibleMerged.length ? (
                <p className="text-sm text-ink-muted">No conflicting addresses or bill names detected.</p>
              ) : (
                audit.possibleMerged.map((c) => (
                  <div key={c.id} className="rounded-lg p-3.5 bg-warning-bg/50 border border-warning-border space-y-1.5">
                    <Link href={`/clients/${c.id}`} className="text-sm text-ink font-semibold hover:text-forest hover:underline">
                      #{c.id} {c.name} · {c.contact || "No phone"}
                    </Link>
                    {c.distinctAddresses.length > 1 && (
                      <div className="text-xs text-warning-fg">
                        Distinct addresses: {c.distinctAddresses.join(" | ")}
                      </div>
                    )}
                    {c.distinctBillNames.length > 0 && (
                      <div className="text-xs text-warning-fg">
                        Different bill names: {c.distinctBillNames.join(" | ")}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      ) : (
        <div className="space-y-3">
          {unlinkedBills.length === 0 ? (
            <div className="card">
              <EmptyState
                title="All bills are linked"
                description="Every active bill is currently linked to a customer record."
              />
            </div>
          ) : (
            unlinkedBills.map((bill) => (
              <div key={bill.id} className="card p-4 sm:p-5 space-y-3.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Link href={`/bills/${bill.id}`} className="font-mono text-sm font-semibold text-forest hover:underline">
                        {bill.billNumber}
                      </Link>
                      {bill.business && (
                        <Badge variant={bill.business.name.toLowerCase().includes("farm") ? "farmhouse" : "catering"}>
                          {bill.business.name}
                        </Badge>
                      )}
                    </div>
                    <div className="text-sm text-ink">
                      Printed Name: <span className="font-semibold">{bill.customerName}</span>
                      {bill.customerAddress ? (
                        <span className="text-ink-muted"> · {bill.customerAddress}</span>
                      ) : null}
                    </div>
                  </div>
                  <div className="text-right text-sm tabular-nums">
                    <div className="font-semibold text-ink">₹{bill.finalAmount.toLocaleString("en-IN")}</div>
                    <div className="text-xs text-ink-muted">{bill.billDate}</div>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-3 border-t border-line">
                  <div className="flex gap-2">
                    <Select
                      value={selectedClientByBill[bill.id] || ""}
                      onChange={(e) =>
                        setSelectedClientByBill((prev) => ({ ...prev, [bill.id]: e.target.value }))
                      }
                    >
                      <option value="">Select existing customer...</option>
                      {clients.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} — {c.contact || "No phone"}
                        </option>
                      ))}
                    </Select>
                    <Button
                      variant="primary"
                      size="sm"
                      loading={linkingBillId === bill.id}
                      icon={<Link2 size={14} />}
                      onClick={() => linkExistingClient(bill)}
                    >
                      Link
                    </Button>
                  </div>
                  <div className="flex gap-2">
                    <Input
                      placeholder="Phone for new customer (optional)"
                      value={newPhoneByBill[bill.id] || ""}
                      onChange={(e) =>
                        setNewPhoneByBill((prev) => ({ ...prev, [bill.id]: e.target.value }))
                      }
                    />
                    <Button
                      variant="secondary"
                      size="sm"
                      loading={linkingBillId === bill.id}
                      icon={<UserPlus size={14} />}
                      onClick={() => createAndLinkClient(bill)}
                    >
                      Create New
                    </Button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Add / Edit Customer Drawer */}
      <Drawer
        open={showDrawer}
        onClose={() => setShowDrawer(false)}
        title={editingClient ? `Edit ${editingClient.name}` : "Add Customer"}
        description="Customers are shared across Catering and Farmhouse workspaces."
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setShowDrawer(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={savingClient}
              icon={<Save size={14} />}
              onClick={() => saveCustomer(false)}
            >
              {savingClient ? "Saving..." : "Save Customer"}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <FormField label="Full Name" htmlFor="cust-name" required>
            <Input
              id="cust-name"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="e.g. Rajesh Patel"
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <FormField label="Phone" htmlFor="cust-phone">
              <Input
                id="cust-phone"
                value={form.contact}
                onChange={(e) => {
                  const val = e.target.value;
                  setForm((f) => ({ ...f, contact: val }));
                  if (val.replace(/\D/g, "").length < 6) setPhoneMatches([]);
                }}
                placeholder="Primary phone"
              />
            </FormField>
            <FormField label="Alternate Phone" htmlFor="cust-alt">
              <Input
                id="cust-alt"
                value={form.altContact}
                onChange={(e) => setForm((f) => ({ ...f, altContact: e.target.value }))}
                placeholder="Optional"
              />
            </FormField>
          </div>

          {phoneMatches.length > 0 && (
            <AlertBanner tone="warning">
              Phone already exists on:{" "}
              {phoneMatches.map((m) => `${m.name} (${m.contact})`).join(", ")}.
            </AlertBanner>
          )}

          <FormField label="Email" htmlFor="cust-email">
            <Input
              id="cust-email"
              type="email"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              placeholder="Optional"
            />
          </FormField>

          <FormField label="Address" htmlFor="cust-address">
            <Textarea
              id="cust-address"
              rows={2}
              value={form.address}
              onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
              placeholder="Street, city"
            />
          </FormField>

          <FormField label="Notes" htmlFor="cust-notes">
            <Textarea
              id="cust-notes"
              rows={2}
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              placeholder="Optional internal notes"
            />
          </FormField>
        </div>
      </Drawer>

      {conflict && pendingCreateBill && (
        <CustomerConflictModal
          conflict={conflict}
          submitting={linkingBillId === pendingCreateBill.id}
          onResolve={(action) => createAndLinkClient(pendingCreateBill, action)}
          onCancel={() => {
            setConflict(null);
            setPendingCreateBill(null);
          }}
        />
      )}
    </div>
  );
}
