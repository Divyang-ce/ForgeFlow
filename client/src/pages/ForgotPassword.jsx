import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Factory,
  Mail,
  ArrowLeft,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
  LoaderCircle,
  KeyRound,
  CheckCircle2,
} from 'lucide-react';

import api from '../services/api';

function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [devResetPath, setDevResetPath] = useState('');
  const [devNote, setDevNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      setError('Please enter your registered email address.');
      return;
    }

    setSubmitting(true);
    setError('');
    setMessage('');
    setDevResetPath('');
    setDevNote('');

    try {
      const response = await api.post('/auth/forgot-password', {
        email: trimmedEmail,
      });

      setMessage(
        response.data?.message ||
          'If an account with that email exists, a password reset link has been generated.'
      );
      setDevResetPath(response.data?.devResetPath || '');
      setDevNote(response.data?.devNote || '');
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'Unable to process your request. Please try again.'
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
            SECURE ACCOUNT RECOVERY
          </div>

          <h2 className="!text-white text-4xl leading-tight font-bold xl:text-5xl">
            Reset access
            <br />
            <span className="!text-[#F5763C]">safely & quickly.</span>
          </h2>

          <p className="mt-6 max-w-md text-base leading-7 text-[#AAB8BF]">
            Request a time-limited reset link valid for 15 minutes to regain
            access to your ForgeFlow workspace.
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
              Forgot password?
            </h2>

            <p className="mt-2 text-sm leading-6 text-[#617078]">
              Enter your registered email address and we will generate a reset
              link for you.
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

          {message && (
            <div
              role="status"
              className="mt-6 flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"
            >
              <CheckCircle2
                size={19}
                className="mt-0.5 shrink-0 text-emerald-600"
              />
              <div className="min-w-0">
                <p className="font-semibold">Check your reset instructions</p>
                <p className="mt-1">{message}</p>

                {devResetPath && (
                  <div className="mt-3 rounded-lg border border-emerald-200 bg-white p-3">
                    {devNote && (
                      <p className="text-xs text-[#617078]">{devNote}</p>
                    )}
                    <Link
                      to={devResetPath}
                      className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-[#F5763C] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#E8662D]"
                    >
                      Open Reset Password Page
                      <ArrowRight size={14} />
                    </Link>
                  </div>
                )}
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-8 space-y-5">
            <div>
              <label
                htmlFor="forgot-email"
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
                  id="forgot-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    setError('');
                  }}
                  placeholder="you@company.com"
                  className="w-full rounded-lg border border-[#D7DDDF] bg-white py-3 pl-11 pr-4 text-sm text-[#182126] outline-none transition placeholder:text-[#AAB8BF] focus:border-[#F5763C] focus:ring-4 focus:ring-[#F5763C]/10"
                  required
                />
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
                  Sending request...
                </>
              ) : (
                <>
                  Send Reset Link
                  <ArrowRight size={18} />
                </>
              )}
            </button>
          </form>

          <Link
            to="/login"
            className="mt-6 flex items-center justify-center gap-2 text-sm font-semibold text-[#617078] transition hover:text-[#182126]"
          >
            <ArrowLeft size={16} />
            Back to Sign In
          </Link>

          <div className="mt-8 flex items-start gap-3 rounded-lg border border-[#E9EDEF] bg-white p-4">
            <ShieldCheck
              size={20}
              className="mt-0.5 shrink-0 text-[#337A63]"
            />
            <div>
              <p className="text-sm font-semibold text-[#182126]">
                Need immediate help?
              </p>
              <p className="mt-1 text-xs leading-5 text-[#617078]">
                If you do not receive a reset link in production, ask an
                administrator to reset your password from Users Management.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export default ForgotPassword;
