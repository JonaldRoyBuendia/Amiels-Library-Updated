import React, { useCallback, useEffect, useState } from 'react';
import { CalendarClock, Check, ClipboardList, CreditCard, Plus, Printer, X, XCircle } from 'lucide-react';
import { apiFetch, formatCurrency, formatDate, formatDateTime } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { ConfirmModal, EmptyState, StatusBadge } from '../../components/ui/Primitives';

/* ==================== ADMIN RESERVATIONS ==================== */
export const AdminReservations: React.FC = () => {
  const { notify } = useAuth();
  const [items, setItems] = useState<Array<{
    id: number;
    memberCode: string;
    memberName: string;
    bookTitle: string;
    isbn: string;
    assignedAccession: string | null;
    queuePosition: number;
    status: string;
    reservedAt: string;
    expiresAt: string | null;
  }>>([]);
  const [confirmCancelId, setConfirmCancelId] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await apiFetch<{ reservations: typeof items }>('/api/reservations');
      setItems(res.reservations);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to load reservations', 'error');
    }
  }, [notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const updateStatus = async (id: number, status: string) => {
    try {
      await apiFetch(`/api/reservations/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      notify(`Reservation marked ${status.replace(/_/g, ' ')}.`);
      setConfirmCancelId(null);
      void load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to update reservation', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#241811]">Reservations Queue</h1>
        
      </div>

      <div className="rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3] overflow-x-auto">
        {items.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<ClipboardList className="h-5 w-5" />}
              title="No active or historical reservations"
              description="Borrower book reservations will appear here."
            />
          </div>
        ) : (
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-[#C9BBA4] bg-[#EFE9DC] text-xs font-medium text-[#755946]">
                <th className="px-4 py-3">Member</th>
                <th className="px-4 py-3">Book Title</th>
                <th className="px-4 py-3">Queue / Copy</th>
                <th className="px-4 py-3">Reserved</th>
                <th className="px-4 py-3">Pickup Expiry</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5DCCB]">
              {items.map((r) => (
                <tr key={r.id} className="hover:bg-[#EAE2D4]">
                  <td className="px-4 py-3">
                    <p className="font-medium text-[#241811]">{r.memberName}</p>
                    <p className="font-mono text-[11px] text-[#755946]">{r.memberCode}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-[#241811]">{r.bookTitle}</p>
                    <p className="font-mono text-[11px] text-[#755946]">{r.isbn}</p>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs tabular-nums">
                    {r.assignedAccession ? `Copy ${r.assignedAccession}` : `Queue #${r.queuePosition}`}
                  </td>
                  <td className="px-4 py-3 text-[#684C3B] whitespace-nowrap tabular-nums">
                    {formatDate(r.reservedAt)}
                  </td>
                  <td className="px-4 py-3 text-[#684C3B] whitespace-nowrap tabular-nums">
                    {formatDate(r.expiresAt)}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={r.status} />
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      {r.status === 'queued' && (
                        <button
                          type="button"
                          onClick={() => void updateStatus(r.id, 'ready_for_pickup')}
                          className="rounded-[3px] bg-[#563826] px-2.5 py-1 text-xs font-medium text-[#F7F3EA] hover:bg-[#362419] hover:text-[#F7F3EA]"
                        >
                          Assign Copy
                        </button>
                      )}
                      {['queued', 'pending', 'ready_for_pickup'].includes(r.status) && (
                        <button
                          type="button"
                          onClick={() => setConfirmCancelId(r.id)}
                          className="rounded-[3px] border border-[#E4BEBE] px-2.5 py-1 text-xs font-medium text-[#9B2C2C] hover:bg-[#F9EAEA]"
                        >
                          Cancel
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

      <ConfirmModal
        open={confirmCancelId !== null}
        title="Cancel Reservation?"
        description="Cancelling this reservation will release any held physical copy to the next queued borrower."
        confirmLabel="Cancel Reservation"
        destructive
        onConfirm={() => confirmCancelId !== null && void updateStatus(confirmCancelId, 'cancelled')}
        onCancel={() => setConfirmCancelId(null)}
      />
    </div>
  );
};

/* ==================== ADMIN APPOINTMENTS ==================== */
export const AdminAppointments: React.FC<{ focusAppointmentId?: number | null }> = ({ focusAppointmentId }) => {
  const { notify, settings } = useAuth();
  const [items, setItems] = useState<Array<{
    id: number;
    memberCode: string;
    memberName: string;
    purpose: string;
    appointmentStart: string;
    appointmentEnd: string;
    status: string;
    studentNote: string | null;
    staffNote: string | null;
  }>>([]);
  const [filterDate, setFilterDate] = useState('');
  const [editTarget, setEditTarget] = useState<(typeof items)[number] | null>(null);
  const [nextStatus, setNextStatus] = useState('approved');
  const [staffNote, setStaffNote] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await apiFetch<{ appointments: typeof items }>('/api/appointments');
      setItems(res.appointments);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to load appointments', 'error');
    }
  }, [notify]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!focusAppointmentId || !items.some((appointment) => appointment.id === focusAppointmentId)) return;
    requestAnimationFrame(() => {
      document.getElementById(`appointment-${focusAppointmentId}`)?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    });
  }, [focusAppointmentId, items]);

  const filtered = filterDate
    ? items.filter((a) => a.appointmentStart.slice(0, 10) === filterDate)
    : items;

  const handleSaveUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    try {
      await apiFetch(`/api/appointments/${editTarget.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus, staffNote }),
      });
      notify('Appointment updated and borrower notified.');
      setEditTarget(null);
      void load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to update appointment', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#241811]">Library Appointments</h1>
          
        </div>
        <div className="flex items-center gap-2">
          <input
            type="date"
            aria-label="Filter appointments by date"
            value={filterDate}
            onChange={(e) => setFilterDate(e.target.value)}
            className="rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-3 py-1.5 text-xs tabular-nums"
          />
          {filterDate && (
            <button
              type="button"
              onClick={() => setFilterDate('')}
              className="rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-2.5 py-1.5 text-xs text-[#684C3B] hover:bg-[#EAE2D4]"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      <div className="rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3] overflow-x-auto">
        {filtered.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<CalendarClock className="h-5 w-5" />}
              title="No appointments found"
              description="No borrower appointments match the selected date."
            />
          </div>
        ) : (
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-[#C9BBA4] bg-[#EFE9DC] text-xs font-medium text-[#755946]">
                <th className="px-4 py-3">Date &amp; Time</th>
                <th className="px-4 py-3">Member</th>
                <th className="px-4 py-3">Purpose &amp; Borrower Note</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5DCCB]">
              {filtered.map((a) => (
                <tr
                  key={a.id}
                  id={`appointment-${a.id}`}
                  className={`hover:bg-[#EAE2D4] ${focusAppointmentId === a.id ? 'bg-[#F6ECDF] ring-2 ring-inset ring-[#563826]' : ''}`}
                >
                  <td className="px-4 py-3 whitespace-nowrap tabular-nums text-xs font-medium text-[#563826]">
                    {formatDateTime(a.appointmentStart)}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-[#241811]">{a.memberName}</p>
                    <p className="font-mono text-[11px] text-[#755946]">{a.memberCode}</p>
                  </td>
                  <td className="px-4 py-3 max-w-xs">
                    <p className="font-medium text-[#241811]">{a.purpose}</p>
                    {a.studentNote && <p className="text-xs text-[#755946] line-clamp-2">{a.studentNote}</p>}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={a.status} />
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => {
                        setEditTarget(a);
                        setNextStatus(a.status === 'pending' ? 'approved' : a.status);
                        setStaffNote(a.staffNote || '');
                      }}
                      className="rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-3 py-1 text-xs font-medium text-[#563826] hover:bg-[#F6ECDF]"
                    >
                      Manage
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {editTarget && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B120C]/55 backdrop-blur-[1px] p-4">
          <form onSubmit={handleSaveUpdate} className="w-full max-w-md rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3] p-6 book-page-stack space-y-4">
            <h3 className="font-display text-lg font-bold text-[#241811]">Manage Appointment</h3>
            <p className="text-xs text-[#684C3B]">
              {editTarget.memberName} · {editTarget.purpose} ({formatDateTime(editTarget.appointmentStart)})
            </p>
            <div>
              <label className="block text-xs font-medium text-[#4A3325]">Appointment Status</label>
              <select
                value={nextStatus}
                onChange={(e) => setNextStatus(e.target.value)}
                className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-3 py-2 text-sm"
              >
                <option value="approved">Approved</option>
                <option value="completed">Completed</option>
                <option value="rejected">Rejected</option>
                <option value="cancelled">Cancelled</option>
                <option value="no_show">No-show</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A3325]">Staff Instructions / Note</label>
              <textarea
                rows={3}
                value={staffNote}
                onChange={(e) => setStaffNote(e.target.value)}
                placeholder="Instructions visible to the borrower..."
                className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditTarget(null)} className="rounded-[3px] border border-[#C9BBA4] px-4 py-2 text-sm font-medium text-[#4A3325]">
                Cancel
              </button>
              <button type="submit" className="rounded-[3px] bg-[#563826] px-4 py-2 text-sm font-medium text-[#F7F3EA] hover:bg-[#362419] hover:text-[#F7F3EA]">
                Save Decision
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

/* ==================== ADMIN FINES & PAYMENTS ==================== */
interface FineItem {
  id: number;
  memberId: number;
  memberCode: string;
  memberName: string;
  transactionCode: string;
  bookTitle: string;
  fineType: string;
  amount: number;
  amountPaid: number;
  balance: number;
  status: string;
  reason: string;
  createdAt: string;
  payments: Array<{
    id: number;
    receiptNumber: string;
    amount: number;
    paymentMethod: string;
    referenceNumber: string | null;
    recordedByName: string;
    paymentStatus: string;
    paidAt: string;
    notes: string | null;
  }>;
}

export const AdminFines: React.FC<{ focusFineId?: number | null }> = ({ focusFineId }) => {
  const { notify } = useAuth();
  const [fines, setFines] = useState<FineItem[]>([]);
  const [payTarget, setPayTarget] = useState<FineItem | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('cash');
  const [payRef, setPayRef] = useState('');
  const [payNotes, setPayNotes] = useState('');

  const [adjustTarget, setAdjustTarget] = useState<FineItem | null>(null);
  const [adjustAction, setAdjustAction] = useState<'waive' | 'adjust' | 'dispute'>('waive');
  const [adjustAmount, setAdjustAmount] = useState('');
  const [adjustReason, setAdjustReason] = useState('');

  const [manualOpen, setManualOpen] = useState(false);
  const [members, setMembers] = useState<Array<{ id: number; fullName: string; memberCode: string }>>([]);
  const [manualForm, setManualForm] = useState({ memberId: '', amount: '15.00', fineType: 'manual_adjustment', reason: '' });

  const [receiptView, setReceiptView] = useState<{ fine: FineItem; payment: FineItem['payments'][number] } | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await apiFetch<{ fines: FineItem[] }>('/api/fines');
      setFines(res.fines);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to load fines', 'error');
    }
  }, [notify]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!focusFineId || !fines.some((fine) => fine.id === focusFineId)) return;
    requestAnimationFrame(() => {
      document.getElementById(`fine-${focusFineId}`)?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    });
  }, [focusFineId, fines]);

  const openManualModal = async () => {
    setManualOpen(true);
    const mRes = await apiFetch<{ items: Array<{ id: number; fullName: string; memberCode: string }> }>(
      '/api/admin/members?pageSize=50',
    );
    setMembers(mRes.items);
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    try {
      const res = await apiFetch<{ payment: FineItem['payments'][number]; fine: FineItem }>(
        `/api/fines/${payTarget.id}/payments`,
        {
          method: 'POST',
          body: JSON.stringify({
            amount: Number(payAmount),
            paymentMethod: payMethod,
            referenceNumber: payRef,
            notes: payNotes,
          }),
        },
      );
      notify(`Payment recorded (${res.payment.receiptNumber}).`);
      setPayTarget(null);
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to record payment', 'error');
    }
  };

  const handleAdjustFine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget) return;
    try {
      await apiFetch(`/api/fines/${adjustTarget.id}/adjust`, {
        method: 'POST',
        body: JSON.stringify({
          action: adjustAction,
          newAmount: adjustAction === 'adjust' ? Number(adjustAmount) : undefined,
          reason: adjustReason,
        }),
      });
      notify('Fine adjustment recorded in audit log.');
      setAdjustTarget(null);
      setAdjustReason('');
      void load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Adjustment failed', 'error');
    }
  };

  const handleCreateManualFine = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/fines/manual', {
        method: 'POST',
        body: JSON.stringify({
          memberId: Number(manualForm.memberId),
          amount: Number(manualForm.amount),
          fineType: manualForm.fineType,
          reason: manualForm.reason,
        }),
      });
      notify('Manual fine assessed.');
      setManualOpen(false);
      setManualForm({ memberId: '', amount: '15.00', fineType: 'manual_adjustment', reason: '' });
      void load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to add manual fine', 'error');
    }
  };

  const handleVerifyPayment = async (paymentId: number, action: 'verify' | 'void') => {
    try {
      await apiFetch(`/api/fines/payments/${paymentId}/verify`, {
        method: 'POST',
        body: JSON.stringify({ action }),
      });
      notify(action === 'verify' ? 'Payment verified and balance updated.' : 'Pending payment voided.');
      void load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to update payment status', 'error');
    }
  };

  const pendingPayments = fines.flatMap((f) =>
    f.payments
      .filter((p) => p.paymentStatus === 'pending_verification')
      .map((p) => ({ fine: f, payment: p })),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#241811]">Fines &amp; Payments</h1>
         
        </div>
        <button
          type="button"
          onClick={() => void openManualModal()}
          className="inline-flex items-center gap-1.5 rounded-[3px] bg-[#563826] px-4 py-2 text-xs font-medium text-[#F7F3EA] hover:bg-[#362419] hover:text-[#F7F3EA]"
        >
          <Plus className="h-3.5 w-3.5" />
          Assess Manual Fine
        </button>
      </div>

      {pendingPayments.length > 0 && (
        <div className="rounded-[4px] border border-[#DFC29D] bg-[#F6ECDF] overflow-x-auto">
          <div className="flex items-center justify-between border-b border-[#DFC29D] px-4 py-3">
            <h2 className="text-sm font-semibold text-[#74401B]">
              Pending Cash &amp; Digital Payments Awaiting Verification ({pendingPayments.length})
            </h2>
          </div>
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-[#DFC29D] text-xs font-medium text-[#8F5122]">
                <th className="px-4 py-2.5">Receipt / Ref #</th>
                <th className="px-4 py-2.5">Borrower</th>
                <th className="px-4 py-2.5">Method / Details</th>
                <th className="px-4 py-2.5 text-right">Amount</th>
                <th className="px-4 py-2.5">Submitted</th>
                <th className="px-4 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8D7AD] bg-[#FCF9F3]">
              {pendingPayments.map(({ fine: f, payment: p }) => (
                <tr key={p.id} className="hover:bg-[#F6ECDF]/70">
                  <td className="px-4 py-3 font-mono text-xs">
                    <p className="font-semibold text-[#241811]">{p.receiptNumber}</p>
                    {p.referenceNumber && <p className="text-[11px] text-[#755946]">Ref: {p.referenceNumber}</p>}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-[#241811]">{f.memberName}</p>
                    <p className="font-mono text-[11px] text-[#755946]">{f.memberCode}</p>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <p className="font-medium text-[#563826] capitalize">{p.paymentMethod.replace(/_/g, ' ')}</p>
                    {p.notes && <p className="text-[#755946]">{p.notes}</p>}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-[#563826] tabular-nums">
                    {formatCurrency(p.amount)}
                  </td>
                  <td className="px-4 py-3 text-xs text-[#684C3B] tabular-nums whitespace-nowrap">
                    {formatDateTime(p.paidAt)}
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleVerifyPayment(p.id, 'verify')}
                        className="inline-flex items-center gap-1 rounded-[3px] bg-[#563826] px-2.5 py-1 text-xs font-medium text-[#F7F3EA] hover:bg-[#362419] hover:text-[#F7F3EA]"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Verify
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleVerifyPayment(p.id, 'void')}
                        className="inline-flex items-center gap-1 rounded-[3px] border border-[#E4BEBE] px-2.5 py-1 text-xs font-medium text-[#9B2C2C] hover:bg-[#F9EAEA]"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Void
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3] overflow-x-auto">
        {fines.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<CreditCard className="h-5 w-5" />}
              title="No fines recorded"
              description="Overdue assessments and manual charges will appear here."
            />
          </div>
        ) : (
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-[#C9BBA4] bg-[#EFE9DC] text-xs font-medium text-[#755946]">
                <th className="px-4 py-3">Member</th>
                <th className="px-4 py-3">Source / Reason</th>
                <th className="px-4 py-3 text-right">Assessed</th>
                <th className="px-4 py-3 text-right">Paid</th>
                <th className="px-4 py-3 text-right">Balance</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5DCCB]">
              {fines.map((f) => (
                <React.Fragment key={f.id}>
                  <tr
                    id={`fine-${f.id}`}
                    className={`hover:bg-[#EAE2D4] ${focusFineId === f.id ? 'bg-[#F6ECDF] ring-2 ring-inset ring-[#563826]' : ''}`}
                  >
                    <td className="px-4 py-3">
                      <p className="font-medium text-[#241811]">{f.memberName}</p>
                      <p className="font-mono text-[11px] text-[#755946]">{f.memberCode}</p>
                    </td>
                    <td className="px-4 py-3 max-w-xs">
                      <p className="font-medium text-[#241811]">{f.bookTitle !== '—' ? f.bookTitle : f.fineType.replace('_', ' ')}</p>
                      <p className="text-xs text-[#755946]">{f.reason}</p>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatCurrency(f.amount)}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-[#563826]">{formatCurrency(f.amountPaid)}</td>
                    <td className="px-4 py-3 text-right tabular-nums font-semibold text-[#9B2C2C]">
                      {formatCurrency(f.balance)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={f.status} />
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {f.balance > 0 && f.status !== 'waived' && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setPayTarget(f);
                                setPayAmount(f.balance.toFixed(2));
                              }}
                              className="rounded-[3px] bg-[#563826] px-2.5 py-1 text-xs font-medium text-[#F7F3EA] hover:bg-[#362419] hover:text-[#F7F3EA]"
                            >
                              Record Payment
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setAdjustTarget(f);
                                setAdjustAction('waive');
                                setAdjustAmount(f.amount.toFixed(2));
                              }}
                              className="rounded-[3px] border border-[#C9BBA4] px-2.5 py-1 text-xs font-medium text-[#4A3325] hover:bg-[#EAE2D4]"
                            >
                              Adjust / Waive
                            </button>
                          </>
                        )}
                        {f.payments.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setReceiptView({ fine: f, payment: f.payments[0] })}
                            className="inline-flex items-center gap-1 rounded-[3px] border border-[#C9BBA4] px-2.5 py-1 text-xs font-medium text-[#4A3325] hover:bg-[#EAE2D4]"
                          >
                            <Printer className="h-3 w-3" />
                            Receipt
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                </React.Fragment>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Record Payment Modal */}
      {payTarget && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B120C]/55 backdrop-blur-[1px] p-4">
          <form onSubmit={handleRecordPayment} className="w-full max-w-md rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3] p-6 book-page-stack space-y-4">
            <h3 className="font-display text-lg font-bold text-[#241811]">Record Fine Payment</h3>
            <p className="text-xs text-[#684C3B]">
              {payTarget.memberName} · Remaining Balance: <span className="font-semibold text-[#9B2C2C]">{formatCurrency(payTarget.balance)}</span>
            </p>
            <div>
              <label className="block text-xs font-medium text-[#4A3325]">Payment Amount (₱) *</label>
              <input
                required
                type="number"
                step="0.01"
                min="0.01"
                max={payTarget.balance}
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A3325]">Payment Method *</label>
              <select
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value)}
                className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-3 py-2 text-sm"
              >
                <option value="cash">Cash (Desk Verified)</option>
                <option value="bank_transfer_verified">Bank Transfer (Manually Verified)</option>
                <option value="digital_wallet_pending">Digital Transfer (Pending Verification)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A3325]">Reference Number</label>
              <input
                type="text"
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
                placeholder="Receipt / transfer ref"
                className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A3325]">Notes</label>
              <input
                type="text"
                value={payNotes}
                onChange={(e) => setPayNotes(e.target.value)}
                className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setPayTarget(null)} className="rounded-[3px] border border-[#C9BBA4] px-4 py-2 text-sm font-medium text-[#4A3325]">Cancel</button>
              <button type="submit" className="rounded-[3px] bg-[#563826] px-4 py-2 text-sm font-medium text-[#F7F3EA] hover:bg-[#362419] hover:text-[#F7F3EA]">Save Payment</button>
            </div>
          </form>
        </div>
      )}

      {/* Adjust / Waive Fine Modal */}
      {adjustTarget && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B120C]/55 backdrop-blur-[1px] p-4">
          <form onSubmit={handleAdjustFine} className="w-full max-w-md rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3] p-6 book-page-stack space-y-4">
            <h3 className="font-display text-lg font-bold text-[#241811]">Adjust or Waive Fine</h3>
            <div>
              <label className="block text-xs font-medium text-[#4A3325]">Adjustment Type</label>
              <select
                value={adjustAction}
                onChange={(e) => setAdjustAction(e.target.value as 'waive' | 'adjust' | 'dispute')}
                className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-3 py-2 text-sm"
              >
                <option value="waive">Waive Remaining Balance</option>
                <option value="adjust">Adjust Total Fine Amount</option>
                <option value="dispute">Mark as Disputed</option>
              </select>
            </div>
            {adjustAction === 'adjust' && (
              <div>
                <label className="block text-xs font-medium text-[#4A3325]">New Total Fine (₱)</label>
                <input
                  required
                  type="number"
                  step="0.01"
                  min={adjustTarget.amountPaid}
                  value={adjustAmount}
                  onChange={(e) => setAdjustAmount(e.target.value)}
                  className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm tabular-nums"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-[#4A3325]">Mandatory Reason (Audit Logged) *</label>
              <textarea
                required
                rows={3}
                value={adjustReason}
                onChange={(e) => setAdjustReason(e.target.value)}
                placeholder="Explain the adjustment or waiver reason..."
                className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setAdjustTarget(null)} className="rounded-[3px] border border-[#C9BBA4] px-4 py-2 text-sm font-medium text-[#4A3325]">Cancel</button>
              <button type="submit" className="rounded-[3px] bg-[#9B2C2C] px-4 py-2 text-sm font-medium text-[#F7F3EA] hover:bg-[#7F2323]">Confirm Adjustment</button>
            </div>
          </form>
        </div>
      )}

      {/* Manual Fine Modal */}
      {manualOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B120C]/55 backdrop-blur-[1px] p-4">
          <form onSubmit={handleCreateManualFine} className="w-full max-w-md rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3] p-6 book-page-stack space-y-4">
            <h3 className="font-display text-lg font-bold text-[#241811]">Assess Manual Fine</h3>
            <div>
              <label className="block text-xs font-medium text-[#4A3325]">Member *</label>
              <select required value={manualForm.memberId} onChange={(e) => setManualForm({ ...manualForm, memberId: e.target.value })} className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-3 py-2 text-sm">
                <option value="">-- Choose member --</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>{m.fullName} ({m.memberCode})</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#4A3325]">Type</label>
                <select value={manualForm.fineType} onChange={(e) => setManualForm({ ...manualForm, fineType: e.target.value })} className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-3 py-2 text-sm">
                  <option value="manual_adjustment">Manual Charge</option>
                  <option value="damaged">Damaged Item</option>
                  <option value="lost">Lost Item</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A3325]">Amount (₱) *</label>
                <input required type="number" step="0.01" min="0.50" value={manualForm.amount} onChange={(e) => setManualForm({ ...manualForm, amount: e.target.value })} className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm tabular-nums" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A3325]">Reason *</label>
              <input required type="text" value={manualForm.reason} onChange={(e) => setManualForm({ ...manualForm, reason: e.target.value })} className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setManualOpen(false)} className="rounded-[3px] border border-[#C9BBA4] px-4 py-2 text-sm font-medium text-[#4A3325]">Cancel</button>
              <button type="submit" className="rounded-[3px] bg-[#563826] px-4 py-2 text-sm font-medium text-[#F7F3EA] hover:bg-[#362419] hover:text-[#F7F3EA]">Assess Charge</button>
            </div>
          </form>
        </div>
      )}

      {/* Printable Receipt Modal */}
      {receiptView && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B120C]/55 backdrop-blur-[1px] p-4">
          <div className="w-full max-w-md rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3] p-6 book-page-stack space-y-4">
            <div className="flex items-start justify-between border-b border-[#C9BBA4] pb-3">
              <div>
                <h3 className="font-display text-lg font-bold text-[#241811]">Payment Receipt</h3>
                <p className="font-mono text-xs text-[#755946]">{receiptView.payment.receiptNumber}</p>
              </div>
              <button type="button" onClick={() => setReceiptView(null)} className="no-print rounded p-1 text-[#967A65] hover:bg-[#E2D9C6]">
                <X className="h-4 w-4" />
              </button>
            </div>
            <dl className="space-y-2 text-xs">
              <div className="flex justify-between">
                <dt className="text-[#755946]">Borrower</dt>
                <dd className="font-medium text-[#241811]">{receiptView.fine.memberName} ({receiptView.fine.memberCode})</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#755946]">Charge Description</dt>
                <dd className="font-medium text-[#241811]">{receiptView.fine.reason}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#755946]">Amount Paid</dt>
                <dd className="font-semibold text-[#563826] tabular-nums">{formatCurrency(receiptView.payment.amount)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#755946]">Remaining Balance</dt>
                <dd className="font-semibold text-[#241811] tabular-nums">{formatCurrency(receiptView.fine.balance)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#755946]">Method / Status</dt>
                <dd className="text-[#563826] capitalize">
                  {receiptView.payment.paymentMethod.replace(/_/g, ' ')} ({receiptView.payment.paymentStatus.replace(/_/g, ' ')})
                </dd>
              </div>
              {receiptView.payment.referenceNumber && (
                <div className="flex justify-between">
                  <dt className="text-[#755946]">Reference #</dt>
                  <dd className="font-mono text-[#241811]">{receiptView.payment.referenceNumber}</dd>
                </div>
              )}
              {receiptView.payment.notes && (
                <div className="flex justify-between gap-2">
                  <dt className="text-[#755946]">Notes / Channel</dt>
                  <dd className="text-[#4A3325] text-right">{receiptView.payment.notes}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-[#755946]">Recorded By</dt>
                <dd className="text-[#563826]">{receiptView.payment.recordedByName}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#755946]">Paid Timestamp</dt>
                <dd className="text-[#563826] tabular-nums">{formatDateTime(receiptView.payment.paidAt)}</dd>
              </div>
            </dl>
            <div className="no-print flex justify-end gap-2 pt-3 border-t border-[#E1D7C4]">
              <button type="button" onClick={() => setReceiptView(null)} className="rounded-[3px] border border-[#C9BBA4] px-4 py-2 text-xs font-medium text-[#4A3325]">Close</button>
              <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 rounded-[3px] bg-[#563826] px-4 py-2 text-xs font-medium text-[#F7F3EA] hover:bg-[#362419] hover:text-[#F7F3EA]">
                <Printer className="h-3.5 w-3.5" />
                Print Receipt
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
