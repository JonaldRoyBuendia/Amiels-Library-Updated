export type UserRole = 'admin' | 'borrower';
export type AccountStatus = 'active' | 'pending_approval' | 'inactive' | 'archived';
export type CopyStatus = 'available' | 'borrowed' | 'reserved' | 'damaged' | 'lost' | 'maintenance';
export type ConditionStatus = 'excellent' | 'good' | 'fair' | 'damaged' | 'lost';
export type BorrowRequestStatus =
  | 'pending_approval'
  | 'approved'
  | 'rejected'
  | 'ready_for_pickup'
  | 'fulfilled'
  | 'cancelled';
export type LoanStatus = 'checked_out' | 'returned' | 'overdue' | 'lost';
export type ReservationStatus =
  | 'pending'
  | 'queued'
  | 'ready_for_pickup'
  | 'fulfilled'
  | 'expired'
  | 'cancelled';
export type AppointmentStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'reschedule_requested'
  | 'completed'
  | 'cancelled'
  | 'no_show';
export type FineType = 'overdue' | 'damaged' | 'lost' | 'manual_adjustment';
export type FineStatus = 'unpaid' | 'partially_paid' | 'paid' | 'waived' | 'disputed';
export type PaymentMethod =
  | 'cash'
  | 'bank_transfer_verified'
  | 'digital_wallet_pending'
  | 'waiver_credit';
export type PaymentStatus = 'verified' | 'pending_verification' | 'voided';
export type TicketStatus = 'open' | 'in_progress' | 'resolved' | 'closed';

export interface UserRecord {
  id: number;
  role: UserRole;
  email: string;
  passwordHash: string;
  accountStatus: AccountStatus;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string | null;
}

export interface MemberRecord {
  id: number;
  userId: number;
  memberCode: string;
  studentNumber: string;
  firstName: string;
  middleName: string | null;
  lastName: string;
  contactNumber: string;
  course: string;
  yearLevel: string;
  createdAt: string;
  updatedAt: string;
}

export interface LibrarianProfileRecord {
  id: number;
  userId: number;
  staffCode: string;
  firstName: string;
  lastName: string;
  contactNumber: string;
  department: string;
  createdAt: string;
  updatedAt: string;
}

export interface CategoryRecord {
  id: number;
  name: string;
  description: string;
  createdAt: string;
}

export interface BookRecord {
  id: number;
  isbn: string;
  title: string;
  subtitle: string | null;
  authors: string[];
  publisher: string;
  publicationYear: number;
  edition: string;
  categoryId: number;
  description: string;
  language: string;
  shelfLocation: string;
  coverImage: string | null;
  coverAccent: string;
  recordStatus: 'active' | 'archived';
  createdAt: string;
  updatedAt: string;
}

export interface BookCopyRecord {
  id: number;
  bookId: number;
  accessionNumber: string;
  shelfLocation: string;
  copyStatus: CopyStatus;
  conditionStatus: ConditionStatus;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BorrowRequestRecord {
  id: number;
  memberId: number;
  bookId: number;
  heldCopyId: number | null;
  requestedAt: string;
  status: BorrowRequestStatus;
  decisionBy: number | null;
  decisionAt: string | null;
  decisionNote: string | null;
}

export interface LoanRecord {
  id: number;
  transactionCode: string;
  copyId: number;
  memberId: number;
  borrowRequestId: number | null;
  issuedBy: number;
  issuedAt: string;
  dueAt: string;
  returnedAt: string | null;
  receivedBy: number | null;
  returnCondition: ConditionStatus | null;
  renewalCount: number;
  status: LoanStatus;
  notes: string | null;
}

export interface ReservationRecord {
  id: number;
  memberId: number;
  bookId: number;
  assignedCopyId: number | null;
  queuePosition: number;
  status: ReservationStatus;
  reservedAt: string;
  expiresAt: string | null;
  fulfilledAt: string | null;
}

export interface AppointmentRecord {
  id: number;
  memberId: number;
  purpose: string;
  appointmentStart: string;
  appointmentEnd: string;
  status: AppointmentStatus;
  studentNote: string | null;
  reviewedBy: number | null;
  staffNote: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface FineRecord {
  id: number;
  loanId: number | null;
  memberId: number;
  fineType: FineType;
  amount: number;
  amountPaid: number;
  balance: number;
  status: FineStatus;
  reason: string;
  adjustedBy: number | null;
  adjustedAt: string | null;
  createdAt: string;
}

export interface PaymentRecord {
  id: number;
  receiptNumber: string;
  fineId: number;
  amount: number;
  paymentMethod: PaymentMethod;
  referenceNumber: string | null;
  recordedBy: number;
  paymentStatus: PaymentStatus;
  paidAt: string;
  notes: string | null;
}

export interface NotificationRecord {
  id: number;
  userId: number;
  title: string;
  message: string;
  type: string;
  relatedRecordType: string | null;
  relatedRecordId: number | null;
  isRead: boolean;
  createdAt: string;
}

export interface AnnouncementRecord {
  id: number;
  title: string;
  content: string;
  audience: 'all' | 'borrowers' | 'admins';
  publishedBy: number;
  publishedAt: string;
  status: 'published' | 'archived';
}

export interface SupportTicketRecord {
  id: number;
  userId: number;
  subject: string;
  message: string;
  status: TicketStatus;
  assignedTo: number | null;
  staffReply: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogRecord {
  id: number;
  userId: number | null;
  actorName: string;
  action: string;
  entityType: string;
  entityId: string | null;
  details: string;
  ipAddress: string;
  createdAt: string;
}

export interface LibraryVisitRecord {
  id: number;
  memberId: number | null;
  visitorName: string;
  visitTime: string;
  recordedBy: number;
  purpose: string;
}

export interface LibrarySettings {
  libraryName: string;
  libraryAddress: string;
  libraryEmail: string;
  libraryPhone: string;
  operatingHours: string;
  timezone: string;
  loanDurationDays: number;
  maxActiveLoans: number;
  maxRenewals: number;
  reservationLimit: number;
  reservationPickupHours: number;
  finePerDay: number;
  maxFinePerLoan: number;
  fineGraceDays: number;
  appointmentSlotMinutes: number;
  appointmentSlotCapacity: number;
  appointmentOperatingDays: number[]; // 0=Sun..6=Sat
  appointmentPurposes: string[];
  registrationAutoApprove: boolean;
  publicCatalogueEnabled: boolean;
  sessionTimeoutMinutes: number;
}

export interface DatabaseSchemaState {
  nextIds: Record<string, number>;
  users: UserRecord[];
  members: MemberRecord[];
  librarianProfiles: LibrarianProfileRecord[];
  categories: CategoryRecord[];
  books: BookRecord[];
  bookCopies: BookCopyRecord[];
  borrowRequests: BorrowRequestRecord[];
  loans: LoanRecord[];
  reservations: ReservationRecord[];
  appointments: AppointmentRecord[];
  fines: FineRecord[];
  payments: PaymentRecord[];
  notifications: NotificationRecord[];
  announcements: AnnouncementRecord[];
  supportTickets: SupportTicketRecord[];
  auditLogs: AuditLogRecord[];
  libraryVisits: LibraryVisitRecord[];
  settings: LibrarySettings;
  isDemoData: boolean;
}

export interface AuthSessionUser {
  id: number;
  role: UserRole;
  email: string;
  accountStatus: AccountStatus;
  displayName: string;
  profileImage: string | null;
  memberId?: number;
  memberCode?: string;
  studentNumber?: string;
  staffCode?: string;
}

export interface BookWithAvailability extends BookRecord {
  categoryName: string;
  totalCopies: number;
  availableCopies: number;
  borrowedCopies: number;
  reservedCopies: number;
  copies?: BookCopyRecord[];
}
