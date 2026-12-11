import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Download,
  Megaphone,
  Printer,
  Save,
  ScrollText,
  Settings as SettingsIcon,
} from 'lucide-react';
import { apiFetch, formatDateTime, resolveAppUrl } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { StatusBadge } from '../../components/ui/Primitives';
import type { AnnouncementRecord, AuditLogRecord, LibrarySettings } from '../../types/library';

/* ==================== ADMIN REPORTS ==================== */
interface ReportPayload {
  title: string;
  period: { from: string; to: string };
  generatedAt: string;
  columns: string[];
  rows: Array<Record<string, string | number>>;
  summary: Array<{ label: string; value: string | number }>;
}

const REPORT_TYPES = [
  { id: 'books', label: 'Books' },
  { id: 'users', label: 'Users' },
  { id: 'transactions', label: 'Library transaction' },
];

const REPORT_DESCRIPTIONS: Record<string, string> = {
  books: 'All book records, catalogue details, record status, and copy counts by circulation status and physical condition.',
  users: 'User details, account status, loan history for the selected period, active and overdue loans, and outstanding fines.',
  transactions: 'A dated activity log of checkouts, returns, requests, reservations, appointments, fine assessments, and payments.',
};

const REPORT_STATUS_OPTIONS: Record<string, Array<{ value: string; label: string }>> = {
  books: [
    { value: 'available', label: 'Available' },
    { value: 'borrowed', label: 'Borrowed' },
    { value: 'reserved', label: 'Reserved' },
    { value: 'damaged', label: 'Damaged' },
    { value: 'lost', label: 'Lost' },
    { value: 'maintenance', label: 'Maintenance' },
    { value: 'active', label: 'Active Titles' },
    { value: 'archived', label: 'Archived Titles' },
  ],
  transactions: [
    { value: 'checked_out', label: 'Checked Out' },
    { value: 'returned', label: 'Returned' },
    { value: 'overdue', label: 'Overdue' },
    { value: 'lost', label: 'Lost' },
    { value: 'pending_approval', label: 'Pending Approval' },
    { value: 'approved', label: 'Approved' },
    { value: 'rejected', label: 'Rejected' },
    { value: 'ready_for_pickup', label: 'Ready for Pickup' },
    { value: 'fulfilled', label: 'Fulfilled' },
    { value: 'cancelled', label: 'Cancelled' },
    { value: 'pending', label: 'Pending' },
    { value: 'queued', label: 'Queued' },
    { value: 'expired', label: 'Expired' },
    { value: 'reschedule_requested', label: 'Reschedule Requested' },
    { value: 'completed', label: 'Completed' },
    { value: 'no_show', label: 'No Show' },
    { value: 'unpaid', label: 'Unpaid' },
    { value: 'partially_paid', label: 'Partially Paid' },
    { value: 'paid', label: 'Paid' },
    { value: 'waived', label: 'Waived' },
    { value: 'disputed', label: 'Disputed' },
    { value: 'verified', label: 'Verified' },
    { value: 'pending_verification', label: 'Pending Verification' },
    { value: 'voided', label: 'Voided' },
  ],
  users: [
    { value: 'active', label: 'Active' },
    { value: 'inactive', label: 'Inactive' },
    { value: 'pending_approval', label: 'Pending Approval' },
    { value: 'archived', label: 'Archived' },
  ],
};

export const AdminReports: React.FC = () => {
  const { notify } = useAuth();
  const today = new Date();
  const ninetyDaysAgo = new Date(today.getTime() - 90 * 24 * 60 * 60 * 1000);
  const [type, setType] = useState('books');
  const [from, setFrom] = useState(ninetyDaysAgo.toISOString().slice(0, 10));
  const [to, setTo] = useState(today.toISOString().slice(0, 10));
  const [statusFilter, setStatusFilter] = useState('all');
  const [report, setReport] = useState<ReportPayload | null>(null);
  const [loading, setLoading] = useState(true);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<ReportPayload>(
        `/api/reports/${type}?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&status=${encodeURIComponent(statusFilter)}`,
      );
      setReport(res);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to generate report', 'error');
    } finally {
      setLoading(false);
    }
  }, [type, from, to, statusFilter, notify]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#241811]">Reports &amp; Exports</h1>
          
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-3.5 py-2 text-xs font-medium text-[#4A3325] hover:bg-[#EAE2D4]"
          >
            <Printer className="h-3.5 w-3.5" />
            Print Report
          </button>
          <a
            href={resolveAppUrl(
              `/api/reports/${type}/xlsx?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&status=${encodeURIComponent(statusFilter)}`,
            )}
            className="inline-flex items-center gap-1.5 rounded-[3px] bg-[#2D5A36] px-4 py-2 text-xs font-medium text-white hover:bg-[#23472A]"
          >
            <Download className="h-3.5 w-3.5" />
            Export Excel
          </a>
          <a
            href={resolveAppUrl(
              `/api/reports/${type}/csv?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&status=${encodeURIComponent(statusFilter)}`,
            )}
            className="inline-flex items-center gap-1.5 rounded-[3px] bg-[#563826] px-4 py-2 text-xs font-medium text-[#F7F3EA] hover:bg-[#362419] hover:text-[#F7F3EA]"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </a>
        </div>
      </div>

      {/* Filters Bar */}
      <div className={`no-print grid grid-cols-1 gap-3 rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3] p-4 ${type === 'books' ? 'sm:grid-cols-2' : 'sm:grid-cols-4'}`}>
        <div>
          <label className="block text-xs font-medium text-[#684C3B]">Report Category</label>
          <select
            value={type}
            onChange={(e) => {
              setType(e.target.value);
              setStatusFilter('all');
            }}
            className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-3 py-2 text-sm"
          >
            {REPORT_TYPES.map((rt) => (
              <option key={rt.id} value={rt.id}>
                {rt.label}
              </option>
            ))}
          </select>
          <p className="mt-1 text-xs text-[#755946]">{REPORT_DESCRIPTIONS[type]}</p>
        </div>
        {type !== 'books' && (
          <>
            <div>
              <label className="block text-xs font-medium text-[#684C3B]">From Date</label>
              <input
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#684C3B]">To Date</label>
              <input
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm tabular-nums"
              />
            </div>
          </>
        )}
        <div>
          <label className="block text-xs font-medium text-[#684C3B]">Status Filter</label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-3 py-2 text-sm"
          >
            <option value="all">All Statuses</option>
            {REPORT_STATUS_OPTIONS[type].map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </div>
      </div>

      {loading && !report ? (
        <div className="h-64 animate-pulse rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3]" />
      ) : report ? (
        <div className="rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3] p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#C9BBA4] pb-4">
            <div>
              <div className="flex items-center gap-2 text-[#563826]">
                <BarChart3 className="h-4 w-4" />
                <span className="text-xs font-semibold">Official Library Report</span>
              </div>
              <h2 className="mt-1 font-display text-xl font-bold text-[#241811]">{report.title}</h2>
              <p className="mt-1 text-xs text-[#755946] tabular-nums">
                {type === 'books' ? 'Catalogue snapshot' : `Reporting Period: ${report.period.from} to ${report.period.to}`} · Generated:{' '}
                {formatDateTime(report.generatedAt)}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              {report.summary.map((s) => (
                <div key={s.label} className="rounded-[3px] border border-[#C9BBA4] bg-[#F1EBE0] px-3.5 py-2">
                  <p className="text-[11px] text-[#755946]">{s.label}</p>
                  <p className="font-display text-base font-bold text-[#241811] tabular-nums">
                    {s.value}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {report.rows.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#755946]">
              No database records matched the selected reporting period and filters.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#C9BBA4] bg-[#EFE9DC] font-medium text-[#755946]">
                    {report.columns.map((col) => (
                      <th key={col} className="px-3 py-2.5 whitespace-nowrap">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5DCCB]">
                  {report.rows.map((row, idx) => (
                    <tr key={idx} className="hover:bg-[#EAE2D4]">
                      {report.columns.map((col) => (
                        <td key={col} className="px-3 py-2.5 text-[#563826] tabular-nums">
                          {String(row[col] ?? '—')}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
};

/* ==================== ADMIN SETTINGS, ANNOUNCEMENTS & AUDIT LOG ==================== */
export const AdminSettings: React.FC = () => {
  const { user, notify, refreshAuth } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [tab, setTab] = useState<'policies' | 'announcements' | 'audit'>('policies');

  const [form, setForm] = useState<LibrarySettings | null>(null);
  const [saving, setSaving] = useState(false);

  const [announcements, setAnnouncements] = useState<Array<AnnouncementRecord & { publisherName?: string }>>([]);
  const [annTitle, setAnnTitle] = useState('');
  const [annContent, setAnnContent] = useState('');
  const [annAudience, setAnnAudience] = useState<'all' | 'borrowers' | 'admins'>('all');

  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);

  const loadSettings = useCallback(async () => {
    try {
      const res = await apiFetch<{ settings: LibrarySettings }>('/api/settings');
      setForm(res.settings);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to load settings', 'error');
    }
  }, [notify]);

  const loadAnnouncements = useCallback(async () => {
    const res = await apiFetch<{ announcements: typeof announcements }>('/api/announcements');
    setAnnouncements(res.announcements);
  }, []);

  const loadAudit = useCallback(async () => {
    const res = await apiFetch<{ logs: AuditLogRecord[] }>('/api/audit-logs');
    setAuditLogs(res.logs);
  }, []);

  useEffect(() => {
    if (tab === 'policies') void loadSettings();
    if (tab === 'announcements') void loadAnnouncements();
    if (tab === 'audit') void loadAudit();
  }, [tab, loadSettings, loadAnnouncements, loadAudit]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    try {
      await apiFetch('/api/settings', {
        method: 'PATCH',
        body: JSON.stringify(form),
      });
      notify('Library settings and policies saved.');
      void refreshAuth();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save settings', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handlePublishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/announcements', {
        method: 'POST',
        body: JSON.stringify({ title: annTitle, content: annContent, audience: annAudience }),
      });
      notify('Announcement published.');
      setAnnTitle('');
      setAnnContent('');
      void loadAnnouncements();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to publish announcement', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#241811]">Settings &amp; Administration</h1>
       
      </div>

      <div className="inline-flex flex-wrap rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] p-1">
        {[
          { id: 'policies', label: 'Library Policies', icon: <SettingsIcon className="h-3.5 w-3.5" /> },
          { id: 'announcements', label: 'Announcements', icon: <Megaphone className="h-3.5 w-3.5" /> },
          { id: 'audit', label: 'Audit Log', icon: <ScrollText className="h-3.5 w-3.5" /> },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as typeof tab)}
            className={`inline-flex items-center gap-1.5 rounded-[3px] px-3.5 py-1.5 text-xs font-medium transition-colors ${
              tab === t.id ? 'bg-[#563826] text-[#F7F3EA]' : 'text-[#684C3B] hover:text-[#241811]'
            }`}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'policies' && form && (
        <form onSubmit={handleSaveSettings} className="rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3] p-6 space-y-6">
          <div>
            <h2 className="font-display text-base font-semibold text-[#241811]">Library Information</h2>
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#4A3325]">Library Name</label>
                <input type="text" disabled={!isAdmin} value={form.libraryName} onChange={(e) => setForm({ ...form, libraryName: e.target.value })} className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm disabled:bg-[#F1EBE0]" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A3325]">Operating Hours</label>
                <input type="text" disabled={!isAdmin} value={form.operatingHours} onChange={(e) => setForm({ ...form, operatingHours: e.target.value })} className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm disabled:bg-[#F1EBE0]" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A3325]">Address</label>
                <input type="text" disabled={!isAdmin} value={form.libraryAddress} onChange={(e) => setForm({ ...form, libraryAddress: e.target.value })} className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm disabled:bg-[#F1EBE0]" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#4A3325]">Desk Email</label>
                  <input type="email" disabled={!isAdmin} value={form.libraryEmail} onChange={(e) => setForm({ ...form, libraryEmail: e.target.value })} className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm disabled:bg-[#F1EBE0]" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A3325]">Timezone</label>
                  <input type="text" disabled={!isAdmin} value={form.timezone} onChange={(e) => setForm({ ...form, timezone: e.target.value })} className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm disabled:bg-[#F1EBE0]" />
                </div>
              </div>
            </div>
          </div>

          <div className="border-t border-[#E1D7C4] pt-5">
            <h2 className="font-display text-base font-semibold text-[#241811]">Circulation, Reservations &amp; Fine Rules</h2>
            <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#4A3325]">Loan Duration (Days)</label>
                <input type="number" min={1} disabled={!isAdmin} value={form.loanDurationDays} onChange={(e) => setForm({ ...form, loanDurationDays: Number(e.target.value) })} className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm tabular-nums disabled:bg-[#F1EBE0]" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A3325]">Max Active Loans</label>
                <input type="number" min={1} disabled={!isAdmin} value={form.maxActiveLoans} onChange={(e) => setForm({ ...form, maxActiveLoans: Number(e.target.value) })} className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm tabular-nums disabled:bg-[#F1EBE0]" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A3325]">Max Renewals</label>
                <input type="number" min={0} disabled={!isAdmin} value={form.maxRenewals} onChange={(e) => setForm({ ...form, maxRenewals: Number(e.target.value) })} className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm tabular-nums disabled:bg-[#F1EBE0]" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A3325]">Reservation Limit</label>
                <input type="number" min={1} disabled={!isAdmin} value={form.reservationLimit} onChange={(e) => setForm({ ...form, reservationLimit: Number(e.target.value) })} className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm tabular-nums disabled:bg-[#F1EBE0]" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A3325]">Pickup Hold (Hours)</label>
                <input type="number" min={12} disabled={!isAdmin} value={form.reservationPickupHours} onChange={(e) => setForm({ ...form, reservationPickupHours: Number(e.target.value) })} className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm tabular-nums disabled:bg-[#F1EBE0]" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A3325]">Fine Per Day (₱)</label>
                <input type="number" step="0.50" min={0} disabled={!isAdmin} value={form.finePerDay} onChange={(e) => setForm({ ...form, finePerDay: Number(e.target.value) })} className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm tabular-nums disabled:bg-[#F1EBE0]" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A3325]">Max Fine Per Loan (₱)</label>
                <input type="number" step="1" min={0} disabled={!isAdmin} value={form.maxFinePerLoan} onChange={(e) => setForm({ ...form, maxFinePerLoan: Number(e.target.value) })} className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm tabular-nums disabled:bg-[#F1EBE0]" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A3325]">Fine Grace Days</label>
                <input type="number" min={0} disabled={!isAdmin} value={form.fineGraceDays} onChange={(e) => setForm({ ...form, fineGraceDays: Number(e.target.value) })} className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm tabular-nums disabled:bg-[#F1EBE0]" />
              </div>
            </div>
          </div>

          <div className="border-t border-[#E1D7C4] pt-5 space-y-3">
            <h2 className="font-display text-base font-semibold text-[#241811]">Appointments &amp; Registration</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#4A3325]">Appointment Slot Duration (Minutes)</label>
                <input type="number" min={15} step={15} disabled={!isAdmin} value={form.appointmentSlotMinutes} onChange={(e) => setForm({ ...form, appointmentSlotMinutes: Number(e.target.value) })} className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm tabular-nums disabled:bg-[#F1EBE0]" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A3325]">Slot Capacity (Bookings per Slot)</label>
                <input type="number" min={1} disabled={!isAdmin} value={form.appointmentSlotCapacity} onChange={(e) => setForm({ ...form, appointmentSlotCapacity: Number(e.target.value) })} className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm tabular-nums disabled:bg-[#F1EBE0]" />
              </div>
            </div>
            <div className="flex flex-wrap gap-6 pt-2 text-sm">
              <label className="inline-flex items-center gap-2">
                <input type="checkbox" disabled={!isAdmin} checked={form.registrationAutoApprove} onChange={(e) => setForm({ ...form, registrationAutoApprove: e.target.checked })} className="h-4 w-4 rounded border-[#B8A88F] text-[#563826]" />
                Auto-activate new borrower registrations
              </label>
              <label className="inline-flex items-center gap-2">
                <input type="checkbox" disabled={!isAdmin} checked={form.publicCatalogueEnabled} onChange={(e) => setForm({ ...form, publicCatalogueEnabled: e.target.checked })} className="h-4 w-4 rounded border-[#B8A88F] text-[#563826]" />
                Show public book catalogue preview
              </label>
            </div>
          </div>

          {isAdmin ? (
            <div className="flex justify-end border-t border-[#E1D7C4] pt-4">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-[3px] bg-[#563826] px-5 py-2.5 text-sm font-medium text-[#F7F3EA] hover:bg-[#362419] hover:text-[#F7F3EA] disabled:opacity-50"
              >
                <Save className="h-4 w-4" />
                {saving ? 'Saving...' : 'Save Settings'}
              </button>
            </div>
          ) : (
            <p className="text-xs text-[#755946]">Only Administrator accounts may modify system policies.</p>
          )}
        </form>
      )}

      {tab === 'announcements' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handlePublishAnnouncement} className="lg:col-span-5 rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3] p-5 space-y-4 h-fit">
            <h2 className="font-display text-base font-semibold text-[#241811]">Publish Announcement</h2>
            <div>
              <label className="block text-xs font-medium text-[#4A3325]">Title *</label>
              <input required type="text" value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A3325]">Audience</label>
              <select value={annAudience} onChange={(e) => setAnnAudience(e.target.value as 'all' | 'borrowers' | 'admins')} className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-3 py-2 text-sm">
                <option value="all">All Users (Public + Portal)</option>
                <option value="borrowers">Borrowers Only</option>
                <option value="admins">Admins Only</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A3325]">Message *</label>
              <textarea required rows={4} value={annContent} onChange={(e) => setAnnContent(e.target.value)} className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm" />
            </div>
            <button type="submit" className="w-full rounded-[3px] bg-[#563826] px-4 py-2 text-sm font-medium text-[#F7F3EA] hover:bg-[#362419] hover:text-[#F7F3EA]">
              Publish Notice
            </button>
          </form>

          <div className="lg:col-span-7 rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3] divide-y divide-[#E5DCCB]">
            {announcements.map((a) => (
              <div key={a.id} className="p-4 flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold text-[#241811]">{a.title}</h3>
                    <StatusBadge status={a.status} />
                  </div>
                  <p className="mt-1 text-xs text-[#684C3B] leading-relaxed">{a.content}</p>
                  <p className="mt-1.5 text-[11px] text-[#967A65]">
                    Audience: {a.audience} · Published {formatDateTime(a.publishedAt)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await apiFetch(`/api/announcements/${a.id}`, {
                      method: 'PATCH',
                      body: JSON.stringify({ status: a.status === 'published' ? 'archived' : 'published' }),
                    });
                    void loadAnnouncements();
                  }}
                  className="rounded-[3px] border border-[#C9BBA4] px-2.5 py-1 text-xs font-medium text-[#4A3325] hover:bg-[#EAE2D4] shrink-0"
                >
                  {a.status === 'published' ? 'Archive' : 'Republish'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'audit' && (
        <div className="rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3] overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#C9BBA4] bg-[#EFE9DC] font-medium text-[#755946]">
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Details</th>
                <th className="px-4 py-3">IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5DCCB]">
              {auditLogs.map((log) => (
                <tr key={log.id} className="hover:bg-[#EAE2D4]">
                  <td className="px-4 py-2.5 whitespace-nowrap tabular-nums text-[#755946]">
                    {formatDateTime(log.createdAt)}
                  </td>
                  <td className="px-4 py-2.5 font-medium text-[#241811] whitespace-nowrap">{log.actorName}</td>
                  <td className="px-4 py-2.5 font-mono text-[11px] text-[#563826] whitespace-nowrap">{log.action}</td>
                  <td className="px-4 py-2.5 text-[#4A3325]">{log.details}</td>
                  <td className="px-4 py-2.5 font-mono text-[11px] text-[#755946]">{log.ipAddress}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
