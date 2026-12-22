import { useState } from 'react';
import { Link, useNavigate, Navigate } from 'react-router-dom';
import {
  Factory,
  Mail,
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

function Login() {
  const navigate = useNavigate();
  const { login, isAuthenticated, loading } = useAuth();

  const [form, setForm] = useState({
    email: '',
    password: '',
  });

  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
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

  // Authenticated users should not see the login page.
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

    const email = form.email.trim();

    if (!email || !form.password) {
      setError('Please enter your email and password.');
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      await login(email, form.password);

      navigate('/dashboard', { replace: true });
    } catch (err) {
      const message =
        err.response?.data?.message ||
        'Unable to sign in. Please check your connection and try again.';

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
            Manage production, quality, inventory and dispatch
            from one connected manufacturing platform.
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

          {/* Login heading */}
          <div>
            <div className="mb-5 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-[#FFF0E7] text-[#F5763C]">
              <LockKeyhole size={24} />
            </div>

            <h2 className="text-3xl font-bold tracking-tight text-[#182126]">
              Welcome back
            </h2>

            <p className="mt-2 text-sm leading-6 text-[#617078]">
              Sign in to access your manufacturing workspace.
            </p>
          </div>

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

          {/* Login form */}
          <form
            onSubmit={handleSubmit}
            className="mt-8 space-y-5"
          >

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
                  className="absolute top-1/2 left-3.5 -translate-y-1/2 text-[#617078]"
                />

                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  value={form.email}
                  onChange={handleChange}
                  placeholder="you@company.com"
                  className="w-full rounded-lg border border-[#D7DDDF] bg-white py-3 pl-11 pr-4 text-sm text-[#182126] outline-none transition placeholder:text-[#AAB8BF] focus:border-[#F5763C] focus:ring-4 focus:ring-[#F5763C]/10"
                  required
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <label
                  htmlFor="password"
                  className="block text-sm font-semibold text-[#182126]"
                >
                  Password
                </label>

                <Link
                  to="/forgot-password"
                  className="text-xs font-semibold text-[#F5763C] transition hover:text-[#E8662D] hover:underline"
                >
                  Forgot password?
                </Link>
              </div>

              <div className="relative">
                <LockKeyhole
                  size={18}
                  className="absolute top-1/2 left-3.5 -translate-y-1/2 text-[#617078]"
                />

                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={form.password}
                  onChange={handleChange}
                  placeholder="Enter your password"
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

            {/* Submit */}
            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#F5763C] px-4 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#E8662D] focus:outline-none focus:ring-4 focus:ring-[#F5763C]/20 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {submitting ? (
                <>
                  <LoaderCircle
                    size={18}
                    className="animate-spin"
                  />

                  Signing in...
                </>
              ) : (
                <>
                  Sign In

                  <ArrowRight size={18} />
                </>
              )}
            </button>

          </form>

          {/* Divider & Sign Up link */}
          <div className="mt-6 flex items-center gap-3">
            <div className="h-px flex-1 bg-[#E9EDEF]" />
            <span className="text-xs font-medium text-[#617078]">
              New to ForgeFlow?
            </span>
            <div className="h-px flex-1 bg-[#E9EDEF]" />
          </div>

          <Link
            to="/register"
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg border border-[#D7DDDF] bg-white px-4 py-3 text-sm font-semibold text-[#182126] transition hover:border-[#F5763C] hover:bg-[#FFF0E7] hover:text-[#F5763C] focus:outline-none focus:ring-4 focus:ring-[#F5763C]/10"
          >
            <UserPlus size={18} />
            Create Account (Sign Up)
          </Link>

          {/* Security note
          <div className="mt-8 flex items-start gap-3 rounded-lg border border-[#E9EDEF] bg-white p-4">
            <ShieldCheck
              size={20}
              className="mt-0.5 shrink-0 text-[#337A63]"
            />

            <div>
              <p className="text-sm font-semibold text-[#182126]">
                Secure access
              </p>

              <p className="mt-1 text-xs leading-5 text-[#617078]">
                Your account access is managed through authenticated
                sessions.
              </p>
            </div>
          </div> */}

          <p className="mt-8 text-center text-xs text-[#AAB8BF]">
            ForgeFlow Manufacturing ERP
          </p>

        </div>
      </section>
    </div>
  );
}

export default Login;