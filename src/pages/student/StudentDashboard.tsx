import React, { useCallback, useEffect, useState } from 'react';
import { Bell, BookOpen, CalendarClock, RefreshCw } from 'lucide-react';
import { apiFetch, formatCurrency, formatDate, formatDateTime } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { EmptyState, StatusBadge } from '../../components/ui/Primitives';
import type { NavSection } from '../../components/layout/AppShell';
import type { AnnouncementRecord, NotificationRecord } from '../../types/library';

interface StudentDashboardData {
  member: {
    memberCode: string;
    studentNumber: string;
    firstName: string;
    lastName: string;
    course: string;
    yearLevel: string;
  };
  summary: {
    activeLoansCount: number;
    maxActiveLoans: number;
    pendingRequestsCount: number;
    activeReservationsCount: number;
    outstandingBalance: number;
  };
  activeLoans: Array<{
    id: number;
    transactionCode: string;
    accessionNumber: string;
    bookTitle: string;
    isbn: string;
    issuedAt: string;
    dueAt: string;
    status: string;
  }>;
  myRequests: Array<{ id: number; bookTitle: string; status: string; requestedAt: string }>;
  myReservations: Array<{ id: number; bookTitle: string; queuePosition: number; status: string; expiresAt: string | null }>;
  upcomingAppointment: {
    id: number;
    purpose: string;
    appointmentStart: string;
    status: string;
    staffNote: string | null;
  } | null;
  recentNotifications: NotificationRecord[];
  announcements: AnnouncementRecord[];
}

export const StudentDashboard: React.FC<{ onNavigate: (nav: NavSection) => void }> = ({
  onNavigate,
}) => {
  const { notify } = useAuth();
  const [data, setData] = useState<StudentDashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<StudentDashboardData>('/api/student/dashboard');
      setData(res);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to load borrower dashboard', 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleRenew = async (loanId: number) => {
    try {
      await apiFetch(`/api/loans/${loanId}/renew`, { method: 'POST' });
      notify('Loan renewed successfully.');
      void load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to renew loan', 'error');
    }
  };

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <div className="h-24 animate-pulse rounded-[3px] bg-[#FCF9F3] border border-[#D8CCB7]" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-[3px] bg-[#FCF9F3] border border-[#D8CCB7]" />
          ))}
        </div>
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="space-y-7">
      {/* Ex Libris Welcome Plate */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] p-6">
        <div className="min-w-0 flex-1">
          <p className="break-words font-mono text-xs font-medium text-[#563826] tabular-nums">
            {data.member.studentNumber} · {data.member.course}
          </p>
          <h1 className="mt-1 break-words font-display text-2xl sm:text-3xl font-bold text-[#241811]">
            Welcome back, {data.member.firstName}
          </h1>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('books')}
          className="inline-flex items-center gap-2 rounded-[3px] bg-[#563826] px-5 py-2.5 text-sm font-medium text-[#F7F3EA] hover:bg-[#362419] hover:text-[#F7F3EA] whitespace-nowrap shrink-0"
        >
          <BookOpen className="h-4 w-4" />
          Browse Books
        </button>
      </div>

      {/* 4 Summary Ledger Cells */}
      <div className="rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#DFD4C0]">
        <div className="p-4 border-r lg:border-r-0 border-[#DFD4C0]">
          <p className="text-xs font-medium text-[#755946]">Active Loans</p>
          <p className="mt-1.5 font-display text-2xl font-bold text-[#241811] tabular-nums">
            {data.summary.activeLoansCount} / {data.summary.maxActiveLoans}
          </p>
          <p className="mt-1 text-[11px] text-[#856854]">Configured borrowing limit</p>
        </div>
        <div className="p-4">
          <p className="text-xs font-medium text-[#755946]">Pending Requests</p>
          <p className="mt-1.5 font-display text-2xl font-bold text-[#241811] tabular-nums">
            {data.summary.pendingRequestsCount}
          </p>
          <p className="mt-1 text-[11px] text-[#856854]">Awaiting approval or pickup</p>
        </div>
        <div className="p-4 border-r lg:border-r-0 border-[#DFD4C0]">
          <p className="text-xs font-medium text-[#755946]">Active Reservations</p>
          <p className="mt-1.5 font-display text-2xl font-bold text-[#563826] tabular-nums">
            {data.summary.activeReservationsCount}
          </p>
          <p className="mt-1 text-[11px] text-[#856854]">Queue &amp; ready holds</p>
        </div>
        <div className="p-4">
          <p className="text-xs font-medium text-[#755946]">Outstanding Fines</p>
          <p
            className={`mt-1.5 font-display text-2xl font-bold tabular-nums ${
              data.summary.outstandingBalance > 0 ? 'text-[#9B2C2C]' : 'text-[#563826]'
            }`}
          >
            {formatCurrency(data.summary.outstandingBalance)}
          </p>
          <p className="mt-1 text-[11px] text-[#856854]">View ledger in My Fines</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Current Loans */}
        <section className="lg:col-span-7 rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] p-5">
          <div className="flex items-center justify-between border-b border-[#E1D7C4] pb-3">
            <h2 className="font-display text-base font-bold text-[#241811]">Current Loans</h2>
            <button
              type="button"
              onClick={() => onNavigate('circulation')}
              className="text-xs font-semibold text-[#563826] hover:underline"
            >
              View All Borrowings
            </button>
          </div>

          {data.activeLoans.length === 0 ? (
            <div className="mt-4">
              <EmptyState
                icon={<BookOpen className="h-5 w-5" />}
                title="No books currently checked out"
                description="Browse the library catalogue to request a book."
              />
            </div>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#D8CCB7] text-[#755946]">
                    <th className="pb-2.5 font-medium">Book</th>
                    <th className="pb-2.5 font-medium">Borrowed</th>
                    <th className="pb-2.5 font-medium">Due Date</th>
                    <th className="pb-2.5 font-medium">Status</th>
                    <th className="pb-2.5 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5DCCB]">
                  {data.activeLoans.map((l) => (
                    <tr key={l.id} className="hover:bg-[#F1EBE0]">
                      <td className="py-3 pr-2">
                        <p className="font-medium text-[#241811]">{l.bookTitle}</p>
                        <p className="font-mono text-[11px] text-[#856854]">{l.accessionNumber}</p>
                      </td>
                      <td className="py-3 pr-2 tabular-nums text-[#684C3B] whitespace-nowrap">
                        {formatDate(l.issuedAt)}
                      </td>
                      <td
                        className={`py-3 pr-2 tabular-nums whitespace-nowrap ${
                          l.status === 'overdue' ? 'font-semibold text-[#9B2C2C]' : 'text-[#684C3B]'
                        }`}
                      >
                        {formatDate(l.dueAt)}
                      </td>
                      <td className="py-3 pr-2">
                        <StatusBadge status={l.status} />
                      </td>
                      <td className="py-3 text-right">
                        {l.status === 'checked_out' && (
                          <button
                            type="button"
                            onClick={() => void handleRenew(l.id)}
                            className="inline-flex items-center gap-1 rounded-[3px] border border-[#C9BBA4] bg-[#F7F3EA] px-2.5 py-1 text-xs font-medium text-[#4A3325] hover:bg-[#EAE2D4]"
                          >
                            <RefreshCw className="h-3 w-3" />
                            Renew
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Right Column: Upcoming Appointment + Reservations/Requests + Notifications */}
        <aside className="lg:col-span-5 space-y-6">
          <div className="rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] p-5">
            <div className="flex items-center justify-between border-b border-[#E1D7C4] pb-2.5">
              <div className="flex items-center gap-2">
                <CalendarClock className="h-4 w-4 text-[#563826]" />
                <h2 className="font-display text-base font-bold text-[#241811]">
                  Upcoming Appointment
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('appointments')}
                className="text-xs font-semibold text-[#563826] hover:underline"
              >
                Manage
              </button>
            </div>
            {data.upcomingAppointment ? (
              <div className="mt-3 rounded-[3px] border border-[#D8CCB7] bg-[#F1EBE0] p-3.5 text-xs space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-[#241811]">{data.upcomingAppointment.purpose}</p>
                  <StatusBadge status={data.upcomingAppointment.status} />
                </div>
                <p className="font-mono text-[#593E2E] tabular-nums">
                  {formatDateTime(data.upcomingAppointment.appointmentStart)}
                </p>
                {data.upcomingAppointment.staffNote && (
                  <p className="text-[#684C3B]">{data.upcomingAppointment.staffNote}</p>
                )}
              </div>
            ) : (
              <p className="mt-3 text-xs italic text-[#755946]">
                No upcoming library appointments scheduled.
              </p>
            )}
          </div>

          <div className="rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] p-5">
            <div className="flex items-center justify-between border-b border-[#E1D7C4] pb-2.5">
              <h2 className="font-display text-base font-bold text-[#241811]">
                Requests &amp; Reservations
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('reservations')}
                className="text-xs font-semibold text-[#563826] hover:underline"
              >
                View All
              </button>
            </div>
            <div className="mt-3 space-y-2.5 text-xs">
              {data.myRequests.map((r) => (
                <div key={`req-${r.id}`} className="flex items-center justify-between gap-2">
                  <span className="font-medium text-[#563826] truncate">{r.bookTitle}</span>
                  <StatusBadge status={r.status} />
                </div>
              ))}
              {data.myReservations.map((r) => (
                <div key={`res-${r.id}`} className="flex items-center justify-between gap-2">
                  <span className="font-medium text-[#563826] truncate">
                    {r.bookTitle} {r.queuePosition > 0 ? `(Queue #${r.queuePosition})` : ''}
                  </span>
                  <StatusBadge status={r.status} />
                </div>
              ))}
              {data.myRequests.length === 0 && data.myReservations.length === 0 && (
                <p className="italic text-[#755946]">No pending requests or active reservations.</p>
              )}
            </div>
          </div>

          <div className="rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] p-5">
            <div className="flex items-center justify-between border-b border-[#E1D7C4] pb-2.5">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-[#563826]" />
                <h2 className="font-display text-base font-bold text-[#241811]">
                  Recent Notifications
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('notifications')}
                className="text-xs font-semibold text-[#563826] hover:underline"
              >
                All
              </button>
            </div>
            <div className="mt-3 space-y-2.5 text-xs">
              {data.recentNotifications.length === 0 ? (
                <p className="italic text-[#755946]">No notifications yet.</p>
              ) : (
                data.recentNotifications.slice(0, 4).map((n) => (
                  <div key={n.id} className="border-b border-[#E5DCCB] pb-2 last:border-0 last:pb-0">
                    <p className="font-medium text-[#241811]">{n.title}</p>
                    <p className="text-[#684C3B] line-clamp-2">{n.message}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
