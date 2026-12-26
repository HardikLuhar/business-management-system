"use client";

import { AlertTriangle, UserCheck, UserPen, UserPlus, X } from "lucide-react";

export interface ConflictClient {
  id: number;
  name: string;
  contact: string;
  address: string;
}

export interface CustomerConflictState {
  message: string;
  existingClient: ConflictClient;
  incoming: { name: string; contact: string; address: string };
}

interface CustomerConflictModalProps {
  conflict: CustomerConflictState;
  submitting?: boolean;
  onResolve: (action: "use_existing" | "update_name" | "create_new") => void;
  onCancel: () => void;
}

export function CustomerConflictModal({
  conflict,
  submitting = false,
  onResolve,
  onCancel,
}: CustomerConflictModalProps) {
  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" onClick={onCancel}>
      <div className="modal-content max-w-lg !p-0" onClick={(e) => e.stopPropagation()}>
        <div className="px-5 py-4 border-b border-line flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-full bg-warning-bg border border-warning-border flex items-center justify-center shrink-0 text-warning-fg">
              <AlertTriangle size={17} />
            </div>
            <div>
              <h3 className="text-ink font-semibold text-sm">Customer name conflict</h3>
              <p className="text-ink-secondary text-xs mt-0.5 leading-5">{conflict.message}</p>
            </div>
          </div>
          <button type="button" onClick={onCancel} className="btn-icon -mr-1" aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div className="rounded-lg p-3 bg-subtle/70 border border-line">
              <div className="text-[11px] font-medium text-ink-muted mb-1">
                Existing customer #{conflict.existingClient.id}
              </div>
              <div className="font-semibold text-ink">{conflict.existingClient.name}</div>
              <div className="text-xs text-ink-secondary mt-1 tabular-nums">
                {conflict.existingClient.contact || "No phone"}
              </div>
              {conflict.existingClient.address && (
                <div className="text-xs text-ink-muted mt-1 leading-4">
                  {conflict.existingClient.address}
                </div>
              )}
            </div>

            <div className="rounded-lg p-3 bg-forest-soft/70 border border-[#cbd8ce]">
              <div className="text-[11px] font-medium text-forest mb-1">Entered now</div>
              <div className="font-semibold text-ink">{conflict.incoming.name}</div>
              <div className="text-xs text-ink-secondary mt-1 tabular-nums">
                {conflict.incoming.contact || "No phone"}
              </div>
              {conflict.incoming.address && (
                <div className="text-xs text-ink-muted mt-1 leading-4">
                  {conflict.incoming.address}
                </div>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => onResolve("use_existing")}
              className="w-full btn-primary !justify-start text-sm !py-2.5"
            >
              <UserCheck size={16} className="shrink-0" />
              <span className="truncate">
                Use existing &ldquo;{conflict.existingClient.name}&rdquo; (keep existing name)
              </span>
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => onResolve("update_name")}
              className="w-full btn-secondary !justify-start text-sm !py-2.5"
            >
              <UserPen size={16} className="shrink-0" />
              <span className="truncate">
                Rename existing customer to &ldquo;{conflict.incoming.name}&rdquo;
              </span>
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => onResolve("create_new")}
              className="w-full btn-secondary !justify-start text-sm !py-2.5"
            >
              <UserPlus size={16} className="shrink-0" />
              <span className="truncate">
                Create separate new customer &ldquo;{conflict.incoming.name}&rdquo;
              </span>
            </button>
          </div>
        </div>

        <div className="px-5 py-3 border-t border-line bg-sidebar/60 rounded-b-[14px] flex justify-end">
          <button type="button" onClick={onCancel} className="btn-ghost btn-sm">
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
