import { ChevronLeft, ChevronRight } from "lucide-react";

export default function Pagination({ page, pageSize, total, onPage, disabled = false }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(page, pages);
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 py-4 text-xs text-slate-400" aria-label="Pagination">
      <span>{total ? (current - 1) * pageSize + 1 : 0}–{Math.min(current * pageSize, total)} of {total.toLocaleString()} · Page {current}/{pages}</span>
      <div className="flex gap-2">
        <button type="button" className="btn-secondary !px-3 !py-2 disabled:opacity-40" disabled={disabled || current <= 1} onClick={() => onPage(current - 1)}><ChevronLeft size={15}/> Previous</button>
        <button type="button" className="btn-secondary !px-3 !py-2 disabled:opacity-40" disabled={disabled || current >= pages} onClick={() => onPage(current + 1)}>Next <ChevronRight size={15}/></button>
      </div>
    </div>
  );
}
