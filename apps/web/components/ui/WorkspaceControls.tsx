"use client";

import React from "react";

/* Tabs */
export type TabItem = {
  id: string;
  label: string;
  count?: number;
};

export function Tabs({
  items,
  activeId,
  onChange,
  ariaLabel = "Workspace sections",
}: {
  items: TabItem[];
  activeId: string;
  onChange: (id: string) => void;
  ariaLabel?: string;
}) {
  return (
    <div className="sd-tabs" role="tablist" aria-label={ariaLabel}>
      {items.map((item) => {
        const active = item.id === activeId;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            className={`sd-tab-btn ${active ? "is-active" : ""}`}
            onClick={() => onChange(item.id)}
          >
            <span>{item.label}</span>
            {item.count !== undefined && (
              <span style={{ marginLeft: 6, opacity: 0.75, fontSize: 12 }}>({item.count})</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/* Pagination */
export function Pagination({
  page,
  totalPages,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  onPageChange: (nextPage: number) => void;
}) {
  if (totalPages <= 1) return null;

  return (
    <nav className="sd-pagination" aria-label="Results pagination">
      <span style={{ fontSize: 13, color: "var(--sd-muted)", fontWeight: 600 }}>
        Page <strong className="sd-tabular" style={{ color: "var(--sd-ink)" }}>{page}</strong> of{" "}
        <strong className="sd-tabular" style={{ color: "var(--sd-ink)" }}>{totalPages}</strong>
      </span>
      <div style={{ display: "flex", gap: 8 }}>
        <button
          type="button"
          className="sd-btn sd-btn-secondary sd-btn-sm"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          ← Previous
        </button>
        <button
          type="button"
          className="sd-btn sd-btn-secondary sd-btn-sm"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Next →
        </button>
      </div>
    </nav>
  );
}

/* Confirmation Dialog */
export function ConfirmDialog({
  isOpen,
  title,
  message,
  confirmLabel = "Confirm",
  confirmVariant = "forest",
  loading = false,
  onConfirm,
  onCancel,
}: {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  confirmVariant?: "forest" | "danger" | "lime";
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!isOpen) return null;

  const btnClass =
    confirmVariant === "danger"
      ? "sd-btn sd-btn-danger"
      : confirmVariant === "lime"
      ? "sd-btn sd-btn-lime"
      : "sd-btn sd-btn-forest";

  return (
    <div className="sd-modal-overlay" onClick={onCancel} role="dialog" aria-modal="true" aria-labelledby="sd-confirm-title">
      <div className="sd-modal-panel" style={{ width: "min(440px, 100%)" }} onClick={(e) => e.stopPropagation()}>
        <div className="sd-modal-head">
          <h2 id="sd-confirm-title">{title}</h2>
          <button type="button" className="sd-modal-close" onClick={onCancel} aria-label="Close confirmation dialog">
            ×
          </button>
        </div>
        <p style={{ margin: "0 0 20px", fontSize: 14, lineHeight: 1.55, color: "var(--sd-muted)" }}>{message}</p>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
          <button type="button" className="sd-btn sd-btn-secondary" onClick={onCancel} disabled={loading}>
            Cancel
          </button>
          <button type="button" className={btnClass} onClick={onConfirm} disabled={loading}>
            {loading ? "Processing…" : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

/* Reusable Data Table */
export type DataColumn<T> = {
  key: string;
  header: string;
  render: (row: T) => React.ReactNode;
};

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  emptyText = "No records to display.",
}: {
  columns: DataColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  emptyText?: string;
}) {
  if (rows.length === 0) {
    return (
      <div className="sd-state-card" style={{ padding: 20 }}>
        <p>{emptyText}</p>
      </div>
    );
  }

  return (
    <div className="sd-table-wrap">
      <table className="sd-table">
        <thead>
          <tr>
            {columns.map((col) => (
              <th key={col.key}>{col.header}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)}>
              {columns.map((col) => (
                <td key={col.key}>{col.render(row)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

