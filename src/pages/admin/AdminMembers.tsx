import React, { useCallback, useEffect, useState } from 'react';
import {
  Download,
  Edit3,
  Eye,
  Plus,
  Search,
  Shield,
  Upload,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import { apiFetch, formatCurrency, formatDate, resolveAppUrl } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { ConfirmModal, EmptyState, Pagination, PasswordInput, StatusBadge } from '../../components/ui/Primitives';

interface MemberListItem {
  id: number;
  userId: number;
  memberCode: string;
  studentNumber: string;
  firstName: string;
  middleName: string | null;
  lastName: string;
  fullName: string;
  email: string;
  contactNumber: string;
  course: string;
  yearLevel: string;
  accountStatus: string;
  activeLoansCount: number;
  unpaidFines: number;
  createdAt: string;
}

interface AdminAccountRow {
  userId: number;
  role: 'admin';
  email: string;
  accountStatus: string;
  lastLoginAt: string | null;
  staffCode: string;
  firstName: string;
  lastName: string;
  contactNumber: string;
  department: string;
}

export const AdminMembers: React.FC<{
  focusMemberId?: number | null;
  focusUserId?: number | null;
}> = ({ focusMemberId, focusUserId }) => {
  const { user, notify } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [tab, setTab] = useState<'members' | 'admins'>('members');

  const [items, setItems] = useState<MemberListItem[]>([]);
  const [courses, setCourses] = useState<string[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [courseFilter, setCourseFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  // Add / Edit Member modal
  const [memberModal, setMemberModal] = useState<MemberListItem | 'new' | null>(null);
  const [form, setForm] = useState({
    studentNumber: '',
    firstName: '',
    middleName: '',
    lastName: '',
    email: '',
    contactNumber: '',
    course: '',
    yearLevel: '1st Year',
    password: '',
    accountStatus: 'active',
  });

  // Member History Drawer
  const [detailData, setDetailData] = useState<{
    member: MemberListItem;
    loans: Array<{ id: number; transactionCode: string; bookTitle: string; dueAt: string; status: string }>;
    fines: Array<{ id: number; reason: string; amount: number; balance: number; status: string }>;
  } | null>(null);

  // Deactivate/Activate Confirmation
  const [confirmTarget, setConfirmTarget] = useState<MemberListItem | null>(null);

  // CSV Import Modal
  const [importOpen, setImportOpen] = useState(false);
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [csvRows, setCsvRows] = useState<string[][]>([]);
  const [colMap, setColMap] = useState({
    studentNumber: 0,
    firstName: 1,
    lastName: 2,
    email: 3,
    contactNumber: 4,
    course: 5,
  });

  // Admin Accounts
  const [admins, setAdmins] = useState<AdminAccountRow[]>([]);
  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const [staffForm, setStaffForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    contactNumber: '',
    department: 'Library Administration',
    password: '',
  });

  const loadMembers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: focusMemberId || focusUserId ? '50' : '10',
        status: statusFilter,
        course: courseFilter,
      });
      if (q.trim()) params.set('q', q.trim());
      if (focusMemberId) params.set('memberId', String(focusMemberId));
      if (focusUserId) params.set('userId', String(focusUserId));
      const res = await apiFetch<{
        items: MemberListItem[];
        total: number;
        courses: string[];
      }>(`/api/admin/members?${params.toString()}`);
      setItems(res.items);
      setTotal(res.total);
      setCourses(res.courses);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to load members', 'error');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, courseFilter, q, focusMemberId, focusUserId, notify]);

  const loadAdmins = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const res = await apiFetch<{ librarians: AdminAccountRow[] }>('/api/admin/librarians');
      setAdmins(res.librarians);
    } catch {
      // Ignore
    }
  }, [isAdmin]);

  useEffect(() => {
    if (tab === 'members') {
      void loadMembers();
    } else {
      void loadAdmins();
    }
  }, [tab, loadMembers, loadAdmins]);

  useEffect(() => {
    if (focusMemberId || focusUserId) setTab('members');
  }, [focusMemberId, focusUserId]);

  useEffect(() => {
    const member = items.find((item) =>
      focusMemberId ? item.id === focusMemberId : item.userId === focusUserId,
    );
    if (!member) return;
    requestAnimationFrame(() => {
      document.getElementById(`member-row-${member.id}`)?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    });
  }, [focusMemberId, focusUserId, items]);

  const openAddModal = () => {
    setForm({
      studentNumber: '',
      firstName: '',
      middleName: '',
      lastName: '',
      email: '',
      contactNumber: '',
      course: '',
      yearLevel: '1st Year',
      password: '',
      accountStatus: 'active',
    });
    setMemberModal('new');
  };

  const openEditModal = (m: MemberListItem) => {
    setForm({
      studentNumber: m.studentNumber,
      firstName: m.firstName,
      middleName: m.middleName || '',
      lastName: m.lastName,
      email: m.email,
      contactNumber: m.contactNumber,
      course: m.course,
      yearLevel: m.yearLevel,
      password: '',
      accountStatus: m.accountStatus,
    });
    setMemberModal(m);
  };

  const handleSaveMember = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (memberModal === 'new') {
        await apiFetch('/api/admin/members', {
          method: 'POST',
          body: JSON.stringify(form),
        });
        notify('New member account created.');
      } else if (memberModal) {
        await apiFetch(`/api/admin/members/${memberModal.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            studentNumber: form.studentNumber,
            firstName: form.firstName,
            middleName: form.middleName,
            lastName: form.lastName,
            email: form.email,
            contactNumber: form.contactNumber,
            course: form.course,
            yearLevel: form.yearLevel,
            accountStatus: form.accountStatus,
          }),
        });
        notify('Member details updated.');
      }
      setMemberModal(null);
      void loadMembers();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save member', 'error');
    }
  };

  const handleToggleStatus = async () => {
    if (!confirmTarget) return;
    const nextStatus = confirmTarget.accountStatus === 'active' ? 'inactive' : 'active';
    try {
      await apiFetch(`/api/admin/members/${confirmTarget.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ accountStatus: nextStatus }),
      });
      notify(`Member account marked ${nextStatus}. Historical records preserved.`);
      setConfirmTarget(null);
      void loadMembers();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to update status', 'error');
    }
  };

  const openDetails = async (id: number) => {
    try {
      const res = await apiFetch<typeof detailData>(`/api/admin/members/${id}`);
      setDetailData(res);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to load member history', 'error');
    }
  };

  const handleCsvFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((line) => line.split(',').map((cell) => cell.replace(/^"|"$/g, '').trim()));
    if (lines.length < 2) {
      notify('CSV file must include a header row and at least one member row.', 'error');
      return;
    }
    setCsvHeaders(lines[0]);
    setCsvRows(lines.slice(1));
  };

  const handleSubmitImport = async () => {
    const mapped = csvRows.map((row) => ({
      studentNumber: row[colMap.studentNumber] || '',
      firstName: row[colMap.firstName] || '',
      lastName: row[colMap.lastName] || '',
      email: row[colMap.email] || '',
      contactNumber: row[colMap.contactNumber] || '',
      course: row[colMap.course] || '',
    }));
    try {
      const res = await apiFetch<{ imported: number; skipped: number; errors: Array<{ row: number; reason: string }> }>(
        '/api/admin/members/import',
        {
          method: 'POST',
          body: JSON.stringify({ rows: mapped }),
        },
      );
      notify(`Imported ${res.imported} member(s). ${res.skipped} row(s) skipped.`);
      setImportOpen(false);
      setCsvHeaders([]);
      setCsvRows([]);
      void loadMembers();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Import failed', 'error');
    }
  };

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/librarians', {
        method: 'POST',
        body: JSON.stringify(staffForm),
      });
      notify('Admin account created.');
      setStaffModalOpen(false);
      setStaffForm({
        firstName: '',
        lastName: '',
        email: '',
        contactNumber: '',
        department: 'Library Administration',
        password: '',
      });
      void loadAdmins();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to create admin account', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header matching Screenshot 2 */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#241811]">Members</h1>
          
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {tab === 'members' ? (
            <>
              <a
                href={resolveAppUrl('/api/admin/members/export')}
                className="inline-flex items-center gap-1.5 rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-3.5 py-2 text-xs font-medium text-[#4A3325] hover:bg-[#EAE2D4]"
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </a>
              <button
                type="button"
                onClick={() => setImportOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-3.5 py-2 text-xs font-medium text-[#4A3325] hover:bg-[#EAE2D4]"
              >
                <Upload className="h-3.5 w-3.5" />
                Import
              </button>
              <button
                type="button"
                onClick={openAddModal}
                className="inline-flex items-center gap-1.5 rounded-[3px] bg-[#563826] px-4 py-2 text-xs font-medium text-[#F7F3EA] hover:bg-[#362419] hover:text-[#F7F3EA]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Borrower
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setStaffModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-[3px] bg-[#563826] px-4 py-2 text-xs font-medium text-[#F7F3EA] hover:bg-[#362419] hover:text-[#F7F3EA]"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Admin
            </button>
          )}
        </div>
      </div>

      {/* Role Tab Switcher */}
      {isAdmin && (
        <div className="inline-flex rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] p-1">
          <button
            type="button"
            onClick={() => setTab('members')}
            className={`rounded-[3px] px-3.5 py-1.5 text-xs font-medium transition-colors ${
              tab === 'members' ? 'bg-[#563826] text-[#F7F3EA]' : 'text-[#684C3B] hover:text-[#241811]'
            }`}
          >
            Borrowers
          </button>
          <button
            type="button"
            onClick={() => setTab('admins')}
            className={`inline-flex items-center gap-1.5 rounded-[3px] px-3.5 py-1.5 text-xs font-medium transition-colors ${
              tab === 'admins' ? 'bg-[#563826] text-[#F7F3EA]' : 'text-[#684C3B] hover:text-[#241811]'
            }`}
          >
            <Shield className="h-3.5 w-3.5" />
            Admin Accounts
          </button>
        </div>
      )}

      {tab === 'members' ? (
        <div className="rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3]">
          {/* Search & Filters Bar */}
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
                placeholder="Search by name, Member ID, Student ID, or email..."
                className="w-full rounded-[3px] border border-[#C9BBA4] bg-[#F1EBE0] pl-9 pr-3 py-2 text-sm focus:border-[#563826] focus:bg-[#FCF9F3] focus:outline-none"
              />
            </div>

            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-3 py-2 text-sm text-[#4A3325]"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active</option>
              <option value="pending_approval">Pending Approval</option>
              <option value="inactive">Inactive</option>
              <option value="archived">Archived</option>
            </select>

            <select
              aria-label="Filter by course"
              value={courseFilter}
              onChange={(e) => {
                setCourseFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-3 py-2 text-sm text-[#4A3325]"
            >
              <option value="all">All Programs</option>
              {courses.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <div className="p-8 space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-10 animate-pulse rounded bg-[#EAE2D4]" />
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<Search className="h-5 w-5" />}
                title="No members found"
                description="Try adjusting your search or filter criteria, or add a new member."
                action={
                  <button
                    type="button"
                    onClick={openAddModal}
                    className="rounded-[3px] bg-[#563826] px-4 py-2 text-xs font-medium text-[#F7F3EA] hover:bg-[#362419] hover:text-[#F7F3EA]"
                  >
                    Add First Member
                  </button>
                }
              />
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#C9BBA4] bg-[#EFE9DC] text-xs font-medium text-[#755946]">
                      <th className="px-4 py-3">Member ID</th>
                      <th className="px-4 py-3">Register ID</th>
                      <th className="px-4 py-3">Member</th>
                      <th className="px-4 py-3">Email ID</th>
                      <th className="px-4 py-3">Loans / Fines</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5DCCB] text-xs sm:text-sm">
                    {items.map((m) => (
                      <tr
                        key={m.id}
                        id={`member-row-${m.id}`}
                        className={`hover:bg-[#F1EBE0] ${focusMemberId === m.id || focusUserId === m.userId ? 'bg-[#F6ECDF] ring-2 ring-inset ring-[#563826]' : ''}`}
                      >
                        <td className="px-4 py-3 font-mono text-xs text-[#4A3325] whitespace-nowrap tabular-nums">
                          {m.memberCode}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-[#4A3325] whitespace-nowrap tabular-nums">
                          {m.studentNumber}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-[#241811]">{m.fullName}</p>
                          <p className="text-xs text-[#755946]">
                            {m.course} · {m.yearLevel}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-[#684C3B]">{m.email}</td>
                        <td className="px-4 py-3 whitespace-nowrap tabular-nums text-xs">
                          <span className="font-medium text-[#563826]">{m.activeLoansCount} active</span>
                          {m.unpaidFines > 0 && (
                            <span className="ml-2 text-[#9B2C2C] font-medium">
                              · {formatCurrency(m.unpaidFines)} due
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={m.accountStatus} />
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void openDetails(m.id)}
                              title="View member details & history"
                              className="inline-flex items-center gap-1 rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-2.5 py-1 text-xs font-medium text-[#4A3325] hover:bg-[#EAE2D4]"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              View
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(m)}
                              className="inline-flex items-center gap-1 rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-2.5 py-1 text-xs font-medium text-[#563826] hover:bg-[#F6ECDF]"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmTarget(m)}
                              className={`inline-flex items-center gap-1 rounded-[3px] border px-2.5 py-1 text-xs font-medium ${
                                m.accountStatus === 'active'
                                  ? 'border-[#E4BEBE] bg-[#FCF9F3] text-[#9B2C2C] hover:bg-[#F9EAEA]'
                                  : 'border-[#DFC29D] bg-[#FCF9F3] text-[#563826] hover:bg-[#F6ECDF]'
                              }`}
                            >
                              {m.accountStatus === 'active' ? (
                                <>
                                  <UserX className="h-3.5 w-3.5" />
                                  Deactivate
                                </>
                              ) : (
                                <>
                                  <UserCheck className="h-3.5 w-3.5" />
                                  Activate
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
      ) : (
        /* Admin Accounts Table */
        <div className="rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3] overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#C9BBA4] bg-[#EFE9DC] text-xs font-medium text-[#755946]">
                <th className="px-4 py-3">Admin Code</th>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5DCCB] text-xs sm:text-sm">
              {admins.map((s) => (
                <tr key={s.userId} className="hover:bg-[#EAE2D4]">
                  <td className="px-4 py-3 font-mono text-xs text-[#4A3325]">{s.staffCode}</td>
                  <td className="px-4 py-3 font-medium text-[#241811]">
                    {s.firstName} {s.lastName}
                  </td>
                  <td className="px-4 py-3 text-[#684C3B]">{s.email}</td>
                  <td className="px-4 py-3 capitalize font-medium text-[#563826]">Admin</td>
                  <td className="px-4 py-3 text-[#684C3B]">{s.department}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={s.accountStatus} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    {s.userId !== user?.id && (
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/admin/librarians/${s.userId}`, {
                            method: 'PATCH',
                            body: JSON.stringify({
                              accountStatus: s.accountStatus === 'active' ? 'inactive' : 'active',
                            }),
                          });
                          notify('Admin account status updated.');
                          void loadAdmins();
                        }}
                        className="rounded-[3px] border border-[#C9BBA4] px-2.5 py-1 text-xs font-medium text-[#4A3325] hover:bg-[#EAE2D4]"
                      >
                        {s.accountStatus === 'active' ? 'Deactivate' : 'Activate'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Add/Edit Member Modal */}
      {memberModal && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B120C]/55 backdrop-blur-[1px] p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveMember}
            className="w-full max-w-lg rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3] p-6 book-page-stack space-y-4 my-8"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#241811]">
                {memberModal === 'new' ? 'Add New Member' : `Edit ${memberModal.fullName}`}
              </h3>
              <button
                type="button"
                onClick={() => setMemberModal(null)}
                className="rounded p-1 text-[#967A65] hover:bg-[#E2D9C6]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#4A3325]">Student / Register ID *</label>
                <input
                  type="text"
                  required
                  value={form.studentNumber}
                  onChange={(e) => setForm({ ...form, studentNumber: e.target.value })}
                  placeholder="02000XXXXXX"
                  className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A3325]">Contact Number *</label>
                <input
                  type="text"
                  required
                  value={form.contactNumber}
                  onChange={(e) => setForm({ ...form, contactNumber: e.target.value })}
                  placeholder="09XXXXXXXXX"
                  className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#4A3325]">First Name *</label>
                <input
                  type="text"
                  required
                  value={form.firstName}
                  onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                  className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A3325]">Middle Name</label>
                <input
                  type="text"
                  value={form.middleName}
                  onChange={(e) => setForm({ ...form, middleName: e.target.value })}
                  className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A3325]">Last Name *</label>
                <input
                  type="text"
                  required
                  value={form.lastName}
                  onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                  className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#4A3325]">School Email Address *</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="surname.123456@ortigas-cainta.sti.edu.ph"
                className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#4A3325]">Course / Program</label>
                <input
                  type="text"
                  value={form.course}
                  onChange={(e) => setForm({ ...form, course: e.target.value })}
                  placeholder="BS Computer Science"
                  className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A3325]">Year Level</label>
                <select
                  value={form.yearLevel}
                  onChange={(e) => setForm({ ...form, yearLevel: e.target.value })}
                  className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-3 py-2 text-sm"
                >
                  <option>1st Year</option>
                  <option>2nd Year</option>
                  <option>3rd Year</option>
                  <option>4th Year</option>
                  <option>Graduate</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A3325]">Account Status</label>
                <select
                  value={form.accountStatus}
                  onChange={(e) => setForm({ ...form, accountStatus: e.target.value })}
                  className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-3 py-2 text-sm"
                >
                  <option value="active">Active</option>
                  <option value="pending_approval">Pending Approval</option>
                  <option value="inactive">Inactive</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
            </div>

            {memberModal === 'new' && (
              <div>
                <label className="block text-xs font-medium text-[#4A3325] mb-1">
                  Initial Password *
                </label>
                <PasswordInput
                  required
                  minLength={8}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="Set an initial password"
                />
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setMemberModal(null)}
                className="rounded-[3px] border border-[#C9BBA4] px-4 py-2 text-sm font-medium text-[#4A3325] hover:bg-[#EAE2D4]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-[3px] bg-[#563826] px-4 py-2 text-sm font-medium text-[#F7F3EA] hover:bg-[#362419] hover:text-[#F7F3EA]"
              >
                Save Member
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Member Details Drawer */}
      {detailData && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex justify-end bg-[#1B120C]/55 backdrop-blur-[1px]">
          <div className="h-full w-full max-w-xl overflow-y-auto border-l border-[#C9BBA4] bg-[#F7F3EA] book-gutter-right p-6 shadow-xl space-y-6">
            <div className="flex items-start justify-between border-b border-[#C9BBA4] pb-4">
              <div className="min-w-0 flex-1">
                <p className="font-mono text-xs text-[#755946]">
                  {detailData.member.memberCode} · {detailData.member.studentNumber}
                </p>
                <h3 className="mt-1 break-words font-display text-xl font-bold text-[#241811]">
                  {detailData.member.fullName}
                </h3>
                <p className="break-all text-sm text-[#684C3B]">
                  {detailData.member.email} · {detailData.member.contactNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailData(null)}
                className="shrink-0 rounded-[3px] p-1.5 text-[#967A65] hover:bg-[#E2D9C6]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <h4 className="text-sm font-semibold text-[#241811]">Borrowing History ({detailData.loans.length})</h4>
              <div className="mt-2 divide-y divide-[#E5DCCB] rounded-[3px] border border-[#C9BBA4]">
                {detailData.loans.length === 0 ? (
                  <p className="p-4 text-xs text-[#755946]">No loan records for this member.</p>
                ) : (
                  detailData.loans.map((l) => (
                    <div key={l.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs">
                      <div>
                        <p className="font-medium text-[#241811]">{l.bookTitle}</p>
                        <p className="font-mono text-[11px] text-[#755946]">
                          {l.transactionCode} · Due {formatDate(l.dueAt)}
                        </p>
                      </div>
                      <StatusBadge status={l.status} />
                    </div>
                  ))
                )}
              </div>
            </div>

            <div>
              <h4 className="text-sm font-semibold text-[#241811]">Fines Ledger ({detailData.fines.length})</h4>
              <div className="mt-2 divide-y divide-[#E5DCCB] rounded-[3px] border border-[#C9BBA4]">
                {detailData.fines.length === 0 ? (
                  <p className="p-4 text-xs text-[#755946]">No fines assessed.</p>
                ) : (
                  detailData.fines.map((f) => (
                    <div key={f.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs">
                      <div>
                        <p className="font-medium text-[#241811]">{f.reason}</p>
                        <p className="text-[#755946] tabular-nums">
                          Assessed {formatCurrency(f.amount)} · Balance {formatCurrency(f.balance)}
                        </p>
                      </div>
                      <StatusBadge status={f.status} />
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CSV Import Modal with Column Mapping */}
      {importOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B120C]/55 backdrop-blur-[1px] p-4">
          <div className="w-full max-w-xl rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3] p-6 book-page-stack space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#241811]">Import Members from CSV</h3>
              <button type="button" onClick={() => setImportOpen(false)} className="rounded p-1 text-[#967A65] hover:bg-[#E2D9C6]">
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-[#684C3B]">
              Upload a UTF-8 CSV file with headers (e.g. Student ID, First Name, Last Name, Email, Phone, Course) and map the columns below.
            </p>
            <p className="text-xs text-[#684C3B]">
              Imported accounts receive random passwords. Users must reset them locally before signing in.
            </p>
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => void handleCsvFile(e)}
              className="block w-full text-sm text-[#684C3B] file:mr-4 file:rounded-[3px] file:border-0 file:bg-[#F6ECDF] file:px-4 file:py-2 file:text-xs file:font-medium file:text-[#563826] hover:file:bg-[#EFE2D0]"
            />
            {csvHeaders.length > 0 && (
              <div className="space-y-3 rounded-[3px] border border-[#C9BBA4] bg-[#F1EBE0] p-4">
                <p className="text-xs font-semibold text-[#563826]">
                  Column Mapping ({csvRows.length} row(s) detected)
                </p>
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  {(Object.keys(colMap) as Array<keyof typeof colMap>).map((field) => (
                    <div key={field}>
                      <label className="block font-medium text-[#4A3325] capitalize">{field}</label>
                      <select
                        value={colMap[field]}
                        onChange={(e) => setColMap({ ...colMap, [field]: Number(e.target.value) })}
                        className="mt-1 w-full rounded border border-[#C9BBA4] bg-[#FCF9F3] px-2 py-1.5"
                      >
                        {csvHeaders.map((h, i) => (
                          <option key={h + i} value={i}>
                            {h} (Col {i + 1})
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                className="rounded-[3px] border border-[#C9BBA4] px-4 py-2 text-sm font-medium text-[#4A3325]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={csvRows.length === 0}
                onClick={() => void handleSubmitImport()}
                className="rounded-[3px] bg-[#563826] px-4 py-2 text-sm font-medium text-[#F7F3EA] hover:bg-[#362419] hover:text-[#F7F3EA] disabled:opacity-40"
              >
                Import {csvRows.length} Rows
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Admin Modal */}
      {staffModalOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B120C]/55 backdrop-blur-[1px] p-4">
          <form onSubmit={handleCreateAdmin} className="w-full max-w-md rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3] p-6 book-page-stack space-y-4">
            <h3 className="font-display text-lg font-bold text-[#241811]">Create Admin Account</h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#4A3325]">First Name *</label>
                <input required type="text" value={staffForm.firstName} onChange={(e) => setStaffForm({ ...staffForm, firstName: e.target.value })} className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A3325]">Last Name *</label>
                <input required type="text" value={staffForm.lastName} onChange={(e) => setStaffForm({ ...staffForm, lastName: e.target.value })} className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A3325]">School Email *</label>
              <input
                required
                type="email"
                value={staffForm.email}
                onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
                placeholder="admin.staff@ortigas-cainta.sti.edu.ph"
                className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#4A3325]">Contact Number</label>
                <input
                  type="text"
                  value={staffForm.contactNumber}
                  onChange={(e) => setStaffForm({ ...staffForm, contactNumber: e.target.value })}
                  placeholder="+63 917 812 3001"
                  className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A3325]">Department</label>
                <input type="text" value={staffForm.department} onChange={(e) => setStaffForm({ ...staffForm, department: e.target.value })} className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] px-3 py-2 text-sm" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A3325] mb-1">Password (8+ chars) *</label>
              <PasswordInput
                required
                minLength={8}
                value={staffForm.password}
                onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })}
                placeholder="Minimum 8 characters"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setStaffModalOpen(false)} className="rounded-[3px] border border-[#C9BBA4] px-4 py-2 text-sm font-medium text-[#4A3325]">Cancel</button>
              <button type="submit" className="rounded-[3px] bg-[#563826] px-4 py-2 text-sm font-medium text-[#F7F3EA] hover:bg-[#362419] hover:text-[#F7F3EA]">Create Admin Account</button>
            </div>
          </form>
        </div>
      )}

      {/* Confirmation Dialog for Activate/Deactivate */}
      <ConfirmModal
        open={Boolean(confirmTarget)}
        title={
          confirmTarget?.accountStatus === 'active'
            ? 'Deactivate Member Account?'
            : 'Activate Member Account?'
        }
        description={
          confirmTarget?.accountStatus === 'active'
            ? `Deactivating ${confirmTarget?.fullName} will block new check-outs and portal access while preserving all loan, fine, and payment history.`
            : `Activating ${confirmTarget?.fullName} will restore full borrowing privileges.`
        }
        confirmLabel={confirmTarget?.accountStatus === 'active' ? 'Deactivate Account' : 'Activate Account'}
        destructive={confirmTarget?.accountStatus === 'active'}
        onConfirm={() => void handleToggleStatus()}
        onCancel={() => setConfirmTarget(null)}
      />
    </div>
  );
};
