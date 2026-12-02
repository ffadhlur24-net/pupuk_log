import React from 'react';
import { Search, Edit3, Trash2 } from 'lucide-react';

export function TabSearchHeader({
  searchLabel,
  searchPlaceholder,
  searchTerm,
  onSearchChange,
  rightControls,
}) {
  return (
    <div className="p-4 border-b border-slate-200/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white/40">
      <div className="relative flex-1">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
        <input
          type="text"
          aria-label={searchLabel}
          placeholder={searchPlaceholder}
          value={searchTerm}
          onChange={(e) => onSearchChange(e.target.value)}
          className="w-full pl-9 pr-3 py-2 bg-white/80 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
        />
      </div>
      {rightControls}
    </div>
  );
}

export function RowActionButtons({
  itemId,
  itemLabel,
  confirmDeleteId,
  submitting,
  onRequestDelete,
  onConfirmDelete,
  onCancelDelete,
  onEdit,
  extraActions,
}) {
  if (confirmDeleteId === itemId) {
    return (
      <div className="inline-flex items-center gap-1.5">
        <button
          type="button"
          disabled={submitting}
          onClick={() => onConfirmDelete(itemId)}
          className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold hover:bg-rose-700 disabled:opacity-50"
        >
          Hapus
        </button>
        <button
          type="button"
          onClick={onCancelDelete}
          className="px-2 py-1 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-semibold"
        >
          Batal
        </button>
      </div>
    );
  }

  return (
    <div className="inline-flex items-center gap-1">
      {extraActions}
      <button
        type="button"
        onClick={onEdit}
        aria-label={`Edit ${itemLabel}`}
        className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
      >
        <Edit3 className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={() => onRequestDelete(itemId)}
        aria-label={`Hapus ${itemLabel}`}
        className="p-1.5 rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
