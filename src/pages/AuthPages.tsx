import React, { useState } from 'react';
import { ArrowLeft, BookMarked, KeyRound, Lock, Mail, UserPlus } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { PasswordInput } from '../components/ui/Primitives';

const REGISTRATION_COURSES = [
  'BS in Computer Science (BSCS)',
  'BS in Information Technology (BSIT)',
  'BS in Computer Engineering (BSCpE)',
  'BS in Accountancy (BSA)',
  'BS in Management Accounting (BSMA)',
  'BS in Hospitality Management (BSHM)',
  'BS in Tourism Management (BSTM)',
  'Bachelor of Multimedia Arts (BMMA)',
  'BA in Communication (BACOMM)',
  'BA in Psychology (BAPSYCH)',
  'BS in Criminology (BSCRIM)',
];

export const AuthPages: React.FC<{
  mode: 'login' | 'register' | 'forgot';
  onChangeMode: (mode: 'login' | 'register' | 'forgot') => void;
  onBackPublic: () => void;
}> = ({ mode, onChangeMode, onBackPublic }) => {
  const { login, notify } = useAuth();

  // Login state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [resetCode, setResetCode] = useState<string | null>(null);
  const [resetEmail, setResetEmail] = useState('');
  const [resetFields, setResetFields] = useState({
    code: '',
    newPassword: '',
    confirmPassword: '',
  });

  // Registration state
  const [reg, setReg] = useState({
    studentNumber: '',
    firstName: '',
    middleName: '',
    lastName: '',
    email: '',
    contactNumber: '',
    course: '',
    yearLevel: '1st Year',
    password: '',
    confirmPassword: '',
  });

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    setSubmitting(true);
    try {
      await login(email, password);
      notify('Logged in successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to log in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    const studentNumber = reg.studentNumber.trim();
    const emailSurname = reg.lastName.trim().replace(/\s+/g, '').toLowerCase();
    const expectedEmail = `${emailSurname}.${studentNumber.slice(5)}@ortigas-cainta.sti.edu.ph`;
    if (!/^02000\d{6}$/.test(studentNumber)) {
      setError('Student / Registration ID must start with 02000 and end with 6 digits.');
      return;
    }
    if (!/^(?:09\d{9}|\+639\d{9})$/.test(reg.contactNumber.trim())) {
      setError('Enter a valid Philippine mobile number (09XXXXXXXXX or +639XXXXXXXXX).');
      return;
    }
    if (reg.email.trim().toLowerCase() !== expectedEmail) {
      setError('School email must use your surname and the 6-digit ID suffix (surname.######@ortigas-cainta.sti.edu.ph).');
      return;
    }
    if (!REGISTRATION_COURSES.includes(reg.course)) {
      setError('Please select a Course / Program.');
      return;
    }
    if (reg.password.length < 8 || !/\d/.test(reg.password) || !/[^a-zA-Z0-9\s]/.test(reg.password)) {
      setError('Password must be at least 8 characters and include a number and a special character.');
      return;
    }
    if (reg.password !== reg.confirmPassword) {
      setError('Password and confirmation password do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch<{ autoApproved: boolean; message?: string }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(reg),
      });
      if (res.autoApproved) {
        notify('Account created! Logging you into your borrower portal...');
        await login(reg.email, reg.password);
      } else {
        setInfoMessage(
          res.message || 'Registration submitted and awaiting admin approval.',
        );
        onChangeMode('login');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete registration.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    setResetCode(null);
    setSubmitting(true);
    try {
      const res = await apiFetch<{ message: string; resetCode: string | null }>('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setInfoMessage(res.message);
      if (res.resetCode) {
        setResetEmail(email.trim());
        setResetFields({ code: '', newPassword: '', confirmPassword: '' });
        setResetCode(res.resetCode);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit reset request.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (resetFields.newPassword !== resetFields.confirmPassword) {
      setError('New password confirmation does not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({
          email: resetEmail,
          code: resetFields.code,
          newPassword: resetFields.newPassword,
          confirmPassword: resetFields.confirmPassword,
        }),
      });
      setResetCode(null);
      setResetFields({ code: '', newPassword: '', confirmPassword: '' });
      setEmail(resetEmail);
      setPassword('');
      setInfoMessage(res.message);
      onChangeMode('login');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset password.');
    } finally {
      setSubmitting(false);
    }
  };
  return (
    <div className="min-h-screen book-desk-bg flex flex-col justify-center py-10 px-4 sm:px-6">
      <div className="mx-auto w-full max-w-lg space-y-5">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBackPublic}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#593E2E] hover:text-[#241811]"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Public Library
          </button>
          <div className="inline-flex items-center gap-2 text-[#563826] font-display font-bold text-sm">
            <BookMarked className="h-4 w-4" />
            Amiel&apos;s Library
          </div>
        </div>

        {/* Hardcover Pocket Volume Frame */}
        <div className="book-cover-frame rounded-[6px] p-2">
          <div className="relative rounded-[3px] bg-[#F7F3EA] p-6 sm:p-8 book-page-stack book-gutter-right overflow-hidden">
            {/* Caramel Leather Bookmark Ribbon */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 right-6 h-10 w-5 bg-gradient-to-b from-[#563826] to-[#362419] border-x border-[#563826]/40 book-ribbon shadow-sm"
            />

            {mode === 'login' && (
              <>
                
                <h1 className="mt-1 font-display text-2xl font-bold text-[#241811]">
                  Log in to Amiel&apos;s Library
                </h1>
                

                {error && (
                  <div className="mt-4 rounded-[3px] border border-[#E4BEBE] bg-[#F9EAEA] px-3.5 py-2.5 text-sm text-[#9B2C2C]">
                    {error}
                  </div>
                )}
                {infoMessage && (
                  <div className="mt-4 rounded-[3px] border border-[#DFC29D] bg-[#F6ECDF] px-3.5 py-2.5 text-sm text-[#563826]">
                    {infoMessage}
                  </div>
                )}

                <form onSubmit={handleLogin} className="mt-5 space-y-4">
                  <div>
                    <label htmlFor="login-email" className="block text-xs font-medium text-[#4A3325]">
                      School Email Address
                    </label>
                    <div className="relative mt-1">
                      <Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#856854]" />
                      <input
                        id="login-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Surname.schoolID@ortigas-cainta.sti.edu.ph"
                        className="w-full rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] pl-9 pr-3 py-2 text-sm text-[#241811] focus:border-[#563826] focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between">
                      <label htmlFor="login-password" className="block text-xs font-medium text-[#4A3325]">
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setError(null);
                          onChangeMode('forgot');
                        }}
                        className="text-xs font-medium text-[#563826] hover:underline"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="mt-1">
                      <PasswordInput
                        id="login-password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        leftIcon={<Lock className="h-4 w-4" />}
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full rounded-[3px] bg-[#563826] px-4 py-2.5 text-sm font-medium text-[#F7F3EA] hover:bg-[#362419] hover:text-[#F7F3EA] disabled:opacity-50"
                  >
                    {submitting ? 'Logging in...' : 'Log In'}
                  </button>
                </form>

                <p className="mt-5 text-center text-sm text-[#684C3B]">
                  New borrower?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      onChangeMode('register');
                    }}
                    className="font-semibold text-[#563826] hover:underline"
                  >
                    Create a borrower account
                  </button>
                </p>
              </>
            )}

            {mode === 'register' && (
              <>
                <div className="flex items-center gap-2 text-[#563826]">
                  <UserPlus className="h-5 w-5" />
                  <h1 className="font-display text-2xl font-bold text-[#241811]">Borrower Registration</h1>
                </div>
                <p className="mt-1 text-sm text-[#684C3B]">
                  Register Now!
                </p>

                {error && (
                  <div className="mt-4 rounded-[3px] border border-[#E4BEBE] bg-[#F9EAEA] px-3.5 py-2.5 text-sm text-[#9B2C2C]">
                    {error}
                  </div>
                )}

                <form onSubmit={handleRegister} className="mt-5 space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="registration-student-number" className="block text-xs font-medium text-[#4A3325]">
                        Student / Registration ID *
                      </label>
                      <input
                        id="registration-student-number"
                        type="text"
                        required
                        inputMode="numeric"
                        maxLength={11}
                        pattern="02000[0-9]{6}"
                        title="Enter 02000 followed by your 6-digit identification number."
                        value={reg.studentNumber}
                        onChange={(e) => setReg({ ...reg, studentNumber: e.target.value })}
                        placeholder="02000******"
                        className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-3 py-2 text-sm font-mono tabular-nums focus:border-[#563826] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="registration-contact-number" className="block text-xs font-medium text-[#4A3325]">Contact Number *</label>
                      <input
                        id="registration-contact-number"
                        type="tel"
                        required
                        pattern="(?:09[0-9]{9}|\+639[0-9]{9})"
                        title="Enter 09XXXXXXXXX or +639XXXXXXXXX."
                        value={reg.contactNumber}
                        onChange={(e) => setReg({ ...reg, contactNumber: e.target.value })}
                        placeholder="09XXXXXXXXX or +639XXXXXXXXX"
                        className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-3 py-2 text-sm tabular-nums focus:border-[#563826] focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#4A3325]">First Name *</label>
                      <input
                        type="text"
                        required
                        value={reg.firstName}
                        onChange={(e) => setReg({ ...reg, firstName: e.target.value })}
                        className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-3 py-2 text-sm focus:border-[#563826] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#4A3325]">Middle Name</label>
                      <input
                        type="text"
                        value={reg.middleName}
                        onChange={(e) => setReg({ ...reg, middleName: e.target.value })}
                        className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-3 py-2 text-sm focus:border-[#563826] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#4A3325]">Last Name *</label>
                      <input
                        type="text"
                        required
                        value={reg.lastName}
                        onChange={(e) => setReg({ ...reg, lastName: e.target.value })}
                        className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-3 py-2 text-sm focus:border-[#563826] focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="registration-school-email" className="block text-xs font-medium text-[#4A3325]">School Email Address *</label>
                    <input
                      id="registration-school-email"
                      type="email"
                      required
                      value={reg.email}
                      onChange={(e) => setReg({ ...reg, email: e.target.value })}
                      placeholder="surname.######@ortigas-cainta.sti.edu.ph"
                      className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-3 py-2 text-sm focus:border-[#563826] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="registration-course" className="block text-xs font-medium text-[#4A3325]">Course / Program *</label>
                      <select
                        id="registration-course"
                        required
                        value={reg.course}
                        onChange={(e) => setReg({ ...reg, course: e.target.value })}
                        className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-3 py-2 text-sm focus:border-[#563826] focus:outline-none"
                      >
                        <option value="">Select a Course / Program</option>
                        {REGISTRATION_COURSES.map((course) => (
                          <option key={course} value={course}>{course}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#4A3325]">Year Level</label>
                      <select
                        value={reg.yearLevel}
                        onChange={(e) => setReg({ ...reg, yearLevel: e.target.value })}
                        className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-3 py-2 text-sm focus:border-[#563826] focus:outline-none"
                      >
                        <option>1st Year</option>
                        <option>2nd Year</option>
                        <option>3rd Year</option>
                        <option>4th Year</option>
                        <option>Graduate</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#4A3325]">Password *</label>
                      <div className="mt-1">
                        <PasswordInput
                          required
                          minLength={8}
                          pattern="(?=.*[0-9])(?=.*[^A-Za-z0-9 ]).{8,}"
                          title="Use at least 8 characters, including a number and a special character."
                          value={reg.password}
                          onChange={(e) => setReg({ ...reg, password: e.target.value })}
                        />
                      </div>
                      <p className="mt-1 text-xs text-[#684C3B]">At least 8 characters, including a number and a special character.</p>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#4A3325]">Confirm Password *</label>
                      <div className="mt-1">
                        <PasswordInput
                          required
                          minLength={8}
                          value={reg.confirmPassword}
                          onChange={(e) => setReg({ ...reg, confirmPassword: e.target.value })}
                        />
                      </div>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full rounded-[3px] bg-[#563826] px-4 py-2.5 text-sm font-medium text-[#F7F3EA] hover:bg-[#362419] hover:text-[#F7F3EA] disabled:opacity-50"
                  >
                    {submitting ? 'Creating Account...' : 'Register Borrower Account'}
                  </button>
                </form>

                <p className="mt-5 text-center text-sm text-[#684C3B]">
                  Already registered?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      onChangeMode('login');
                    }}
                    className="font-semibold text-[#563826] hover:underline"
                  >
                    Log in here
                  </button>
                </p>
              </>
            )}

            {mode === 'forgot' && (
              <>
                <div className="flex items-center gap-2 text-[#563826]">
                  <KeyRound className="h-5 w-5" />
                  <h1 className="font-display text-2xl font-bold text-[#241811]">Reset Password</h1>
                </div>
                <p className="mt-1 text-sm text-[#684C3B]">
                  Enter your registered email to create a 6-digit reset code. No admin approval is needed.
                </p>
                <p className="mt-3 rounded-[3px] border border-[#DFC29D] bg-[#F6ECDF] px-3.5 py-2.5 text-xs text-[#563826]">
                  Local demo only: the code appears on screen instead of being emailed. Do not use this reset flow on a public server.
                </p>

                {error && (
                  <div className="mt-4 rounded-[3px] border border-[#E4BEBE] bg-[#F9EAEA] px-3.5 py-2.5 text-sm text-[#9B2C2C]">
                    {error}
                  </div>
                )}
                {infoMessage && (
                  <div className="mt-4 rounded-[3px] border border-[#DFC29D] bg-[#F6ECDF] px-3.5 py-2.5 text-sm text-[#563826]">
                    {infoMessage}
                  </div>
                )}

                <form onSubmit={handleForgot} className="mt-5 space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-[#4A3325]">Registered School Email</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Surname.schoolID@ortigas-cainta.sti.edu.ph"
                      className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] bg-[#FCF9F3] px-3 py-2 text-sm focus:border-[#563826] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full rounded-[3px] bg-[#563826] px-4 py-2.5 text-sm font-medium text-[#F7F3EA] hover:bg-[#362419] hover:text-[#F7F3EA] disabled:opacity-50"
                  >
                    {submitting ? 'Submitting...' : 'Submit Reset Request'}
                  </button>
                </form>

                <p className="mt-5 text-center text-sm text-[#684C3B]">
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setInfoMessage(null);
                      setResetCode(null);
                      onChangeMode('login');
                    }}
                    className="font-semibold text-[#563826] hover:underline"
                  >
                    Return to Log In
                  </button>
                </p>
              </>
            )}
          </div>
        </div>
      </div>
      {resetCode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B120C]/60 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="reset-code-title"
            className="w-full max-w-md rounded-[4px] border border-[#C9BBA4] bg-[#FCF9F3] p-6 shadow-2xl book-page-stack"
          >
            <h2 id="reset-code-title" className="font-display text-xl font-bold text-[#241811]">
              Your 6-digit reset code
            </h2>
            <p className="mt-1 text-sm text-[#684C3B]">
              This code is for <span className="font-semibold">{resetEmail}</span> and expires in 10 minutes.
            </p>
            <p className="mt-4 rounded-[3px] border border-[#DFC29D] bg-[#F6ECDF] px-4 py-3 text-center font-mono text-2xl font-bold tracking-[0.35em] text-[#563826]">
              {resetCode}
            </p>

            {error && (
              <div className="mt-4 rounded-[3px] border border-[#E4BEBE] bg-[#F9EAEA] px-3.5 py-2.5 text-sm text-[#9B2C2C]">
                {error}
              </div>
            )}

            <form onSubmit={handleResetPassword} className="mt-4 space-y-3">
              <div>
                <label htmlFor="reset-code-input" className="block text-xs font-medium text-[#4A3325]">
                  Enter the code
                </label>
                <input
                  id="reset-code-input"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  required
                  value={resetFields.code}
                  onChange={(event) => setResetFields({ ...resetFields, code: event.target.value.replace(/\D/g, '').slice(0, 6) })}
                  className="mt-1 w-full rounded-[3px] border border-[#C9BBA4] bg-white px-3 py-2 text-center font-mono text-lg tracking-[0.35em] focus:border-[#563826] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A3325]">New password</label>
                <PasswordInput
                  required
                  minLength={8}
                  value={resetFields.newPassword}
                  onChange={(event) => setResetFields({ ...resetFields, newPassword: event.target.value })}
                  placeholder="At least 8 characters"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A3325]">Confirm new password</label>
                <PasswordInput
                  required
                  minLength={8}
                  value={resetFields.confirmPassword}
                  onChange={(event) => setResetFields({ ...resetFields, confirmPassword: event.target.value })}
                  placeholder="Enter the new password again"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setResetCode(null);
                    setResetFields({ code: '', newPassword: '', confirmPassword: '' });
                    setError(null);
                  }}
                  className="rounded-[3px] border border-[#C9BBA4] px-4 py-2 text-sm font-medium text-[#4A3325]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-[3px] bg-[#563826] px-4 py-2 text-sm font-medium text-[#F7F3EA] hover:bg-[#362419] hover:text-[#F7F3EA] disabled:opacity-50"
                >
                  {submitting ? 'Resetting...' : 'Reset Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
