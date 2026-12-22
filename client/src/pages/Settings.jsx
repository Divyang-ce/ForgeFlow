import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Settings as SettingsIcon,
  Building2,
  UserRound,
  Bell,
  ShieldCheck,
  Save,
  RotateCcw,
  Factory,
  LoaderCircle,
  LockKeyhole,
  Eye,
  EyeOff,
  CheckCircle2,
} from 'lucide-react';
import PageHeader from '../components/layout/PageHeader';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  defaultNotificationPrefs,
  loadCompanySettings,
  saveCompanySettings,
  loadNotificationPrefs,
  saveNotificationPrefs,
  clearNotificationPrefs,
} from '../utils/settingsStorage';

const formatRole = (role) =>
  role
    ? role
        .replace(/_/g, ' ')
        .toLowerCase()
        .replace(/\b\w/g, (char) => char.toUpperCase())
    : '';

// Profile fields come from the logged-in account (saved in the database).
const profileFromUser = (user) => ({
  fullName: user?.name || '',
  email: user?.email || '',
  phone: user?.phone || '',
  role: formatRole(user?.role),
});

const VALID_TABS = ['company', 'profile', 'notifications', 'security'];

function Settings() {
  const { user, updateUser } = useAuth();
  const isAdmin = user?.role?.toUpperCase() === 'ADMIN';
  const [searchParams, setSearchParams] = useSearchParams();

  const tabFromUrl = searchParams.get('tab');
  const activeTab = VALID_TABS.includes(tabFromUrl) ? tabFromUrl : 'company';

  const setActiveTab = (tabId) => {
    const nextTab = VALID_TABS.includes(tabId) ? tabId : 'company';
    if (nextTab === 'company') {
      setSearchParams({}, { replace: true });
    } else {
      setSearchParams({ tab: nextTab }, { replace: true });
    }
  };
  // Company details are loaded from the server (cached locally for fast initial render)
  const [company, setCompany] = useState(loadCompanySettings);
  const [companyLoading, setCompanyLoading] = useState(true);
  const [profile, setProfile] = useState(() => profileFromUser(user));
  const [notifications, setNotifications] = useState(() => ({
    ...loadNotificationPrefs(),
    ...(user?.notificationPrefs || {}),
  }));
  const [security, setSecurity] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedMessage, setSavedMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    const fetchCompanySettings = async () => {
      try {
        const response = await api.get('/settings/company');
        const serverCompany = response.data?.data?.company;

        if (active && serverCompany) {
          setCompany(serverCompany);
          saveCompanySettings(serverCompany);
        }
      } catch {
        // Keep cached values if the server request fails temporarily.
      } finally {
        if (active) {
          setCompanyLoading(false);
        }
      }
    };

    fetchCompanySettings();

    return () => {
      active = false;
    };
  }, []);

  const tabs = [
    { id: 'company', label: 'Company Information', icon: Building2 },
    { id: 'profile', label: 'User Profile', icon: UserRound },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'security', label: 'Security', icon: ShieldCheck },
  ];

  const updateCompany = (field, value) => {
    if (!isAdmin) return;
    setCompany((previous) => ({ ...previous, [field]: value }));
  };

  const updateProfile = (field, value) => {
    setProfile((previous) => ({ ...previous, [field]: value }));
  };

  const showSavedMessage = (message) => {
    setSavedMessage(message);
    setError('');

    window.setTimeout(() => {
      setSavedMessage('');
    }, 3000);
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setError('');

    if (activeTab === 'company') {
      if (!isAdmin) {
        setError('Only administrators can update company details.');
        return;
      }

      if (!company.companyName.trim()) {
        setError('Company name is required.');
        return;
      }

      setSaving(true);

      try {
        const response = await api.put('/settings/company', {
          companyName: company.companyName.trim(),
          legalName: company.legalName,
          email: company.email,
          phone: company.phone,
          gst: company.gst,
          city: company.city,
          state: company.state,
          address: company.address,
        });

        const updatedCompany = response.data.data.company;
        setCompany(updatedCompany);
        saveCompanySettings(updatedCompany);
        showSavedMessage('Company information updated successfully.');
      } catch (err) {
        setError(
          err.response?.data?.message ||
            'Could not update company information. Please try again.',
        );
      } finally {
        setSaving(false);
      }

      return;
    }

    if (activeTab === 'profile') {
      const email = profile.email.trim();

      if (!profile.fullName.trim()) {
        setError('Full name is required.');
        return;
      }

      if (!email) {
        setError('Email address is required.');
        return;
      }

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        setError('Please enter a valid email address.');
        return;
      }

      setSaving(true);

      try {
        const response = await api.put('/auth/profile', {
          name: profile.fullName.trim(),
          email,
          phone: profile.phone.trim(),
        });

        const updatedUser = response.data.data.user;

        updateUser(updatedUser);
        setProfile(profileFromUser(updatedUser));
        showSavedMessage('Profile updated successfully.');
      } catch (err) {
        setError(
          err.response?.data?.message ||
            'Could not update your profile. Please try again.',
        );
      } finally {
        setSaving(false);
      }

      return;
    }

    if (activeTab === 'notifications') {
      setSaving(true);

      try {
        const response = await api.put('/auth/notification-preferences', {
          lowStock: Boolean(notifications.lowStock),
          production: Boolean(notifications.production),
          quality: Boolean(notifications.quality),
          dispatch: Boolean(notifications.dispatch),
        });

        const updatedUser = response.data?.data?.user;
        const savedPrefs = response.data?.data?.notificationPrefs || notifications;

        if (updatedUser) {
          updateUser(updatedUser);
        }

        saveNotificationPrefs(savedPrefs);
        setNotifications(savedPrefs);
        showSavedMessage('Notification preferences saved to your account.');
      } catch (err) {
        setError(
          err.response?.data?.message ||
            'Could not save notification preferences. Please try again.',
        );
      } finally {
        setSaving(false);
      }

      return;
    }

    if (activeTab === 'security') {
      if (!security.currentPassword) {
        setError('Enter your current password.');
        return;
      }

      if (security.newPassword.length < 8) {
        setError('New password must contain at least 8 characters.');
        return;
      }

      if (security.newPassword !== security.confirmPassword) {
        setError('New password and confirmation do not match.');
        return;
      }

      setSaving(true);

      try {
        await api.put('/auth/change-password', {
          currentPassword: security.currentPassword,
          newPassword: security.newPassword,
        });

        setSecurity({
          currentPassword: '',
          newPassword: '',
          confirmPassword: '',
        });

        showSavedMessage('Password changed successfully.');
      } catch (err) {
        setError(
          err.response?.data?.message ||
            'Could not change your password. Please try again.',
        );
      } finally {
        setSaving(false);
      }
    }
  };

  const handleReset = async () => {
    if (activeTab === 'company' && !isAdmin) {
      setError('Only administrators can reset company details.');
      return;
    }

    const confirmed = window.confirm(
      activeTab === 'profile'
        ? 'Discard your unsaved changes?'
        : 'Reset the current section to its default values?',
    );

    if (!confirmed) return;

    let message = 'Section reset to default values.';

    if (activeTab === 'company') {
      setSaving(true);
      setError('');

      try {
        const response = await api.post('/settings/company/reset');
        const resetCompany = response.data.data.company;
        setCompany(resetCompany);
        saveCompanySettings(resetCompany);
        showSavedMessage('Company information reset to default values.');
      } catch (err) {
        setError(
          err.response?.data?.message ||
            'Could not reset company information. Please try again.',
        );
      } finally {
        setSaving(false);
      }

      return;
    } else if (activeTab === 'profile') {
      setProfile(profileFromUser(user));
      message = 'Profile fields reverted to your saved account details.';
    } else if (activeTab === 'notifications') {
      setSaving(true);
      setError('');

      try {
        const response = await api.put(
          '/auth/notification-preferences',
          defaultNotificationPrefs,
        );
        const updatedUser = response.data?.data?.user;
        const savedPrefs =
          response.data?.data?.notificationPrefs || defaultNotificationPrefs;

        if (updatedUser) {
          updateUser(updatedUser);
        }

        setNotifications({ ...savedPrefs });
        clearNotificationPrefs();
        saveNotificationPrefs(savedPrefs);
        showSavedMessage('Notification preferences reset to default values.');
      } catch (err) {
        setError(
          err.response?.data?.message ||
            'Could not reset notification preferences. Please try again.',
        );
      } finally {
        setSaving(false);
      }

      return;
    } else if (activeTab === 'security') {
      setSecurity({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      });
    }

    setError('');
    showSavedMessage(message);
  };

  const inputClass =
    'mt-1.5 w-full rounded-lg border border-[var(--ff-border)] bg-white px-3 py-2.5 text-sm text-[var(--ff-text)] outline-none transition placeholder:text-[var(--ff-text-muted)] focus:border-[var(--ff-primary)] focus:ring-2 focus:ring-orange-100';

  const companyReadOnly = !isAdmin || companyLoading;
  const companyInputClass = companyReadOnly
    ? `${inputClass} cursor-not-allowed bg-[var(--ff-info-bg)] text-[var(--ff-text-secondary)]`
    : inputClass;

  return (
    <div className="ff-page space-y-6">
      <PageHeader
        title="Settings"
        description="Manage your company, profile, notifications, and security preferences."
        breadcrumbs={['Settings']}
      />

      {/* Settings tabs */}
      <div className="flex gap-2 overflow-x-auto border-b border-[var(--ff-border)] pb-2">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                setError('');
                setSavedMessage('');
              }}
              className={`flex shrink-0 items-center gap-2 rounded-lg px-4 py-3 text-sm font-medium transition ${
                isActive
                  ? 'bg-[var(--ff-primary-light)] text-[var(--ff-primary-dark)]'
                  : 'text-[var(--ff-text-muted)] hover:bg-[var(--ff-info-bg)] hover:text-[var(--ff-text)]'
              }`}
            >
              <Icon size={17} />
              {tab.label}
            </button>
          );
        })}
      </div>

      <form onSubmit={handleSave}>
        <div className="ff-card overflow-hidden">
          {/* Company Information */}
          {activeTab === 'company' && (
            <>
              <SectionHeader
                icon={<Building2 size={20} />}
                title="Company Information"
                description={
                  isAdmin
                    ? 'Configure the basic details of your manufacturing business.'
                    : 'View your manufacturing business details. Only administrators can edit them.'
                }
                badge={
                  !isAdmin ? (
                    <span className="ff-badge ff-badge-info">
                      <LockKeyhole size={12} />
                      Read Only
                    </span>
                  ) : null
                }
              />

              <div className="p-5 sm:p-6">
                {!isAdmin && (
                  <div
                    role="note"
                    className="mb-5 flex items-start gap-2.5 rounded-lg border border-[var(--ff-border)] bg-[var(--ff-info-bg)] p-3.5 text-sm text-[var(--ff-text-secondary)]"
                  >
                    <LockKeyhole
                      size={16}
                      className="mt-0.5 shrink-0 text-[var(--ff-text-muted)]"
                    />
                    <span>
                      Only administrators can modify company details. You have view-only access.
                    </span>
                  </div>
                )}

                <div className="mb-6 flex items-center gap-4 rounded-xl border border-[var(--ff-border-light)] bg-[var(--ff-surface-hover)] p-4">
                  <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-[var(--ff-dark)] text-white">
                    <Factory size={27} />
                  </div>

                  <div>
                    <h3 className="font-semibold text-[var(--ff-text)]">
                      {company.companyName || 'Your Company'}
                    </h3>
                    <p className="mt-1 text-sm text-[var(--ff-text-muted)]">
                      Manufacturing ERP workspace
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <FormField label="Company Name *">
                    <input
                      className={companyInputClass}
                      value={company.companyName}
                      onChange={(event) =>
                        updateCompany('companyName', event.target.value)
                      }
                      readOnly={companyReadOnly}
                      disabled={companyReadOnly}
                      placeholder="Enter company name"
                    />
                  </FormField>

                  <FormField label="Legal Business Name">
                    <input
                      className={companyInputClass}
                      value={company.legalName}
                      onChange={(event) =>
                        updateCompany('legalName', event.target.value)
                      }
                      readOnly={companyReadOnly}
                      disabled={companyReadOnly}
                      placeholder="Registered legal name"
                    />
                  </FormField>

                  <FormField label="Business Email">
                    <input
                      type="email"
                      className={companyInputClass}
                      value={company.email}
                      onChange={(event) =>
                        updateCompany('email', event.target.value)
                      }
                      readOnly={companyReadOnly}
                      disabled={companyReadOnly}
                      placeholder="company@example.com"
                    />
                  </FormField>

                  <FormField label="Business Phone">
                    <input
                      type="tel"
                      className={companyInputClass}
                      value={company.phone}
                      onChange={(event) =>
                        updateCompany('phone', event.target.value)
                      }
                      readOnly={companyReadOnly}
                      disabled={companyReadOnly}
                      placeholder="Enter phone number"
                    />
                  </FormField>

                  <FormField label="GST Number">
                    <input
                      className={companyInputClass}
                      value={company.gst}
                      onChange={(event) =>
                        updateCompany('gst', event.target.value.toUpperCase())
                      }
                      readOnly={companyReadOnly}
                      disabled={companyReadOnly}
                      placeholder="Enter GST number"
                    />
                  </FormField>

                  <FormField label="City">
                    <input
                      className={companyInputClass}
                      value={company.city}
                      onChange={(event) =>
                        updateCompany('city', event.target.value)
                      }
                      readOnly={companyReadOnly}
                      disabled={companyReadOnly}
                      placeholder="Enter city"
                    />
                  </FormField>

                  <FormField label="State">
                    <input
                      className={companyInputClass}
                      value={company.state}
                      onChange={(event) =>
                        updateCompany('state', event.target.value)
                      }
                      readOnly={companyReadOnly}
                      disabled={companyReadOnly}
                      placeholder="Enter state"
                    />
                  </FormField>

                  <FormField label="Address">
                    <textarea
                      className={companyInputClass}
                      rows={3}
                      value={company.address}
                      onChange={(event) =>
                        updateCompany('address', event.target.value)
                      }
                      readOnly={companyReadOnly}
                      disabled={companyReadOnly}
                      placeholder="Factory or office address"
                    />
                  </FormField>
                </div>
              </div>
            </>
          )}

          {/* User Profile */}
          {activeTab === 'profile' && (
            <>
              <SectionHeader
                icon={<UserRound size={20} />}
                title="User Profile"
                description="Manage your personal account information."
              />

              <div className="p-5 sm:p-6">
                <div className="mb-6 flex items-center gap-4">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--ff-primary-light)] text-xl font-bold text-[var(--ff-primary-dark)]">
                    {(profile.fullName || 'U')
                      .trim()
                      .charAt(0)
                      .toUpperCase()}
                  </div>

                  <div>
                    <h3 className="text-lg font-semibold text-[var(--ff-text)]">
                      {profile.fullName || 'User'}
                    </h3>
                    <p className="mt-1 text-sm text-[var(--ff-text-muted)]">
                      {profile.role}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <FormField label="Full Name *">
                    <input
                      className={inputClass}
                      value={profile.fullName}
                      onChange={(event) =>
                        updateProfile('fullName', event.target.value)
                      }
                      placeholder="Enter full name"
                    />
                  </FormField>

                  <FormField label="Role">
                    <input
                      className={`${inputClass} cursor-not-allowed bg-[var(--ff-info-bg)]`}
                      value={profile.role}
                      readOnly
                    />
                  </FormField>

                  <FormField label="Email Address">
                    <input
                      type="email"
                      className={inputClass}
                      value={profile.email}
                      onChange={(event) =>
                        updateProfile('email', event.target.value)
                      }
                      placeholder="your@email.com"
                    />
                  </FormField>

                  <FormField label="Phone Number">
                    <input
                      type="tel"
                      className={inputClass}
                      value={profile.phone}
                      onChange={(event) =>
                        updateProfile('phone', event.target.value)
                      }
                      placeholder="Enter phone number"
                    />
                  </FormField>
                </div>

                <div className="mt-5 rounded-lg bg-[var(--ff-info-bg)] p-4">
                  <p className="text-sm text-[var(--ff-text-secondary)]">
                    Your name, email and phone are saved to your account. Your role can only be changed by an administrator.
                  </p>
                </div>
              </div>
            </>
          )}

          {/* Notifications */}
          {activeTab === 'notifications' && (
            <>
              <SectionHeader
                icon={<Bell size={20} />}
                title="Notification Preferences"
                description="Choose which manufacturing events you want to receive notifications about."
              />

              <div className="divide-y divide-[var(--ff-border-light)] p-5 sm:p-6">
                <NotificationOption
                  title="Low Stock Alerts"
                  description="Get notified when raw materials fall below their minimum stock levels."
                  checked={notifications.lowStock}
                  onChange={(checked) =>
                    setNotifications((previous) => ({
                      ...previous,
                      lowStock: checked,
                    }))
                  }
                />

                <NotificationOption
                  title="Production Updates"
                  description="Receive updates when production batches are created or completed."
                  checked={notifications.production}
                  onChange={(checked) =>
                    setNotifications((previous) => ({
                      ...previous,
                      production: checked,
                    }))
                  }
                />

                <NotificationOption
                  title="Quality Inspection Alerts"
                  description="Get alerts for failed inspections and quality holds."
                  checked={notifications.quality}
                  onChange={(checked) =>
                    setNotifications((previous) => ({
                      ...previous,
                      quality: checked,
                    }))
                  }
                />

                <NotificationOption
                  title="Dispatch Updates"
                  description="Receive updates when orders are dispatched or delivered."
                  checked={notifications.dispatch}
                  onChange={(checked) =>
                    setNotifications((previous) => ({
                      ...previous,
                      dispatch: checked,
                    }))
                  }
                />
              </div>
            </>
          )}

          {/* Security */}
          {activeTab === 'security' && (
            <>
              <SectionHeader
                icon={<ShieldCheck size={20} />}
                title="Security Settings"
                description="Manage your account password and security preferences."
              />

              <div className="p-5 sm:p-6">
                <div className="mb-6 flex items-start gap-3 rounded-xl border border-[var(--ff-border-light)] bg-[var(--ff-surface-hover)] p-4">
                  <LockKeyhole
                    size={22}
                    className="mt-0.5 shrink-0 text-[var(--ff-primary)]"
                  />

                  <div>
                    <h3 className="font-semibold text-[var(--ff-text)]">
                      Change Password
                    </h3>
                    <p className="mt-1 text-sm leading-6 text-[var(--ff-text-muted)]">
                      Choose a strong password of at least 8 characters. You will stay signed in on this device after changing it.
                    </p>
                  </div>
                </div>

                <div className="max-w-xl space-y-5">
                  <PasswordField
                    label="Current Password"
                    value={security.currentPassword}
                    showPassword={showPassword}
                    onToggle={() => setShowPassword(!showPassword)}
                    onChange={(value) =>
                      setSecurity((previous) => ({
                        ...previous,
                        currentPassword: value,
                      }))
                    }
                    inputClass={inputClass}
                  />

                  <PasswordField
                    label="New Password"
                    value={security.newPassword}
                    showPassword={showPassword}
                    onToggle={() => setShowPassword(!showPassword)}
                    onChange={(value) =>
                      setSecurity((previous) => ({
                        ...previous,
                        newPassword: value,
                      }))
                    }
                    inputClass={inputClass}
                  />

                  <PasswordField
                    label="Confirm New Password"
                    value={security.confirmPassword}
                    showPassword={showPassword}
                    onToggle={() => setShowPassword(!showPassword)}
                    onChange={(value) =>
                      setSecurity((previous) => ({
                        ...previous,
                        confirmPassword: value,
                      }))
                    }
                    inputClass={inputClass}
                  />
                </div>
              </div>
            </>
          )}

          {/* Feedback */}
          {(error || savedMessage) && (
            <div className="px-5 sm:px-6">
              <div
                className={`flex items-start gap-2 rounded-lg p-3 text-sm ${
                  error
                    ? 'bg-[var(--ff-danger-bg)] text-[var(--ff-danger)]'
                    : 'bg-[var(--ff-success-bg)] text-[var(--ff-success)]'
                }`}
                role="status"
              >
                {savedMessage && <CheckCircle2 size={17} className="mt-0.5" />}
                <span>{error || savedMessage}</span>
              </div>
            </div>
          )}

          {/* Footer actions */}
          {activeTab === 'company' && !isAdmin ? (
            <div className="flex items-center gap-2 border-t border-[var(--ff-border)] bg-[var(--ff-surface-hover)] p-5 text-sm text-[var(--ff-text-muted)] sm:px-6">
              <LockKeyhole size={15} className="shrink-0" />
              <span>Contact an administrator to update company details.</span>
            </div>
          ) : (
            <div className="flex flex-col-reverse justify-between gap-3 border-t border-[var(--ff-border)] bg-[var(--ff-surface-hover)] p-5 sm:flex-row sm:items-center sm:px-6">
              <button
                type="button"
                onClick={handleReset}
                disabled={saving || (activeTab === 'company' && companyLoading)}
                className="ff-btn-secondary disabled:cursor-not-allowed disabled:opacity-60"
              >
                <RotateCcw size={16} />
                Reset Section
              </button>

              <button
                type="submit"
                disabled={saving || (activeTab === 'company' && companyLoading)}
                className="ff-btn-primary disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving ? (
                  <LoaderCircle size={16} className="animate-spin" />
                ) : (
                  <Save size={16} />
                )}
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          )}
        </div>
      </form>

      <div className="mt-5 flex items-start gap-3 rounded-xl border border-[var(--ff-border-light)] bg-white p-4">
        <SettingsIcon
          size={20}
          className="mt-0.5 shrink-0 text-[var(--ff-text-muted)]"
        />
        <div>
          <h3 className="text-sm font-semibold text-[var(--ff-text)]">
            About ForgeFlow Settings
          </h3>
          <p className="mt-1 text-sm leading-6 text-[var(--ff-text-muted)]">
            Company details are stored on the server and can only be edited by administrators. Profile, notification preferences, and password changes are saved to your account.
          </p>
        </div>
      </div>
    </div>
  );
}

function SectionHeader({ icon, title, description, badge = null }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-[var(--ff-border)] p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <div className="rounded-lg bg-[var(--ff-primary-light)] p-2.5 text-[var(--ff-primary-dark)]">
          {icon}
        </div>

        <div>
          <h2 className="text-base font-semibold text-[var(--ff-text)]">
            {title}
          </h2>
          <p className="mt-1 text-sm leading-6 text-[var(--ff-text-muted)]">
            {description}
          </p>
        </div>
      </div>

      {badge && <div className="shrink-0">{badge}</div>}
    </div>
  );
}

function FormField({ label, children }) {
  return (
    <label className="block text-sm font-medium text-[var(--ff-text)]">
      {label}
      {children}
    </label>
  );
}

function NotificationOption({
  title,
  description,
  checked,
  onChange,
  disabled = false,
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-5 first:pt-0 last:pb-0">
      <div>
        <h3 className="text-sm font-semibold text-[var(--ff-text)]">
          {title}
        </h3>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-[var(--ff-text-muted)]">
          {description}
        </p>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={title}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative mt-1 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition ${
          disabled ? 'cursor-not-allowed opacity-50' : ''
        } ${
          checked ? 'bg-[var(--ff-success)]' : 'bg-gray-300'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${
            checked ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
}

function PasswordField({
  label,
  value,
  showPassword,
  onToggle,
  onChange,
  inputClass,
}) {
  return (
    <label className="block text-sm font-medium text-[var(--ff-text)]">
      {label}

      <div className="relative">
        <input
          type={showPassword ? 'text' : 'password'}
          className={`${inputClass} pr-11`}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={`Enter ${label.toLowerCase()}`}
          autoComplete="new-password"
        />

        <button
          type="button"
          onClick={onToggle}
          aria-label={showPassword ? 'Hide password' : 'Show password'}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--ff-text-muted)] hover:text-[var(--ff-text)]"
        >
          {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </div>
    </label>
  );
}

export default Settings;