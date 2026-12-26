"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AlertTriangle, HelpCircle } from "lucide-react";

export interface ConfirmOptions {
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "default" | "danger";
}

type ConfirmFn = (options: string | ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn>(async () => false);

export function useConfirm() {
  return useContext(ConfirmContext);
}

export function ConfirmDialogProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<(ConfirmOptions & { open: boolean }) | null>(null);
  const resolverRef = useRef<((value: boolean) => void) | null>(null);

  const settle = useCallback((value: boolean) => {
    const resolve = resolverRef.current;
    resolverRef.current = null;
    setState(null);
    if (resolve) resolve(value);
  }, []);

  const confirm = useCallback<ConfirmFn>((options) => {
    if (resolverRef.current) {
      resolverRef.current(false);
    }
    const opts: ConfirmOptions =
      typeof options === "string"
        ? { title: "Please confirm", message: options, tone: "default" }
        : options;
    return new Promise<boolean>((resolve) => {
      resolverRef.current = resolve;
      setState({ ...opts, open: true });
    });
  }, []);

  useEffect(() => {
    if (!state?.open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") settle(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [state?.open, settle]);

  const isDanger = state?.tone === "danger";

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {state?.open && (
        <div
          className="modal-overlay"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="confirm-dialog-title"
          aria-describedby="confirm-dialog-desc"
          onClick={() => settle(false)}
        >
          <div
            className="modal-content max-w-md !p-0"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 flex items-start gap-3.5">
              <div
                className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 border ${
                  isDanger
                    ? "bg-danger-bg border-danger-border text-danger-fg"
                    : "bg-forest-soft border-[#cbd8ce] text-forest"
                }`}
              >
                {isDanger ? <AlertTriangle size={17} /> : <HelpCircle size={17} />}
              </div>
              <div className="min-w-0 flex-1">
                <h2
                  id="confirm-dialog-title"
                  className="text-sm font-semibold text-ink leading-5"
                >
                  {state.title || (isDanger ? "Confirm deletion" : "Confirm action")}
                </h2>
                <p
                  id="confirm-dialog-desc"
                  className="text-sm text-ink-secondary mt-1 leading-5 whitespace-pre-line"
                >
                  {state.message}
                </p>
              </div>
            </div>
            <div className="px-5 py-3 border-t border-line bg-sidebar/60 rounded-b-[14px] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => settle(false)}
                className="btn-secondary btn-sm"
              >
                {state.cancelLabel || "Cancel"}
              </button>
              <button
                type="button"
                autoFocus
                onClick={() => settle(true)}
                className={isDanger ? "btn-danger-solid btn-sm" : "btn-primary btn-sm"}
              >
                {state.confirmLabel || (isDanger ? "Delete" : "Confirm")}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
}
