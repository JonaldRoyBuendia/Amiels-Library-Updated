import React, { useCallback, useEffect, useState } from 'react';
import {
  Banknote,
  Bell,
  BookOpen,
  CalendarClock,
  Camera,
  Check,
  Compass,
  CreditCard,
  HelpCircle,
  Landmark,
  Layers,
  Printer,
  Search,
  Smartphone,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import { apiFetch, formatCurrency, formatDate, formatDateTime, resolveAppUrl } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import {
  BookCover,
  ConfirmModal,
  EmptyState,
  Pagination,
  PasswordInput,
  StatusBadge,
} from '../../components/ui/Primitives';
import type {
  BookWithAvailability,
  CategoryRecord,
  NotificationRecord,
  UserRole,
} from '../../types/library';

/* ==================== STUDENT BROWSE BOOKS ==================== */
export const StudentCatalogue: React.FC<{ initialSearch?: string }> = ({ initialSearch = '' }) => {
  const { notify, refreshAuth, settings, user } = useAuth();
  const [books, setBooks] = useState<BookWithAvailability[]>([]);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [q, setQ] = useState(initialSearch);
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [availability, setAvailability] = useState('all');
  const [sort, setSort] = useState('title');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [selectedBook, setSelectedBook] = useState<BookWithAvailability | null>(null);
  const [actionBook, setActionBook] = useState<BookWithAvailability | null>(null);
  const [actionType, setActionType] = useState<'borrow' | 'reserve' | null>(null);
  const [actionResult, setActionResult] = useState<
    | { type: 'borrow'; requestId: number; requestedAt: string }
    | { type: 'reserve'; reservationId: number; queuePosition: number; status: string; reservedAt: string; expiresAt: string | null }
    | null
  >(null);
  const [submittingBookId, setSubmittingBookId] = useState<number | null>(null);

  useEffect(() => {
    setQ(initialSearch);
  }, [initialSearch]);

  const loadBooks = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: '12',
        availability,
        sort,
      });
      if (q.trim()) params.set('q', q.trim());
      if (categoryId) params.set('categoryId', String(categoryId));
      const res = await apiFetch<{
        items: BookWithAvailability[];
        total: number;
        categories: CategoryRecord[];
      }>(`/api/books?${params.toString()}`);
      setBooks(res.items);
      setTotal(res.total);
      setCategories(res.categories);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to load catalogue', 'error');
    } finally {
      setLoading(false);
    }
  }, [page, q, categoryId, availability, sort, notify]);

  useEffect(() => {
    void loadBooks();
  }, [loadBooks]);

  const openActionModal = (book: BookWithAvailability, type: 'borrow' | 'reserve') => {
    setSelectedBook(null);
    setActionBook(book);
    setActionType(type);
    setActionResult(null);
  };

  const closeActionModal = () => {
    setActionBook(null);
    setActionType(null);
    setActionResult(null);
  };

  const handleConfirmAction = async () => {
    if (!actionBook || !actionType || actionResult) return;
    setSubmittingBookId(actionBook.id);
    try {
      if (actionType === 'borrow') {
        const response = await apiFetch<{
          request: { id: number; requestedAt: string };
        }>('/api/borrow-requests', {
          method: 'POST',
          body: JSON.stringify({ bookId: actionBook.id }),
        });
        setActionResult({
          type: 'borrow',
          requestId: response.request.id,
          requestedAt: response.request.requestedAt,
        });
        notify('Borrow request submitted. A library admin will review it shortly.');
      } else {
        const response = await apiFetch<{
          reservation: {
            id: number;
            queuePosition: number;
            status: string;
            reservedAt: string;
            expiresAt: string | null;
          };
        }>('/api/reservations', {
          method: 'POST',
          body: JSON.stringify({ bookId: actionBook.id }),
        });
        setActionResult({
          type: 'reserve',
          reservationId: response.reservation.id,
          queuePosition: response.reservation.queuePosition,
          status: response.reservation.status,
          reservedAt: response.reservation.reservedAt,
          expiresAt: response.reservation.expiresAt,
        });
        notify(
          response.reservation.status === 'ready_for_pickup'
            ? 'A copy has been reserved for you and is ready for pickup.'
            : `Reservation placed. Your queue position is #${response.reservation.queuePosition}.`,
        );
      }
      void refreshAuth();
      void loadBooks();
    } catch (err) {
      notify(
        err instanceof Error
          ? err.message
          : actionType === 'borrow'
            ? 'Unable to request book'
            : 'Unable to reserve book',
        'error',
      );
    } finally {
      setSubmittingBookId(null);
    }
  };

  const getCategoryIcon = (name: string) => {
    if (name.includes('Computer')) return <Layers className="h-4 w-4" />;
    if (name.includes('Science')) return <Compass className="h-4 w-4" />;
    if (name.includes('Architecture')) return <Landmark className="h-4 w-4" />;
    return <BookOpen className="h-4 w-4" />;
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#241811]">Browse Books</h1>
        <p className="mt-0.5 text-sm text-[#684C3B]">
          Books Title, Borrow and Reserve
        </p>
      </div>

      {/* Category Strip */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => {
            setCategoryId(null);
            setPage(1);
          }}
          className={`inline-flex items-center gap-2 rounded-[3px] border px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 ${
            categoryId === null
              ? 'border-[#563826] bg-[#563826] text-[#F7F3EA]'
              : 'border-[#C9BBA4] bg-[#FCF9F3] text-[#4A3325] hover:bg-[#EAE2D4]'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" />
          All Collections
        </button>
        {categories.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => {
              setCategoryId(c.id);
              setPage(1);
            }}
            className={`inline-flex items-center gap-2 rounded-[3px] border px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 ${
              categoryId === c.id
                ? 'border-[#563826] bg-[#563826] text-[#F7F3EA]'
                : 'border-[#C9BBA4] bg-[#FCF9F3] text-[#4A3325] hover:bg-[#EAE2D4]'
            }`}
          >
            {getCategoryIcon(c.name)}
            {c.name}
          </button>
        ))}
      </div>

      {/* Search & Sort Controls */}
      <div className="flex flex-wrap items-center gap-3 rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3] p-4">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#967A65]" />
          <input
            type="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder="Search by title, author, or ISBN..."
            className="w-full rounded-[3px] border border-[#C9BBA4] bg-[#F1EBE0] pl-9 pr-3 py-2 text-sm focus:border-[#563826] focus:bg-[#FCF9F3] focus:outline-none"
          />
        </div>
        <select
          aria-label="Availability filter"
          value={availability}
          onChange={(e) => {
            setAvailability(e.target.value);
            setPage(1);
          }}
          className="rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-3 py-2 text-sm"
        >
          <option value="all">All Copies</option>
          <option value="available">Available Now</option>
          <option value="unavailable">Waitlist / Checked Out</option>
        </select>
        <select
          aria-label="Sort books"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          className="rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-3 py-2 text-sm"
        >
          <option value="title">Sort: Title A–Z</option>
          <option value="newest">Sort: Newest Additions</option>
          <option value="year">Sort: Publication Year</option>
        </select>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-56 animate-pulse rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3]" />
          ))}
        </div>
      ) : books.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-5 w-5" />}
          title="No books found"
          description="Try a different search term or category."
        />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {books.map((book) => (
              <article
                key={book.id}
                className="flex flex-col justify-between rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3] p-4 hover:border-[#B8A88F]"
              >
                <div className="flex gap-4">
                  <BookCover
                    title={book.title}
                    author={book.authors[0]}
                    coverImage={book.coverImage}
                    accent={book.coverAccent}
                    size="sm"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-[11px] text-[#755946] truncate">
                      {book.categoryName} · {book.publicationYear}
                    </p>
                    <h3 className="font-display text-sm font-semibold text-[#241811] line-clamp-2">
                      {book.title}
                    </h3>
                    <p className="text-xs text-[#684C3B] truncate">{book.authors.join(', ')}</p>
                    <p className="break-words font-mono text-[11px] text-[#967A65]">{book.shelfLocation}</p>
                  </div>
                </div>
                <div className="mt-4 min-w-0 space-y-3 border-t border-[#E1D7C4] pt-3">
                  <StatusBadge
                    status={book.availableCopies > 0 ? 'available' : 'reserved'}
                    customLabel={
                      book.availableCopies > 0
                        ? `${book.availableCopies} avail`
                        : '0 avail'
                    }
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedBook(book)}
                        className="min-w-0 w-full whitespace-nowrap rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-2.5 py-1 text-xs font-medium text-[#4A3325] hover:bg-[#EAE2D4]"
                    >
                      Details
                    </button>
                    {book.availableCopies > 0 ? (
                      <button
                        type="button"
                        onClick={() => openActionModal(book, 'borrow')}
                        className="min-w-0 w-full whitespace-nowrap rounded-[3px] bg-[#563826] px-2.5 py-1 text-xs font-medium text-[#F7F3EA] hover:bg-[#362419] hover:text-[#F7F3EA] disabled:opacity-50"
                      >
                        Borrow
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openActionModal(book, 'reserve')}
                        className="min-w-0 w-full whitespace-nowrap rounded-[3px] bg-[#563826] px-2.5 py-1 text-xs font-medium text-[#F7F3EA] hover:bg-[#362419] hover:text-[#F7F3EA] disabled:opacity-50"
                      >
                        Reserve
                      </button>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
          <div className="rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3]">
            <Pagination page={page} pageSize={12} total={total} onPageChange={setPage} />
          </div>
        </>
      )}

      {selectedBook && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B120C]/55 backdrop-blur-[1px] p-4">
          <div className="w-full max-w-xl rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3] p-6 book-page-stack space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex min-w-0 flex-1 gap-4">
                <BookCover
                  title={selectedBook.title}
                  author={selectedBook.authors[0]}
                  coverImage={selectedBook.coverImage}
                  accent={selectedBook.coverAccent}
                  size="responsive"
                />
                <div className="min-w-0 flex-1">
                  <p className="break-words text-xs text-[#755946]">
                    {selectedBook.categoryName} · {selectedBook.edition}
                  </p>
                  <h3 className="mt-1 break-words font-display text-xl font-bold text-[#241811]">
                    {selectedBook.title}
                  </h3>
                  <p className="break-words text-sm text-[#4A3325]">{selectedBook.authors.join(', ')}</p>
                  <p className="mt-1 break-all font-mono text-xs text-[#755946]">
                    ISBN: {selectedBook.isbn} · {selectedBook.shelfLocation}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBook(null)}
                className="rounded p-1 text-[#967A65] hover:bg-[#E2D9C6]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="break-words book-dropcap text-sm leading-relaxed text-[#684C3B]">{selectedBook.description}</p>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E1D7C4] pt-4">
              <span className="text-xs text-[#684C3B] tabular-nums">
                <strong className="text-[#241811]">{selectedBook.availableCopies}</strong> of{' '}
                {selectedBook.totalCopies} physical copies available · {selectedBook.publisher} ({selectedBook.publicationYear})
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedBook(null)}
                  className="rounded-[3px] border border-[#C9BBA4] px-3.5 py-2 text-xs font-medium text-[#4A3325] hover:bg-[#EAE2D4]"
                >
                  Close
                </button>
                {selectedBook.availableCopies > 0 ? (
                  <button
                    type="button"
                    onClick={() => openActionModal(selectedBook, 'borrow')}
                    className="rounded-[3px] bg-[#563826] px-4 py-2 text-xs font-medium text-[#F7F3EA] hover:bg-[#362419] hover:text-[#F7F3EA] disabled:opacity-50"
                  >
                    Borrow
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => openActionModal(selectedBook, 'reserve')}
                    className="rounded-[3px] bg-[#563826] px-4 py-2 text-xs font-medium text-[#F7F3EA] hover:bg-[#362419] hover:text-[#F7F3EA] disabled:opacity-50"
                  >
                    Reserve
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {actionBook && actionType && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="book-action-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B120C]/55 backdrop-blur-[1px] p-4"
        >
          <div className="w-full max-w-lg rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3] p-6 book-page-stack space-y-5">
            <div className="flex items-start gap-4">
              <BookCover
                title={actionBook.title}
                author={actionBook.authors[0]}
                coverImage={actionBook.coverImage}
                accent={actionBook.coverAccent}
                size="responsive"
              />
              <div className="min-w-0 flex-1">
                <h2 id="book-action-title" className="font-display text-xl font-bold text-[#241811]">
                  {actionResult
                    ? actionType === 'borrow' ? 'Borrow Request Submitted' : 'Reservation Confirmed'
                    : actionType === 'borrow' ? 'Confirm Borrow Request' : 'Confirm Reservation'}
                </h2>
                <p className="mt-1 break-words text-sm font-medium text-[#4A3325]">{actionBook.title}</p>
                <p className="break-words text-xs text-[#684C3B]">{actionBook.authors.join(', ')}</p>
                <p className="mt-1 break-all font-mono text-xs text-[#755946]">
                  ISBN: {actionBook.isbn} · {actionBook.shelfLocation}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close dialog"
                disabled={submittingBookId === actionBook.id}
                onClick={closeActionModal}
                className="rounded p-1 text-[#967A65] hover:bg-[#E2D9C6] disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-3 rounded-[3px] border border-[#E1D7C4] bg-[#F7F1E7] p-4 text-sm sm:grid-cols-2">
              <div>
                <p className="text-xs text-[#755946]">Borrower</p>
                <p className="font-medium text-[#241811]">{user?.displayName || '—'}</p>
              </div>
              <div>
                <p className="text-xs text-[#755946]">Student / Registration ID</p>
                <p className="font-mono text-[#241811]">{user?.studentNumber || '—'}</p>
              </div>
              {actionType === 'borrow' ? (
                <>
                  <div>
                    <p className="text-xs text-[#755946]">Borrow request date</p>
                    <p className="text-[#241811]">
                      {formatDate(actionResult?.type === 'borrow' ? actionResult.requestedAt : new Date().toISOString())}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#755946]">Estimated return date</p>
                    <p className="text-[#241811]">
                      {actionResult?.type === 'borrow'
                        ? settings?.loanDurationDays
                          ? formatDate(new Date(new Date(actionResult.requestedAt).getTime() + settings.loanDurationDays * 86400000).toISOString())
                          : 'Set at checkout'
                        : settings?.loanDurationDays
                          ? formatDate(new Date(Date.now() + settings.loanDurationDays * 86400000).toISOString())
                          : 'Set at checkout'}
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <p className="text-xs text-[#755946]">Reservation date</p>
                    <p className="text-[#241811]">
                      {formatDate(actionResult?.type === 'reserve' ? actionResult.reservedAt : new Date().toISOString())}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#755946]">Queue position</p>
                    <p className="text-[#241811]">
                      {actionResult?.type === 'reserve'
                        ? (actionResult.queuePosition > 0 ? `#${actionResult.queuePosition}` : 'Copy assigned')
                        : 'Assigned on confirmation'}
                    </p>
                  </div>
                  {actionResult?.type === 'reserve' && actionResult.expiresAt && (
                    <div className="sm:col-span-2">
                      <p className="text-xs text-[#755946]">Pickup deadline</p>
                      <p className="text-[#241811]">{formatDate(actionResult.expiresAt)}</p>
                    </div>
                  )}
                </>
              )}
            </div>

            {actionResult ? (
              <p className="text-sm text-[#684C3B]">
                {actionResult.type === 'borrow'
                  ? `Request #${actionResult.requestId} is awaiting library staff approval. The book is not checked out until staff completes checkout.`
                  : actionResult.status === 'ready_for_pickup'
                    ? `Reservation #${actionResult.reservationId} is confirmed. A copy is being held for you; check your notifications for pickup details.`
                    : `Reservation #${actionResult.reservationId} is confirmed. You are in the first-come, first-served queue at position #${actionResult.queuePosition}. You will be notified when a copy is ready.`}
              </p>
            ) : actionType === 'borrow' ? (
              <p className="text-xs leading-relaxed text-[#755946]">
                This submits a request for library staff approval. The estimated return date is based on the library loan period; the final due date is set when staff checks out the book.
              </p>
            ) : (
              <p className="text-xs leading-relaxed text-[#755946]">
                Your queue position is assigned when confirmed. Reservations are handled first-come, first-served, and you will be notified when a copy is ready.
              </p>
            )}

            <div className="flex justify-end gap-2 border-t border-[#E1D7C4] pt-4">
              {actionResult ? (
                <button
                  type="button"
                  onClick={closeActionModal}
                  className="rounded-[3px] bg-[#563826] px-4 py-2 text-xs font-medium text-[#F7F3EA] hover:bg-[#362419]"
                >
                  Done
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={submittingBookId === actionBook.id}
                    onClick={closeActionModal}
                    className="rounded-[3px] border border-[#C9BBA4] px-4 py-2 text-xs font-medium text-[#4A3325] hover:bg-[#EAE2D4] disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={submittingBookId === actionBook.id}
                    onClick={() => void handleConfirmAction()}
                    className="rounded-[3px] bg-[#563826] px-4 py-2 text-xs font-medium text-[#F7F3EA] hover:bg-[#362419] disabled:opacity-50"
                  >
                    {submittingBookId === actionBook.id
                      ? 'Submitting...'
                      : actionType === 'borrow' ? 'Confirm Borrow' : 'Confirm Reservation'}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/* ==================== STUDENT BORROWINGS & RESERVATIONS ==================== */
export const StudentBorrowings: React.FC = () => {
  const { notify } = useAuth();
  const [requests, setRequests] = useState<Array<{ id: number; bookTitle: string; isbn: string; requestedAt: string; status: string; decisionNote: string | null }>>([]);
  const [loans, setLoans] = useState<Array<{ id: number; transactionCode: string; bookTitle: string; accessionNumber: string; issuedAt: string; dueAt: string; returnedAt: string | null; status: string }>>([]);

  const load = useCallback(async () => {
    const [rRes, lRes] = await Promise.all([
      apiFetch<{ requests: typeof requests }>('/api/borrow-requests'),
      apiFetch<{ loans: typeof loans }>('/api/loans'),
    ]);
    setRequests(rRes.requests);
    setLoans(lRes.loans);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#241811]">My Borrowings</h1>
        <p className="mt-0.5 text-sm text-[#684C3B]">
          Track active loans, due dates, loan renewals, pending requests, and complete borrowing history.
        </p>
      </div>

      <div className="rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3] overflow-x-auto">
        <div className="border-b border-[#C9BBA4] px-4 py-3">
          <h2 className="text-sm font-semibold text-[#241811]">Active Loans &amp; History</h2>
        </div>
        <table className="w-full text-left text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-[#C9BBA4] bg-[#EFE9DC] text-xs font-medium text-[#755946]">
              <th className="px-4 py-3">TXN / Copy</th>
              <th className="px-4 py-3">Book Title</th>
              <th className="px-4 py-3">Issued</th>
              <th className="px-4 py-3">Due / Returned</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5DCCB]">
            {loans.map((l) => (
              <tr key={l.id}>
                <td className="px-4 py-3 font-mono text-xs tabular-nums">
                  {l.transactionCode} · {l.accessionNumber}
                </td>
                <td className="px-4 py-3 font-medium text-[#241811]">{l.bookTitle}</td>
                <td className="px-4 py-3 tabular-nums text-[#684C3B]">{formatDate(l.issuedAt)}</td>
                <td className="px-4 py-3 tabular-nums text-[#684C3B]">
                  {l.returnedAt ? `Ret ${formatDate(l.returnedAt)}` : `Due ${formatDate(l.dueAt)}`}
                </td>
                <td className="px-4 py-3"><StatusBadge status={l.status} /></td>
                <td className="px-4 py-3 text-right">
                  {l.status === 'checked_out' && (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await apiFetch(`/api/loans/${l.id}/renew`, { method: 'POST' });
                          notify('Loan renewed.');
                          void load();
                        } catch (err) {
                          notify(err instanceof Error ? err.message : 'Unable to renew', 'error');
                        }
                      }}
                      className="rounded-[3px] border border-[#C9BBA4] px-2.5 py-1 text-xs font-medium text-[#4A3325] hover:bg-[#EAE2D4]"
                    >
                      Renew
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3] overflow-x-auto">
        <div className="border-b border-[#C9BBA4] px-4 py-3">
          <h2 className="text-sm font-semibold text-[#241811]">Borrowing Requests</h2>
        </div>
        <table className="w-full text-left text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-[#C9BBA4] bg-[#EFE9DC] text-xs font-medium text-[#755946]">
              <th className="px-4 py-3">Book Title</th>
              <th className="px-4 py-3">Requested</th>
              <th className="px-4 py-3">Admin Note</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5DCCB]">
            {requests.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3 font-medium text-[#241811]">{r.bookTitle}</td>
                <td className="px-4 py-3 tabular-nums text-[#684C3B]">{formatDate(r.requestedAt)}</td>
                <td className="px-4 py-3 text-xs text-[#684C3B]">{r.decisionNote || '—'}</td>
                <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
                <td className="px-4 py-3 text-right">
                  {['pending_approval', 'approved', 'ready_for_pickup'].includes(r.status) && (
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/api/borrow-requests/${r.id}/decide`, {
                          method: 'POST',
                          body: JSON.stringify({ decision: 'cancel' }),
                        });
                        notify('Borrow request cancelled.');
                        void load();
                      }}
                      className="rounded-[3px] border border-[#E4BEBE] px-2.5 py-1 text-xs font-medium text-[#9B2C2C] hover:bg-[#F9EAEA]"
                    >
                      Cancel
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const StudentReservations: React.FC = () => {
  const { notify } = useAuth();
  const [items, setItems] = useState<Array<{ id: number; bookTitle: string; queuePosition: number; status: string; reservedAt: string; expiresAt: string | null }>>([]);
  const [cancelId, setCancelId] = useState<number | null>(null);

  const load = useCallback(async () => {
    const res = await apiFetch<{ reservations: typeof items }>('/api/reservations');
    setItems(res.reservations);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#241811]">My Reservations</h1>
        <p className="mt-0.5 text-sm text-[#684C3B]">
          View your queue positions and pickup hold deadlines.
        </p>
      </div>
      <div className="rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3] overflow-x-auto">
        {items.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<BookOpen className="h-5 w-5" />}
              title="No reservations"
              description="When a book has zero available copies, you can reserve it from Browse Books."
            />
          </div>
        ) : (
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-[#C9BBA4] bg-[#EFE9DC] text-xs font-medium text-[#755946]">
                <th className="px-4 py-3">Book Title</th>
                <th className="px-4 py-3">Queue</th>
                <th className="px-4 py-3">Reserved</th>
                <th className="px-4 py-3">Pickup Deadline</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5DCCB]">
              {items.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 font-medium text-[#241811]">{r.bookTitle}</td>
                  <td className="px-4 py-3 font-mono text-xs tabular-nums">
                    {r.queuePosition > 0 ? `#${r.queuePosition}` : 'Copy Assigned'}
                  </td>
                  <td className="px-4 py-3 tabular-nums text-[#684C3B]">{formatDate(r.reservedAt)}</td>
                  <td className="px-4 py-3 tabular-nums text-[#684C3B]">{formatDate(r.expiresAt)}</td>
                  <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
                  <td className="px-4 py-3 text-right">
                    {['pending', 'queued', 'ready_for_pickup'].includes(r.status) && (
                      <button
                        type="button"
                        onClick={() => setCancelId(r.id)}
                        className="rounded-[3px] border border-[#E4BEBE] px-2.5 py-1 text-xs font-medium text-[#9B2C2C] hover:bg-[#F9EAEA]"
                      >
                        Cancel
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <ConfirmModal
        open={cancelId !== null}
        title="Cancel Book Reservation?"
        description="Are you sure you want to cancel your reservation? You will lose your current queue position."
        confirmLabel="Cancel Reservation"
        destructive
        onConfirm={async () => {
          if (cancelId === null) return;
          await apiFetch(`/api/reservations/${cancelId}`, {
            method: 'PATCH',
            body: JSON.stringify({ status: 'cancelled' }),
          });
          notify('Reservation cancelled.');
          setCancelId(null);
          void load();
        }}
        onCancel={() => setCancelId(null)}
      />
    </div>
  );
};

/* ==================== STUDENT APPOINTMENTS ==================== */
export const StudentAppointments: React.FC = () => {
  const { notify } = useAuth();
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const [date, setDate] = useState(tomorrow);
  const [slotsData, setSlotsData] = useState<{
    timezone: string;
    isOperatingDay: boolean;
    purposes: string[];
    slots: Array<{ startIso: string; endIso: string; label: string; remaining: number }>;
  } | null>(null);
  const [selectedSlot, setSelectedSlot] = useState('');
  const [purpose, setPurpose] = useState('Research Assistance');
  const [note, setNote] = useState('');
  const [appointments, setAppointments] = useState<Array<{ id: number; purpose: string; appointmentStart: string; status: string; staffNote: string | null }>>([]);

  const loadAll = useCallback(async () => {
    const [sRes, aRes] = await Promise.all([
      apiFetch<NonNullable<typeof slotsData>>(`/api/appointments/slots?date=${date}`),
      apiFetch<{ appointments: typeof appointments }>('/api/appointments'),
    ]);
    setSlotsData(sRes);
    setAppointments(aRes.appointments);
    if (sRes.purposes.length > 0 && !sRes.purposes.includes(purpose)) {
      setPurpose(sRes.purposes[0]);
    }
  }, [date, purpose]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    const slot = slotsData?.slots.find((s) => s.startIso === selectedSlot);
    if (!slot) {
      notify('Please select an available time slot.', 'error');
      return;
    }
    try {
      await apiFetch('/api/appointments', {
        method: 'POST',
        body: JSON.stringify({
          purpose,
          appointmentStart: slot.startIso,
          appointmentEnd: slot.endIso,
          studentNote: note,
        }),
      });
      notify('Appointment request submitted!');
      setSelectedSlot('');
      setNote('');
      void loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Booking failed', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#241811]">Library Appointments</h1>
        <p className="mt-0.5 text-sm text-[#684C3B]">
          Book research consultations or special collections access ({slotsData?.timezone || 'Asia/Manila'}).
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleBook} className="lg:col-span-5 rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3] p-5 space-y-4">
          <h2 className="font-display text-base font-semibold text-[#241811]">Schedule an Appointment</h2>
          <div>
            <label className="block text-xs font-medium text-[#4A3325]">Appointment Date</label>
            <input type="date" min={tomorrow} value={date} onChange={(e) => { setDate(e.target.value); setSelectedSlot(''); }} className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm tabular-nums" />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#4A3325]">Purpose</label>
            <select value={purpose} onChange={(e) => setPurpose(e.target.value)} className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-3 py-2 text-sm">
              {(slotsData?.purposes || ['Research Assistance']).map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#4A3325]">Available Time Slots</label>
            {!slotsData?.isOperatingDay ? (
              <p className="mt-1 text-xs text-[#9B2C2C]">Library appointments are closed on this day.</p>
            ) : (
              <div className="mt-1.5 grid grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                {slotsData.slots.map((s) => (
                  <button
                    key={s.startIso}
                    type="button"
                    disabled={s.remaining === 0}
                    onClick={() => setSelectedSlot(s.startIso)}
                    className={`rounded-[3px] border px-2.5 py-2 text-xs text-left tabular-nums transition-colors ${
                      selectedSlot === s.startIso
                        ? 'border-[#563826] bg-[#563826] text-[#F7F3EA]'
                        : s.remaining === 0
                          ? 'border-[#E1D7C4] bg-[#F1EBE0] text-[#967A65] cursor-not-allowed'
                          : 'border-[#C9BBA4] bg-[#FCF9F3] text-[#4A3325] hover:border-[#563826]'
                    }`}
                  >
                    <p className="font-medium">{s.label}</p>
                    <p className="text-[10px] opacity-80">{s.remaining} slot(s) left</p>
                  </button>
                ))}
              </div>
            )}
          </div>
          <div>
            <label className="block text-xs font-medium text-[#4A3325]">Notes for Library Admin</label>
            <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm" />
          </div>
          <button type="submit" className="w-full rounded-[3px] bg-[#563826] px-4 py-2 text-sm font-medium text-[#F7F3EA] hover:bg-[#362419] hover:text-[#F7F3EA]">
            Request Appointment
          </button>
        </form>

        <div className="lg:col-span-7 rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3] overflow-x-auto">
          <div className="border-b border-[#C9BBA4] px-4 py-3">
            <h2 className="text-sm font-semibold text-[#241811]">My Appointments</h2>
          </div>
          {appointments.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<CalendarClock className="h-5 w-5" />}
                title="No appointments scheduled"
                description="Pick an available slot on the left to book a session."
              />
            </div>
          ) : (
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-[#C9BBA4] bg-[#EFE9DC] text-xs font-medium text-[#755946]">
                  <th className="px-4 py-3">Date &amp; Time</th>
                  <th className="px-4 py-3">Purpose</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5DCCB]">
                {appointments.map((a) => (
                  <tr key={a.id}>
                    <td className="px-4 py-3 tabular-nums whitespace-nowrap">{formatDateTime(a.appointmentStart)}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-[#241811]">{a.purpose}</p>
                      {a.staffNote && <p className="text-xs text-[#755946]">{a.staffNote}</p>}
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={a.status} /></td>
                    <td className="px-4 py-3 text-right">
                      {['pending', 'approved'].includes(a.status) && (
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/appointments/${a.id}`, {
                              method: 'PATCH',
                              body: JSON.stringify({ status: 'cancelled' }),
                            });
                            notify('Appointment cancelled.');
                            void loadAll();
                          }}
                          className="rounded-[3px] border border-[#E4BEBE] px-2.5 py-1 text-xs font-medium text-[#9B2C2C] hover:bg-[#F9EAEA]"
                        >
                          Cancel
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};

/* ==================== STUDENT FINES, NOTIFICATIONS, PROFILE & SUPPORT ==================== */
interface StudentFinePayment {
  id: number;
  receiptNumber: string;
  amount: number;
  paymentMethod: string;
  referenceNumber: string | null;
  paymentStatus: string;
  paidAt: string;
  notes: string | null;
}

interface StudentFineItem {
  id: number;
  bookTitle: string;
  reason: string;
  amount: number;
  amountPaid: number;
  balance: number;
  status: string;
  payments: StudentFinePayment[];
}

export const StudentFines: React.FC = () => {
  const { notify, settings } = useAuth();
  const [fines, setFines] = useState<StudentFineItem[]>([]);
  const [payTarget, setPayTarget] = useState<StudentFineItem | null>(null);
  const [payMethod, setPayMethod] = useState<'cash' | 'digital'>('digital');
  const [payChannel, setPayChannel] = useState('GCash');
  const [payAmount, setPayAmount] = useState('');
  const [payRef, setPayRef] = useState('');
  const [payNotes, setPayNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [receiptView, setReceiptView] = useState<{
    fine: StudentFineItem;
    payment: StudentFinePayment;
  } | null>(null);

  const loadFines = useCallback(async () => {
    try {
      const res = await apiFetch<{ fines: StudentFineItem[] }>('/api/fines');
      setFines(res.fines);
    } catch {
      // Ignore
    }
  }, []);

  useEffect(() => {
    void loadFines();
  }, [loadFines]);

  const getPendingSum = (fine: StudentFineItem) =>
    fine.payments
      .filter((p) => p.paymentStatus === 'pending_verification')
      .reduce((sum, p) => sum + p.amount, 0);

  const openPayModal = (fine: StudentFineItem) => {
    const remaining = Math.max(0, Number((fine.balance - getPendingSum(fine)).toFixed(2)));
    setPayTarget(fine);
    setPayMethod('digital');
    setPayChannel('GCash');
    setPayAmount(remaining.toFixed(2));
    setPayRef('');
    setPayNotes('');
  };

  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    setSubmitting(true);
    try {
      const res = await apiFetch<{ payment: StudentFinePayment; fine: StudentFineItem }>(
        `/api/fines/${payTarget.id}/pay`,
        {
          method: 'POST',
          body: JSON.stringify({
            method: payMethod,
            channel: payMethod === 'digital' ? payChannel : 'Cash (Circulation Desk)',
            amount: Number(payAmount),
            referenceNumber: payRef,
            notes: payNotes,
          }),
        },
      );
      notify(
        payMethod === 'cash'
          ? `Cash payment slip ${res.payment.receiptNumber} created. Present it at the Circulation Desk.`
          : `Digital payment ${res.payment.receiptNumber} submitted for admin verification.`,
      );
      const currentFine = payTarget;
      setPayTarget(null);
      await loadFines();
      setReceiptView({ fine: currentFine, payment: res.payment });
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to submit payment', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const totalOutstanding = fines
    .filter((f) => f.status !== 'waived')
    .reduce((sum, f) => sum + f.balance, 0);
  const totalPendingVerification = fines.reduce((sum, f) => sum + getPendingSum(f), 0);
  const totalPaid = fines.reduce((sum, f) => sum + f.amountPaid, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#241811]">My Fines &amp; Payments</h1>
        <p className="mt-0.5 text-sm text-[#684C3B]">
          Pay library fines via Cash (Circulation Desk slip) or Digital Payment (GCash, Maya, or Bank Transfer) and view receipts.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3] p-4">
          <p className="text-xs font-medium text-[#755946]">Outstanding Balance</p>
          <p
            className={`mt-1.5 font-display text-2xl font-bold tabular-nums ${
              totalOutstanding > 0 ? 'text-[#9B2C2C]' : 'text-[#563826]'
            }`}
          >
            {formatCurrency(totalOutstanding)}
          </p>
        </div>
        <div className="rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3] p-4">
          <p className="text-xs font-medium text-[#755946]">Pending Verification</p>
          <p className="mt-1.5 font-display text-2xl font-bold text-[#8F5122] tabular-nums">
            {formatCurrency(totalPendingVerification)}
          </p>
        </div>
        <div className="rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3] p-4">
          <p className="text-xs font-medium text-[#755946]">Total Paid (Verified)</p>
          <p className="mt-1.5 font-display text-2xl font-bold text-[#563826] tabular-nums">
            {formatCurrency(totalPaid)}
          </p>
        </div>
      </div>

      <div className="rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3] overflow-x-auto">
        {fines.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<CreditCard className="h-5 w-5" />}
              title="Zero fines on your account"
              description="You have no overdue or manual charges."
            />
          </div>
        ) : (
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-[#C9BBA4] bg-[#EFE9DC] text-xs font-medium text-[#755946]">
                <th className="px-4 py-3">Description</th>
                <th className="px-4 py-3 text-right">Assessed</th>
                <th className="px-4 py-3 text-right">Paid</th>
                <th className="px-4 py-3 text-right">Balance</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Payments / Receipts</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5DCCB]">
              {fines.map((f) => {
                const pendingSum = getPendingSum(f);
                const payable = Math.max(0, Number((f.balance - pendingSum).toFixed(2)));
                return (
                  <tr key={f.id}>
                    <td className="px-4 py-3">
                      <p className="font-medium text-[#241811]">{f.bookTitle !== '—' ? f.bookTitle : 'Library Charge'}</p>
                      <p className="text-xs text-[#755946]">{f.reason}</p>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatCurrency(f.amount)}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-[#563826]">{formatCurrency(f.amountPaid)}</td>
                    <td className="px-4 py-3 text-right tabular-nums font-semibold text-[#9B2C2C]">{formatCurrency(f.balance)}</td>
                    <td className="px-4 py-3"><StatusBadge status={f.status} /></td>
                    <td className="px-4 py-3 text-xs">
                      {f.payments.length === 0 ? (
                        <span className="text-[#967A65]">—</span>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {f.payments.map((p) => (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => setReceiptView({ fine: f, payment: p })}
                              className="inline-flex items-center gap-1 rounded border border-[#C9BBA4] bg-[#F1EBE0] px-2 py-0.5 font-mono text-[11px] text-[#4A3325] hover:bg-[#E2D9C6]"
                            >
                              <span>{p.receiptNumber}</span>
                              <span className="tabular-nums">({formatCurrency(p.amount)})</span>
                              <StatusBadge status={p.paymentStatus} />
                            </button>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {f.balance > 0 && f.status !== 'waived' ? (
                        payable > 0 ? (
                          <button
                            type="button"
                            onClick={() => openPayModal(f)}
                            className="inline-flex items-center gap-1.5 rounded-[3px] bg-[#563826] px-3 py-1.5 text-xs font-medium text-[#F7F3EA] hover:bg-[#362419] hover:text-[#F7F3EA]"
                          >
                            <CreditCard className="h-3.5 w-3.5" />
                            Pay Fine
                          </button>
                        ) : (
                          <span className="text-xs font-medium text-[#8F5122]">Awaiting Verification</span>
                        )
                      ) : (
                        <span className="text-xs text-[#967A65]">Settled</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Borrower Pay Fine Modal (Cash or Digital Payment) */}
      {payTarget && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B120C]/55 backdrop-blur-[1px] p-4 overflow-y-auto">
          <form onSubmit={handleSubmitPayment} className="w-full max-w-lg rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3] p-6 book-page-stack space-y-4 my-8">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-bold text-[#241811]">Pay Library Fine</h3>
                <p className="text-xs text-[#684C3B] mt-0.5">
                  {payTarget.bookTitle !== '—' ? payTarget.bookTitle : 'Library Charge'} · Remaining Payable:{' '}
                  <span className="font-semibold text-[#9B2C2C] tabular-nums">
                    {formatCurrency(Math.max(0, payTarget.balance - getPendingSum(payTarget)))}
                  </span>
                </p>
              </div>
              <button type="button" onClick={() => setPayTarget(null)} className="rounded p-1 text-[#967A65] hover:bg-[#E2D9C6]">
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Payment Method Selector */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setPayMethod('digital')}
                className={`flex flex-col items-start gap-1 rounded-[4px] border p-3.5 text-left transition-colors ${
                  payMethod === 'digital'
                    ? 'border-[#563826] bg-[#F6ECDF] text-[#563826]'
                    : 'border-[#C9BBA4] bg-[#FCF9F3] text-[#4A3325] hover:bg-[#EAE2D4]'
                }`}
              >
                <div className="flex items-center gap-2 font-semibold text-xs">
                  <Smartphone className="h-4 w-4 text-[#563826]" />
                  Digital Payment
                </div>
                <p className="text-[11px] text-[#755946]">GCash, Maya, or Bank Transfer</p>
              </button>

              <button
                type="button"
                onClick={() => setPayMethod('cash')}
                className={`flex flex-col items-start gap-1 rounded-[4px] border p-3.5 text-left transition-colors ${
                  payMethod === 'cash'
                    ? 'border-[#563826] bg-[#F6ECDF] text-[#563826]'
                    : 'border-[#C9BBA4] bg-[#FCF9F3] text-[#4A3325] hover:bg-[#EAE2D4]'
                }`}
              >
                <div className="flex items-center gap-2 font-semibold text-xs">
                  <Banknote className="h-4 w-4 text-[#563826]" />
                  Cash (Library Desk)
                </div>
                <p className="text-[11px] text-[#755946]">Generate cash slip &amp; pay at desk</p>
              </button>
            </div>

            {payMethod === 'digital' ? (
              <div className="space-y-3 rounded-[3px] border border-[#DFC29D] bg-[#F6ECDF] p-3.5 text-xs text-[#563826]">
                <p className="font-semibold">Official Library Payment Channels</p>
                <div className="space-y-1 text-[11px] text-[#563826]">
                  <p><span className="font-medium">GCash / Maya:</span> {settings?.libraryPhone || '+63 917 812 3000'} · {settings?.libraryName || "Amiel's Library"}</p>
                  <p><span className="font-medium">InstaPay / Bank Transfer:</span> Amiel&apos;s Library Collection Account (Ref: Student ID)</p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-xs font-medium text-[#4A3325]">Payment App / Channel *</label>
                    <select
                      value={payChannel}
                      onChange={(e) => setPayChannel(e.target.value)}
                      className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-3 py-2 text-sm text-[#241811]"
                    >
                      <option value="GCash">GCash</option>
                      <option value="Maya">Maya</option>
                      <option value="Bank Transfer / InstaPay">Bank Transfer / InstaPay</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#4A3325]">Transaction Reference # *</label>
                    <input
                      required
                      type="text"
                      value={payRef}
                      onChange={(e) => setPayRef(e.target.value)}
                      placeholder="e.g. GCASH-90218471"
                      className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-3 py-2 text-sm font-mono text-[#241811]"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-[3px] border border-[#C9BBA4] bg-[#F1EBE0] p-3.5 text-xs text-[#4A3325] space-y-1">
                <p className="font-semibold text-[#241811]">Cash Payment Instructions</p>
                <p>
                  Submitting creates a Cash Payment Slip with a reference number. Present your slip or Student ID and pay in cash at the {settings?.libraryName || "Amiel's Library"} Circulation Desk for verification.
                </p>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#4A3325]">Payment Amount (₱) *</label>
                <input
                  required
                  type="number"
                  step="0.01"
                  min="0.01"
                  max={Math.max(0.01, payTarget.balance - getPendingSum(payTarget))}
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A3325]">Notes (optional)</label>
                <input
                  type="text"
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                  placeholder={payMethod === 'digital' ? 'Account sender name' : 'e.g. Paying today at 2 PM'}
                  className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPayTarget(null)}
                className="rounded-[3px] border border-[#C9BBA4] px-4 py-2 text-sm font-medium text-[#4A3325] hover:bg-[#EAE2D4]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-[3px] bg-[#563826] px-4 py-2 text-sm font-medium text-[#F7F3EA] hover:bg-[#362419] hover:text-[#F7F3EA] disabled:opacity-50"
              >
                {submitting
                  ? 'Submitting...'
                  : payMethod === 'cash'
                    ? 'Generate Cash Payment Slip'
                    : 'Submit Digital Payment'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Printable Payment Slip / Receipt Modal */}
      {receiptView && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B120C]/55 backdrop-blur-[1px] p-4">
          <div className="w-full max-w-md rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3] p-6 book-page-stack space-y-4">
            <div className="flex items-start justify-between border-b border-[#C9BBA4] pb-3">
              <div>
                <h3 className="font-display text-lg font-bold text-[#241811]">
                  {receiptView.payment.paymentStatus === 'pending_verification' ? 'Payment Slip' : 'Payment Receipt'}
                </h3>
                <p className="font-mono text-xs text-[#755946]">{receiptView.payment.receiptNumber}</p>
              </div>
              <button type="button" onClick={() => setReceiptView(null)} className="no-print rounded p-1 text-[#967A65] hover:bg-[#E2D9C6]">
                <X className="h-4 w-4" />
              </button>
            </div>
            <dl className="space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-[#755946]">Charge</dt>
                <dd className="font-medium text-[#241811] text-right">{receiptView.fine.reason}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#755946]">Amount</dt>
                <dd className="font-semibold text-[#563826] tabular-nums">{formatCurrency(receiptView.payment.amount)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#755946]">Payment Method</dt>
                <dd className="text-[#563826] capitalize">{receiptView.payment.paymentMethod.replace(/_/g, ' ')}</dd>
              </div>
              {receiptView.payment.referenceNumber && (
                <div className="flex justify-between">
                  <dt className="text-[#755946]">Reference #</dt>
                  <dd className="font-mono text-[#241811]">{receiptView.payment.referenceNumber}</dd>
                </div>
              )}
              <div className="flex justify-between items-center">
                <dt className="text-[#755946]">Verification Status</dt>
                <dd><StatusBadge status={receiptView.payment.paymentStatus} /></dd>
              </div>
              {receiptView.payment.notes && (
                <div className="flex justify-between gap-2">
                  <dt className="text-[#755946]">Channel / Notes</dt>
                  <dd className="text-[#4A3325] text-right">{receiptView.payment.notes}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-[#755946]">Submitted At</dt>
                <dd className="text-[#563826] tabular-nums">{formatDateTime(receiptView.payment.paidAt)}</dd>
              </div>
            </dl>
            <div className="no-print flex justify-end gap-2 pt-3 border-t border-[#E1D7C4]">
              <button type="button" onClick={() => setReceiptView(null)} className="rounded-[3px] border border-[#C9BBA4] px-4 py-2 text-xs font-medium text-[#4A3325]">Close</button>
              <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 rounded-[3px] bg-[#563826] px-4 py-2 text-xs font-medium text-[#F7F3EA] hover:bg-[#362419] hover:text-[#F7F3EA]">
                <Printer className="h-3.5 w-3.5" />
                Print Slip
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const StudentNotifications: React.FC<{
  onOpenNotification?: (notification: NotificationRecord) => void;
  focusNotificationId?: number | null;
}> = ({ onOpenNotification, focusNotificationId }) => {
  const { notify, refreshAuth } = useAuth();
  const [items, setItems] = useState<NotificationRecord[]>([]);

  const load = useCallback(async () => {
    const res = await apiFetch<{ notifications: NotificationRecord[] }>('/api/notifications');
    setItems(res.notifications);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (focusNotificationId === null || focusNotificationId === undefined) return;
    requestAnimationFrame(() => {
      document.getElementById(`notification-${focusNotificationId}`)?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    });
  }, [focusNotificationId, items]);

  const openNotification = async (notification: NotificationRecord) => {
    try {
      if (!notification.isRead) {
        await apiFetch(`/api/notifications/${notification.id}/read`, { method: 'POST' });
        setItems((current) =>
          current.map((item) => item.id === notification.id ? { ...item, isRead: true } : item),
        );
        void refreshAuth();
      }
      onOpenNotification?.(notification);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to open notification', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#241811]">Notifications</h1>
          <p className="mt-0.5 text-sm text-[#684C3B]">Alerts for requests, reservations, due dates, and appointments.</p>
        </div>
        <button
          type="button"
          onClick={async () => {
            await apiFetch('/api/notifications/read-all', { method: 'POST' });
            void load();
            void refreshAuth();
          }}
          className="rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-3.5 py-2 text-xs font-medium text-[#4A3325] hover:bg-[#EAE2D4]"
        >
          Mark All as Read
        </button>
      </div>
      <div className="rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3] divide-y divide-[#E5DCCB]">
        {items.length === 0 ? (
          <div className="p-6">
            <EmptyState icon={<Bell className="h-5 w-5" />} title="No notifications" description="You are all caught up." />
          </div>
        ) : (
          items.map((n) => (
            <div
              key={n.id}
              id={`notification-${n.id}`}
              className={`p-4 flex items-start justify-between gap-4 ${n.isRead ? '' : 'bg-[#EDF1F6]'} ${focusNotificationId === n.id ? 'ring-2 ring-inset ring-[#563826]' : ''}`}
            >
              {onOpenNotification ? (
                <button
                  type="button"
                  onClick={() => void openNotification(n)}
                  className="w-full text-left"
                >
                  <p className="text-sm font-semibold text-[#241811]">{n.title}</p>
                  <p className="mt-1 text-sm text-[#684C3B]">{n.message}</p>
                  <p className="mt-1 text-xs text-[#967A65] tabular-nums">{formatDateTime(n.createdAt)}</p>
                  <span className="mt-2 inline-block text-xs font-semibold text-[#563826]">Open related record →</span>
                </button>
              ) : (
                <div>
                  <p className="text-sm font-semibold text-[#241811]">{n.title}</p>
                  <p className="mt-1 text-sm text-[#684C3B]">{n.message}</p>
                  <p className="mt-1 text-xs text-[#967A65] tabular-nums">{formatDateTime(n.createdAt)}</p>
                </div>
              )}
              {!onOpenNotification && !n.isRead && (
                <button
                  type="button"
                  onClick={async () => {
                    await apiFetch(`/api/notifications/${n.id}/read`, { method: 'POST' });
                    void load();
                    void refreshAuth();
                  }}
                  className="inline-flex items-center gap-1 rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-2.5 py-1 text-xs font-medium text-[#563826] hover:bg-[#F6ECDF] shrink-0"
                >
                  <Check className="h-3.5 w-3.5" />
                  Mark Read
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export const StudentProfile: React.FC = () => {
  const { notify, refreshAuth } = useAuth();
  const [profile, setProfile] = useState({
    role: 'borrower' as UserRole,
    firstName: '',
    middleName: '',
    lastName: '',
    contactNumber: '',
    course: '',
    yearLevel: '',
    email: '',
    studentNumber: '',
    memberCode: '',
    staffCode: '',
    department: '',
    accountStatus: '',
    lastLoginAt: null as string | null,
    profileImage: null as string | null,
  });
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);

  const loadProfile = useCallback(async () => {
    setProfileLoading(true);
    try {
      const res = await apiFetch<{
        role: UserRole;
      email: string;
      accountStatus: string;
      lastLoginAt: string | null;
      profileImage: string | null;
      member: {
        firstName: string;
        middleName: string | null;
        lastName: string;
        contactNumber: string;
        course: string;
        yearLevel: string;
        studentNumber: string;
        memberCode: string;
      } | null;
      staff: {
        firstName: string;
        lastName: string;
        contactNumber: string;
        department: string;
        staffCode: string;
      } | null;
    }>('/api/profile');
      setProfile({
        role: res.role,
        firstName: res.member?.firstName ?? res.staff?.firstName ?? '',
        middleName: res.member?.middleName ?? '',
        lastName: res.member?.lastName ?? res.staff?.lastName ?? '',
        contactNumber: res.member?.contactNumber ?? res.staff?.contactNumber ?? '',
        course: res.member?.course ?? '',
        yearLevel: res.member?.yearLevel ?? '',
        email: res.email,
        studentNumber: res.member?.studentNumber ?? '',
        memberCode: res.member?.memberCode ?? '',
        staffCode: res.staff?.staffCode ?? '',
        department: res.staff?.department ?? '',
        accountStatus: res.accountStatus,
        lastLoginAt: res.lastLoginAt,
        profileImage: res.profileImage,
      });
      setProfileLoaded(true);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to load profile', 'error');
    } finally {
      setProfileLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSaving(true);
    try {
      const profileFields = profile.role === 'admin'
        ? {
            firstName: profile.firstName,
            lastName: profile.lastName,
            contactNumber: profile.contactNumber,
            department: profile.department,
          }
        : {
            firstName: profile.firstName,
            middleName: profile.middleName,
            lastName: profile.lastName,
            contactNumber: profile.contactNumber,
            course: profile.course,
            yearLevel: profile.yearLevel,
          };
      await apiFetch('/api/profile', { method: 'PATCH', body: JSON.stringify(profileFields) });
      notify('Profile updated.');
      await loadProfile();
      void refreshAuth();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save profile', 'error');
    } finally {
      setProfileSaving(false);
    }
  };

  const handleProfileImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      notify('Choose a PNG, JPEG, or WebP image.', 'error');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      notify('Profile photo must be 2 MB or smaller.', 'error');
      return;
    }

    setPhotoUploading(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') {
            resolve(reader.result);
          } else {
            reject(new Error('Unable to read selected image.'));
          }
        };
        reader.onerror = () => reject(new Error('Unable to read selected image.'));
        reader.readAsDataURL(file);
      });
      const res = await apiFetch<{ profileImage: string }>('/api/profile/photo', {
        method: 'POST',
        body: JSON.stringify({ dataUrl }),
      });
      setProfile((current) => ({ ...current, profileImage: res.profileImage }));
      await refreshAuth();
      notify('Profile photo updated.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to upload profile photo', 'error');
    } finally {
      setPhotoUploading(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordSaving(true);
    try {
      await apiFetch('/api/auth/change-password', { method: 'POST', body: JSON.stringify(pw) });
      notify('Password updated.');
      setPw({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to update password', 'error');
    } finally {
      setPasswordSaving(false);
    }
  };

  if (profileLoading && !profile.email) {
    return <p className="text-sm text-[#684C3B]">Loading profile…</p>;
  }
  if (!profileLoaded) {
    return (
      <div className="rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3] p-6">
        <p className="text-sm text-[#684C3B]">Profile details could not be loaded.</p>
        <button type="button" onClick={() => void loadProfile()} className="mt-3 rounded-[3px] bg-[#563826] px-4 py-2 text-sm font-medium text-[#F7F3EA] hover:bg-[#362419] hover:text-[#F7F3EA]">
          Try Again
        </button>
      </div>
    );
  }

  const initials = `${profile.firstName.charAt(0)}${profile.lastName.charAt(0)}`.toUpperCase()
    || profile.email.slice(0, 2).toUpperCase();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#241811]">My Profile</h1>
        <p className="mt-0.5 text-sm text-[#684C3B]">Manage your profile photo, account details, and password.</p>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleSaveProfile} className="lg:col-span-7 rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3] p-6 space-y-4">
          <div className="flex items-center gap-2 text-[#563826]">
            <UserCheck className="h-4 w-4" />
            <h2 className="font-display text-base font-semibold text-[#241811]">
              {profile.role === 'admin' ? 'Staff Details' : 'Borrower Details'}
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-4 rounded-[3px] border border-[#E1D7C4] bg-[#F7F3EA] p-4">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-[3px] bg-[#563826] font-display text-xl font-semibold text-[#F7F3EA]">
              {profile.profileImage ? (
                <img src={resolveAppUrl(profile.profileImage)} alt="" className="h-full w-full object-cover" />
              ) : (
                initials
              )}
            </div>
            <div>
              <p className="text-sm font-semibold text-[#241811]">Profile Photo</p>
              <label
                htmlFor="profile-photo-upload"
                className={`mt-2 inline-flex cursor-pointer items-center gap-2 rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-3 py-2 text-xs font-medium text-[#4A3325] hover:bg-[#EAE2D4] ${photoUploading ? 'pointer-events-none opacity-60' : ''}`}
              >
                <Camera className="h-3.5 w-3.5" />
                {photoUploading ? 'Uploading…' : profile.profileImage ? 'Change Photo' : 'Upload Photo'}
                <input
                  id="profile-photo-upload"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  disabled={photoUploading}
                  onChange={(event) => void handleProfileImageChange(event)}
                  className="sr-only"
                />
              </label>
              <p className="mt-1 text-[11px] text-[#755946]">PNG, JPEG, or WebP · Up to 2 MB</p>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-2 text-xs text-[#755946] sm:grid-cols-2">
            <p>Account: <span className="capitalize text-[#563826]">{profile.role === 'admin' ? 'Administrator' : 'Borrower'}</span></p>
            <p>Status: <span className="capitalize text-[#563826]">{profile.accountStatus.replace(/_/g, ' ')}</span></p>
            <p className="min-w-0 break-all sm:col-span-2">Email: <span className="text-[#563826]">{profile.email}</span></p>
            {profile.role === 'admin' ? (
              <p>Staff Code: <span className="font-mono text-[#563826]">{profile.staffCode}</span></p>
            ) : (
              <>
                <p>Member ID: <span className="font-mono text-[#563826]">{profile.memberCode}</span></p>
                <p>Student ID: <span className="font-mono text-[#563826]">{profile.studentNumber}</span></p>
              </>
            )}
            <p className="sm:col-span-2">Last login: <span className="text-[#563826]">{formatDateTime(profile.lastLoginAt)}</span></p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#4A3325]">First Name</label>
              <input required type="text" value={profile.firstName} onChange={(e) => setProfile({ ...profile, firstName: e.target.value })} className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm" />
            </div>
            {profile.role === 'borrower' && (
              <div>
              <label className="block text-xs font-medium text-[#4A3325]">Middle Name</label>
              <input type="text" value={profile.middleName} onChange={(e) => setProfile({ ...profile, middleName: e.target.value })} className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm" />
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-[#4A3325]">Last Name</label>
              <input required type="text" value={profile.lastName} onChange={(e) => setProfile({ ...profile, lastName: e.target.value })} className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm" />
            </div>
          </div>
          <div className={`grid grid-cols-1 gap-3 ${profile.role === 'admin' ? 'sm:grid-cols-2' : 'sm:grid-cols-3'}`}>
            <div>
              <label className="block text-xs font-medium text-[#4A3325]">Phone</label>
              <input required type="text" value={profile.contactNumber} onChange={(e) => setProfile({ ...profile, contactNumber: e.target.value })} className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm" />
            </div>
            {profile.role === 'admin' ? (
              <div>
                <label className="block text-xs font-medium text-[#4A3325]">Department</label>
                <input type="text" value={profile.department} onChange={(e) => setProfile({ ...profile, department: e.target.value })} className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm" />
              </div>
            ) : (
              <>
                <div>
                  <label className="block text-xs font-medium text-[#4A3325]">Program</label>
                  <input type="text" value={profile.course} onChange={(e) => setProfile({ ...profile, course: e.target.value })} className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A3325]">Year Level</label>
                  <input type="text" value={profile.yearLevel} onChange={(e) => setProfile({ ...profile, yearLevel: e.target.value })} className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm" />
                </div>
              </>
            )}
          </div>
          <button type="submit" disabled={profileSaving} className="rounded-[3px] bg-[#563826] px-4 py-2 text-sm font-medium text-[#F7F3EA] hover:bg-[#362419] hover:text-[#F7F3EA] disabled:opacity-60">
            {profileSaving ? 'Saving…' : 'Save Profile'}
          </button>
        </form>

        <form onSubmit={handleChangePassword} className="lg:col-span-5 rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3] p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-[#241811]">Change Password</h2>
          <div>
            <label className="block text-xs font-medium text-[#4A3325] mb-1">Current Password</label>
            <PasswordInput required value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#4A3325] mb-1">New Password (8+ chars)</label>
            <PasswordInput required minLength={8} value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#4A3325] mb-1">Confirm New Password</label>
            <PasswordInput required minLength={8} value={pw.confirmPassword} onChange={(e) => setPw({ ...pw, confirmPassword: e.target.value })} />
          </div>
          <button type="submit" disabled={passwordSaving} className="rounded-[3px] bg-[#241811] px-4 py-2 text-sm font-medium text-[#F7F3EA] hover:bg-[#3D291D] disabled:opacity-60">
            {passwordSaving ? 'Updating…' : 'Update Password'}
          </button>
        </form>
      </div>
    </div>
  );
};

export const HelpSupportPage: React.FC<{ focusTicketId?: number | null }> = ({ focusTicketId }) => {
  const { user, settings, notify } = useAuth();
  const isStaff = user?.role === 'admin';
  const [tickets, setTickets] = useState<Array<{ id: number; userName: string; subject: string; message: string; status: string; staffReply: string | null; createdAt: string }>>([]);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [replyMap, setReplyMap] = useState<Record<number, string>>({});

  const load = useCallback(async () => {
    const res = await apiFetch<{ tickets: typeof tickets }>('/api/support');
    setTickets(res.tickets);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!focusTicketId || !tickets.some((ticket) => ticket.id === focusTicketId)) return;
    requestAnimationFrame(() => {
      document.getElementById(`support-ticket-${focusTicketId}`)?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    });
  }, [focusTicketId, tickets]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/support', { method: 'POST', body: JSON.stringify({ subject, message }) });
      notify('Support request submitted.');
      setSubject('');
      setMessage('');
      void load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to submit ticket', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#241811]">Help &amp; Support</h1>
        
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3] p-5 space-y-3">
            <div className="flex items-center gap-2 text-[#563826]">
              <HelpCircle className="h-4 w-4" />
              <h2 className="font-display text-base font-semibold text-[#241811]">Quick Reference FAQ</h2>
            </div>
            <div className="space-y-3 text-xs text-[#684C3B] leading-relaxed">
              <div>
                <p className="font-semibold text-[#241811]">How long can I borrow books?</p>
                <p>Standard loans are {settings?.loanDurationDays ?? 14} days, up to {settings?.maxActiveLoans ?? 5} active items, with {settings?.maxRenewals ?? 2} renewal(s) if unreserved.</p>
              </div>
              <div>
                <p className="font-semibold text-[#241811]">How are overdue fines calculated?</p>
                <p>₱{(settings?.finePerDay ?? 15).toFixed(2)} per day after a {settings?.fineGraceDays ?? 1}-day grace period, capped at ₱{(settings?.maxFinePerLoan ?? 500).toFixed(2)} per loan.</p>
              </div>
              <div>
                <p className="font-semibold text-[#241811]">How do reservation holds work?</p>
                <p>When a reserved copy is returned, you have {settings?.reservationPickupHours ?? 48} hours to pick it up before the hold advances.</p>
              </div>
            </div>
          </div>

          {!isStaff && (
            <form onSubmit={handleSubmit} className="rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3] p-5 space-y-3">
              <h2 className="font-display text-base font-semibold text-[#241811]">Submit a Question</h2>
              <div>
                <label className="block text-xs font-medium text-[#4A3325]">Subject *</label>
                <input required type="text" value={subject} onChange={(e) => setSubject(e.target.value)} className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A3325]">Message *</label>
                <textarea required rows={3} value={message} onChange={(e) => setMessage(e.target.value)} className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm" />
              </div>
              <button type="submit" className="w-full rounded-[3px] bg-[#563826] px-4 py-2 text-sm font-medium text-[#F7F3EA] hover:bg-[#362419] hover:text-[#F7F3EA]">
                Send Support Request
              </button>
            </form>
          )}
        </div>

        <div className="lg:col-span-7 rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3] divide-y divide-[#E5DCCB]">
          <div className="px-4 py-3 border-b border-[#C9BBA4]">
            <h2 className="text-sm font-semibold text-[#241811]">
              {isStaff ? 'Borrower Support Queue' : 'My Support Requests'}
            </h2>
          </div>
          {tickets.length === 0 ? (
            <p className="p-6 text-sm text-[#755946]">No support requests submitted yet.</p>
          ) : (
            tickets.map((t) => (
              <div
                key={t.id}
                id={`support-ticket-${t.id}`}
                className={`p-4 space-y-2 text-xs ${focusTicketId === t.id ? 'bg-[#F6ECDF] ring-2 ring-inset ring-[#563826]' : ''}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-[#241811] text-sm">{t.subject}</p>
                  <StatusBadge status={t.status} />
                </div>
                <p className="text-[#684C3B]">{t.message}</p>
                <p className="text-[11px] text-[#967A65]">
                  From {t.userName} · {formatDateTime(t.createdAt)}
                </p>
                {t.staffReply && (
                  <div className="rounded-[3px] bg-[#F6ECDF] border border-[#DFC29D] p-3 text-[#563826]">
                    <span className="font-semibold">Admin Reply:</span> {t.staffReply}
                  </div>
                )}
                {isStaff && t.status !== 'closed' && (
                  <div className="flex flex-wrap gap-2 pt-2">
                    <input
                      type="text"
                      placeholder="Write admin reply..."
                      value={replyMap[t.id] || ''}
                      onChange={(e) => setReplyMap({ ...replyMap, [t.id]: e.target.value })}
                      className="flex-1 min-w-[200px] rounded-[3px] border border-[#C9BBA4] px-3 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/api/support/${t.id}`, {
                          method: 'PATCH',
                          body: JSON.stringify({ status: 'resolved', staffReply: replyMap[t.id] || 'Resolved by library desk.' }),
                        });
                        notify('Support ticket resolved.');
                        void load();
                      }}
                      className="rounded-[3px] bg-[#563826] px-3 py-1.5 text-xs font-medium text-[#F7F3EA] hover:bg-[#362419] hover:text-[#F7F3EA]"
                    >
                      Resolve &amp; Reply
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
