import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  Factory,
  UserRound,
  Mail,
  Phone,
  LockKeyhole,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
  LoaderCircle,
  UserPlus,
} from 'lucide-react';

import { useAuth } from '../context/AuthContext';

function Register() {
  const navigate = useNavigate();
  const { register, isAuthenticated, loading } = useAuth();

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  });

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Wait until the saved session has been checked.
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F7F8]">
        <LoaderCircle
          size={32}
          className="animate-spin text-[#F5763C]"
        />
      </div>
    );
  }

  // Authenticated users should not see the registration page.
  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleChange = (event) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    setError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const name = form.name.trim();
    const email = form.email.trim();
    const phone = form.phone.trim();

    if (!name || !email || !form.password) {
      setError('Please enter your full name, email, and password.');
      return;
    }

    if (form.password.length < 8) {
      setError('Password must be at least 8 characters long.');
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
      const result = await register({
        name,
        email,
        phone,
        password: form.password,
      });

      if (result.pendingApproval) {
        setSuccessMessage(result.message);
        setForm({
          name: '',
          email: '',
          phone: '',
          password: '',
          confirmPassword: '',
        });
      } else {
        navigate('/dashboard', { replace: true });
      }
    } catch (err) {
      const message =
        err.response?.data?.message ||
        'Unable to create your account. Please check your connection and try again.';

      setError(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F7F8] lg:grid lg:grid-cols-2">

      {/* LEFT PANEL */}
      <section className="relative hidden overflow-hidden bg-[#182126] p-12 text-white lg:flex lg:flex-col lg:justify-between xl:p-16">

        {/* Background decoration */}
        <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full border border-white/10" />

        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full border border-white/10" />

        <div className="pointer-events-none absolute -bottom-32 -left-20 h-96 w-96 rounded-full bg-[#F5763C]/10 blur-3xl" />

        {/* Brand */}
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

        {/* Main content */}
        <div className="relative z-10 max-w-xl">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-[#AAB8BF]">
            <span className="h-2 w-2 rounded-full bg-[#6CC4A1]" />
            MANUFACTURING OPERATIONS PLATFORM
          </div>

          <h2 className="!text-white text-4xl leading-tight font-bold xl:text-5xl">
            Complete control
            <br />
            over your
            <br />

            <span className="!text-[#F5763C]">
              production flow.
            </span>
          </h2>

          <p className="mt-6 max-w-md text-base leading-7 text-[#AAB8BF]">
            Create your account to view batches, quality records, inventory
            and end-to-end traceability from one connected platform.
          </p>

          {/* Feature cards */}
          <div className="mt-10 grid grid-cols-2 gap-4">

            <div className="rounded-xl border border-white/10 bg-white/5 p-4">
              <Factory
                size={22}
                className="text-[#F5763C]"
              />

              <h3 className="!text-white mt-3 text-sm font-semibold">
                Production Tracking
              </h3>

              <p className="mt-1 text-xs leading-5 text-[#AAB8BF]">
                Monitor batches and production output.
              </p>
            </div>

            <div className="rounded-xl border border-white/10 bg-white/5 p-4">
              <ShieldCheck
                size={22}
                className="text-[#6CC4A1]"
              />

              <h3 className="!text-white mt-3 text-sm font-semibold">
                Quality & Traceability
              </h3>

              <p className="mt-1 text-xs leading-5 text-[#AAB8BF]">
                Maintain quality records and batch history.
              </p>
            </div>

          </div>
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
              <h1 className="text-xl font-bold text-[#182126]">
                ForgeFlow
              </h1>

              <p className="text-xs tracking-widest text-[#617078]">
                MANUFACTURING ERP
              </p>
            </div>
          </div>

          {/* Register heading */}
          <div>
            <div className="mb-5 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-[#FFF0E7] text-[#F5763C]">
              <UserPlus size={24} />
            </div>

            <h2 className="text-3xl font-bold tracking-tight text-[#182126]">
              Create an account
            </h2>

            <p className="mt-2 text-sm leading-6 text-[#617078]">
              Sign up to access your ForgeFlow manufacturing workspace.
            </p>
          </div>

          {/* Success / Pending Approval message */}
          {successMessage && (
            <div
              role="status"
              className="mt-6 flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"
            >
              <ShieldCheck
                size={19}
                className="mt-0.5 shrink-0 text-emerald-600"
              />

              <div>
                <p className="font-semibold">Registration submitted</p>
                <p className="mt-1">{successMessage}</p>
                <Link
                  to="/login"
                  className="mt-2 inline-block font-semibold text-emerald-700 underline hover:text-emerald-900"
                >
                  Go to Sign In
                </Link>
              </div>
            </div>
          )}

          {/* Error message */}
          {error && (
            <div
              role="alert"
              className="mt-6 flex items-start gap-3 rounded-lg border border-[#F0D2C5] bg-[#F9EBE5] p-4 text-sm text-[#A64C23]"
            >
              <AlertCircle
                size={19}
                className="mt-0.5 shrink-0"
              />

              <p>{error}</p>
            </div>
          )}

          {/* Register form */}
          <form
            onSubmit={handleSubmit}
            className="mt-7 space-y-4"
          >

            {/* Full Name */}
            <div>
              <label
                htmlFor="name"
                className="mb-2 block text-sm font-semibold text-[#182126]"
              >
                Full Name
              </label>

              <div className="relative">
                <UserRound
                  size={18}
                  className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[#617078]"
                />

                <input
                  id="name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  value={form.name}
                  onChange={handleChange}
                  placeholder="Enter your full name"
                  className="w-full rounded-lg border border-[#D7DDDF] bg-white py-3 pl-11 pr-4 text-sm text-[#182126] outline-none transition placeholder:text-[#AAB8BF] focus:border-[#F5763C] focus:ring-4 focus:ring-[#F5763C]/10"
                  required
                />
              </div>
            </div>

            {/* Email */}
            <div>
              <label
                htmlFor="email"
                className="mb-2 block text-sm font-semibold text-[#182126]"
              >
                Email Address
              </label>

              <div className="relative">
                <Mail
                  size={18}
                  className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[#617078]"
                />

                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={form.email}
                  onChange={handleChange}
                  placeholder="you@company.com"
                  className="w-full rounded-lg border border-[#D7DDDF] bg-white py-3 pl-11 pr-4 text-sm text-[#182126] outline-none transition placeholder:text-[#AAB8BF] focus:border-[#F5763C] focus:ring-4 focus:ring-[#F5763C]/10"
                  required
                />
              </div>
            </div>

            {/* Phone (optional) */}
            <div>
              <label
                htmlFor="phone"
                className="mb-2 flex items-center justify-between text-sm font-semibold text-[#182126]"
              >
                <span>Phone Number</span>
                <span className="text-xs font-normal text-[#617078]">
                  Optional
                </span>
              </label>

              <div className="relative">
                <Phone
                  size={18}
                  className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[#617078]"
                />

                <input
                  id="phone"
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  value={form.phone}
                  onChange={handleChange}
                  placeholder="+91 98765 43210"
                  className="w-full rounded-lg border border-[#D7DDDF] bg-white py-3 pl-11 pr-4 text-sm text-[#182126] outline-none transition placeholder:text-[#AAB8BF] focus:border-[#F5763C] focus:ring-4 focus:ring-[#F5763C]/10"
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label
                htmlFor="password"
                className="mb-2 block text-sm font-semibold text-[#182126]"
              >
                Password
              </label>

              <div className="relative">
                <LockKeyhole
                  size={18}
                  className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[#617078]"
                />

                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={form.password}
                  onChange={handleChange}
                  placeholder="At least 8 characters"
                  minLength={8}
                  className="w-full rounded-lg border border-[#D7DDDF] bg-white py-3 pl-11 pr-12 text-sm text-[#182126] outline-none transition placeholder:text-[#AAB8BF] focus:border-[#F5763C] focus:ring-4 focus:ring-[#F5763C]/10"
                  required
                />

                <button
                  type="button"
                  onClick={() => setShowPassword((previous) => !previous)}
                  className="absolute top-1/2 right-3 -translate-y-1/2 rounded-md p-1 text-[#617078] transition hover:text-[#182126]"
                  aria-label={
                    showPassword ? 'Hide password' : 'Show password'
                  }
                >
                  {showPassword ? (
                    <EyeOff size={18} />
                  ) : (
                    <Eye size={18} />
                  )}
                </button>
              </div>
            </div>

            {/* Confirm Password */}
            <div>
              <label
                htmlFor="confirmPassword"
                className="mb-2 block text-sm font-semibold text-[#182126]"
              >
                Confirm Password
              </label>

              <div className="relative">
                <LockKeyhole
                  size={18}
                  className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[#617078]"
                />

                <input
                  id="confirmPassword"
                  name="confirmPassword"
                  type={showConfirmPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={form.confirmPassword}
                  onChange={handleChange}
                  placeholder="Re-enter your password"
                  minLength={8}
                  className="w-full rounded-lg border border-[#D7DDDF] bg-white py-3 pl-11 pr-12 text-sm text-[#182126] outline-none transition placeholder:text-[#AAB8BF] focus:border-[#F5763C] focus:ring-4 focus:ring-[#F5763C]/10"
                  required
                />

                <button
                  type="button"
                  onClick={() =>
                    setShowConfirmPassword((previous) => !previous)
                  }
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

            {/* Submit */}
            <button
              type="submit"
              disabled={submitting}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg bg-[#F5763C] px-4 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#E8662D] focus:outline-none focus:ring-4 focus:ring-[#F5763C]/20 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {submitting ? (
                <>
                  <LoaderCircle
                    size={18}
                    className="animate-spin"
                  />

                  Creating account...
                </>
              ) : (
                <>
                  Sign Up

                  <ArrowRight size={18} />
                </>
              )}
            </button>

          </form>

          {/* Switch to Login */}
          <p className="mt-6 text-center text-sm text-[#617078]">
            Already have an account?{' '}
            <Link
              to="/login"
              className="font-semibold text-[#F5763C] transition hover:text-[#E8662D] hover:underline"
            >
              Sign In
            </Link>
          </p>

          {/* Role & Security note */}
          <div className="mt-6 flex items-start gap-3 rounded-lg border border-[#E9EDEF] bg-white p-4">
            <ShieldCheck
              size={20}
              className="mt-0.5 shrink-0 text-[#337A63]"
            />

            <div>
              <p className="text-sm font-semibold text-[#182126]">
                Default operator access
              </p>

              <p className="mt-1 text-xs leading-5 text-[#617078]">
                New accounts are created with the Operator role and require
                administrator activation before signing in. An administrator
                can also assign manager permissions anytime.
              </p>
            </div>
          </div>

          <p className="mt-8 text-center text-xs text-[#AAB8BF]">
            ForgeFlow Manufacturing ERP
          </p>

        </div>
      </section>
    </div>
  );
}

export default Register;
