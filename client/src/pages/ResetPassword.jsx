import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Factory,
  LockKeyhole,
  Eye,
  EyeOff,
  ArrowLeft,
  ArrowRight,
  AlertCircle,
  LoaderCircle,
  CheckCircle2,
  KeyRound,
} from 'lucide-react';

import api from '../services/api';

function ResetPassword() {
  const { token } = useParams();

  const [form, setForm] = useState({
    password: '',
    confirmPassword: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!token) {
      setError('Invalid password reset link.');
      return;
    }

    if (form.password.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }

    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    setError('');
    setSuccessMessage('');

    try {
      const response = await api.post(
        `/auth/reset-password/${encodeURIComponent(token)}`,
        { password: form.password }
      );

      setSuccessMessage(
        response.data?.message ||
          'Password reset successfully. You can now sign in with your new password.'
      );
      setForm({ password: '', confirmPassword: '' });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'Invalid or expired reset link. Please request a new one.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F7F8] lg:grid lg:grid-cols-2">
      {/* LEFT PANEL */}
      <section className="relative hidden overflow-hidden bg-[#182126] p-12 text-white lg:flex lg:flex-col lg:justify-between xl:p-16">
        <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full border border-white/10" />
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full border border-white/10" />
        <div className="pointer-events-none absolute -bottom-32 -left-20 h-96 w-96 rounded-full bg-[#F5763C]/10 blur-3xl" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#F5763C]">
            <Factory size={27} strokeWidth={2.2} />
          </div>

          <div>
            <h1 className="!text-white text-2xl font-bold tracking-wide">
              ForgeFlow
            </h1>
            <p className="mt-0.5 text-xs tracking-widest text-[#AAB8BF]">
              MANUFACTURING ERP
            </p>
          </div>
        </div>

        <div className="relative z-10 max-w-xl">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-[#AAB8BF]">
            <span className="h-2 w-2 rounded-full bg-[#6CC4A1]" />
            SET A NEW PASSWORD
          </div>

          <h2 className="!text-white text-4xl leading-tight font-bold xl:text-5xl">
            Protect your
            <br />
            <span className="!text-[#F5763C]">ERP account.</span>
          </h2>

          <p className="mt-6 max-w-md text-base leading-7 text-[#AAB8BF]">
            Choose a strong password of at least 8 characters to keep your
            manufacturing workspace secure.
          </p>
        </div>

        <p className="relative z-10 text-xs text-[#AAB8BF]">
          © {new Date().getFullYear()} ForgeFlow · Manufacturing ERP
        </p>
      </section>

      {/* RIGHT PANEL */}
      <section className="flex min-h-screen items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-md">
          {/* Mobile brand */}
          <div className="mb-10 flex items-center gap-3 lg:hidden">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F5763C] text-white">
              <Factory size={25} />
            </div>
            <div>
              <h1 className="text-xl font-bold text-[#182126]">ForgeFlow</h1>
              <p className="text-xs tracking-widest text-[#617078]">
                MANUFACTURING ERP
              </p>
            </div>
          </div>

          <div>
            <div className="mb-5 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-[#FFF0E7] text-[#F5763C]">
              <KeyRound size={24} />
            </div>

            <h2 className="text-3xl font-bold tracking-tight text-[#182126]">
              Set new password
            </h2>

            <p className="mt-2 text-sm leading-6 text-[#617078]">
              Enter and confirm your new password below.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-6 flex items-start gap-3 rounded-lg border border-[#F0D2C5] bg-[#F9EBE5] p-4 text-sm text-[#A64C23]"
            >
              <AlertCircle size={19} className="mt-0.5 shrink-0" />
              <p>{error}</p>
            </div>
          )}

          {successMessage ? (
            <div
              role="status"
              className="mt-6 rounded-lg border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-800"
            >
              <div className="flex items-start gap-3">
                <CheckCircle2
                  size={20}
                  className="mt-0.5 shrink-0 text-emerald-600"
                />
                <div>
                  <p className="font-semibold">Password updated</p>
                  <p className="mt-1">{successMessage}</p>
                </div>
              </div>

              <Link
                to="/login"
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-[#F5763C] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#E8662D]"
              >
                Go to Sign In
                <ArrowRight size={17} />
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-8 space-y-5">
              {/* New Password */}
              <div>
                <label
                  htmlFor="new-password"
                  className="mb-2 block text-sm font-semibold text-[#182126]"
                >
                  New Password
                </label>

                <div className="relative">
                  <LockKeyhole
                    size={18}
                    className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[#617078]"
                  />

                  <input
                    id="new-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    minLength={8}
                    value={form.password}
                    onChange={handleChange}
                    placeholder="At least 8 characters"
                    className="w-full rounded-lg border border-[#D7DDDF] bg-white py-3 pl-11 pr-12 text-sm text-[#182126] outline-none transition placeholder:text-[#AAB8BF] focus:border-[#F5763C] focus:ring-4 focus:ring-[#F5763C]/10"
                    required
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute top-1/2 right-3 -translate-y-1/2 rounded-md p-1 text-[#617078] transition hover:text-[#182126]"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              {/* Confirm Password */}
              <div>
                <label
                  htmlFor="confirm-new-password"
                  className="mb-2 block text-sm font-semibold text-[#182126]"
                >
                  Confirm New Password
                </label>

                <div className="relative">
                  <LockKeyhole
                    size={18}
                    className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[#617078]"
                  />

                  <input
                    id="confirm-new-password"
                    name="confirmPassword"
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    minLength={8}
                    value={form.confirmPassword}
                    onChange={handleChange}
                    placeholder="Re-enter your new password"
                    className="w-full rounded-lg border border-[#D7DDDF] bg-white py-3 pl-11 pr-12 text-sm text-[#182126] outline-none transition placeholder:text-[#AAB8BF] focus:border-[#F5763C] focus:ring-4 focus:ring-[#F5763C]/10"
                    required
                  />

                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    className="absolute top-1/2 right-3 -translate-y-1/2 rounded-md p-1 text-[#617078] transition hover:text-[#182126]"
                    aria-label={
                      showConfirmPassword
                        ? 'Hide confirm password'
                        : 'Show confirm password'
                    }
                  >
                    {showConfirmPassword ? (
                      <EyeOff size={18} />
                    ) : (
                      <Eye size={18} />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#F5763C] px-4 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#E8662D] focus:outline-none focus:ring-4 focus:ring-[#F5763C]/20 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {submitting ? (
                  <>
                    <LoaderCircle size={18} className="animate-spin" />
                    Resetting password...
                  </>
                ) : (
                  <>
                    Reset Password
                    <ArrowRight size={18} />
                  </>
                )}
              </button>
            </form>
          )}

          <Link
            to="/login"
            className="mt-6 flex items-center justify-center gap-2 text-sm font-semibold text-[#617078] transition hover:text-[#182126]"
          >
            <ArrowLeft size={16} />
            Back to Sign In
          </Link>
        </div>
      </section>
    </div>
  );
}

export default ResetPassword;
