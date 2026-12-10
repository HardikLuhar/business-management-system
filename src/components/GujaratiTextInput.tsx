"use client";

import React, { useEffect, useRef, useState } from "react";
import { useGujaratiTyping } from "@/components/GujaratiTypingContext";

interface GujaratiTextInputProps {
  as?: "input" | "textarea";
  enabled?: boolean;
  value: string;
  onValueChange: (nextValue: string) => void;
  wrapperClassName?: string;
  className?: string;
  placeholder?: string;
  rows?: number;
  disabled?: boolean;
  autoFocus?: boolean;
  name?: string;
  id?: string;
  leadingIcon?: React.ReactNode;
  onKeyDown?: React.KeyboardEventHandler<HTMLInputElement | HTMLTextAreaElement>;
  onFocus?: React.FocusEventHandler<HTMLInputElement | HTMLTextAreaElement>;
  onBlur?: React.FocusEventHandler<HTMLInputElement | HTMLTextAreaElement>;
}

interface ActiveRange {
  start: number;
  end: number;
  query: string;
}

const INPUT_TOOLS_URL = "https://inputtools.google.com/request";
const DEBOUNCE_MS = 300;
const ENGLISH_SEGMENT_REGEX = /^([ \t]*)([A-Za-z]+(?:[ \t]+[A-Za-z]+)*)([ \t]*)$/;

function parseInputToolsResponse(data: unknown): string[] {
  if (!Array.isArray(data) || data[0] !== "SUCCESS" || !Array.isArray(data[1])) {
    return [];
  }

  const entries = data[1] as unknown[];
  const tokenCandidates: string[][] = [];

  for (const entry of entries) {
    if (Array.isArray(entry) && Array.isArray(entry[1])) {
      const list = (entry[1] as unknown[]).filter(
        (candidate): candidate is string =>
          typeof candidate === "string" && candidate.trim().length > 0
      );
      if (list.length > 0) {
        tokenCandidates.push(list);
      }
    }
  }

  if (tokenCandidates.length === 0) return [];
  if (tokenCandidates.length === 1) {
    return Array.from(new Set(tokenCandidates[0])).slice(0, 5);
  }

  // If multi-word input was split into word tuples, keep prefix top choice + last word variants.
  const prefix = tokenCandidates
    .slice(0, -1)
    .map((cands) => cands[0].trim())
    .join(" ");
  const lastCands = tokenCandidates[tokenCandidates.length - 1];
  const combined = lastCands.map((last) => `${prefix} ${last.trim()}`.trim());
  return Array.from(new Set(combined)).slice(0, 5);
}

function resolveActiveEnglishRange(
  text: string,
  caret: number,
  anchor: number
): ActiveRange | null {
  const safeAnchor = Math.max(0, Math.min(anchor, caret));
  const rawSegment = text.slice(safeAnchor, caret);
  if (!rawSegment) return null;

  const match = rawSegment.match(ENGLISH_SEGMENT_REGEX);
  if (!match) return null;

  const leadingWs = match[1].length;
  const englishWords = match[2];
  const trailingWs = match[3].length;

  return {
    start: safeAnchor + leadingWs,
    end: caret - trailingWs,
    query: englishWords.replace(/\s+/g, " ").trim(),
  };
}

export function GujaratiTextInput({
  as = "input",
  enabled,
  value,
  onValueChange,
  wrapperClassName = "relative w-full",
  className,
  placeholder,
  rows,
  disabled,
  autoFocus,
  name,
  id,
  leadingIcon,
  onKeyDown,
  onFocus,
  onBlur,
}: GujaratiTextInputProps) {
  const { gujaratiTypingEnabled } = useGujaratiTyping();
  const isEnabled = enabled ?? gujaratiTypingEnabled;
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const typingAnchorRef = useRef<number | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);

  const [activeRange, setActiveRange] = useState<ActiveRange | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);

  const clearTransliteration = () => {
    requestIdRef.current += 1;
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setActiveRange(null);
    setSuggestions([]);
  };

  useEffect(() => {
    const queryText = isEnabled ? activeRange?.query : undefined;
    if (!queryText) {
      requestIdRef.current += 1;
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
      return;
    }

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      return;
    }

    const reqId = ++requestIdRef.current;
    const timer = setTimeout(async () => {
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        const url = `${INPUT_TOOLS_URL}?text=${encodeURIComponent(
          queryText
        )}&itc=gu-t-i0-und&num=5`;
        const response = await fetch(url, {
          method: "GET",
          signal: controller.signal,
        });

        if (!response.ok) {
          if (!controller.signal.aborted && reqId === requestIdRef.current) {
            setSuggestions([]);
          }
          return;
        }

        const data: unknown = await response.json();
        if (controller.signal.aborted || reqId !== requestIdRef.current) {
          return;
        }

        setSuggestions(parseInputToolsResponse(data));
      } catch {
        // Silently allow uninterrupted normal typing if offline, aborted, or request fails.
        if (!controller.signal.aborted && reqId === requestIdRef.current) {
          setSuggestions([]);
        }
      }
    }, DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      abortControllerRef.current?.abort();
    };
  }, [isEnabled, activeRange?.query]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const handleFocus: React.FocusEventHandler<HTMLInputElement | HTMLTextAreaElement> = (e) => {
    const caret = e.target.selectionStart ?? e.target.value.length;
    typingAnchorRef.current = caret;
    clearTransliteration();
    onFocus?.(e);
  };

  const handleBlur: React.FocusEventHandler<HTMLInputElement | HTMLTextAreaElement> = (e) => {
    typingAnchorRef.current = null;
    clearTransliteration();
    onBlur?.(e);
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const nextValue = e.target.value;
    const caret = e.target.selectionStart ?? nextValue.length;
    onValueChange(nextValue);

    if (!isEnabled) {
      return;
    }

    let anchor = typingAnchorRef.current;
    const isDeletion = nextValue.length < value.length;
    if (anchor === null) {
      // Handle typing that started before `enabled` finished loading from settings
      anchor = Math.max(0, caret - 1);
      typingAnchorRef.current = anchor;
    } else if (caret < anchor) {
      if (isDeletion) {
        typingAnchorRef.current = caret;
        clearTransliteration();
        return;
      }
      anchor = Math.max(0, caret - 1);
      typingAnchorRef.current = anchor;
    }

    const nextRange = resolveActiveEnglishRange(nextValue, caret, anchor);
    if (!nextRange) {
      typingAnchorRef.current = caret;
      clearTransliteration();
      return;
    }

    setActiveRange(nextRange);
  };

  const handleKeyDown: React.KeyboardEventHandler<HTMLInputElement | HTMLTextAreaElement> = (e) => {
    if (isEnabled && (e.key === "Enter" || e.key === "Escape")) {
      clearTransliteration();
      const caret = e.currentTarget.selectionStart ?? value.length;
      typingAnchorRef.current = caret;
    }
    onKeyDown?.(e);
  };

  const handlePointerOrNavReset = (
    el: HTMLInputElement | HTMLTextAreaElement
  ) => {
    if (!isEnabled) return;
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? start;
    if (
      !activeRange ||
      start !== end ||
      start < activeRange.start ||
      start > activeRange.end
    ) {
      typingAnchorRef.current = start;
      if (activeRange) {
        clearTransliteration();
      }
    }
  };

  const applySuggestion = (suggestion: string) => {
    if (!activeRange) return;
    const { start, end } = activeRange;
    const nextValue = value.slice(0, start) + suggestion + value.slice(end);
    const trailingSpaceMatch = value.slice(end).match(/^[ \t]+/);
    const nextCaret =
      start + suggestion.length + (trailingSpaceMatch ? trailingSpaceMatch[0].length : 0);

    typingAnchorRef.current = nextCaret;
    clearTransliteration();
    onValueChange(nextValue);

    requestAnimationFrame(() => {
      const el = inputRef.current;
      if (el) {
        el.focus();
        el.setSelectionRange(nextCaret, nextCaret);
      }
    });
  };

  const handleNavKeyUp: React.KeyboardEventHandler<HTMLInputElement | HTMLTextAreaElement> = (
    e
  ) => {
    if (
      e.key === "ArrowLeft" ||
      e.key === "ArrowRight" ||
      e.key === "ArrowUp" ||
      e.key === "ArrowDown" ||
      e.key === "Home" ||
      e.key === "End"
    ) {
      handlePointerOrNavReset(e.currentTarget);
    }
  };

  const visibleSuggestions =
    isEnabled &&
    activeRange?.query &&
    !(typeof navigator !== "undefined" && navigator.onLine === false)
      ? suggestions
      : [];

  return (
    <div className={wrapperClassName}>
      <div className={leadingIcon ? "relative" : undefined}>
        {leadingIcon}
        {as === "textarea" ? (
          <textarea
            ref={(el) => {
              inputRef.current = el;
            }}
            id={id}
            name={name}
            value={value}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            onKeyUp={handleNavKeyUp}
            onFocus={handleFocus}
            onBlur={handleBlur}
            onMouseUp={(e) => handlePointerOrNavReset(e.currentTarget)}
            className={className}
            placeholder={placeholder}
            rows={rows}
            disabled={disabled}
            autoFocus={autoFocus}
          />
        ) : (
          <input
            ref={(el) => {
              inputRef.current = el;
            }}
            id={id}
            name={name}
            value={value}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            onKeyUp={handleNavKeyUp}
            onFocus={handleFocus}
            onBlur={handleBlur}
            onMouseUp={(e) => handlePointerOrNavReset(e.currentTarget)}
            className={className}
            placeholder={placeholder}
            disabled={disabled}
            autoFocus={autoFocus}
          />
        )}
      </div>

      {visibleSuggestions.length > 0 && activeRange && (
        <div
          className="mt-1.5 flex flex-wrap items-center gap-1.5 rounded-xl bg-surface-800/95 border border-surface-500/40 px-2.5 py-2 shadow-xl"
          role="listbox"
          aria-label="Gujarati typing suggestions"
        >
          <span className="text-[11px] text-surface-300 mr-1">Gujarati:</span>
          {visibleSuggestions.map((suggestion, idx) => (
            <button
              key={`${suggestion}-${idx}`}
              type="button"
              role="option"
              aria-selected={false}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => applySuggestion(suggestion)}
              className="px-2.5 py-1 rounded-lg bg-surface-700 hover:bg-brand-500/20 text-white hover:text-brand-300 border border-surface-500/30 hover:border-brand-500/40 text-sm transition-colors cursor-pointer"
            >
              {suggestion}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
