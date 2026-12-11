import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Calendar,
} from 'lucide-react';
import { apiFetch, formatCurrency, formatDate } from '../../lib/api';
import { BookCover, EmptyState, StatusBadge } from '../../components/ui/Primitives';
import { useAuth } from '../../context/AuthContext';
import type { NavSection } from '../../components/layout/AppShell';
import type { BookWithAvailability } from '../../types/library';

interface AdminDashboardData {
  period: { from: string; to: string };
  kpis: {
    currentlyBorrowed: number;
    returnedInRange: number;
    overdueCurrently: number;
    missingCopies: number;
    totalActiveTitles: number;
    totalActiveCopies: number;
    newMembersInRange: number;
    pendingFeesTotal: number;
    pendingRequestsCount: number;
  };
  chartSeries: Array<{ date: string; label: string; borrowed: number; returned: number }>;
  overdueRows: Array<{
    loanId: number;
    transactionCode: string;
    memberId: number;
    memberCode: string;
    memberName: string;
    bookTitle: string;
    isbn: string;
    dueAt: string;
    fineBalance: number;
  }>;
  recentCheckouts: Array<{
    id: number;
    transactionCode: string;
    isbn: string;
    title: string;
    authors: string;
    memberName: string;
    memberCode: string;
    accessionNumber: string;
    issuedAt: string;
    dueAt: string;
    returnedAt: string | null;
    status: string;
  }>;
  topBooks: Array<BookWithAvailability & { borrowCount: number }>;
  newArrivals: BookWithAvailability[];
}

export const AdminDashboard: React.FC<{
  onNavigate: (nav: NavSection) => void;
}> = ({ onNavigate }) => {
  const { notify } = useAuth();
  const today = new Date();
  const twoWeeksAgo = new Date(today.getTime() - 13 * 24 * 60 * 60 * 1000);
  const [fromDate, setFromDate] = useState(twoWeeksAgo.toISOString().slice(0, 10));
  const [toDate, setToDate] = useState(today.toISOString().slice(0, 10));
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<AdminDashboardData>(
        `/api/admin/dashboard?from=${encodeURIComponent(fromDate)}&to=${encodeURIComponent(toDate)}`,
      );
      setData(res);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to load dashboard', 'error');
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate, notify]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const maxChartVal = Math.max(
    1,
    ...(data?.chartSeries.flatMap((d) => [d.borrowed, d.returned]) || [1]),
  );

  return (
    <div className="space-y-7">
      {/* Chapter Heading & Date Filter */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#D8CCB7] pb-4">
        <div>
          <p className="font-display text-xs italic text-[#856854]">Chapter I · Circulation Ledger</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#241811]">Library Dashboard</h1>
          <p className="mt-0.5 text-sm text-[#684C3B]">
            Admin Dashboard 
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-3 py-1.5 text-xs">
            <Calendar className="h-3.5 w-3.5 text-[#856854]" />
            <input
              type="date"
              aria-label="Filter start date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="bg-transparent text-[#241811] focus:outline-none tabular-nums"
            />
            <span className="text-[#967A65]">to</span>
            <input
              type="date"
              aria-label="Filter end date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="bg-transparent text-[#241811] focus:outline-none tabular-nums"
            />
          </div>

          <button
            type="button"
            onClick={() => onNavigate('circulation')}
            className="inline-flex items-center gap-1.5 rounded-[3px] bg-[#563826] px-4 py-2 text-xs font-medium text-[#F7F3EA] hover:bg-[#362419] hover:text-[#F7F3EA] whitespace-nowrap shrink-0"
          >
            Issue / Return Book
          </button>
        </div>
      </div>

      {/* Ruled Ledger Summary Metrics */}
      {loading && !data ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-[3px] border border-[#D8CCB7] bg-[#FCF9F3]" />
          ))}
        </div>
      ) : data ? (
        <>
          <div className="rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 md:grid-rows-2">
            <div className="p-4 border-r border-b border-[#DFD4C0]">
              <p className="text-xs font-medium text-[#755946]">Borrowed Books (Active)</p>
              <p className="mt-1.5 font-display text-2xl font-bold text-[#241811] tabular-nums">
                {data.kpis.currentlyBorrowed}
              </p>
              <p className="mt-1 text-[11px] text-[#856854]">
                {data.kpis.pendingRequestsCount} pending request(s)
              </p>
            </div>

            <div className="p-4 md:border-r border-b border-[#DFD4C0]">
              <p className="text-xs font-medium text-[#755946]">Returned Books (In Range)</p>
              <p className="mt-1.5 font-display text-2xl font-bold text-[#563826] tabular-nums">
                {data.kpis.returnedInRange}
              </p>
              <p className="mt-1 font-mono text-[11px] text-[#856854] tabular-nums">
                {data.period.from} to {data.period.to}
              </p>
            </div>

            <div className="p-4 border-r border-b border-[#DFD4C0]">
              <p className="text-xs font-medium text-[#755946]">Overdue Books (Current)</p>
              <p className="mt-1.5 font-display text-2xl font-bold text-[#9B2C2C] tabular-nums">
                {data.kpis.overdueCurrently}
              </p>
              <p className="mt-1 text-[11px] text-[#9B2C2C]">Requires follow-up</p>
            </div>

            <div className="p-4 border-b border-[#DFD4C0]">
              <p className="text-xs font-medium text-[#755946]">Missing / Lost Copies</p>
              <p className="mt-1.5 font-display text-2xl font-bold text-[#9B2C2C] tabular-nums">
                {data.kpis.missingCopies}
              </p>
              <p className="mt-1 text-[11px] text-[#856854]">Across all holdings</p>
            </div>

            <div className="p-4 border-r border-b md:border-b-0 border-[#DFD4C0]">
              <p className="text-xs font-medium text-[#755946]">Total Active Catalogue</p>
              <p className="mt-1.5 font-display text-2xl font-bold text-[#241811] tabular-nums">
                {data.kpis.totalActiveCopies} copies
              </p>
              <p className="mt-1 text-[11px] text-[#856854] tabular-nums">
                Across {data.kpis.totalActiveTitles} active titles
              </p>
            </div>

            <div className="p-4 md:border-r border-b md:border-b-0 border-[#DFD4C0]">
              <p className="text-xs font-medium text-[#755946]">Pending Borrow Requests</p>
              <p className="mt-1.5 font-display text-2xl font-bold text-[#241811] tabular-nums">
                {data.kpis.pendingRequestsCount}
              </p>
              <p className="mt-1 text-[11px] text-[#856854]">Awaiting approval or pickup</p>
            </div>

            <div className="p-4 border-r border-[#DFD4C0]">
              <p className="text-xs font-medium text-[#755946]">New Members (In Range)</p>
              <p className="mt-1.5 font-display text-2xl font-bold text-[#241811] tabular-nums">
                {data.kpis.newMembersInRange}
              </p>
              <p className="mt-1 text-[11px] text-[#856854]">Registered borrowers</p>
            </div>

            <div className="p-4">
              <p className="text-xs font-medium text-[#755946]">Pending Fees Balance</p>
              <p className="mt-1.5 font-display text-2xl font-bold text-[#9B2C2C] tabular-nums">
                {formatCurrency(data.kpis.pendingFeesTotal)}
              </p>
              <p className="mt-1 text-[11px] text-[#856854]">Unpaid &amp; partial fines</p>
            </div>
          </div>

          {/* Chart + Overdue History Row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Checkout Statistics Chart */}
            <section className="lg:col-span-7 rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] p-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E1D7C4] pb-3">
                <div>
                  <h2 className="font-display text-base font-bold text-[#241811]">
                    Check-out Statistics
                  </h2>
                  <p className="text-xs text-[#755946]">
                    Daily issued vs. returned transactions ({data.period.from} to {data.period.to})
                  </p>
                </div>
                <div className="flex items-center gap-4 text-xs text-[#593E2E]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-[1px] bg-[#563826]" />
                    Borrowed
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-[1px] bg-[#563826]" />
                    Returned
                  </span>
                </div>
              </div>

              <div className="mt-5 relative">
                <div className="h-56 flex items-end gap-1.5 border-b border-[#C9BBA4] pb-1">
                  {data.chartSeries.map((pt, idx) => {
                    const borrowH = Math.round((pt.borrowed / maxChartVal) * 180);
                    const returnH = Math.round((pt.returned / maxChartVal) * 180);
                    return (
                      <div
                        key={pt.date}
                        onMouseEnter={() => setHoveredIdx(idx)}
                        onMouseLeave={() => setHoveredIdx(null)}
                        className="relative flex-1 flex flex-col items-center justify-end h-full group"
                      >
                        {hoveredIdx === idx && (
                          <div className="absolute -top-2 left-1/2 -translate-x-1/2 z-10 rounded-[2px] border border-[#C9BBA4] bg-[#241811] px-2 py-1 font-mono text-[11px] text-[#F7F3EA] whitespace-nowrap shadow-md tabular-nums">
                            {pt.label}: {pt.borrowed} out · {pt.returned} in
                          </div>
                        )}
                        <div className="flex items-end justify-center gap-1 w-full">
                          <div
                            className="w-2.5 sm:w-3 rounded-t-[1px] bg-[#563826] transition-opacity group-hover:opacity-85"
                            style={{ height: `${Math.max(pt.borrowed > 0 ? 6 : 2, borrowH)}px` }}
                          />
                          <div
                            className="w-2.5 sm:w-3 rounded-t-[1px] bg-[#563826] transition-opacity group-hover:opacity-85"
                            style={{ height: `${Math.max(pt.returned > 0 ? 6 : 2, returnH)}px` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="mt-2 flex items-center justify-between font-mono text-[10px] text-[#755946] tabular-nums">
                  <span>{data.chartSeries[0]?.label}</span>
                  <span>{data.chartSeries[Math.floor(data.chartSeries.length / 2)]?.label}</span>
                  <span>{data.chartSeries[data.chartSeries.length - 1]?.label}</span>
                </div>
              </div>
            </section>

            {/* Overdue History Table */}
            <section className="lg:col-span-5 rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 border-b border-[#E1D7C4] pb-3">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-[#9B2C2C]" />
                    <h2 className="font-display text-base font-bold text-[#241811]">
                      Overdue Ledger
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('circulation')}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#563826] hover:underline"
                  >
                    View All <ArrowRight className="h-3 w-3" />
                  </button>
                </div>

                {data.overdueRows.length === 0 ? (
                  <div className="py-10 text-center text-sm italic text-[#755946]">
                    No overdue loans right now.
                  </div>
                ) : (
                  <div className="mt-3 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#D8CCB7] text-[#755946]">
                          <th className="pb-2 font-medium">Member ID</th>
                          <th className="pb-2 font-medium">Title / ISBN</th>
                          <th className="pb-2 font-medium">Due Date</th>
                          <th className="pb-2 font-medium text-right">Fine</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5DCCB]">
                        {data.overdueRows.map((row) => (
                          <tr key={row.loanId} className="hover:bg-[#F1EBE0]">
                            <td className="py-2.5 pr-2 font-mono text-[11px] text-[#4A3325] whitespace-nowrap tabular-nums">
                              {row.memberCode}
                            </td>
                            <td className="py-2.5 pr-2">
                              <p className="font-medium text-[#241811] line-clamp-1">{row.bookTitle}</p>
                              <p className="font-mono text-[10px] text-[#856854]">{row.isbn}</p>
                            </td>
                            <td className="py-2.5 pr-2 text-[#9B2C2C] whitespace-nowrap tabular-nums">
                              {formatDate(row.dueAt)}
                            </td>
                            <td className="py-2.5 text-right font-semibold text-[#9B2C2C] whitespace-nowrap tabular-nums">
                              {formatCurrency(row.fineBalance)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </section>
          </div>

          {/* Recent Checkouts + Top Books / New Arrivals */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-8 rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] p-5">
              <div className="flex items-center justify-between gap-2 border-b border-[#E1D7C4] pb-3">
                <h2 className="font-display text-base font-bold text-[#241811]">
                  Recent Check-outs
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('circulation')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#563826] hover:underline"
                >
                  View All <ArrowRight className="h-3 w-3" />
                </button>
              </div>

              {data.recentCheckouts.length === 0 ? (
                <div className="mt-4">
                  <EmptyState
                    icon={<BookOpen className="h-5 w-5" />}
                    title="No check-out transactions in this range"
                    description="Issue a book copy or expand the date-range filter above."
                  />
                </div>
              ) : (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#D8CCB7] text-[#755946]">
                        <th className="pb-2.5 font-medium">Transaction ID</th>
                        <th className="pb-2.5 font-medium">Book Title &amp; ISBN</th>
                        <th className="pb-2.5 font-medium">Member</th>
                        <th className="pb-2.5 font-medium">Issued</th>
                        <th className="pb-2.5 font-medium">Due / Returned</th>
                        <th className="pb-2.5 font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5DCCB]">
                      {data.recentCheckouts.map((txn) => (
                        <tr key={txn.id} className="hover:bg-[#F1EBE0]">
                          <td className="py-3 pr-3 font-mono text-[11px] font-medium text-[#563826] whitespace-nowrap tabular-nums">
                            {txn.transactionCode}
                          </td>
                          <td className="py-3 pr-3">
                            <p className="font-medium text-[#241811] line-clamp-1">{txn.title}</p>
                            <p className="text-[11px] text-[#755946]">
                              {txn.authors} · <span className="font-mono">{txn.isbn}</span>
                            </p>
                          </td>
                          <td className="py-3 pr-3 whitespace-nowrap">
                            <p className="text-[#241811]">{txn.memberName}</p>
                            <p className="font-mono text-[10px] text-[#856854]">{txn.memberCode}</p>
                          </td>
                          <td className="py-3 pr-3 text-[#684C3B] whitespace-nowrap tabular-nums">
                            {formatDate(txn.issuedAt)}
                          </td>
                          <td className="py-3 pr-3 text-[#684C3B] whitespace-nowrap tabular-nums">
                            {txn.returnedAt ? formatDate(txn.returnedAt) : formatDate(txn.dueAt)}
                          </td>
                          <td className="py-3">
                            <StatusBadge status={txn.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Top Books & New Arrivals */}
            <aside className="lg:col-span-4 space-y-6">
              <div className="rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] p-5">
                <div className="flex items-center justify-between border-b border-[#E1D7C4] pb-2.5">
                  <h2 className="font-display text-base font-bold text-[#241811]">Most Circulated</h2>
                  <button
                    type="button"
                    onClick={() => onNavigate('reports')}
                    className="text-xs font-semibold text-[#563826] hover:underline"
                  >
                    Report
                  </button>
                </div>
                <div className="mt-3 space-y-3">
                  {data.topBooks.map((b) => (
                    <div key={b.id} className="flex items-center gap-3">
                      <BookCover
                        title={b.title}
                        coverImage={b.coverImage}
                        accent={b.coverAccent}
                        size="sm"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="font-display text-xs font-semibold text-[#241811] truncate">{b.title}</p>
                        <p className="text-[11px] text-[#755946] truncate">
                          {b.authors[0]} · {b.borrowCount} loan(s)
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] p-5">
                <div className="flex items-center justify-between border-b border-[#E1D7C4] pb-2.5">
                  <h2 className="font-display text-base font-bold text-[#241811]">
                    New Acquisitions
                  </h2>
                  <button
                    type="button"
                    onClick={() => onNavigate('books')}
                    className="text-xs font-semibold text-[#563826] hover:underline"
                  >
                    Catalogue
                  </button>
                </div>
                <div className="mt-3 divide-y divide-[#E5DCCB]">
                  {data.newArrivals.slice(0, 4).map((b) => (
                    <div key={b.id} className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="font-medium text-[#241811] truncate">{b.title}</p>
                        <p className="text-[11px] text-[#755946] truncate">
                          {b.categoryName} · {b.availableCopies}/{b.totalCopies} avail
                        </p>
                      </div>
                      <span className="font-mono text-[11px] text-[#856854] whitespace-nowrap tabular-nums">
                        {formatDate(b.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </aside>
          </div>
        </>
      ) : null}
    </div>
  );
};
