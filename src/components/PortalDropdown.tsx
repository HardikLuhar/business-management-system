"use client";

import React, { useEffect, useState, useRef } from "react";
import { createPortal } from "react-dom";

interface PortalDropdownProps {
  isOpen: boolean;
  onClose: () => void;
  triggerRef: React.RefObject<HTMLElement | null>;
  children: React.ReactNode;
  width?: number; // Custom width in pixels
  className?: string; // Additional classes for the container
}

export function PortalDropdown({
  isOpen,
  onClose,
  triggerRef,
  children,
  width = 224,
  className = "",
}: PortalDropdownProps) {
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    return () => setMounted(false);
  }, []);

  const updateCoords = () => {
    if (!triggerRef.current) return;
    const triggerRect = triggerRef.current.getBoundingClientRect();
    
    // Calculate right-aligned left coordinate
    let left = triggerRect.right - width;
    let top = triggerRect.bottom + 8; // 8px margin below trigger
    
    // Viewport boundary checks
    if (left < 16) {
      left = Math.max(16, triggerRect.left);
    }
    
    if (left + width > window.innerWidth - 16) {
      left = window.innerWidth - width - 16;
    }
    
    // If it goes off-screen to the bottom, render it above the trigger
    if (dropdownRef.current) {
      const dropdownHeight = dropdownRef.current.offsetHeight;
      if (top + dropdownHeight > window.innerHeight - 16) {
        top = triggerRect.top - dropdownHeight - 8;
      }
    }

    setCoords({ top, left });
  };

  // Recalculate on mount/open/scroll/resize
  useEffect(() => {
    if (!isOpen) return;
    
    updateCoords();
    
    // Use capture phase to catch scroll events in scrollable containers
    window.addEventListener("scroll", updateCoords, true);
    window.addEventListener("resize", updateCoords, true);
    
    return () => {
      window.removeEventListener("scroll", updateCoords, true);
      window.removeEventListener("resize", updateCoords, true);
    };
  }, [isOpen, width]);

  // Also update coordinates when children/dropdown ref rendering completes
  useEffect(() => {
    if (isOpen) {
      updateCoords();
    }
  }, [isOpen, children]);

  // Click outside handler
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

    document.addEventListener("mousedown", handleOutsideClick);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, [isOpen, onClose, triggerRef]);

  if (!mounted || !isOpen) return null;

  return createPortal(
    <div
      ref={dropdownRef}
      className={`fixed z-[9999] glass-card rounded-xl p-2 animate-fade-in shadow-xl select-none ${className}`}
      style={{
        width: `${width}px`,
        top: coords ? `${coords.top}px` : "-9999px",
        left: coords ? `${coords.left}px` : "-9999px",
        transform: "none",
      }}
    >
      {children}
    </div>,
    document.body
  );
}
