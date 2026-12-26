"use client";

import { useEffect, useRef, useState, useCallback, ReactNode, RefObject } from "react";
import { createPortal } from "react-dom";

interface PortalDropdownProps {
  isOpen: boolean;
  onClose: () => void;
  triggerRef: RefObject<HTMLElement | null>;
  children: ReactNode;
  width?: number;
  className?: string;
}

export function PortalDropdown({
  isOpen,
  onClose,
  triggerRef,
  children,
  width = 220,
  className = "",
}: PortalDropdownProps) {
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const updateCoords = useCallback(() => {
    if (!triggerRef.current) return;
    const triggerRect = triggerRef.current.getBoundingClientRect();

    let left = triggerRect.right - width;
    let top = triggerRect.bottom + 6;

    if (left < 12) {
      left = Math.max(12, triggerRect.left);
    }

    if (left + width > window.innerWidth - 12) {
      left = window.innerWidth - width - 12;
    }

    if (dropdownRef.current) {
      const dropdownHeight = dropdownRef.current.offsetHeight;
      if (top + dropdownHeight > window.innerHeight - 12) {
        top = Math.max(12, triggerRect.top - dropdownHeight - 6);
      }
    }

    setCoords({ top, left });
  }, [triggerRef, width]);

  useEffect(() => {
    if (!isOpen) return;

    const rafId = requestAnimationFrame(updateCoords);
    window.addEventListener("scroll", updateCoords, true);
    window.addEventListener("resize", updateCoords, true);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", updateCoords, true);
      window.removeEventListener("resize", updateCoords, true);
    };
  }, [isOpen, updateCoords, children]);

  useEffect(() => {
    if (!isOpen) return;

    const handleOutsideClick = (e: MouseEvent) => {
      if (
        triggerRef.current?.contains(e.target as Node) ||
        dropdownRef.current?.contains(e.target as Node)
      ) {
        return;
      }
      onClose();
    };

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };

    const timer = setTimeout(() => {
      document.addEventListener("mousedown", handleOutsideClick);
      document.addEventListener("keydown", handleKey);
    }, 0);

    return () => {
      clearTimeout(timer);
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, [isOpen, onClose, triggerRef]);

  if (typeof document === "undefined" || !isOpen) return null;

  return createPortal(
    <div
      ref={dropdownRef}
      style={{
        position: "fixed",
        top: coords ? `${coords.top}px` : "-9999px",
        left: coords ? `${coords.left}px` : "-9999px",
        width: `${width}px`,
        zIndex: 9999,
      }}
      className={`rounded-xl bg-card border border-line shadow-[0_10px_30px_rgba(24,36,30,0.12),0_1px_3px_rgba(24,36,30,0.06)] p-1.5 animate-fade-in ${className}`}
    >
      {children}
    </div>,
    document.body
  );
}
