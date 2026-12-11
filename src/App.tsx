/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppShell, type NavSection } from './components/layout/AppShell';
import { PublicLanding } from './pages/PublicLanding';
import { AuthPages } from './pages/AuthPages';
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { AdminMembers } from './pages/admin/AdminMembers';
import { AdminBooks } from './pages/admin/AdminBooks';
import { AdminCirculation } from './pages/admin/AdminCirculation';
import {
  AdminAppointments,
  AdminFines,
  AdminReservations,
} from './pages/admin/AdminOperations';
import { AdminReports, AdminSettings } from './pages/admin/AdminReportsAndSettings';
import { StudentDashboard } from './pages/student/StudentDashboard';
import {
  HelpSupportPage,
  StudentAppointments,
  StudentBorrowings,
  StudentCatalogue,
  StudentFines,
  StudentNotifications,
  StudentProfile,
  StudentReservations,
} from './pages/student/StudentPortal';
import type { NotificationRecord } from './types/library';

const LibraryAppContent: React.FC = () => {
  const { user, loading } = useAuth();
  const [authView, setAuthView] = useState<'public' | 'login' | 'register' | 'forgot'>('public');
  const [activeNav, setActiveNav] = useState<NavSection>('dashboard');
  const [globalSearch, setGlobalSearch] = useState('');
  const [submittedSearch, setSubmittedSearch] = useState('');
  const [focusedNotification, setFocusedNotification] = useState<NotificationRecord | null>(null);

  // Reset navigation when user changes (sign in / sign out)
  useEffect(() => {
    setActiveNav('dashboard');
    setGlobalSearch('');
    setSubmittedSearch('');
    setFocusedNotification(null);
    if (!user) {
      setAuthView((prev) => (prev === 'register' || prev === 'forgot' ? prev : 'public'));
    }
  }, [user?.id]);

  if (loading) {
    return (
      <div className="min-h-screen book-desk-bg flex items-center justify-center p-6">
        <div className="w-full max-w-sm rounded-[4px] border border-[#CFC1AA] bg-[#F7F3EA] p-7 text-center space-y-3 book-page-stack">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-[#D8CCB7] border-t-[#563826]" />
          <p className="font-display text-sm font-semibold text-[#241811]">Opening Amiel&apos;s Library...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    if (authView === 'public') {
      return <PublicLanding onNavigateAuth={(mode) => setAuthView(mode)} />;
    }
    return (
      <AuthPages
        mode={authView}
        onChangeMode={(mode) => setAuthView(mode)}
        onBackPublic={() => setAuthView('public')}
      />
    );
  }

  const isAdmin = user.role === 'admin';

  const handleGlobalSearchSubmit = () => {
    setSubmittedSearch(globalSearch);
    setActiveNav('books');
  };

  const handleOpenNotification = (notification: NotificationRecord) => {
    setFocusedNotification(notification);
    const destinations: Record<string, NavSection> = {
      member: 'members',
      user: 'members',
      support_ticket: 'help',
      borrow_request: 'circulation',
      loan: 'circulation',
      reservation: 'reservations',
      appointment: 'appointments',
      fine: 'fines',
    };
    setActiveNav(
      notification.relatedRecordType
        ? destinations[notification.relatedRecordType] || 'notifications'
        : 'notifications',
    );
  };

  const renderAdminView = () => {
    switch (activeNav) {
      case 'dashboard':
        return <AdminDashboard onNavigate={setActiveNav} />;
      case 'members':
        return (
          <AdminMembers
            focusMemberId={focusedNotification?.relatedRecordType === 'member' ? focusedNotification.relatedRecordId : null}
            focusUserId={focusedNotification?.relatedRecordType === 'user' ? focusedNotification.relatedRecordId : null}
          />
        );
      case 'books':
        return <AdminBooks initialSearch={submittedSearch} />;
      case 'circulation':
        return (
          <AdminCirculation
            focusRequestId={focusedNotification?.relatedRecordType === 'borrow_request' ? focusedNotification.relatedRecordId : null}
          />
        );
      case 'reservations':
        return <AdminReservations />;
      case 'appointments':
        return (
          <AdminAppointments
            focusAppointmentId={focusedNotification?.relatedRecordType === 'appointment' ? focusedNotification.relatedRecordId : null}
          />
        );
      case 'fines':
        return (
          <AdminFines
            focusFineId={focusedNotification?.relatedRecordType === 'fine' ? focusedNotification.relatedRecordId : null}
          />
        );
      case 'reports':
        return <AdminReports />;
      case 'settings':
        return <AdminSettings />;
      case 'profile':
        return <StudentProfile />;
      case 'help':
        return (
          <HelpSupportPage
            focusTicketId={focusedNotification?.relatedRecordType === 'support_ticket' ? focusedNotification.relatedRecordId : null}
          />
        );
      case 'notifications':
        return (
          <StudentNotifications
            onOpenNotification={handleOpenNotification}
            focusNotificationId={activeNav === 'notifications' ? focusedNotification?.id : null}
          />
        );
      default:
        return <AdminDashboard onNavigate={setActiveNav} />;
    }
  };

  const renderStudentView = () => {
    switch (activeNav) {
      case 'dashboard':
        return <StudentDashboard onNavigate={setActiveNav} />;
      case 'books':
        return <StudentCatalogue initialSearch={submittedSearch} />;
      case 'circulation':
        return <StudentBorrowings />;
      case 'reservations':
        return <StudentReservations />;
      case 'appointments':
        return <StudentAppointments />;
      case 'fines':
        return <StudentFines />;
      case 'notifications':
        return <StudentNotifications />;
      case 'profile':
        return <StudentProfile />;
      case 'help':
        return <HelpSupportPage />;
      default:
        return <StudentDashboard onNavigate={setActiveNav} />;
    }
  };

  return (
    <AppShell
      activeNav={activeNav}
      onSelectNav={(nav) => {
        setFocusedNotification(null);
        setActiveNav(nav);
        if (nav !== 'books') {
          setSubmittedSearch('');
        }
      }}
      onOpenNotification={isAdmin ? handleOpenNotification : undefined}
      globalSearch={globalSearch}
      onGlobalSearchChange={setGlobalSearch}
      onGlobalSearchSubmit={handleGlobalSearchSubmit}
    >
      <>
        {focusedNotification && activeNav !== 'notifications' && (
          <div className="mb-5 rounded-[4px] border border-[#DFC29D] bg-[#F6ECDF] px-4 py-3 text-sm text-[#563826]" role="status">
            <p className="font-semibold">{focusedNotification.title}</p>
            <p className="mt-1">{focusedNotification.message}</p>
          </div>
        )}
        {isAdmin ? renderAdminView() : renderStudentView()}
      </>
    </AppShell>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <LibraryAppContent />
    </AuthProvider>
  );
}
