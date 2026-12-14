"use client";

import { useMemo, useState, type ReactNode } from "react";

export type SortDirection = "asc" | "desc";

export interface DesktopTableColumn<T> {
  key: string;
  header: string;
  align?: "left" | "center" | "right";
  sortValue?: (row: T) => string | number;
  render: (row: T, index: number) => ReactNode;
  headerClassName?: string;
  cellClassName?: string;
}

interface DesktopTableProps<T> {
  rows: T[];
  columns: DesktopTableColumn<T>[];
  rowKey: (row: T) => string | number;
  searchQuery?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  filterControls?: ReactNode;
  toolbarExtra?: ReactNode;
  defaultSortKey?: string;
  defaultSortDirection?: SortDirection;
  defaultPageSize?: number;
  emptyMessage?: string;
  onRowClick?: (row: T) => void;
  footer?: ReactNode;
}

const PAGE_SIZES = [10, 25, 50, 0] as const;

export function DesktopTable<T>({
  rows,
  columns,
  rowKey,
  searchQuery,
  onSearchChange,
  searchPlaceholder = "Search records...",
  filterControls,
  toolbarExtra,
  defaultSortKey,
  defaultSortDirection = "desc",
  defaultPageSize = 10,
  emptyMessage = "No matching records found.",
  onRowClick,
  footer,
}: DesktopTableProps<T>) {
  const [sortKey, setSortKey] = useState<string | null>(defaultSortKey ?? null);
  const [sortDirection, setSortDirection] =
    useState<SortDirection>(defaultSortDirection);
  const [pageSize, setPageSize] = useState<number>(defaultPageSize);
  const [page, setPage] = useState<number>(1);

  const sortedRows = useMemo(() => {
    if (!sortKey) return rows;
    const col = columns.find((c) => c.key === sortKey);
    if (!col?.sortValue) return rows;
    const getVal = col.sortValue;
    return [...rows].sort((a, b) => {
      const av = getVal(a);
      const bv = getVal(b);
      if (typeof av === "number" && typeof bv === "number") {
        return sortDirection === "asc" ? av - bv : bv - av;
      }
      const cmp = String(av).localeCompare(String(bv), undefined, {
        numeric: true,
        sensitivity: "base",
      });
      return sortDirection === "asc" ? cmp : -cmp;
    });
  }, [rows, columns, sortKey, sortDirection]);

  const effectivePageSize = pageSize === 0 ? Math.max(1, sortedRows.length) : pageSize;
  const totalPages = Math.max(1, Math.ceil(sortedRows.length / effectivePageSize));
  const safePage = Math.min(page, totalPages);

  const pagedRows = useMemo(() => {
    if (pageSize === 0) return sortedRows;
    const start = (safePage - 1) * effectivePageSize;
    return sortedRows.slice(start, start + effectivePageSize);
  }, [sortedRows, pageSize, safePage, effectivePageSize]);

  const handleSort = (key: string) => {
    if (sortKey === key) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDirection("asc");
    }
    setPage(1);
  };

  const startItem =
    sortedRows.length === 0 ? 0 : (safePage - 1) * effectivePageSize + 1;
  const endItem =
    pageSize === 0
      ? sortedRows.length
      : Math.min(sortedRows.length, safePage * effectivePageSize);

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
      {(onSearchChange || filterControls || toolbarExtra) && (
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-0">
            {onSearchChange && (
              <div className="relative w-full max-w-xs">
                <svg
                  className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" strokeLinecap="round" />
                </svg>
                <input
                  type="text"
                  value={searchQuery ?? ""}
                  onChange={(e) => {
                    onSearchChange(e.target.value);
                    setPage(1);
                  }}
                  placeholder={searchPlaceholder}
                  className="w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 py-1.5 text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                />
              </div>
            )}
            {filterControls}
          </div>
          {toolbarExtra && (
            <div className="flex items-center gap-2 shrink-0">{toolbarExtra}</div>
          )}
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {columns.map((col) => {
                const sortable = Boolean(col.sortValue);
                const isSorted = sortKey === col.key;
                const alignClass =
                  col.align === "right"
                    ? "text-right"
                    : col.align === "center"
                      ? "text-center"
                      : "text-left";
                return (
                  <th
                    key={col.key}
                    className={`px-4 py-3 whitespace-nowrap ${alignClass} ${col.headerClassName ?? ""}`}
                  >
                    {sortable ? (
                      <button
                        type="button"
                        onClick={() => handleSort(col.key)}
                        className={`inline-flex items-center gap-1 hover:text-slate-800 transition cursor-pointer ${
                          col.align === "right"
                            ? "flex-row-reverse"
                            : col.align === "center"
                              ? "justify-center"
                              : ""
                        }`}
                      >
                        <span>{col.header}</span>
                        <span className="text-[10px] text-slate-400">
                          {isSorted
                            ? sortDirection === "asc"
                              ? "▲"
                              : "▼"
                            : "⇅"}
                        </span>
                      </button>
                    ) : (
                      col.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs sm:text-[13px] text-slate-700">
            {pagedRows.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-4 py-10 text-center text-xs font-medium text-slate-500"
                >
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              pagedRows.map((row, idx) => {
                const globalIndex =
                  pageSize === 0
                    ? idx
                    : (safePage - 1) * effectivePageSize + idx;
                return (
                  <tr
                    key={rowKey(row)}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    className={`transition-colors ${
                      onRowClick
                        ? "hover:bg-blue-50/50 cursor-pointer"
                        : "hover:bg-slate-50/70"
                    }`}
                  >
                    {columns.map((col) => {
                      const alignClass =
                        col.align === "right"
                          ? "text-right"
                          : col.align === "center"
                            ? "text-center"
                            : "text-left";
                      return (
                        <td
                          key={col.key}
                          className={`px-4 py-3 ${alignClass} ${col.cellClassName ?? ""}`}
                        >
                          {col.render(row, globalIndex)}
                        </td>
                      );
                    })}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {footer && (
        <div className="px-4 py-2.5 border-t border-slate-200 bg-slate-50/60">
          {footer}
        </div>
      )}

      <div className="px-4 py-2.5 border-t border-slate-200 bg-white flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
        <div className="flex items-center gap-2">
          <span className="tabular-nums">
            Showing <strong className="text-slate-900">{startItem}</strong>–
            <strong className="text-slate-900">{endItem}</strong> of{" "}
            <strong className="text-slate-900">{sortedRows.length}</strong>
          </span>
          <span className="text-slate-300">|</span>
          <label className="inline-flex items-center gap-1.5">
            <span>Rows:</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            >
              {PAGE_SIZES.map((size) => (
                <option key={size} value={size}>
                  {size === 0 ? "All" : size}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            Previous
          </button>
          <span className="px-2 tabular-nums font-medium text-slate-700">
            Page {safePage} of {totalPages}
          </span>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
