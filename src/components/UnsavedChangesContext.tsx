"use client";

import {
  createContext,
  useCallback,
  useContext,
  useRef,
  type ReactNode,
} from "react";
import { useConfirm } from "@/components/ui/ConfirmDialog";

interface UnsavedChangesContextValue {
  setDirty: (formKey: string, isDirty: boolean) => void;
  hasUnsavedChanges: () => boolean;
  confirmDiscardIfDirty: (message?: string) => Promise<boolean>;
}

const UnsavedChangesContext = createContext<UnsavedChangesContextValue>({
  setDirty: () => {},
  hasUnsavedChanges: () => false,
  confirmDiscardIfDirty: async () => true,
});

export function UnsavedChangesProvider({ children }: { children: ReactNode }) {
  const dirtyKeysRef = useRef<Set<string>>(new Set());
  const confirm = useConfirm();

  const setDirty = useCallback((formKey: string, isDirty: boolean) => {
    if (isDirty) {
      dirtyKeysRef.current.add(formKey);
    } else {
      dirtyKeysRef.current.delete(formKey);
    }
  }, []);

  const hasUnsavedChanges = useCallback(() => dirtyKeysRef.current.size > 0, []);

  const confirmDiscardIfDirty = useCallback(
    async (message?: string) => {
      if (dirtyKeysRef.current.size === 0) return true;
      const ok = await confirm({
        title: "Unsaved changes",
        message:
          message ||
          "You have unsaved changes in this form. Switching businesses may discard them. Continue?",
        confirmLabel: "Switch anyway",
        cancelLabel: "Stay here",
        tone: "danger",
      });
      if (ok) {
        dirtyKeysRef.current.clear();
      }
      return ok;
    },
    [confirm]
  );

  return (
    <UnsavedChangesContext.Provider
      value={{ setDirty, hasUnsavedChanges, confirmDiscardIfDirty }}
    >
      {children}
    </UnsavedChangesContext.Provider>
  );
}

export function useUnsavedChanges() {
  return useContext(UnsavedChangesContext);
}
