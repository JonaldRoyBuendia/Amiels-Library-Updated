import React, { useCallback, useEffect, useState } from 'react';
import { Check, CornerDownLeft, Plus, RefreshCw, Search, X } from 'lucide-react';
import { apiFetch, formatCurrency, formatDate } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { EmptyState, StatusBadge } from '../../components/ui/Primitives';
import type { BookWithAvailability, ConditionStatus } from '../../types/library';

interface BorrowRequestRow {
  id: number;
  memberId: number;
  bookId: number;
  heldCopyId: number | null;
  requestedAt: string;
  status: string;
  decisionNote: string | null;
  memberCode: string;
  memberName: string;
  studentNumber: string;
  bookTitle: string;
  isbn: string;
  availableCopies: number;
  availableCopyOptions: Array<{ id: number; accessionNumber: string }>;
}

interface LoanRow {
  id: number;
  transactionCode: string;
  copyId: number;
  memberId: number;
  issuedAt: string;
  dueAt: string;
  returnedAt: string | null;
  returnCondition: string | null;
  renewalCount: number;
  status: string;
  memberCode: string;
  memberName: string;
  accessionNumber: string;
  bookTitle: string;
  isbn: string;
  fineBalance: number;
}

export const AdminCirculation: React.FC<{ focusRequestId?: number | null }> = ({ focusRequestId }) => {
  const { notify, settings } = useAuth();
  const [tab, setTab] = useState<'requests' | 'active' | 'overdue' | 'history'>('requests');
  const [requests, setRequests] = useState<BorrowRequestRow[]>([]);
  const [loans, setLoans] = useState<LoanRow[]>([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);

  // Check-out Modal
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [members, setMembers] = useState<Array<{ id: number; fullName: string; memberCode: string }>>([]);
  const [books, setBooks] = useState<BookWithAvailability[]>([]);
  const [coMemberId, setCoMemberId] = useState('');
  const [coBookId, setCoBookId] = useState('');
  const [coCopyId, setCoCopyId] = useState('');
  const [coRequestId, setCoRequestId] = useState<number | null>(null);
  const [coDueDate, setCoDueDate] = useState('');

  // Return Modal
  const [returnTarget, setReturnTarget] = useState<LoanRow | null>(null);
  const [returnCondition, setReturnCondition] = useState<ConditionStatus>('good');
  const [damageFine, setDamageFine] = useState('0');
  const [returnNotes, setReturnNotes] = useState('');

  // Reject Note Modal
  const [rejectTarget, setRejectTarget] = useState<BorrowRequestRow | null>(null);
  const [rejectNote, setRejectNote] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [reqRes, loanRes] = await Promise.all([
        apiFetch<{ requests: BorrowRequestRow[] }>('/api/borrow-requests'),
        apiFetch<{ loans: LoanRow[] }>(
          `/api/loans?status=${tab === 'overdue' ? 'overdue' : tab === 'active' ? 'active' : 'all'}&q=${encodeURIComponent(q)}`,
        ),
      ]);
      setRequests(reqRes.requests);
      setLoans(loanRes.loans);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to load circulation records', 'error');
    } finally {
      setLoading(false);
    }
  }, [tab, q, notify]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (!focusRequestId || tab !== 'requests' || loading || !requests.some((request) => request.id === focusRequestId)) return;
    requestAnimationFrame(() => {
      document.getElementById(`borrow-request-${focusRequestId}`)?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    });
  }, [focusRequestId, loading, requests, tab]);

  const openCheckoutModal = async (prefill?: { memberId: number; bookId: number; copyId?: number | null; requestId?: number }) => {
    const defaultDue = new Date(
      Date.now() + (settings?.loanDurationDays ?? 14) * 24 * 60 * 60 * 1000,
    )
      .toISOString()
      .slice(0, 10);
    setCoDueDate(defaultDue);
    setCoMemberId(prefill ? String(prefill.memberId) : '');
    setCoBookId(prefill ? String(prefill.bookId) : '');
    setCoCopyId(prefill?.copyId ? String(prefill.copyId) : '');
    setCoRequestId(prefill?.requestId ?? null);
    setCheckoutOpen(true);

    try {
      const [mRes, bRes] = await Promise.all([
        apiFetch<{ items: Array<{ id: number; fullName: string; memberCode: string }> }>(
          '/api/admin/members?status=active&pageSize=50',
        ),
        apiFetch<{ items: BookWithAvailability[] }>('/api/books?status=active&pageSize=50'),
      ]);
      setMembers(mRes.items);
      setBooks(bRes.items);
    } catch {
      // Ignore
    }
  };

  const selectedBookCopies = (books.find((b) => b.id === Number(coBookId))?.copies || []).filter(
    (c) => c.copyStatus === 'available' || (coCopyId && c.id === Number(coCopyId)),
  );

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/loans/checkout', {
        method: 'POST',
        body: JSON.stringify({
          memberId: Number(coMemberId),
          copyId: Number(coCopyId),
          borrowRequestId: coRequestId,
          dueAt: coDueDate,
        }),
      });
      notify('Book physical check-out recorded.');
      setCheckoutOpen(false);
      void loadData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Check-out failed', 'error');
    }
  };

  const handleApproveRequest = async (reqRow: BorrowRequestRow) => {
    const holdCopyId = reqRow.availableCopyOptions[0]?.id;
    try {
      await apiFetch(`/api/borrow-requests/${reqRow.id}/decide`, {
        method: 'POST',
        body: JSON.stringify({
          decision: 'ready_for_pickup',
          holdCopyId,
        }),
      });
      notify('Borrowing request approved and borrower notified.');
      void loadData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Approval failed', 'error');
    }
  };

  const handleRejectRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    try {
      await apiFetch(`/api/borrow-requests/${rejectTarget.id}/decide`, {
        method: 'POST',
        body: JSON.stringify({ decision: 'reject', decisionNote: rejectNote }),
      });
      notify('Borrowing request declined.');
      setRejectTarget(null);
      setRejectNote('');
      void loadData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to decline request', 'error');
    }
  };

  const handleReturnSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnTarget) return;
    try {
      await apiFetch(`/api/loans/${returnTarget.id}/return`, {
        method: 'POST',
        body: JSON.stringify({
          returnCondition,
          damageFineAmount: Number(damageFine) || 0,
          notes: returnNotes,
        }),
      });
      notify('Book return recorded and copy inventory updated.');
      setReturnTarget(null);
      setReturnCondition('good');
      setDamageFine('0');
      setReturnNotes('');
      void loadData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to record return', 'error');
    }
  };

  const handleRenew = async (loanId: number) => {
    try {
      await apiFetch(`/api/loans/${loanId}/renew`, { method: 'POST' });
      notify('Loan due date renewed.');
      void loadData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Renewal denied', 'error');
    }
  };

  const pendingCount = requests.filter((r) => r.status === 'pending_approval').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#241811]">Check-out &amp; Returns</h1>
          
        </div>
        <button
          type="button"
          onClick={() => void openCheckoutModal()}
          className="inline-flex items-center gap-1.5 rounded-[3px] bg-[#563826] px-4 py-2 text-xs font-medium text-[#F7F3EA] hover:bg-[#362419] hover:text-[#F7F3EA]"
        >
          <Plus className="h-3.5 w-3.5" />
          Issue Book Check-out
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] p-1">
          {[
            { id: 'requests', label: `Borrow Requests (${pendingCount} pending)` },
            { id: 'active', label: 'Active Loans' },
            { id: 'overdue', label: 'Overdue Loans' },
            { id: 'history', label: 'All Transactions' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={`rounded-[3px] px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                tab === t.id ? 'bg-[#563826] text-[#F7F3EA]' : 'text-[#684C3B] hover:text-[#241811]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab !== 'requests' && (
          <div className="relative min-w-[240px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#967A65]" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search TXN, ISBN, accession, member..."
              className="w-full rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] pl-9 pr-3 py-1.5 text-sm focus:border-[#563826] focus:outline-none"
            />
          </div>
        )}
      </div>

      {loading ? (
        <div className="rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3] p-8 space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-10 animate-pulse rounded bg-[#EAE2D4]" />
          ))}
        </div>
      ) : tab === 'requests' ? (
        <div className="rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3] overflow-x-auto">
          {requests.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<Check className="h-5 w-5" />}
                title="No borrowing requests"
                description="Borrower requests will appear here for review."
              />
            </div>
          ) : (
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-[#C9BBA4] bg-[#EFE9DC] text-xs font-medium text-[#755946]">
                  <th className="px-4 py-3">Requested</th>
                  <th className="px-4 py-3">Member</th>
                  <th className="px-4 py-3">Book Title &amp; ISBN</th>
                  <th className="px-4 py-3">Available</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5DCCB]">
                {requests.map((r) => (
                  <tr
                    key={r.id}
                    id={`borrow-request-${r.id}`}
                    className={`hover:bg-[#EAE2D4] ${focusRequestId === r.id ? 'bg-[#F6ECDF] ring-2 ring-inset ring-[#563826]' : ''}`}
                  >
                    <td className="px-4 py-3 text-[#684C3B] whitespace-nowrap tabular-nums">
                      {formatDate(r.requestedAt)}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-[#241811]">{r.memberName}</p>
                      <p className="font-mono text-[11px] text-[#755946]">{r.memberCode}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-[#241811]">{r.bookTitle}</p>
                      <p className="font-mono text-[11px] text-[#755946]">{r.isbn}</p>
                    </td>
                    <td className="px-4 py-3 tabular-nums">{r.availableCopies} copies</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {r.status === 'pending_approval' && (
                          <>
                            <button
                              type="button"
                              onClick={() => void handleApproveRequest(r)}
                              className="rounded-[3px] bg-[#563826] px-2.5 py-1 text-xs font-medium text-[#F7F3EA] hover:bg-[#362419] hover:text-[#F7F3EA]"
                            >
                              Approve &amp; Hold
                            </button>
                            <button
                              type="button"
                              onClick={() => setRejectTarget(r)}
                              className="rounded-[3px] border border-[#E4BEBE] px-2.5 py-1 text-xs font-medium text-[#9B2C2C] hover:bg-[#F9EAEA]"
                            >
                              Decline
                            </button>
                          </>
                        )}
                        {(r.status === 'approved' || r.status === 'ready_for_pickup') && (
                          <button
                            type="button"
                            onClick={() =>
                              void openCheckoutModal({
                                memberId: r.memberId,
                                bookId: r.bookId,
                                copyId: r.heldCopyId,
                                requestId: r.id,
                              })
                            }
                            className="rounded-[3px] bg-[#563826] px-2.5 py-1 text-xs font-medium text-[#F7F3EA] hover:bg-[#362419] hover:text-[#F7F3EA]"
                          >
                            Complete Check-out
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      ) : (
        <div className="rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3] overflow-x-auto">
          {loans.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<CornerDownLeft className="h-5 w-5" />}
                title="No loans found"
                description="No circulation records matched this view."
              />
            </div>
          ) : (
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-[#C9BBA4] bg-[#EFE9DC] text-xs font-medium text-[#755946]">
                  <th className="px-4 py-3">TXN / Accession</th>
                  <th className="px-4 py-3">Book Title</th>
                  <th className="px-4 py-3">Member</th>
                  <th className="px-4 py-3">Issued</th>
                  <th className="px-4 py-3">Due / Returned</th>
                  <th className="px-4 py-3">Fine</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5DCCB]">
                {loans.map((l) => (
                  <tr key={l.id} className="hover:bg-[#EAE2D4]">
                    <td className="px-4 py-3 font-mono text-xs whitespace-nowrap tabular-nums">
                      <p className="font-semibold text-[#241811]">{l.transactionCode}</p>
                      <p className="text-[11px] text-[#755946]">{l.accessionNumber}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-[#241811]">{l.bookTitle}</p>
                      <p className="font-mono text-[11px] text-[#755946]">{l.isbn}</p>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <p className="text-[#241811]">{l.memberName}</p>
                      <p className="font-mono text-[11px] text-[#755946]">{l.memberCode}</p>
                    </td>
                    <td className="px-4 py-3 text-[#684C3B] whitespace-nowrap tabular-nums">
                      {formatDate(l.issuedAt)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                      <p className={l.status === 'overdue' ? 'text-[#9B2C2C] font-medium' : 'text-[#684C3B]'}>
                        Due {formatDate(l.dueAt)}
                      </p>
                      {l.returnedAt && (
                        <p className="text-[11px] text-[#563826]">Ret {formatDate(l.returnedAt)}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                      {l.fineBalance > 0 ? (
                        <span className="font-semibold text-[#9B2C2C]">{formatCurrency(l.fineBalance)}</span>
                      ) : (
                        <span className="text-[#967A65]">₱0.00</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={l.status} />
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {(l.status === 'checked_out' || l.status === 'overdue') && (
                        <div className="inline-flex items-center gap-1.5">
                          {l.status === 'checked_out' && (
                            <button
                              type="button"
                              onClick={() => void handleRenew(l.id)}
                              className="inline-flex items-center gap-1 rounded-[3px] border border-[#C9BBA4] px-2.5 py-1 text-xs font-medium text-[#4A3325] hover:bg-[#EAE2D4]"
                            >
                              <RefreshCw className="h-3 w-3" />
                              Renew
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setReturnTarget(l)}
                            className="rounded-[3px] bg-[#563826] px-2.5 py-1 text-xs font-medium text-[#F7F3EA] hover:bg-[#362419] hover:text-[#F7F3EA]"
                          >
                            Return Book
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Issue / Check-out Modal */}
      {checkoutOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B120C]/55 backdrop-blur-[1px] p-4">
          <form onSubmit={handleCheckoutSubmit} className="w-full max-w-md rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3] p-6 book-page-stack space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#241811]">Issue Book Check-out</h3>
              <button type="button" onClick={() => setCheckoutOpen(false)} className="rounded p-1 text-[#967A65] hover:bg-[#E2D9C6]">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#4A3325]">Select Active Member *</label>
              <select
                required
                value={coMemberId}
                onChange={(e) => setCoMemberId(e.target.value)}
                className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-3 py-2 text-sm"
              >
                <option value="">-- Choose member --</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.fullName} ({m.memberCode})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#4A3325]">Select Book Title *</label>
              <select
                required
                value={coBookId}
                onChange={(e) => {
                  setCoBookId(e.target.value);
                  setCoCopyId('');
                }}
                className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-3 py-2 text-sm"
              >
                <option value="">-- Choose title --</option>
                {books.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.title} ({b.availableCopies} available)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#4A3325]">Physical Copy (Accession #) *</label>
              <select
                required
                value={coCopyId}
                onChange={(e) => setCoCopyId(e.target.value)}
                className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-3 py-2 text-sm font-mono"
              >
                <option value="">-- Choose available copy --</option>
                {selectedBookCopies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.accessionNumber} ({c.shelfLocation} · {c.conditionStatus})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#4A3325]">Due Date *</label>
              <input
                required
                type="date"
                value={coDueDate}
                onChange={(e) => setCoDueDate(e.target.value)}
                className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm tabular-nums"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setCheckoutOpen(false)} className="rounded-[3px] border border-[#C9BBA4] px-4 py-2 text-sm font-medium text-[#4A3325]">
                Cancel
              </button>
              <button type="submit" className="rounded-[3px] bg-[#563826] px-4 py-2 text-sm font-medium text-[#F7F3EA] hover:bg-[#362419] hover:text-[#F7F3EA]">
                Confirm Check-out
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Return Book Modal */}
      {returnTarget && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B120C]/55 backdrop-blur-[1px] p-4">
          <form onSubmit={handleReturnSubmit} className="w-full max-w-md rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3] p-6 book-page-stack space-y-4">
            <h3 className="font-display text-lg font-bold text-[#241811]">Record Book Return</h3>
            <p className="text-xs text-[#684C3B]">
              {returnTarget.bookTitle} ({returnTarget.accessionNumber}) borrowed by {returnTarget.memberName}.
            </p>
            <div>
              <label className="block text-xs font-medium text-[#4A3325]">Return Condition *</label>
              <select
                value={returnCondition}
                onChange={(e) => setReturnCondition(e.target.value as ConditionStatus)}
                className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-3 py-2 text-sm"
              >
                <option value="excellent">Excellent</option>
                <option value="good">Good</option>
                <option value="fair">Fair</option>
                <option value="damaged">Damaged (marks copy unavailable)</option>
                <option value="lost">Lost / Missing (marks copy lost)</option>
              </select>
            </div>

            {(returnCondition === 'damaged' || returnCondition === 'lost') && (
              <div>
                <label className="block text-xs font-medium text-[#4A3325]">Assess Damage / Replacement Fine (₱)</label>
                <input
                  type="number"
                  min={0}
                  step="0.50"
                  value={damageFine}
                  onChange={(e) => setDamageFine(e.target.value)}
                  className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm tabular-nums"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#4A3325]">Inspection Notes</label>
              <input
                type="text"
                value={returnNotes}
                onChange={(e) => setReturnNotes(e.target.value)}
                placeholder="Optional return inspection remarks"
                className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setReturnTarget(null)} className="rounded-[3px] border border-[#C9BBA4] px-4 py-2 text-sm font-medium text-[#4A3325]">
                Cancel
              </button>
              <button type="submit" className="rounded-[3px] bg-[#563826] px-4 py-2 text-sm font-medium text-[#F7F3EA] hover:bg-[#362419] hover:text-[#F7F3EA]">
                Complete Return
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Decline Borrow Request Modal */}
      {rejectTarget && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B120C]/55 backdrop-blur-[1px] p-4">
          <form onSubmit={handleRejectRequest} className="w-full max-w-md rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3] p-6 book-page-stack space-y-4">
            <h3 className="font-display text-lg font-bold text-[#241811]">Decline Borrowing Request</h3>
            <p className="text-xs text-[#684C3B]">
              Declining request by {rejectTarget.memberName} for &ldquo;{rejectTarget.bookTitle}&rdquo;.
            </p>
            <div>
              <label className="block text-xs font-medium text-[#4A3325]">Reason (sent to borrower)</label>
              <input
                type="text"
                required
                value={rejectNote}
                onChange={(e) => setRejectNote(e.target.value)}
                placeholder="e.g. Copy reserved for course reserve shelf"
                className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setRejectTarget(null)} className="rounded-[3px] border border-[#C9BBA4] px-4 py-2 text-sm font-medium text-[#4A3325]">
                Cancel
              </button>
              <button type="submit" className="rounded-[3px] bg-[#9B2C2C] px-4 py-2 text-sm font-medium text-[#F7F3EA] hover:bg-[#7F2323]">
                Decline Request
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
