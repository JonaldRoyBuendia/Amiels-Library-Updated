import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Compass,
  Landmark,
  Layers,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { apiFetch, formatDate, resolveAppUrl } from '../lib/api';
import { BookCover, StatusBadge } from '../components/ui/Primitives';
import type { AnnouncementRecord, BookWithAvailability, CategoryRecord } from '../types/library';

interface PublicOverview {
  settings: {
    libraryName: string;
    libraryAddress: string;
    libraryEmail: string;
    libraryPhone: string;
    operatingHours: string;
    timezone: string;
    publicCatalogueEnabled: boolean;
    loanDurationDays: number;
    maxActiveLoans: number;
  };
  stats: {
    activeTitles: number;
    totalCopies: number;
    availableCopies: number;
    categoriesCount: number;
  };
  categories: CategoryRecord[];
  featuredBooks: BookWithAvailability[];
  announcements: Array<AnnouncementRecord & { publisherName?: string }>;
  isDemoData: boolean;
}

export const PublicLanding: React.FC<{
  onNavigateAuth: (mode: 'login' | 'register') => void;
}> = ({ onNavigateAuth }) => {
  const [overview, setOverview] = useState<PublicOverview | null>(null);
  const [books, setBooks] = useState<BookWithAvailability[]>([]);
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [searching, setSearching] = useState(false);
  const [selectedBook, setSelectedBook] = useState<BookWithAvailability | null>(null);

  useEffect(() => {
    apiFetch<PublicOverview>('/api/public/overview')
      .then((data) => {
        setOverview(data);
        setBooks(data.featuredBooks);
      })
      .catch(() => {});
  }, []);

  const runSearch = async (nextQ = query, nextCat = selectedCategory, nextAvail = onlyAvailable) => {
    setSearching(true);
    try {
      const params = new URLSearchParams();
      if (nextQ.trim()) params.set('q', nextQ.trim());
      if (nextCat) params.set('categoryId', String(nextCat));
      if (nextAvail) params.set('available', 'true');
      const res = await apiFetch<{ enabled: boolean; books: BookWithAvailability[] }>(
        `/api/public/books?${params.toString()}`,
      );
      setBooks(res.books);
    } finally {
      setSearching(false);
    }
  };

  const getCategoryIcon = (name: string) => {
    if (name.includes('Computer')) return <Layers className="h-4 w-4" />;
    if (name.includes('Science')) return <Compass className="h-4 w-4" />;
    if (name.includes('Architecture')) return <Landmark className="h-4 w-4" />;
    return <BookOpen className="h-4 w-4" />;
  };

  return (
    <div className="min-h-screen book-desk-bg text-[#241811]">
      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-[#C9BBA4] bg-[#F7F3EA]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 h-16">
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-[#241811] whitespace-nowrap shrink-0"
          >
            {overview?.settings.libraryName || "Amiel's Library"}
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#593E2E]">
            <a href="#catalogue" className="hover:text-[#563826] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0">
              Catalogue
            </a>
            <a href="#announcements" className="hover:text-[#563826] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0">
              Announcements
            </a>
            <button
              type="button"
              onClick={() => onNavigateAuth('register')}
              className="hover:text-[#563826] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Borrower Registration
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigateAuth('login')}
              className="rounded-[3px] bg-[#563826] border border-[#563826] px-4 py-2 text-sm font-medium text-[#F7F3EA] hover:bg-[#362419] hover:text-[#F7F3EA] transition-colors whitespace-nowrap shrink-0"
            >
              Log In
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="mx-auto max-w-7xl px-4 sm:px-6 py-8 sm:py-10 space-y-10">
        {/* Open Hardcover Title Spread */}
        <section className="book-cover-frame rounded-[6px] p-2 sm:p-3">
          <div className="relative bg-[#F7F3EA] book-page-stack rounded-[3px] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
            {/* Caramel Leather Bookmark Ribbon */}
            <div
              aria-hidden="true"
              className="pointer-events-none hidden sm:block absolute top-0 left-8 h-12 w-5 bg-gradient-to-b from-[#563826] to-[#362419] border-x border-[#563826]/40 book-ribbon z-20 shadow"
            />

            {/* Left Book Page: Frontispiece & Search */}
            <div className="lg:col-span-6 relative flex flex-col justify-between p-6 sm:p-10 lg:pr-12 book-gutter-left border-b lg:border-b-0 lg:border-r border-[#D1C4AE]">
              <div className="space-y-5 pt-4 sm:pt-3">
                <div className="space-y-2">
                  <p className="font-display text-xs italic tracking-wider text-[#856854]">
                    Volume I · Amiel's Public Library
                  </p>
                  <div className="h-px w-16 bg-[#563826]" />
                </div>

                <h1
                  className="font-display text-3xl sm:text-4xl lg:text-[2.65rem] font-bold tracking-tight text-[#241811] leading-[1.12]"
                  style={{ textWrap: 'balance' }}
                >   
                  {overview?.settings.libraryName || "Amiel's Library"}
                </h1>

                <div className="space-y-3 max-w-prose">
                  <p className="font-display text-base sm:text-lg font-semibold text-[#563826]">
                    Browse All You Want Nerd
                  </p>
                  <blockquote className="border-y border-[#D8CCB7] py-3 text-sm sm:text-base italic leading-relaxed text-[#593E2E]">
                    &ldquo;Public libraries are the heart and the soul of any community. They are a place to read and think and browse and dream&rdquo;
                    <footer className="mt-1.5 not-italic font-display text-xs font-medium text-[#856854]">
                      - Mary McNear
                    </footer>
                  </blockquote>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void runSearch();
                    document.getElementById('catalogue')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="pt-2 flex flex-col sm:flex-row gap-2.5"
                >
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#856854]" />
                    <input
                      type="text"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Search by title, author, ISBN, or subject..."
                      className="w-full rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] pl-9 pr-3 py-2.5 text-sm text-[#241811] placeholder:text-[#967A65] focus:border-[#563826] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    className="rounded-[3px] bg-[#563826] px-5 py-2.5 text-sm font-medium text-[#F7F3EA] hover:bg-[#362419] hover:text-[#F7F3EA] transition-colors whitespace-nowrap shrink-0"
                  >
                    Search Catalogue
                  </button>
                </form>
              </div>

              <div className="mt-8 pt-5 border-t border-[#D8CCB7] flex flex-wrap items-center justify-between gap-4">
                <div className="text-xs text-[#684C3B]">
                  Loan period: <span className="font-semibold text-[#241811] tabular-nums">{overview?.settings.loanDurationDays ?? 14} days</span>
                  <span className="mx-2" aria-hidden="true">·</span>
                  Max active loans: <span className="font-semibold text-[#241811] tabular-nums">{overview?.settings.maxActiveLoans ?? 5}</span>
                </div>
                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => onNavigateAuth('register')}
                    className="text-sm font-semibold text-[#563826] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
                  >
                    Create Borrower Account
                  </button>
                  <span className="hidden sm:inline font-display italic text-xs text-[#967A65]">p. i</span>
                </div>
              </div>
            </div>

            {/* Right Book Page: Illustrated Plate */}
            <div className="lg:col-span-6 relative flex flex-col justify-between p-6 sm:p-8 lg:pl-10 bg-[#F2ECE1] book-gutter-right">
              <figure className="flex-1 flex flex-col">
                <div className="flex-1 overflow-hidden rounded-[3px] border border-[#BEB098] bg-[#E9E0D0] p-2 min-h-[280px]">
                  <img
                    src={resolveAppUrl('/src/assets/images/library_reading_hall_1796894961393.jpg')}
                    alt="Amiel's Library sunlit main reading hall"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover rounded-[2px]"
                  />
                </div>
                <figcaption className="mt-3 flex items-center justify-between text-xs text-[#684C3B] italic">
            
                  <span className="font-display not-italic text-[#967A65]">p. ii</span>
                </figcaption>
              </figure>
            </div>
          </div>
        </section>

        {/* Full-Width 4-Column Ledger Summary Strip */}
        <section className="rounded-[4px] border border-[#C9BBA4] bg-[#F7F3EA] book-page-stack overflow-hidden">
          <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#D8CCB7]">
            <div className="p-5">
              <p className="text-xs font-medium text-[#755946]">Active Catalogue Titles</p>
              <p className="mt-1.5 font-display text-2xl font-bold text-[#241811] tabular-nums">
                {overview?.stats.activeTitles ?? '—'}
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs font-medium text-[#755946]">Total Physical Copies</p>
              <p className="mt-1.5 font-display text-2xl font-bold text-[#241811] tabular-nums">
                {overview?.stats.totalCopies ?? '—'}
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs font-medium text-[#755946]">Copies Ready to Borrow</p>
              <p className="mt-1.5 font-display text-2xl font-bold text-[#563826] tabular-nums">
                {overview?.stats.availableCopies ?? '—'}
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs font-medium text-[#755946]">Subject Collections</p>
              <p className="mt-1.5 font-display text-2xl font-bold text-[#241811] tabular-nums">
                {overview?.stats.categoriesCount ?? '—'}
              </p>
            </div>
          </div>
        </section>

        {/* Chapter I: Library Catalogue */}
        <section id="catalogue" className="rounded-[4px] border border-[#C9BBA4] bg-[#F7F3EA] p-6 sm:p-8 book-page-stack space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#D8CCB7] pb-4">
            <div>
              <p className="font-display text-xs italic text-[#856854]">Chapter I</p>
              <h2 className="font-display text-2xl font-bold text-[#241811]">Library Catalogue</h2>
             
            </div>
            <label className="inline-flex items-center gap-2 text-sm text-[#4A3325] cursor-pointer">
              <input
                type="checkbox"
                checked={onlyAvailable}
                onChange={(e) => {
                  const val = e.target.checked;
                  setOnlyAvailable(val);
                  void runSearch(query, selectedCategory, val);
                }}
                className="h-4 w-4 rounded-[2px] border-[#B8A88F] text-[#563826] focus:ring-[#563826]"
              />
              Show available copies only
            </label>
          </div>

          {/* Category Index Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => {
                setSelectedCategory(null);
                void runSearch(query, null, onlyAvailable);
              }}
              className={`inline-flex items-center gap-2 rounded-[3px] border px-3.5 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                selectedCategory === null
                  ? 'border-[#563826] bg-[#563826] text-[#F7F3EA]'
                  : 'border-[#C9BBA4] bg-[#FCF9F3] text-[#4A3325] hover:bg-[#EAE2D4]'
              }`}
            >
              <Sparkles className="h-4 w-4" />
              All Collections
            </button>
            {overview?.categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat.id);
                  void runSearch(query, cat.id, onlyAvailable);
                }}
                className={`inline-flex items-center gap-2 rounded-[3px] border px-3.5 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  selectedCategory === cat.id
                    ? 'border-[#563826] bg-[#563826] text-[#F7F3EA]'
                    : 'border-[#C9BBA4] bg-[#FCF9F3] text-[#4A3325] hover:bg-[#EAE2D4]'
                }`}
              >
                {getCategoryIcon(cat.name)}
                {cat.name}
              </button>
            ))}
          </div>

          {searching ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-60 animate-pulse rounded-[3px] border border-[#D8CCB7] bg-[#FCF9F3]" />
              ))}
            </div>
          ) : books.length === 0 ? (
            <div className="rounded-[3px] border border-[#D8CCB7] bg-[#FCF9F3] p-10 text-center">
              <p className="text-sm font-medium text-[#241811]">No catalogue titles matched your search.</p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setSelectedCategory(null);
                  setOnlyAvailable(false);
                  void runSearch('', null, false);
                }}
                className="mt-3 text-sm font-semibold text-[#563826] hover:underline"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {books.map((book) => (
                <article
                  key={book.id}
                  className="flex flex-col justify-between rounded-[3px] border border-[#D3C6B1] bg-[#FCF9F3] p-4 transition-colors hover:border-[#563826]"
                >
                  <div className="flex gap-4">
                    <BookCover
                      title={book.title}
                      author={book.authors[0]}
                      coverImage={book.coverImage}
                      accent={book.coverAccent}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <p className="text-xs text-[#755946] truncate">
                        {book.categoryName} · {book.publicationYear}
                      </p>
                      <h3 className="font-display text-sm font-bold leading-snug text-[#241811] line-clamp-2">
                        {book.title}
                      </h3>
                      <p className="text-xs italic text-[#593E2E] truncate">{book.authors.join(', ')}</p>
                      <p className="break-all font-mono text-[11px] text-[#856854] tabular-nums">{book.isbn}</p>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E1D7C4] pt-3">
                    <StatusBadge
                      status={book.availableCopies > 0 ? 'available' : 'reserved'}
                      customLabel={
                        book.availableCopies > 0
                          ? `${book.availableCopies} of ${book.totalCopies} available`
                          : 'All copies out'
                      }
                    />
                    <button
                      type="button"
                      onClick={() => setSelectedBook(book)}
                      className="text-xs font-semibold text-[#563826] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
                    >
                      View Details
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Chapter II: Notices & Announcements */}
        <section id="announcements" className="rounded-[4px] border border-[#C9BBA4] bg-[#F7F3EA] p-6 sm:p-8 book-page-stack">
          <div className="border-b border-[#D8CCB7] pb-3">
            <p className="font-display text-xs italic text-[#856854]">Chapter II</p>
            <h2 className="font-display text-xl font-bold text-[#241811]">Library Notices &amp; Announcements</h2>
          </div>
          <div className="mt-4 divide-y divide-[#E1D7C4]">
            {overview?.announcements.length ? (
              overview.announcements.map((a) => (
                <div key={a.id} className="py-4 first:pt-1 last:pb-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-base font-semibold text-[#241811]">{a.title}</h3>
                    <span className="font-mono text-xs text-[#755946] tabular-nums">{formatDate(a.publishedAt)}</span>
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#593E2E] max-w-prose">{a.content}</p>
                </div>
              ))
            ) : (
              <p className="py-6 text-sm text-[#755946]">No active library announcements at this time.</p>
            )}
          </div>
        </section>
      </main>

      <footer className="border-t border-[#C9BBA4] bg-[#EFE9DC] py-6 mt-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 flex flex-wrap items-center justify-between gap-4 text-xs text-[#684C3B]">
          <span className="font-display italic">
            {overview?.settings.libraryName || "Amiel's Library"}
          </span>
          <span className="font-mono">Timezone: {overview?.settings.timezone || 'Asia/Manila'}</span>
        </div>
      </footer>

      {/* Public Book Detail Modal */}
      {selectedBook && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B120C]/55 backdrop-blur-[1px] p-4"
        >
          <div className="w-full max-w-xl rounded-[4px] border border-[#C9BBA4] bg-[#F7F3EA] p-6 sm:p-7 book-page-stack">
            <div className="flex items-start justify-between gap-4 border-b border-[#DFD4C0] pb-4">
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
                  <h3 className="mt-1 break-words font-display text-xl font-bold text-[#241811]">{selectedBook.title}</h3>
                  {selectedBook.subtitle && (
                    <p className="break-words text-sm italic text-[#684C3B]">{selectedBook.subtitle}</p>
                  )}
                  <p className="break-words text-sm font-medium text-[#563826]">{selectedBook.authors.join(', ')}</p>
                  <p className="mt-1 break-all font-mono text-xs text-[#755946] tabular-nums">
                    ISBN: {selectedBook.isbn} · {selectedBook.shelfLocation}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBook(null)}
                aria-label="Close details"
                className="rounded-[2px] p-1 text-[#856854] hover:bg-[#EAE2D4] hover:text-[#241811]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-4 break-words book-dropcap text-sm leading-relaxed text-[#593E2E]">
              {selectedBook.description || 'No synopsis available for this edition.'}
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#DFD4C0] pt-4">
              <div className="text-sm text-[#4A3325] tabular-nums">
                <span className="font-semibold text-[#563826]">{selectedBook.availableCopies}</span> of{' '}
                <span className="font-semibold">{selectedBook.totalCopies}</span> physical copies available
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedBook(null);
                  onNavigateAuth('login');
                }}
                className="rounded-[3px] bg-[#563826] px-4 py-2 text-sm font-medium text-[#F7F3EA] hover:bg-[#362419] hover:text-[#F7F3EA] whitespace-nowrap shrink-0"
              >
                Log In to Borrow or Reserve
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
