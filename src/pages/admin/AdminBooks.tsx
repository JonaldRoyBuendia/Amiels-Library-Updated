import React, { useCallback, useEffect, useState } from 'react';
import {
  Archive,
  BookOpen,
  Edit3,
  Eye,
  ImagePlus,
  Layers,
  Plus,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { apiFetch, formatDateTime } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import {
  BookCover,
  ConfirmModal,
  EmptyState,
  Pagination,
  StatusBadge,
} from '../../components/ui/Primitives';
import type {
  BookCopyRecord,
  BookWithAvailability,
  CategoryRecord,
  ConditionStatus,
  CopyStatus,
} from '../../types/library';

export const AdminBooks: React.FC<{ initialSearch?: string }> = ({ initialSearch = '' }) => {
  const { notify } = useAuth();
  const [books, setBooks] = useState<BookWithAvailability[]>([]);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState(initialSearch);
  const [categoryId, setCategoryId] = useState('');
  const [availability, setAvailability] = useState('all');
  const [status, setStatus] = useState('active');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setQ(initialSearch);
  }, [initialSearch]);

  // Add / Edit Book Modal
  const [bookModal, setBookModal] = useState<BookWithAvailability | 'new' | null>(null);
  const [bookForm, setBookForm] = useState({
    isbn: '',
    title: '',
    subtitle: '',
    authors: '',
    publisher: '',
    publicationYear: String(new Date().getFullYear()),
    edition: '1st Edition',
    categoryId: '',
    description: '',
    language: 'English',
    shelfLocation: '',
    initialCopies: '1',
    coverAccent: '#563826',
  });
  const [pendingCoverDataUrl, setPendingCoverDataUrl] = useState<string | null>(null);
  const [pendingCoverName, setPendingCoverName] = useState('');
  const [savingBook, setSavingBook] = useState(false);

  // View Full Book Details Modal
  const [viewBook, setViewBook] = useState<BookWithAvailability | null>(null);

  // Copies & Cover Drawer
  const [selectedBook, setSelectedBook] = useState<BookWithAvailability | null>(null);
  const [newCopyForm, setNewCopyForm] = useState({
    accessionNumber: '',
    shelfLocation: '',
    conditionStatus: 'excellent' as ConditionStatus,
  });

  // Add Category Modal
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');

  // Archive/Restore Confirm
  const [archiveTarget, setArchiveTarget] = useState<BookWithAvailability | null>(null);

  const loadBooks = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: '10',
        availability,
        status,
      });
      if (q.trim()) params.set('q', q.trim());
      if (categoryId) params.set('categoryId', categoryId);
      const res = await apiFetch<{
        items: BookWithAvailability[];
        total: number;
        categories: CategoryRecord[];
      }>(`/api/books?${params.toString()}`);
      setBooks(res.items);
      setTotal(res.total);
      setCategories(res.categories);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to load books', 'error');
    } finally {
      setLoading(false);
    }
  }, [page, q, categoryId, availability, status, notify]);

  useEffect(() => {
    void loadBooks();
  }, [loadBooks]);

  const refreshSelectedBook = async (id: number) => {
    const res = await apiFetch<{ book: BookWithAvailability }>(`/api/books/${id}`);
    setSelectedBook(res.book);
    void loadBooks();
  };

  const openViewBook = async (id: number) => {
    try {
      const res = await apiFetch<{ book: BookWithAvailability }>(`/api/books/${id}`);
      setViewBook(res.book);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to load book details', 'error');
    }
  };

  const openNewBook = () => {
    setBookForm({
      isbn: '',
      title: '',
      subtitle: '',
      authors: '',
      publisher: '',
      publicationYear: String(new Date().getFullYear()),
      edition: '1st Edition',
      categoryId: categories[0] ? String(categories[0].id) : '',
      description: '',
      language: 'English',
      shelfLocation: 'Childrens Section - A A01',
      initialCopies: '2',
      coverAccent: '#563826',
    });
    setPendingCoverDataUrl(null);
    setPendingCoverName('');
    setBookModal('new');
  };

  const openEditBook = (b: BookWithAvailability) => {
    setBookForm({
      isbn: b.isbn,
      title: b.title,
      subtitle: b.subtitle || '',
      authors: b.authors.join(', '),
      publisher: b.publisher,
      publicationYear: String(b.publicationYear),
      edition: b.edition,
      categoryId: String(b.categoryId),
      description: b.description,
      language: b.language,
      shelfLocation: b.shelfLocation,
      initialCopies: '1',
      coverAccent: b.coverAccent,
    });
    setPendingCoverDataUrl(null);
    setPendingCoverName('');
    setBookModal(b);
  };

  const handleModalCoverSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      notify('Cover image must be 2 MB or smaller.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setPendingCoverDataUrl(String(reader.result));
      setPendingCoverName(file.name);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveBook = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBook(true);
    try {
      let savedBook: BookWithAvailability;
      if (bookModal === 'new') {
        const res = await apiFetch<{ book: BookWithAvailability }>('/api/books', {
          method: 'POST',
          body: JSON.stringify(bookForm),
        });
        savedBook = res.book;
        if (pendingCoverDataUrl) {
          await apiFetch(`/api/books/${savedBook.id}/cover`, {
            method: 'POST',
            body: JSON.stringify({ dataUrl: pendingCoverDataUrl }),
          });
        }
        notify('Book title, physical copies, and cover saved.');
      } else if (bookModal) {
        const res = await apiFetch<{ book: BookWithAvailability }>(`/api/books/${bookModal.id}`, {
          method: 'PATCH',
          body: JSON.stringify(bookForm),
        });
        savedBook = res.book;
        if (pendingCoverDataUrl) {
          await apiFetch(`/api/books/${savedBook.id}/cover`, {
            method: 'POST',
            body: JSON.stringify({ dataUrl: pendingCoverDataUrl }),
          });
        }
        notify('Book details updated.');
      }
      setBookModal(null);
      setPendingCoverDataUrl(null);
      setPendingCoverName('');
      void loadBooks();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save book', 'error');
    } finally {
      setSavingBook(false);
    }
  };

  const handleArchiveToggle = async () => {
    if (!archiveTarget) return;
    const isArchiving = archiveTarget.recordStatus === 'active';
    try {
      await apiFetch(
        `/api/books/${archiveTarget.id}/${isArchiving ? 'archive' : 'restore'}`,
        { method: 'POST' },
      );
      notify(isArchiving ? 'Book archived from borrower catalogue.' : 'Book restored to active catalogue.');
      setArchiveTarget(null);
      void loadBooks();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to update book status', 'error');
    }
  };

  const handleAddCopy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBook) return;
    try {
      await apiFetch(`/api/books/${selectedBook.id}/copies`, {
        method: 'POST',
        body: JSON.stringify(newCopyForm),
      });
      notify('Physical copy added to inventory.');
      setNewCopyForm({ accessionNumber: '', shelfLocation: selectedBook.shelfLocation, conditionStatus: 'excellent' });
      await refreshSelectedBook(selectedBook.id);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to add copy', 'error');
    }
  };

  const handleUpdateCopyStatus = async (copy: BookCopyRecord, copyStatus: CopyStatus) => {
    if (!selectedBook) return;
    try {
      await apiFetch(`/api/books/copies/${copy.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ copyStatus }),
      });
      notify(`Copy ${copy.accessionNumber} marked ${copyStatus}.`);
      await refreshSelectedBook(selectedBook.id);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to update copy', 'error');
    }
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedBook) return;
    if (file.size > 2 * 1024 * 1024) {
      notify('Cover image must be 2 MB or smaller.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        await apiFetch(`/api/books/${selectedBook.id}/cover`, {
          method: 'POST',
          body: JSON.stringify({ dataUrl: reader.result }),
        });
        notify('Cover image uploaded and verified.');
        await refreshSelectedBook(selectedBook.id);
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Cover upload failed', 'error');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/categories', {
        method: 'POST',
        body: JSON.stringify({ name: newCatName, description: newCatDesc }),
      });
      notify('Subject category created.');
      setCatModalOpen(false);
      setNewCatName('');
      setNewCatDesc('');
      void loadBooks();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to create category', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#241811]">Book Catalogue &amp; Copies</h1>
          
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setCatModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-3.5 py-2 text-xs font-medium text-[#4A3325] hover:bg-[#EAE2D4]"
          >
            <Layers className="h-3.5 w-3.5" />
            New Category
          </button>
          <button
            type="button"
            onClick={openNewBook}
            className="inline-flex items-center gap-1.5 rounded-[3px] bg-[#563826] px-4 py-2 text-xs font-medium text-[#F7F3EA] hover:bg-[#362419] hover:text-[#F7F3EA]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Book
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3]">
        <div className="flex flex-wrap items-center gap-3 border-b border-[#C9BBA4] p-4">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#967A65]" />
            <input
              type="search"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Search title, author, ISBN, or accession number..."
              className="w-full rounded-[3px] border border-[#C9BBA4] bg-[#F1EBE0] pl-9 pr-3 py-2 text-sm focus:border-[#563826] focus:bg-[#FCF9F3] focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by category"
            value={categoryId}
            onChange={(e) => {
              setCategoryId(e.target.value);
              setPage(1);
            }}
            className="rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-3 py-2 text-sm"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by availability"
            value={availability}
            onChange={(e) => {
              setAvailability(e.target.value);
              setPage(1);
            }}
            className="rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-3 py-2 text-sm"
          >
            <option value="all">All Availability</option>
            <option value="available">Available Now</option>
            <option value="unavailable">All Copies Out</option>
          </select>

          <select
            aria-label="Filter by record status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-3 py-2 text-sm"
          >
            <option value="active">Active Titles</option>
            <option value="archived">Archived Titles</option>
            <option value="all">All Records</option>
          </select>
        </div>

        {loading ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-12 animate-pulse rounded bg-[#EAE2D4]" />
            ))}
          </div>
        ) : books.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<BookOpen className="h-5 w-5" />}
              title="No catalogue titles match your filter"
              description="Try clearing search filters or add a new book title."
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#C9BBA4] bg-[#EFE9DC] text-xs font-medium text-[#755946]">
                    <th className="px-4 py-3">Title &amp; Authors</th>
                    <th className="px-4 py-3">ISBN</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Shelf</th>
                    <th className="px-4 py-3">Copies</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5DCCB] text-xs sm:text-sm">
                  {books.map((book) => (
                    <tr key={book.id} className="hover:bg-[#F1EBE0]">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <BookCover
                            title={book.title}
                            coverImage={book.coverImage}
                            accent={book.coverAccent}
                            size="sm"
                          />
                          <div>
                            <p className="font-semibold text-[#241811]">{book.title}</p>
                            <p className="text-xs text-[#755946]">
                              {book.authors.join(', ')} · {book.publicationYear}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-[#4A3325] whitespace-nowrap tabular-nums">
                        {book.isbn}
                      </td>
                      <td className="px-4 py-3 text-[#684C3B]">{book.categoryName}</td>
                      <td className="px-4 py-3 text-[#684C3B] whitespace-nowrap">{book.shelfLocation}</td>
                      <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                        <span className="font-semibold text-[#563826]">{book.availableCopies}</span>
                        <span className="text-[#755946]"> / {book.totalCopies} avail</span>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={book.recordStatus} />
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void openViewBook(book.id)}
                            className="inline-flex items-center gap-1 rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-2.5 py-1 text-xs font-medium text-[#4A3325] hover:bg-[#EAE2D4]"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditBook(book)}
                            className="inline-flex items-center gap-1 rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-2.5 py-1 text-xs font-medium text-[#563826] hover:bg-[#F6ECDF]"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            Update
                          </button>
                          <button
                            type="button"
                            onClick={() => void refreshSelectedBook(book.id)}
                            className="rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-2.5 py-1 text-xs font-medium text-[#4A3325] hover:bg-[#EAE2D4]"
                          >
                            Copies ({book.totalCopies})
                          </button>
                          <button
                            type="button"
                            onClick={() => setArchiveTarget(book)}
                            className="inline-flex items-center gap-1 rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-2.5 py-1 text-xs font-medium text-[#4A3325] hover:bg-[#EAE2D4]"
                          >
                            {book.recordStatus === 'active' ? (
                              <>
                                <Archive className="h-3.5 w-3.5 text-[#9B2C2C]" />
                                Archive
                              </>
                            ) : (
                              <>
                                <RotateCcw className="h-3.5 w-3.5 text-[#563826]" />
                                Restore
                              </>
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={page} pageSize={10} total={total} onPageChange={setPage} />
          </>
        )}
      </div>

      {/* Add / Update Book Modal */}
      {bookModal && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B120C]/55 backdrop-blur-[1px] p-4 overflow-y-auto">
          <form onSubmit={handleSaveBook} className="w-full max-w-2xl rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3] p-6 book-page-stack space-y-4 my-8">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#241811]">
                {bookModal === 'new' ? 'Catalogue New Book Title' : `Update "${bookModal.title}"`}
              </h3>
              <button type="button" onClick={() => setBookModal(null)} className="rounded p-1 text-[#967A65] hover:bg-[#E2D9C6]">
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Cover Image Upload Row */}
            <div className="flex flex-wrap items-center gap-4 rounded-[3px] border border-[#C9BBA4] bg-[#F1EBE0] p-3.5">
              <BookCover
                title={bookForm.title || 'Book Cover'}
                author={bookForm.authors.split(',')[0]}
                coverImage={pendingCoverDataUrl || (bookModal !== 'new' ? bookModal.coverImage : null)}
                accent={bookForm.coverAccent}
                size="md"
              />
              <div className="space-y-2 flex-1 min-w-[200px]">
                <p className="text-xs font-semibold text-[#563826]">Book Cover Image</p>
                <p className="text-xs text-[#755946]">
                  Upload a PNG, JPEG, or WebP cover image (max 2 MB).
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-3 py-1.5 text-xs font-medium text-[#4A3325] hover:bg-[#E2D9C6]">
                    <ImagePlus className="h-3.5 w-3.5 text-[#563826]" />
                    {pendingCoverDataUrl ? 'Change Image' : 'Upload Image'}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleModalCoverSelect}
                      className="hidden"
                    />
                  </label>
                  {pendingCoverDataUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setPendingCoverDataUrl(null);
                        setPendingCoverName('');
                      }}
                      className="rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-2.5 py-1.5 text-xs font-medium text-[#9B2C2C] hover:bg-[#F9EAEA]"
                    >
                      Remove ({pendingCoverName})
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#4A3325]">Title *</label>
                <input required type="text" value={bookForm.title} onChange={(e) => setBookForm({ ...bookForm, title: e.target.value })} className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A3325]">Subtitle</label>
                <input type="text" value={bookForm.subtitle} onChange={(e) => setBookForm({ ...bookForm, subtitle: e.target.value })} className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#4A3325]">ISBN *</label>
                <input required type="text" value={bookForm.isbn} onChange={(e) => setBookForm({ ...bookForm, isbn: e.target.value })} placeholder="978-0-..." className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm font-mono" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A3325]">Author(s) (comma-separated) *</label>
                <input required type="text" value={bookForm.authors} onChange={(e) => setBookForm({ ...bookForm, authors: e.target.value })} placeholder="Dr. Eliza Vance, Dr. James Leo" className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#4A3325]">Category *</label>
                <select required value={bookForm.categoryId} onChange={(e) => setBookForm({ ...bookForm, categoryId: e.target.value })} className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-3 py-2 text-sm">
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A3325]">Publisher</label>
                <input type="text" value={bookForm.publisher} onChange={(e) => setBookForm({ ...bookForm, publisher: e.target.value })} className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A3325]">Publication Year</label>
                <input type="number" min={1450} max={2100} value={bookForm.publicationYear} onChange={(e) => setBookForm({ ...bookForm, publicationYear: e.target.value })} className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm tabular-nums" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#4A3325]">Edition</label>
                <input type="text" value={bookForm.edition} onChange={(e) => setBookForm({ ...bookForm, edition: e.target.value })} className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A3325]">Shelf / Location *</label>
                <input required type="text" value={bookForm.shelfLocation} onChange={(e) => setBookForm({ ...bookForm, shelfLocation: e.target.value })} placeholder="Childrens Section - A A01" className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm" />
              </div>
              {bookModal === 'new' ? (
                <div>
                  <label className="block text-xs font-medium text-[#4A3325]">Initial Physical Copies *</label>
                  <input required type="number" min={1} max={25} value={bookForm.initialCopies} onChange={(e) => setBookForm({ ...bookForm, initialCopies: e.target.value })} className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm tabular-nums" />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-[#4A3325]">Language</label>
                  <input type="text" value={bookForm.language} onChange={(e) => setBookForm({ ...bookForm, language: e.target.value })} className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm" />
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-[#4A3325]">Synopsis / Description</label>
              <textarea rows={3} value={bookForm.description} onChange={(e) => setBookForm({ ...bookForm, description: e.target.value })} className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm" />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setBookModal(null)} className="rounded-[3px] border border-[#C9BBA4] px-4 py-2 text-sm font-medium text-[#4A3325]">Cancel</button>
              <button type="submit" disabled={savingBook} className="rounded-[3px] bg-[#563826] px-4 py-2 text-sm font-medium text-[#F7F3EA] hover:bg-[#362419] hover:text-[#F7F3EA] disabled:opacity-50">
                {savingBook ? 'Saving...' : bookModal === 'new' ? 'Create Title & Copies' : 'Update Book'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Full Book Details Modal */}
      {viewBook && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B120C]/55 backdrop-blur-[1px] p-4 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3] p-6 book-page-stack space-y-5 my-8">
            <div className="flex items-start justify-between gap-4 border-b border-[#C9BBA4] pb-4">
              <div className="flex min-w-0 flex-1 gap-4">
                <BookCover
                  title={viewBook.title}
                  author={viewBook.authors[0]}
                  coverImage={viewBook.coverImage}
                  accent={viewBook.coverAccent}
                  size="responsive-lg"
                />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-medium text-[#563826]">{viewBook.categoryName}</span>
                    <StatusBadge status={viewBook.recordStatus} />
                  </div>
                  <h3 className="break-words font-display text-xl font-bold text-[#241811]">{viewBook.title}</h3>
                  {viewBook.subtitle && (
                    <p className="break-words text-sm text-[#684C3B]">{viewBook.subtitle}</p>
                  )}
                  <p className="break-words text-sm font-medium text-[#563826]">
                    By {viewBook.authors.join(', ')}
                  </p>
                  <div className="grid grid-cols-1 gap-x-4 gap-y-1 pt-1 text-xs text-[#684C3B] sm:grid-cols-2">
                    <p>ISBN: <span className="break-all font-mono text-[#241811]">{viewBook.isbn}</span></p>
                    <p>Edition: <span className="text-[#241811]">{viewBook.edition}</span></p>
                    <p>Publisher: <span className="text-[#241811]">{viewBook.publisher}</span></p>
                    <p>Year: <span className="tabular-nums text-[#241811]">{viewBook.publicationYear}</span></p>
                    <p>Language: <span className="text-[#241811]">{viewBook.language}</span></p>
                    <p>Shelf: <span className="text-[#241811]">{viewBook.shelfLocation}</span></p>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewBook(null)}
                className="shrink-0 rounded-[3px] p-1.5 text-[#967A65] hover:bg-[#E2D9C6]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-center sm:grid-cols-4">
              <div className="rounded-[3px] border border-[#C9BBA4] bg-[#F1EBE0] p-2.5">
                <p className="text-[11px] text-[#755946]">Total Copies</p>
                <p className="font-display text-lg font-bold text-[#241811] tabular-nums">{viewBook.totalCopies}</p>
              </div>
              <div className="rounded-[3px] border border-[#DFC29D] bg-[#F6ECDF] p-2.5">
                <p className="text-[11px] text-[#563826]">Available</p>
                <p className="font-display text-lg font-bold text-[#563826] tabular-nums">{viewBook.availableCopies}</p>
              </div>
              <div className="rounded-[3px] border border-[#DFC29D] bg-[#F6ECDF] p-2.5">
                <p className="text-[11px] text-[#563826]">Borrowed</p>
                <p className="font-display text-lg font-bold text-[#563826] tabular-nums">{viewBook.borrowedCopies}</p>
              </div>
              <div className="rounded-[3px] border border-[#DFC29D] bg-[#F6ECDF] p-2.5">
                <p className="text-[11px] text-[#8F5122]">Reserved</p>
                <p className="font-display text-lg font-bold text-[#8F5122] tabular-nums">{viewBook.reservedCopies}</p>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[#755946]">Synopsis / Description</h4>
              <p className="mt-2 book-dropcap text-sm leading-relaxed text-[#4A3325]">
                {viewBook.description || 'No description provided.'}
              </p>
            </div>

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[#755946]">
                Physical Copies ({viewBook.copies?.length || 0})
              </h4>
              <div className="mt-2 max-h-48 overflow-y-auto rounded-[3px] border border-[#C9BBA4] divide-y divide-[#E5DCCB]">
                {(viewBook.copies || []).map((copy) => (
                  <div key={copy.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs">
                    <div>
                      <p className="font-mono font-semibold text-[#241811]">{copy.accessionNumber}</p>
                      <p className="text-[#755946]">
                        {copy.shelfLocation} · Condition: <span className="capitalize">{copy.conditionStatus}</span>
                        {copy.notes ? ` · ${copy.notes}` : ''}
                      </p>
                    </div>
                    <StatusBadge status={copy.copyStatus} />
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E1D7C4] pt-3 text-xs text-[#755946]">
              <div className="tabular-nums">
                Catalogued: {formatDateTime(viewBook.createdAt)} · Updated: {formatDateTime(viewBook.updatedAt)}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const b = viewBook;
                    setViewBook(null);
                    openEditBook(b);
                  }}
                  className="inline-flex items-center gap-1 rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-3 py-1.5 text-xs font-medium text-[#563826] hover:bg-[#F6ECDF]"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Update Book
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const id = viewBook.id;
                    setViewBook(null);
                    void refreshSelectedBook(id);
                  }}
                  className="rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-3 py-1.5 text-xs font-medium text-[#4A3325] hover:bg-[#EAE2D4]"
                >
                  Manage Copies
                </button>
                <button
                  type="button"
                  onClick={() => setViewBook(null)}
                  className="rounded-[3px] bg-[#241811] px-3.5 py-1.5 text-xs font-medium text-[#F7F3EA] hover:bg-[#3D291D]"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Physical Copies & Cover Upload Drawer */}
      {selectedBook && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex justify-end bg-[#1B120C]/55 backdrop-blur-[1px]">
          <div className="h-full w-full max-w-xl overflow-y-auto border-l border-[#C9BBA4] bg-[#F7F3EA] book-gutter-right p-6 shadow-xl space-y-6">
            <div className="flex items-start justify-between border-b border-[#C9BBA4] pb-4">
              <div className="flex min-w-0 flex-1 gap-4">
                <BookCover
                  title={selectedBook.title}
                  author={selectedBook.authors[0]}
                  coverImage={selectedBook.coverImage}
                  accent={selectedBook.coverAccent}
                  size="responsive"
                />
                <div className="min-w-0 flex-1">
                  <h3 className="break-words font-display text-lg font-bold text-[#241811]">{selectedBook.title}</h3>
                  <p className="break-words text-xs text-[#684C3B]">{selectedBook.authors.join(', ')}</p>
                  <p className="mt-1 break-all font-mono text-xs text-[#755946]">ISBN: {selectedBook.isbn}</p>
                  <label className="mt-3 inline-flex max-w-full cursor-pointer flex-wrap items-center gap-1.5 rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-3 py-1.5 text-xs font-medium text-[#4A3325] hover:bg-[#EAE2D4]">
                    <ImagePlus className="h-3.5 w-3.5 text-[#563826]" />
                    Upload Cover (PNG/JPG/WebP)
                    <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => void handleCoverUpload(e)} className="hidden" />
                  </label>
                </div>
              </div>
              <button type="button" onClick={() => setSelectedBook(null)} className="shrink-0 rounded-[3px] p-1.5 text-[#967A65] hover:bg-[#E2D9C6]">
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Add New Physical Copy */}
            <form onSubmit={handleAddCopy} className="rounded-[3px] border border-[#C9BBA4] bg-[#F1EBE0] p-4 space-y-3">
              <h4 className="text-xs font-semibold text-[#563826]">Add Physical Copy</h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  placeholder="Accession # (auto if blank)"
                  value={newCopyForm.accessionNumber}
                  onChange={(e) => setNewCopyForm({ ...newCopyForm, accessionNumber: e.target.value })}
                  className="rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-3 py-1.5 text-xs font-mono"
                />
                <input
                  type="text"
                  placeholder="Shelf Location"
                  value={newCopyForm.shelfLocation}
                  onChange={(e) => setNewCopyForm({ ...newCopyForm, shelfLocation: e.target.value })}
                  className="rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-3 py-1.5 text-xs"
                />
                <select
                  value={newCopyForm.conditionStatus}
                  onChange={(e) => setNewCopyForm({ ...newCopyForm, conditionStatus: e.target.value as ConditionStatus })}
                  className="rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-3 py-1.5 text-xs"
                >
                  <option value="excellent">Condition: Excellent</option>
                  <option value="good">Condition: Good</option>
                  <option value="fair">Condition: Fair</option>
                </select>
              </div>
              <button
                type="submit"
                className="rounded-[3px] bg-[#563826] px-3.5 py-1.5 text-xs font-medium text-[#F7F3EA] hover:bg-[#362419] hover:text-[#F7F3EA]"
              >
                Add Copy to Inventory
              </button>
            </form>

            {/* Physical Copies Table */}
            <div>
              <h4 className="text-sm font-semibold text-[#241811]">
                Physical Copies ({selectedBook.copies?.length || 0})
              </h4>
              <div className="mt-2 divide-y divide-[#E5DCCB] rounded-[3px] border border-[#C9BBA4]">
                {(selectedBook.copies || []).map((copy) => (
                  <div key={copy.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs">
                    <div>
                      <p className="font-mono font-semibold text-[#241811]">{copy.accessionNumber}</p>
                      <p className="text-[#755946]">
                        {copy.shelfLocation} · Condition: <span className="capitalize">{copy.conditionStatus}</span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={copy.copyStatus} />
                      <select
                        aria-label={`Change status for ${copy.accessionNumber}`}
                        value={copy.copyStatus}
                        disabled={copy.copyStatus === 'borrowed'}
                        onChange={(e) => void handleUpdateCopyStatus(copy, e.target.value as CopyStatus)}
                        className="rounded border border-[#C9BBA4] bg-[#FCF9F3] px-2 py-1 text-xs disabled:opacity-50"
                      >
                        <option value="available">Available</option>
                        <option value="reserved">Reserved</option>
                        <option value="damaged">Damaged</option>
                        <option value="lost">Lost</option>
                        <option value="maintenance">Maintenance</option>
                        {copy.copyStatus === 'borrowed' && <option value="borrowed">Borrowed</option>}
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Category Modal */}
      {catModalOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B120C]/55 backdrop-blur-[1px] p-4">
          <form onSubmit={handleCreateCategory} className="w-full max-w-md rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3] p-6 book-page-stack space-y-4">
            <h3 className="font-display text-lg font-bold text-[#241811]">Create Subject Category</h3>
            <div>
              <label className="block text-xs font-medium text-[#4A3325]">Category Name *</label>
              <input required type="text" value={newCatName} onChange={(e) => setNewCatName(e.target.value)} className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A3325]">Description</label>
              <input type="text" value={newCatDesc} onChange={(e) => setNewCatDesc(e.target.value)} className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setCatModalOpen(false)} className="rounded-[3px] border border-[#C9BBA4] px-4 py-2 text-sm font-medium text-[#4A3325]">Cancel</button>
              <button type="submit" className="rounded-[3px] bg-[#563826] px-4 py-2 text-sm font-medium text-[#F7F3EA] hover:bg-[#362419] hover:text-[#F7F3EA]">Create Category</button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        open={Boolean(archiveTarget)}
        title={archiveTarget?.recordStatus === 'active' ? 'Archive Book Title?' : 'Restore Book Title?'}
        description={
          archiveTarget?.recordStatus === 'active'
            ? `Archiving "${archiveTarget?.title}" removes it from normal borrower searches while keeping all existing loan and fine history intact.`
            : `Restoring "${archiveTarget?.title}" makes it visible in active borrower catalogue searches again.`
        }
        confirmLabel={archiveTarget?.recordStatus === 'active' ? 'Archive Book' : 'Restore Book'}
        destructive={archiveTarget?.recordStatus === 'active'}
        onConfirm={() => void handleArchiveToggle()}
        onCancel={() => setArchiveTarget(null)}
      />
    </div>
  );
};
