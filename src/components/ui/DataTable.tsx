"use client";

import { useMemo, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from "lucide-react";
import { EmptyState, Skeleton } from "./States";

export interface ColumnDef<T> {
  key: string;
  header: ReactNode;
  align?: "left" | "center" | "right";
  className?: string;
  headerClassName?: string;
  sortValue?: (row: T) => string | number | null | undefined;
  render: (row: T) => ReactNode;
}

export interface DataTableProps<T> {
  data: T[];
  columns: ColumnDef<T>[];
  rowKey: (row: T) => string | number;
  loading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
  emptyIcon?: ReactNode;
  onRowClick?: (row: T) => void;
  toolbar?: ReactNode;
  pageSize?: number;
  defaultSort?: { key: string; dir: "asc" | "desc" };
  selectable?: boolean;
  selectedKeys?: Set<string | number>;
  onSelectedKeysChange?: (next: Set<string | number>) => void;
  bulkActions?: (selectedRows: T[], clearSelection: () => void) => ReactNode;
  footer?: ReactNode;
}

export function DataTable<T>({
  data,
  columns,
  rowKey,
  loading = false,
  emptyTitle = "No records found",
  emptyDescription,
  emptyAction,
  emptyIcon,
  onRowClick,
  toolbar,
  pageSize = 20,
  defaultSort,
  selectable = false,
  selectedKeys,
  onSelectedKeysChange,
  bulkActions,
  footer,
}: DataTableProps<T>) {
  const [sort, setSort] = useState<{ key: string; dir: "asc" | "desc" } | null>(defaultSort ?? null);
  const [page, setPage] = useState(1);

  const sorted = useMemo(() => {
    if (!sort) return data;
    const col = columns.find((c) => c.key === sort.key);
    if (!col || !col.sortValue) return data;
    const copy = [...data];
    copy.sort((a, b) => {
      const av = col.sortValue!(a);
      const bv = col.sortValue!(b);
      if (av == null && bv == null) return 0;
      if (av == null) return 1;
      if (bv == null) return -1;
      const cmp =
        typeof av === "number" && typeof bv === "number"
          ? av - bv
          : String(av).localeCompare(String(bv), undefined, { numeric: true, sensitivity: "base" });
      return sort.dir === "asc" ? cmp : -cmp;
    });
    return copy;
  }, [data, columns, sort]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;
  const paged = useMemo(
    () => (pageSize > 0 ? sorted.slice(start, start + pageSize) : sorted),
    [sorted, start, pageSize]
  );

  const toggleSort = (key: string) => {
    setPage(1);
    setSort((prev) => {
      if (!prev || prev.key !== key) return { key, dir: "asc" };
      if (prev.dir === "asc") return { key, dir: "desc" };
      return null;
    });
  };

  const allVisibleSelected =
    selectable && selectedKeys && paged.length > 0 && paged.every((row) => selectedKeys.has(rowKey(row)));

  const toggleAllVisible = () => {
    if (!onSelectedKeysChange || !selectedKeys) return;
    const next = new Set(selectedKeys);
    if (allVisibleSelected) {
      paged.forEach((r) => next.delete(rowKey(r)));
    } else {
      paged.forEach((r) => next.add(rowKey(r)));
    }
    onSelectedKeysChange(next);
  };

  const toggleOne = (key: string | number) => {
    if (!onSelectedKeysChange || !selectedKeys) return;
    const next = new Set(selectedKeys);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    onSelectedKeysChange(next);
  };

  const selectedRows = useMemo(() => {
    if (!selectable || !selectedKeys || selectedKeys.size === 0) return [];
    return data.filter((r) => selectedKeys.has(rowKey(r)));
  }, [data, selectable, selectedKeys, rowKey]);

  const alignClass = (align?: "left" | "center" | "right") =>
    align === "right" ? "text-right" : align === "center" ? "text-center" : "text-left";

  return (
    <div className="card overflow-hidden">
      {toolbar && (
        <div className="px-4 py-3 border-b border-line bg-card flex flex-wrap items-center justify-between gap-2.5">
          {toolbar}
        </div>
      )}

      {selectable && selectedRows.length > 0 && bulkActions && (
        <div className="px-4 py-2.5 border-b border-line bg-forest-soft/70 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-medium text-forest tabular-nums">
            {selectedRows.length} selected
          </span>
          <div className="flex items-center gap-2">
            {bulkActions(selectedRows, () => onSelectedKeysChange?.(new Set()))}
          </div>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="data-table">
          <thead>
            <tr>
              {selectable && (
                <th className="w-10 !pr-0">
                  <input
                    type="checkbox"
                    aria-label="Select all rows on this page"
                    checked={Boolean(allVisibleSelected)}
                    onChange={toggleAllVisible}
                    className="rounded border-line-strong text-forest focus:ring-forest cursor-pointer"
                  />
                </th>
              )}
              {columns.map((col) => {
                const isSorted = sort?.key === col.key;
                return (
                  <th
                    key={col.key}
                    className={`${alignClass(col.align)} ${col.headerClassName || ""}`.trim()}
                  >
                    {col.sortValue ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(col.key)}
                        className={`inline-flex items-center gap-1 font-semibold hover:text-ink transition-colors cursor-pointer ${
                          col.align === "right" ? "ml-auto" : ""
                        }`}
                      >
                        <span>{col.header}</span>
                        {isSorted ? (
                          sort?.dir === "asc" ? (
                            <ArrowUp size={13} className="text-forest" />
                          ) : (
                            <ArrowDown size={13} className="text-forest" />
                          )
                        ) : (
                          <ArrowUpDown size={12} className="opacity-40" />
                        )}
                      </button>
                    ) : (
                      col.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 5 }).map((_, idx) => (
                <tr key={`skel-${idx}`}>
                  {selectable && (
                    <td className="w-10 !pr-0">
                      <Skeleton className="h-4 w-4 rounded" />
                    </td>
                  )}
                  {columns.map((col) => (
                    <td key={`${col.key}-${idx}`}>
                      <Skeleton className="h-4 w-full max-w-[160px]" />
                    </td>
                  ))}
                </tr>
              ))
            ) : paged.length === 0 ? (
              <tr>
                <td colSpan={columns.length + (selectable ? 1 : 0)} className="!p-0">
                  <EmptyState
                    icon={emptyIcon}
                    title={emptyTitle}
                    description={emptyDescription}
                    action={emptyAction}
                  />
                </td>
              </tr>
            ) : (
              paged.map((row) => {
                const key = rowKey(row);
                const checked = selectedKeys?.has(key) ?? false;
                return (
                  <tr
                    key={key}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    className={`${onRowClick ? "cursor-pointer" : ""} ${checked ? "bg-forest-soft/35" : ""}`.trim()}
                  >
                    {selectable && (
                      <td className="w-10 !pr-0" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          aria-label="Select row"
                          checked={checked}
                          onChange={() => toggleOne(key)}
                          className="rounded border-line-strong text-forest focus:ring-forest cursor-pointer"
                        />
                      </td>
                    )}
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={`${alignClass(col.align)} ${col.className || ""}`.trim()}
                      >
                        {col.render(row)}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {footer}

      {!loading && pageSize > 0 && sorted.length > pageSize && (
        <div className="px-4 py-2.5 border-t border-line bg-sidebar/60 flex items-center justify-between gap-3 text-xs text-ink-secondary">
          <span className="tabular-nums">
            Showing {start + 1}–{Math.min(start + pageSize, sorted.length)} of {sorted.length}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="btn-secondary !px-2 !py-1 !text-xs"
            >
              <ChevronLeft size={14} />
              Prev
            </button>
            <span className="px-2 tabular-nums text-ink-muted">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="btn-secondary !px-2 !py-1 !text-xs"
            >
              Next
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
