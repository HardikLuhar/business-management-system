"use client";

// Adds Gujarati suggestions to every text box in the app. Add it once in layout.tsx.
import { useEffect, useState, useSyncExternalStore } from "react";
import { suggestGujarati } from "@/lib/gujarati";

type Field = HTMLInputElement | HTMLTextAreaElement;
type Bar = { field: Field; start: number; end: number; options: string[]; top: number; left: number };

const STORAGE_KEY = "gujaratiTyping";
const CHANGE_EVENT = "gujarati-toggle";

function subscribe(callback: () => void) {
  window.addEventListener(CHANGE_EVENT, callback);
  return () => window.removeEventListener(CHANGE_EVENT, callback);
}
const isOn = () => localStorage.getItem(STORAGE_KEY) === "on";

function isTextField(el: EventTarget | null): el is Field {
  if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) return false;
  if (el.readOnly || el.disabled || el.hasAttribute("data-no-gujarati")) return false;
  return el instanceof HTMLTextAreaElement || el.type === "text" || el.type === "search";
}

function readBar(field: Field): Bar | null {
  const end = field.selectionStart ?? field.value.length;
  const match = field.value.slice(0, end).match(/[A-Za-z]+(?:[ \t]+[A-Za-z]+)*[ \t]*$/);
  if (!match) return null;
  const box = field.getBoundingClientRect();
  const clampedTop = Math.max(8, Math.min(box.bottom + 4, window.innerHeight - 52));
  const clampedLeft = Math.max(8, Math.min(box.left, window.innerWidth - 320));
  return {
    field,
    start: end - match[0].length,
    end,
    options: suggestGujarati(match[0]),
    top: clampedTop,
    left: clampedLeft,
  };
}

export function GujaratiTyping() {
  const on = useSyncExternalStore(subscribe, isOn, () => false);
  const [bar, setBar] = useState<Bar | null>(null);

  useEffect(() => {
    if (!on) return;
    const update = (e: Event) => {
      if (isTextField(e.target)) setBar(readBar(e.target));
    };
    const hide = () => setBar(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") hide();
    };
    document.addEventListener("input", update, true);
    document.addEventListener("focusout", hide, true);
    document.addEventListener("scroll", hide, true);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("input", update, true);
      document.removeEventListener("focusout", hide, true);
      document.removeEventListener("scroll", hide, true);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [on]);

  function choose(option: string) {
    if (!bar) return;
    const { field, start, end } = bar;
    const next = field.value.slice(0, start) + option + " " + field.value.slice(end);
    const prototype = field instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(prototype, "value")!.set!.call(field, next);
    field.dispatchEvent(new Event("input", { bubbles: true }));
    const cursor = start + option.length + 1;
    field.focus();
    field.setSelectionRange(cursor, cursor);
    setBar(null);
  }

  function toggle() {
    localStorage.setItem(STORAGE_KEY, on ? "off" : "on");
    window.dispatchEvent(new Event(CHANGE_EVENT));
    setBar(null);
  }

  return (
    <>
      <button
        type="button"
        onClick={toggle}
        aria-pressed={on}
        className={`no-print fixed bottom-4 right-4 z-[90] rounded-full px-3.5 py-1.5 text-xs font-medium border shadow-[0_2px_10px_rgba(24,36,30,0.08)] cursor-pointer transition-colors ${
          on
            ? "bg-forest text-white border-forest hover:bg-forest-hover"
            : "bg-card text-ink-secondary border-line-strong hover:bg-subtle hover:text-ink"
        }`}
      >
        ગુજરાતી: {on ? "ON" : "OFF"}
      </button>
      {on && bar && bar.options.length > 0 && (
        <div
          style={{ position: "fixed", top: bar.top, left: bar.left, zIndex: 10000 }}
          className="no-print flex gap-1 rounded-lg border border-line bg-card p-1 shadow-[0_8px_24px_rgba(24,36,30,0.12)]"
        >
          {bar.options.map((option) => (
            <button
              key={option}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(option)}
              className="rounded-md px-2 py-1 text-sm text-ink hover:bg-forest-soft hover:text-forest cursor-pointer transition-colors"
            >
              {option}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
