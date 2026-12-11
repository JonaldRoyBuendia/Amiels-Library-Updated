import React, { useState } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, Eye, EyeOff, X } from 'lucide-react';
import { resolveAppUrl } from '../../lib/api';

const STATUS_STYLE_MAP: Record<string, { label: string; cls: string }> = {
  active: { label: 'Active', cls: 'bg-[#F6ECDF] text-[#563826] border-[#DFC29D]' },
  available: { label: 'Available', cls: 'bg-[#F6ECDF] text-[#563826] border-[#DFC29D]' },
  returned: { label: 'Returned', cls: 'bg-[#F6ECDF] text-[#563826] border-[#DFC29D]' },
  approved: { label: 'Approved', cls: 'bg-[#F6ECDF] text-[#563826] border-[#DFC29D]' },
  fulfilled: { label: 'Fulfilled', cls: 'bg-[#F6ECDF] text-[#563826] border-[#DFC29D]' },
  paid: { label: 'Paid', cls: 'bg-[#F6ECDF] text-[#563826] border-[#DFC29D]' },
  verified: { label: 'Verified', cls: 'bg-[#F6ECDF] text-[#563826] border-[#DFC29D]' },
  completed: { label: 'Completed', cls: 'bg-[#F6ECDF] text-[#563826] border-[#DFC29D]' },
  resolved: { label: 'Resolved', cls: 'bg-[#F6ECDF] text-[#563826] border-[#DFC29D]' },
  published: { label: 'Published', cls: 'bg-[#F6ECDF] text-[#563826] border-[#DFC29D]' },

  checked_out: { label: 'Checked Out', cls: 'bg-[#F6ECDF] text-[#563826] border-[#DFC29D]' },
  ready_for_pickup: { label: 'Ready for Pickup', cls: 'bg-[#F6ECDF] text-[#563826] border-[#DFC29D]' },
  in_progress: { label: 'In Progress', cls: 'bg-[#F6ECDF] text-[#563826] border-[#DFC29D]' },

  pending: { label: 'Pending', cls: 'bg-[#F6ECDF] text-[#8F5122] border-[#DFC29D]' },
  pending_approval: { label: 'Pending Approval', cls: 'bg-[#F6ECDF] text-[#8F5122] border-[#DFC29D]' },
  pending_verification: { label: 'Pending Verification', cls: 'bg-[#F6ECDF] text-[#8F5122] border-[#DFC29D]' },
  queued: { label: 'Queued', cls: 'bg-[#F6ECDF] text-[#8F5122] border-[#DFC29D]' },
  reserved: { label: 'Reserved', cls: 'bg-[#F6ECDF] text-[#8F5122] border-[#DFC29D]' },
  partially_paid: { label: 'Partially Paid', cls: 'bg-[#F6ECDF] text-[#8F5122] border-[#DFC29D]' },
  reschedule_requested: { label: 'Reschedule Requested', cls: 'bg-[#F6ECDF] text-[#8F5122] border-[#DFC29D]' },
  maintenance: { label: 'Maintenance', cls: 'bg-[#F6ECDF] text-[#8F5122] border-[#DFC29D]' },
  open: { label: 'Open', cls: 'bg-[#F6ECDF] text-[#8F5122] border-[#DFC29D]' },

  overdue: { label: 'Overdue', cls: 'bg-[#F9EAEA] text-[#9B2C2C] border-[#E4BEBE]' },
  unpaid: { label: 'Unpaid', cls: 'bg-[#F9EAEA] text-[#9B2C2C] border-[#E4BEBE]' },
  lost: { label: 'Lost / Missing', cls: 'bg-[#F9EAEA] text-[#9B2C2C] border-[#E4BEBE]' },
  damaged: { label: 'Damaged', cls: 'bg-[#F9EAEA] text-[#9B2C2C] border-[#E4BEBE]' },
  rejected: { label: 'Rejected', cls: 'bg-[#F9EAEA] text-[#9B2C2C] border-[#E4BEBE]' },
  disputed: { label: 'Disputed', cls: 'bg-[#F9EAEA] text-[#9B2C2C] border-[#E4BEBE]' },
  no_show: { label: 'No-show', cls: 'bg-[#F9EAEA] text-[#9B2C2C] border-[#E4BEBE]' },
  inactive: { label: 'Inactive', cls: 'bg-[#F9EAEA] text-[#9B2C2C] border-[#E4BEBE]' },
  voided: { label: 'Voided', cls: 'bg-[#ECE5D8] text-[#684C3B] border-[#D1C4AE]' },

  archived: { label: 'Archived', cls: 'bg-[#ECE5D8] text-[#684C3B] border-[#D1C4AE]' },
  cancelled: { label: 'Cancelled', cls: 'bg-[#ECE5D8] text-[#684C3B] border-[#D1C4AE]' },
  expired: { label: 'Expired', cls: 'bg-[#ECE5D8] text-[#684C3B] border-[#D1C4AE]' },
  waived: { label: 'Waived', cls: 'bg-[#ECE5D8] text-[#684C3B] border-[#D1C4AE]' },
  closed: { label: 'Closed', cls: 'bg-[#ECE5D8] text-[#684C3B] border-[#D1C4AE]' },
};

export const StatusBadge: React.FC<{ status: string; customLabel?: string }> = ({
  status,
  customLabel,
}) => {
  const mapped = STATUS_STYLE_MAP[status] || {
    label: status.replace(/_/g, ' '),
    cls: 'bg-[#ECE5D8] text-[#684C3B] border-[#D1C4AE]',
  };
  return (
    <span
      className={`inline-flex items-center rounded-[2px] border px-2 py-0.5 text-[11px] font-medium tracking-wide whitespace-nowrap shrink-0 ${mapped.cls}`}
    >
      {customLabel || mapped.label}
    </span>
  );
};

export const BookCover: React.FC<{
  title: string;
  author?: string;
  coverImage: string | null;
  accent?: string;
  size?: 'sm' | 'md' | 'lg' | 'responsive' | 'responsive-lg';
}> = ({ title, author, coverImage, accent = '#563826', size = 'md' }) => {
  const [imgFailed, setImgFailed] = useState(false);

  const dims =
    size === 'sm'
      ? 'w-11 h-15 rounded-r-[3px] rounded-l-[1px]'
      : size === 'lg'
        ? 'w-40 h-54 rounded-r-[4px] rounded-l-[2px]'
        : size === 'responsive-lg'
          ? 'w-14 h-20 sm:w-40 sm:h-54 rounded-r-[4px] rounded-l-[2px]'
          : size === 'responsive'
            ? 'w-14 h-20 sm:w-28 sm:h-38 rounded-r-[4px] rounded-l-[2px]'
        : 'w-28 h-38 rounded-r-[4px] rounded-l-[2px]';

  if (coverImage && !imgFailed) {
    return (
      <div
        className={`${dims} shrink-0 relative overflow-hidden border border-[#BEB098] bg-[#EAE2D4] shadow-[2px_2px_0_#E5DCCB,3px_3px_0_#B8A88F]`}
      >
        <div className="pointer-events-none absolute inset-y-0 left-0 w-1.5 bg-gradient-to-r from-black/25 to-transparent z-10" />
        <img
          src={resolveAppUrl(coverImage)}
          alt={`Cover of ${title}`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`${dims} shrink-0 relative overflow-hidden border border-black/25 flex flex-col justify-between p-2.5 text-[#F7F3EA] select-none shadow-[2px_2px_0_#E5DCCB,3px_3px_0_#B8A88F]`}
      style={{
        background: `linear-gradient(150deg, ${accent} 0%, #18100B 100%)`,
      }}
    >
      <div className="absolute inset-y-0 left-0 w-2 bg-black/30 border-r border-white/10" />
      {size === 'sm' ? (
        <div className="flex h-full items-center justify-center pl-1.5">
          <BookOpen className="h-4 w-4 text-[#E4CEA0]" />
        </div>
      ) : (
        <>
          <div className="pl-2">
            <div className="h-px w-7 bg-[#563826]/80 mb-1.5" />
            <p className="font-display text-[11px] font-semibold leading-snug line-clamp-4 text-[#F7F3EA]">
              {title}
            </p>
          </div>
          {author && (
            <p className="pl-2 text-[10px] italic text-[#E5DAC6]/85 truncate">{author}</p>
          )}
        </>
      )}
    </div>
  );
};

export const ConfirmModal: React.FC<{
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  destructive = false,
  loading = false,
  onConfirm,
  onCancel,
}) => {
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B120C]/55 backdrop-blur-[1px] p-4"
    >
      <div className="w-full max-w-md rounded-[4px] border border-[#C9BBA4] bg-[#F7F3EA] p-6 book-page-stack">
        <div className="flex items-start justify-between gap-4 border-b border-[#DFD4C0] pb-3">
          <h3 className="font-display text-lg font-bold text-[#241811]">{title}</h3>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close confirmation dialog"
            className="rounded-[2px] p-1 text-[#856854] hover:bg-[#EAE2D4] hover:text-[#241811]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-[#593E2E]">{description}</p>
        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-4 py-2 text-sm font-medium text-[#4A3325] hover:bg-[#ECE4D6] whitespace-nowrap shrink-0"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`rounded-[3px] px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
              destructive
                ? 'bg-[#9B2C2C] text-[#F7F3EA] hover:bg-[#7F2323]'
                : 'bg-[#563826] text-[#F7F3EA] hover:bg-[#362419] hover:text-[#F7F3EA]'
            } disabled:opacity-50`}
          >
            {loading ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

export const Pagination: React.FC<{
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (nextPage: number) => void;
}> = ({ page, pageSize, total, onPageChange }) => {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (total === 0) return null;
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(total, page * pageSize);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#D8CCB7] bg-[#F1EBE0]/60 px-4 py-3 text-xs text-[#684C3B]">
      <span className="tabular-nums">
        Showing {start}–{end} of {total} entries
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          className="inline-flex items-center gap-1 rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-2.5 py-1.5 font-medium text-[#4A3325] hover:bg-[#EAE2D4] disabled:opacity-40 whitespace-nowrap shrink-0"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Prev
        </button>
        <span className="px-2.5 tabular-nums font-display italic font-medium text-[#241811]">
          Page {page} of {totalPages}
        </span>
        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          className="inline-flex items-center gap-1 rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-2.5 py-1.5 font-medium text-[#4A3325] hover:bg-[#EAE2D4] disabled:opacity-40 whitespace-nowrap shrink-0"
        >
          Next
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};

export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center rounded-[3px] border border-dashed border-[#C9BBA4] bg-[#FCF9F3] px-6 py-12 text-center">
    <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-[3px] border border-[#D8CCB7] bg-[#EFE9DC] text-[#684C3B]">
      {icon}
    </div>
    <h3 className="font-display text-base font-semibold text-[#241811]">{title}</h3>
    <p className="mt-1 max-w-sm text-sm text-[#684C3B]">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const PasswordInput: React.FC<
  Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> & {
    leftIcon?: React.ReactNode;
  }
> = ({ leftIcon, className = '', ...props }) => {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      {leftIcon && (
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#856854]">
          {leftIcon}
        </span>
      )}
      <input
        {...props}
        type={visible ? 'text' : 'password'}
        className={`w-full rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] ${
          leftIcon ? 'pl-9' : 'pl-3'
        } pr-10 py-2 text-sm text-[#241811] placeholder:text-[#967A65] focus:border-[#563826] focus:bg-white focus:outline-none ${className}`}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        title={visible ? 'Hide password' : 'Show password'}
        className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-[2px] p-1 text-[#856854] hover:bg-[#EAE2D4] hover:text-[#241811]"
      >
        {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
};
