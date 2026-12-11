import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  Bell,
  BookMarked,
  BookOpen,
  CalendarClock,
  ChevronDown,
  ClipboardList,
  CreditCard,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Menu,
  Repeat,
  Search,
  Settings,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { apiFetch, formatDateTime, resolveAppUrl } from '../../lib/api';
import type { NotificationRecord } from '../../types/library';

export type NavSection =
  | 'dashboard'
  | 'members'
  | 'books'
  | 'circulation'
  | 'reservations'
  | 'appointments'
  | 'fines'
  | 'reports'
  | 'settings'
  | 'notifications'
  | 'profile'
  | 'help';

interface NavItem {
  id: NavSection;
  roman: string;
  label: string;
  icon: React.ReactNode;
}

const ADMIN_NAV: NavItem[] = [
  { id: 'dashboard', roman: 'I.', label: 'Dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
  { id: 'members', roman: 'II.', label: 'Members', icon: <Users className="h-4 w-4" /> },
  { id: 'books', roman: 'III.', label: 'Books', icon: <BookOpen className="h-4 w-4" /> },
  { id: 'circulation', roman: 'IV.', label: 'Check-out Books', icon: <Repeat className="h-4 w-4" /> },
  { id: 'reservations', roman: 'V.', label: 'Reservations', icon: <ClipboardList className="h-4 w-4" /> },
  { id: 'appointments', roman: 'VI.', label: 'Appointments', icon: <CalendarClock className="h-4 w-4" /> },
  { id: 'fines', roman: 'VII.', label: 'Fines & Payments', icon: <CreditCard className="h-4 w-4" /> },
  { id: 'reports', roman: 'VIII.', label: 'Reports', icon: <BarChart3 className="h-4 w-4" /> },
  { id: 'settings', roman: 'IX.', label: 'Settings', icon: <Settings className="h-4 w-4" /> },
  { id: 'notifications', roman: 'X.', label: 'Notifications', icon: <Bell className="h-4 w-4" /> },
  { id: 'profile', roman: 'XI.', label: 'My Profile', icon: <UserCheck className="h-4 w-4" /> },
  { id: 'help', roman: 'XII.', label: 'Help / Support', icon: <HelpCircle className="h-4 w-4" /> },
];

const STUDENT_NAV: NavItem[] = [
  { id: 'dashboard', roman: 'I.', label: 'Dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
  { id: 'books', roman: 'II.', label: 'Browse Books', icon: <BookOpen className="h-4 w-4" /> },
  { id: 'circulation', roman: 'III.', label: 'My Borrowings', icon: <Repeat className="h-4 w-4" /> },
  { id: 'reservations', roman: 'IV.', label: 'My Reservations', icon: <ClipboardList className="h-4 w-4" /> },
  { id: 'appointments', roman: 'V.', label: 'Library Appointments', icon: <CalendarClock className="h-4 w-4" /> },
  { id: 'fines', roman: 'VI.', label: 'My Fines / Payments', icon: <CreditCard className="h-4 w-4" /> },
  { id: 'notifications', roman: 'VII.', label: 'Notifications', icon: <Bell className="h-4 w-4" /> },
  { id: 'profile', roman: 'VIII.', label: 'My Profile', icon: <UserCheck className="h-4 w-4" /> },
  { id: 'help', roman: 'IX.', label: 'Help / Support', icon: <HelpCircle className="h-4 w-4" /> },
];

export const AppShell: React.FC<{
  activeNav: NavSection;
  onSelectNav: (nav: NavSection) => void;
  globalSearch: string;
  onGlobalSearchChange: (val: string) => void;
  onGlobalSearchSubmit: () => void;
  onOpenNotification?: (notification: NotificationRecord) => void;
  children: React.ReactNode;
}> = ({
  activeNav,
  onSelectNav,
  globalSearch,
  onGlobalSearchChange,
  onGlobalSearchSubmit,
  onOpenNotification,
  children,
}) => {
  const { user, settings, unreadNotifications, logout, notify, refreshAuth } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);

  const isAdmin = user?.role === 'admin';
  const navItems = isAdmin ? ADMIN_NAV : STUDENT_NAV;
  const activeItem = navItems.find((n) => n.id === activeNav) || navItems[0];

  const loadNotifications = async () => {
    try {
      const res = await apiFetch<{ notifications: NotificationRecord[] }>('/api/notifications');
      setNotifications(res.notifications);
    } catch {
      // Ignore
    }
  };

  useEffect(() => {
    if (notifOpen) {
      void loadNotifications();
    }
  }, [notifOpen]);

  const markAllRead = async () => {
    await apiFetch('/api/notifications/read-all', { method: 'POST' });
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    void refreshAuth();
  };

  const openNotification = async (notification: NotificationRecord) => {
    try {
      if (!notification.isRead) {
        await apiFetch(`/api/notifications/${notification.id}/read`, { method: 'POST' });
        setNotifications((prev) =>
          prev.map((item) => item.id === notification.id ? { ...item, isRead: true } : item),
        );
        void refreshAuth();
      }
      setNotifOpen(false);
      onOpenNotification?.(notification);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to open notification', 'error');
    }
  };

  const handleNavClick = (id: NavSection) => {
    onSelectNav(id);
    setSidebarOpen(false);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#EFE9DC] book-gutter-left border-r border-[#C9BBA4] w-68 relative">
      {/* Caramel Leather Bookmark Ribbon at top right of left page */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 right-5 h-10 w-5 bg-gradient-to-b from-[#563826] to-[#362419] border-x border-[#563826]/40 book-ribbon shadow-sm"
      />

      <div>
        <div className="flex flex-col justify-center px-5 py-4 border-b border-[#D8CCB7]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[3px] bg-[#563826] border border-[#563826]/50 text-[#F7F3EA]">
                <BookMarked className="h-4 w-4" />
              </div>
              <span className="font-display text-base font-bold tracking-tight text-[#241811] truncate">
                {settings?.libraryName || "Amiel's Library"}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close navigation menu"
              className="lg:hidden rounded-[2px] p-1 text-[#684C3B] hover:bg-[#E2D9C6]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-2 font-display text-[11px] italic tracking-wide text-[#856854]">
            Table of Contents
          </p>
        </div>

        <nav className="p-3.5 space-y-1" aria-label="Primary sidebar navigation">
          {navItems.map((item) => {
            const active = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`w-full flex items-center justify-between gap-2 rounded-[3px] px-3 py-2 text-sm transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#563826] text-[#F7F3EA] font-semibold shadow-sm'
                    : 'text-[#4A3325] font-medium hover:bg-[#E6DDD0] hover:text-[#241811]'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <span
                    className={`font-display text-xs w-6 text-left shrink-0 ${
                      active ? 'text-[#F7F3EA]' : 'text-[#967A65]'
                    }`}
                  >
                    {item.roman}
                  </span>
                  <span className={active ? 'text-[#F7F3EA]' : 'text-[#856854]'}>{item.icon}</span>
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'notifications' && unreadNotifications > 0 && (
                  <span className="rounded-[2px] bg-[#9B2C2C] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#F7F3EA] tabular-nums">
                    {unreadNotifications}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-[#D8CCB7] p-3.5 space-y-2">
        <button
          type="button"
          onClick={() => void logout()}
          className="w-full flex items-center gap-2.5 rounded-[3px] px-3 py-2 text-sm font-medium text-[#9B2C2C] hover:bg-[#F5E4E1] transition-colors whitespace-nowrap"
        >
          <LogOut className="h-4 w-4" />
          Logout
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen book-desk-bg text-[#241811] flex justify-center lg:p-4 xl:p-5">
      {/* Hardcover Book Frame */}
      <div className="w-full max-w-[1440px] flex book-cover-frame lg:rounded-[6px] lg:p-2.5">
        {/* Open Paper Spread */}
        <div className="flex-1 min-w-0 flex bg-[#F7F3EA] book-page-stack lg:rounded-[3px] overflow-x-clip">
          {/* Desktop Fixed Left Page (Table of Contents) */}
          <aside className="no-print hidden lg:block shrink-0 sticky top-0 h-screen lg:h-[calc(100vh-2.5rem)]">
            {sidebarContent}
          </aside>

          {/* Central Stitched Spine Gutter */}
          <div
            aria-hidden="true"
            className="no-print hidden lg:block w-3 shrink-0 book-spine-crease border-r border-[#D4C7B2]/60"
          />

          {/* Mobile Drawer Sidebar */}
          {sidebarOpen && (
            <div className="no-print fixed inset-0 z-40 flex lg:hidden">
              <div
                className="fixed inset-0 bg-[#1B120C]/50"
                onClick={() => setSidebarOpen(false)}
                aria-hidden="true"
              />
              <div className="relative z-50 flex h-full">{sidebarContent}</div>
            </div>
          )}

          {/* Right Page: Active Chapter Content */}
          <div className="flex-1 min-w-0 flex flex-col bg-[#F7F3EA] book-gutter-right">
            {/* Running Folio Header */}
            <header className="no-print sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-[#D8CCB7] bg-[#F7F3EA]/95 backdrop-blur px-4 sm:px-7">
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <button
                  type="button"
                  onClick={() => setSidebarOpen(true)}
                  aria-label="Open navigation menu"
                  className="lg:hidden rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] p-2 text-[#4A3325] hover:bg-[#EAE2D4]"
                >
                  <Menu className="h-4 w-4" />
                </button>

                <span className="hidden xl:inline-flex items-center gap-1.5 font-display text-xs italic text-[#856854] whitespace-nowrap shrink-0">
                  <span>{activeItem.roman}</span>
                  <span>{activeItem.label}</span>
                  <span aria-hidden="true" className="mx-1">—</span>
                </span>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    onGlobalSearchSubmit();
                  }}
                  className="relative flex-1 max-w-md"
                >
                  <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#856854]" />
                  <input
                    type="search"
                    value={globalSearch}
                    onChange={(e) => onGlobalSearchChange(e.target.value)}
                    placeholder={
                      isAdmin
                        ? 'Index search: title, ISBN, or press Enter...'
                        : 'Index search: library catalogue...'
                    }
                    className="w-full rounded-[3px] border border-[#CFC1AA] bg-[#FCF9F3] pl-9 pr-3 py-1.5 text-sm text-[#241811] placeholder:text-[#967A65] focus:border-[#563826] focus:bg-white focus:outline-none"
                  />
                </form>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                {/* Notifications Bell */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setNotifOpen((o) => !o);
                      setProfileOpen(false);
                    }}
                    aria-label="Notifications"
                    className="relative rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] p-2 text-[#593E2E] hover:bg-[#EAE2D4]"
                  >
                    <Bell className="h-4 w-4" />
                    {unreadNotifications > 0 && (
                      <span className="absolute -top-1.5 -right-1.5 flex h-4 min-w-4 items-center justify-center rounded-[2px] bg-[#9B2C2C] px-1 font-mono text-[10px] font-semibold text-[#F7F3EA] tabular-nums">
                        {unreadNotifications}
                      </span>
                    )}
                  </button>

                  {notifOpen && (
                    <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-[4px] border border-[#C9BBA4] bg-[#F7F3EA] shadow-xl z-30">
                      <div className="flex items-center justify-between border-b border-[#D8CCB7] bg-[#EFE9DC] px-4 py-3">
                        <span className="font-display text-sm font-semibold text-[#241811]">
                          Marginalia &amp; Notices
                        </span>
                        <button
                          type="button"
                          onClick={() => void markAllRead()}
                          className="text-xs font-medium text-[#563826] hover:underline"
                        >
                          Mark all read
                        </button>
                      </div>
                      <div className="max-h-80 overflow-y-auto divide-y divide-[#E2D9C6]">
                        {notifications.length === 0 ? (
                          <p className="px-4 py-6 text-center text-xs text-[#755946]">
                            You have no notifications.
                          </p>
                        ) : (
                          notifications.slice(0, 12).map((n) => (
                            <button
                              key={n.id}
                              type="button"
                              onClick={() => void openNotification(n)}
                              className={`block w-full px-4 py-3 text-left text-xs hover:bg-[#EAE2D4] ${n.isRead ? 'bg-[#F7F3EA]' : 'bg-[#EDF1F6]'}`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <p className="font-semibold text-[#241811]">{n.title}</p>
                                {!n.isRead && <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#9B2C2C]" aria-label="Unread" />}
                              </div>
                              <p className="mt-1 text-[#593E2E] leading-relaxed">{n.message}</p>
                              <p className="mt-1 font-mono text-[11px] text-[#856854] tabular-nums">
                                {formatDateTime(n.createdAt)}
                              </p>
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Ex-Libris Profile Dropdown */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen((o) => !o);
                      setNotifOpen(false);
                    }}
                    className="flex items-center gap-2 rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-3 py-1.5 text-left hover:bg-[#EAE2D4]"
                  >
                    <div className="flex h-7 w-7 items-center justify-center overflow-hidden rounded-[2px] bg-[#563826] font-display text-xs font-semibold text-[#F7F3EA]">
                      {user?.profileImage ? (
                        <img src={resolveAppUrl(user.profileImage)} alt="" className="h-full w-full object-cover" />
                      ) : (
                        user?.displayName.slice(0, 2).toUpperCase()
                      )}
                    </div>
                    <div className="hidden sm:block">
                      <p className="text-xs font-semibold text-[#241811] leading-tight">
                        {user?.displayName}
                      </p>
                      <p className="text-[11px] text-[#755946] capitalize leading-tight">
                        {user?.role}
                        {user?.memberCode ? ` · ${user.memberCode}` : user?.staffCode ? ` · ${user.staffCode}` : ''}
                      </p>
                    </div>
                    <ChevronDown className="h-3.5 w-3.5 text-[#856854]" />
                  </button>

                  {profileOpen && (
                    <div className="absolute right-0 mt-2 w-52 rounded-[4px] border border-[#C9BBA4] bg-[#F7F3EA] py-1 shadow-xl z-30">
                      <button
                        type="button"
                        onClick={() => {
                          setProfileOpen(false);
                          onSelectNav('profile');
                        }}
                        className="w-full px-4 py-2 text-left text-sm text-[#563826] hover:bg-[#EAE2D4]"
                      >
                        {isAdmin ? 'My Profile' : 'My Profile & Password'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setProfileOpen(false);
                          void logout();
                        }}
                        className="w-full px-4 py-2 text-left text-sm text-[#9B2C2C] hover:bg-[#F5E4E1]"
                      >
                        Logout
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </header>

            <main className="flex-1 p-5 sm:p-8 max-w-[1160px] w-full mx-auto">{children}</main>

            <footer className="no-print border-t border-[#E1D7C4] px-6 py-3 flex flex-wrap items-center justify-between gap-3 text-[11px] text-[#856854]">
              <span className="font-display italic">
                {settings?.libraryName || "Amiel's Library"} · {activeItem.roman} {activeItem.label}
              </span>
              <span className="font-mono tabular-nums">{settings?.timezone || 'Asia/Manila'}</span>
            </footer>
          </div>
        </div>
      </div>
    </div>
  );
};
