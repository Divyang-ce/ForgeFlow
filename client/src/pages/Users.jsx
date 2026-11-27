import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  Power,
  PowerOff,
  Eye,
  EyeOff,
  ShieldCheck,
  Users as UsersIcon,
  UserCheck,
  UserX,
  Phone,
  Mail,
  Lock,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { format } from 'date-fns';

import PageHeader from '../components/layout/PageHeader';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

const MIN_PASSWORD_LENGTH = 8;

const statusStyles = {
  Active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Inactive: 'bg-slate-100 text-slate-600 border-slate-200',
};

const ROLE_OPTIONS = [
  { value: 'ADMIN', label: 'Administrator', className: 'bg-[#FFF0E7] text-[#C2561E] border-orange-200' },
  { value: 'PRODUCTION_MANAGER', label: 'Production Manager', className: 'bg-blue-50 text-blue-700 border-blue-200' },
  { value: 'QUALITY_MANAGER', label: 'Quality Manager', className: 'bg-purple-50 text-purple-700 border-purple-200' },
  { value: 'STORE_MANAGER', label: 'Store Manager', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  { value: 'OPERATOR', label: 'Operator', className: 'bg-slate-100 text-slate-600 border-slate-200' },
];

const roleInfo = (value) =>
  ROLE_OPTIONS.find((option) => option.value === value) || {
    label: value || 'Unknown',
    className: 'bg-slate-100 text-slate-600 border-slate-200',
  };

// Same table styling used on the Production page:
// equal cell padding, first column left, everything else centered.
const tableClass =
  'ff-table w-full table-fixed [&_td]:!px-5 [&_th]:!px-5 [&_td]:align-middle [&_th]:!text-center [&_td]:!text-center [&_th:first-child]:!text-left [&_td:first-child]:!text-left';

const emptyForm = {
  name: '',
  email: '',
  phone: '',
  role: 'OPERATOR',
  status: 'Active',
  password: '',
};

const formFromUser = (user) => ({
  name: user.name || '',
  email: user.email || '',
  phone: user.phone || '',
  role: user.role || 'OPERATOR',
  status: user.isActive ? 'Active' : 'Inactive',
  password: '',
});

const errorMessage = (error, fallback) =>
  error.response?.data?.message || error.response?.data?.error || fallback;

const initials = (name) =>
  (name || '?')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');

const formatDate = (value) => {
  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? '—' : format(date, 'dd MMM yyyy');
};

// ======================================================
// CREATE / EDIT MODAL
// ======================================================
function UserModal({ open, onClose, onSave, user, isSelf }) {
  const [form, setForm] = useState(user ? formFromUser(user) : emptyForm);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const isEdit = Boolean(user);

  const handleClose = () => {
    if (saving) return;
    onClose();
  };

  const updateField = (event) => {
    const { name, value } = event.target;

    setForm((previous) => ({ ...previous, [name]: value }));
    setError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!form.name.trim()) {
      setError('Full name is required.');
      return;
    }

    if (!isEdit && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setError('Enter a valid email address.');
      return;
    }

    if (form.phone.trim() && !/^[+()\-\s\d]{7,20}$/.test(form.phone.trim())) {
      setError('Enter a valid phone number or leave it empty.');
      return;
    }

    if (!isEdit && !form.password) {
      setError('A starting password is required.');
      return;
    }

    if (form.password && form.password.length < MIN_PASSWORD_LENGTH) {
      setError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`);
      return;
    }

    const payload = {
      name: form.name.trim(),
      phone: form.phone.trim(),
    };

    if (!isEdit) {
      payload.email = form.email.trim().toLowerCase();
      payload.password = form.password;
    } else if (form.password) {
      payload.password = form.password;
    }

    // Your own role and status are locked (the server refuses to change them)
    if (!isSelf) {
      payload.role = form.role;
      payload.isActive = form.status === 'Active';
    }

    setSaving(true);
    setError('');

    try {
      await onSave(payload);
    } catch (saveError) {
      setError(saveError.message || 'Failed to save user. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={isEdit ? 'Edit User' : 'Add New User'}
      subtitle={
        isEdit
          ? 'Update details, change the role, or reset the password.'
          : 'Create a login for a team member.'
      }
      onClose={handleClose}
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {error && <FormError message={error} />}

        {isSelf && (
          <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-800">
            This is your own account. Your role and status are locked so you
            cannot lock yourself out.
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField icon={UserCheck} label="Full Name *" htmlFor="user-name">
            <input
              id="user-name"
              name="name"
              value={form.name}
              onChange={updateField}
              placeholder="e.g. Rajesh Patel"
              className="ff-input w-full"
            />
          </FormField>

          <FormField icon={Mail} label="Email *" htmlFor="user-email">
            <input
              id="user-email"
              name="email"
              type="email"
              value={form.email}
              onChange={updateField}
              placeholder="name@company.com"
              disabled={isEdit}
              className="ff-input w-full disabled:cursor-not-allowed disabled:bg-gray-50"
            />
            {isEdit && (
              <p className="text-[11px] text-[var(--ff-text-muted)]">
                Email cannot be changed here.
              </p>
            )}
          </FormField>

          <FormField icon={Phone} label="Phone" htmlFor="user-phone">
            <input
              id="user-phone"
              name="phone"
              type="tel"
              value={form.phone}
              onChange={updateField}
              placeholder="Optional"
              className="ff-input w-full"
            />
          </FormField>

          <FormField icon={ShieldCheck} label="Role *" htmlFor="user-role">
            <select
              id="user-role"
              name="role"
              value={form.role}
              onChange={updateField}
              disabled={isSelf}
              className="ff-input w-full disabled:cursor-not-allowed disabled:bg-gray-50"
            >
              {ROLE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </FormField>

          <FormField icon={Power} label="Status" htmlFor="user-status">
            <select
              id="user-status"
              name="status"
              value={form.status}
              onChange={updateField}
              disabled={isSelf}
              className="ff-input w-full disabled:cursor-not-allowed disabled:bg-gray-50"
            >
              <option value="Active">Active</option>
              <option value="Inactive">Inactive (cannot log in)</option>
            </select>
          </FormField>

          <FormField
            icon={Lock}
            label={isEdit ? 'Reset Password' : 'Starting Password *'}
            htmlFor="user-password"
          >
            <div className="relative">
              <input
                id="user-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                value={form.password}
                onChange={updateField}
                placeholder={
                  isEdit
                    ? 'Leave blank to keep current'
                    : `At least ${MIN_PASSWORD_LENGTH} characters`
                }
                autoComplete="new-password"
                className="ff-input w-full pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword((previous) => !previous)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-[var(--ff-text-muted)] hover:bg-slate-100"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </FormField>
        </div>

        <ModalFooter>
          <button
            type="button"
            onClick={handleClose}
            className="ff-btn-secondary"
            disabled={saving}
          >
            Cancel
          </button>

          <button type="submit" className="ff-btn-primary" disabled={saving}>
            {saving ? (
              'Saving...'
            ) : (
              <>
                <CheckCircle2 size={15} />
                {isEdit ? 'Save Changes' : 'Create User'}
              </>
            )}
          </button>
        </ModalFooter>
      </form>
    </Modal>
  );
}

// ======================================================
// USERS PAGE (ADMIN ONLY)
// ======================================================
function Users() {
  const { user: currentUser, updateUser } = useAuth();
  const myId = String(currentUser?._id || '');

  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState('');

  const fetchUsers = useCallback(
    () =>
      api
        .get('/users')
        .then((response) => {
          setUsers(response.data.data || []);
          setApiError('');
        })
        .catch((error) => {
          setApiError(
            errorMessage(
              error,
              'Failed to load users. Please check your backend connection.'
            )
          );
        })
        .finally(() => {
          setLoading(false);
        }),
    []
  );

  useEffect(() => {
    const firstLoad = window.setTimeout(fetchUsers, 0);

    return () => window.clearTimeout(firstLoad);
  }, [fetchUsers]);

  const isMe = (user) => String(user._id) === myId;

  const filteredUsers = useMemo(() => {
    const query = search.trim().toLowerCase();

    return users.filter((user) => {
      const matchesSearch =
        !query ||
        [user.name, user.email, user.phone].some((value) =>
          String(value || '').toLowerCase().includes(query)
        );

      const matchesRole = roleFilter === 'All' || user.role === roleFilter;

      const matchesStatus =
        statusFilter === 'All' ||
        (statusFilter === 'Active' ? user.isActive : !user.isActive);

      return matchesSearch && matchesRole && matchesStatus;
    });
  }, [users, search, roleFilter, statusFilter]);

  const activeCount = users.filter((user) => user.isActive).length;
  const adminCount = users.filter((user) => user.role === 'ADMIN' && user.isActive).length;

  const hasFilters =
    Boolean(search) || roleFilter !== 'All' || statusFilter !== 'All';

  const clearFilters = () => {
    setSearch('');
    setRoleFilter('All');
    setStatusFilter('All');
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingUser(null);
  };

  const replaceUser = (updated) => {
    setUsers((previous) => previous.map((user) => (user._id === updated._id ? updated : user)));

    // Keep the Topbar name in sync when you edit yourself
    if (String(updated._id) === myId) {
      updateUser(updated);
    }
  };

  const saveUser = async (payload) => {
    try {
      setApiError('');

      if (editingUser) {
        const response = await api.put(`/users/${editingUser._id}`, payload);

        replaceUser(response.data.data);
      } else {
        const response = await api.post('/users', payload);

        setUsers((previous) => [response.data.data, ...previous]);
      }

      closeModal();
    } catch (error) {
      throw new Error(errorMessage(error, 'Failed to save user. Please try again.'), {
        cause: error,
      });
    }
  };

  const toggleActive = async (user) => {
    const activating = !user.isActive;

    const confirmed = window.confirm(
      activating
        ? `Activate "${user.name}"? They will be able to log in again.`
        : `Deactivate "${user.name}"? They will no longer be able to log in.`
    );

    if (!confirmed) return;

    try {
      setApiError('');
      const response = await api.put(`/users/${user._id}`, { isActive: activating });

      replaceUser(response.data.data);
    } catch (error) {
      window.alert(errorMessage(error, 'Failed to update the user. Please try again.'));
    }
  };

  const deleteUser = async (user) => {
    const confirmed = window.confirm(
      `Delete "${user.name}" permanently? This cannot be undone.`
    );

    if (!confirmed) return;

    try {
      setApiError('');
      await api.delete(`/users/${user._id}`);
      setUsers((previous) => previous.filter((item) => item._id !== user._id));
    } catch (error) {
      const message = errorMessage(error, 'Failed to delete the user. Please try again.');

      window.alert(
        /history/i.test(message)
          ? `${message}\n\nTip: deactivate the user instead. They keep their history but can no longer log in.`
          : message
      );
    }
  };

  return (
    <div className="ff-page space-y-6">
      <PageHeader
        title="Users"
        description="Create logins for your team, assign roles, and deactivate access."
        breadcrumbs={['Administration', 'Users']}
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setEditingUser(null);
                setModalOpen(true);
              }}
              className="ff-btn-primary"
            >
              <Plus size={16} />
              Add user
            </button>
          </div>
        }
      />

      {/* Loading state */}
      {loading && (
        <div className="ff-card flex min-h-64 flex-col items-center justify-center p-8">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#F5763C]/20 border-t-[#F5763C]" />
          <p className="mt-4 text-sm font-semibold text-[var(--ff-text)]">
            Loading users...
          </p>
          <p className="mt-1 text-xs text-[var(--ff-text-muted)]">
            Please wait while we fetch your user records.
          </p>
        </div>
      )}

      {/* Load error state */}
      {!loading && apiError && (
        <div className="ff-card flex min-h-64 flex-col items-center justify-center p-8 text-center">
          <div className="rounded-full bg-red-50 p-4">
            <AlertCircle size={28} className="text-[#DC2626]" />
          </div>
          <h3 className="mt-4 text-base font-semibold text-[var(--ff-text)]">
            Unable to load users
          </h3>
          <p className="mt-2 max-w-md text-sm text-[var(--ff-text-muted)]">
            {apiError}
          </p>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              fetchUsers();
            }}
            className="ff-btn-primary mt-5"
          >
            Try again
          </button>
        </div>
      )}

      {!loading && !apiError && (
        <>
          {/* SUMMARY CARDS */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <SummaryCard
              title="Total Users"
              value={users.length}
              subtitle="All accounts"
              icon={UsersIcon}
            />

            <SummaryCard
              title="Active"
              value={activeCount}
              subtitle="Can log in"
              icon={UserCheck}
              tone="success"
            />

            <SummaryCard
              title="Administrators"
              value={adminCount}
              subtitle="Active admin accounts"
              icon={ShieldCheck}
            />

            <SummaryCard
              title="Inactive"
              value={users.length - activeCount}
              subtitle="Access disabled"
              icon={UserX}
              tone="muted"
            />
          </section>

          {/* USERS TABLE */}
          <section className="ff-card overflow-hidden">
            <div className="flex flex-col justify-between gap-4 border-b border-[var(--ff-border-light)] p-5 xl:flex-row xl:items-center">
              <div className="shrink-0">
                <h2 className="text-base font-bold text-[var(--ff-text)]">
                  Team accounts
                </h2>
                <p className="mt-1 text-sm text-[var(--ff-text-muted)]">
                  {filteredUsers.length}{' '}
                  {filteredUsers.length === 1 ? 'user' : 'users'} found
                </p>
              </div>

              <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-3 xl:max-w-2xl">
                <div className="relative">
                  <Search
                    size={16}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ff-text-muted)]"
                  />
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search by name, email..."
                    aria-label="Search users"
                    className="ff-input pl-9"
                  />
                </div>

                <select
                  value={roleFilter}
                  onChange={(event) => setRoleFilter(event.target.value)}
                  className="ff-input"
                  aria-label="Filter by role"
                >
                  <option value="All">All roles</option>
                  {ROLE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>

                <select
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value)}
                  className="ff-input"
                  aria-label="Filter by status"
                >
                  <option value="All">All statuses</option>
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className={`${tableClass} min-w-[1100px]`}>
                <colgroup>
                  <col style={{ width: '26%' }} />
                  <col style={{ width: '18%' }} />
                  <col style={{ width: '14%' }} />
                  <col style={{ width: '11%' }} />
                  <col style={{ width: '13%' }} />
                  <col style={{ width: '18%' }} />
                </colgroup>

                <thead>
                  <tr>
                    <th>User</th>
                    <th>Role</th>
                    <th>Phone</th>
                    <th>Status</th>
                    <th>Joined</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredUsers.map((user) => {
                    const role = roleInfo(user.role);
                    const self = isMe(user);

                    return (
                      <tr
                        key={user._id}
                        className="transition-colors hover:bg-slate-50/70"
                      >
                        <td>
                          <div className="flex min-w-0 items-center gap-3">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--ff-primary-light)] text-xs font-bold text-[var(--ff-primary-dark)]">
                              {initials(user.name)}
                            </div>
                            <div className="min-w-0">
                              <p className="flex items-center gap-2 font-semibold text-[var(--ff-primary-dark)]">
                                <span className="truncate" title={user.name}>
                                  {user.name}
                                </span>
                                {self && (
                                  <span className="shrink-0 rounded-full border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700">
                                    You
                                  </span>
                                )}
                              </p>
                              <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[var(--ff-text-muted)]">
                                <Mail size={12} className="shrink-0" />
                                <span className="truncate" title={user.email}>
                                  {user.email}
                                </span>
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="whitespace-nowrap">
                          <span
                            className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold ${role.className}`}
                          >
                            {role.label}
                          </span>
                        </td>

                        <td>
                          {user.phone ? (
                            <span className="flex items-center justify-center gap-2 whitespace-nowrap text-sm text-[var(--ff-text)]">
                              <Phone
                                size={13}
                                className="shrink-0 text-[var(--ff-text-muted)]"
                              />
                              {user.phone}
                            </span>
                          ) : (
                            <span className="text-[var(--ff-text-muted)]">—</span>
                          )}
                        </td>

                        <td className="whitespace-nowrap">
                          <StatusPill
                            status={user.isActive ? 'Active' : 'Inactive'}
                          />
                        </td>

                        <td className="whitespace-nowrap text-sm text-[var(--ff-text)]">
                          {formatDate(user.createdAt)}
                        </td>

                        <td>
                          {/* Every icon has its own fixed slot, so Edit sits under Edit,
                              Power under Power, Delete under Delete in every row. */}
                          <div className="flex items-center justify-center gap-1">
                            <span className="flex h-8 w-8 items-center justify-center">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingUser(user);
                                  setModalOpen(true);
                                }}
                                className="rounded-md p-2 text-slate-500 transition hover:bg-emerald-50 hover:text-emerald-700"
                                title="Edit user"
                                aria-label={`Edit ${user.name}`}
                              >
                                <Pencil size={16} />
                              </button>
                            </span>

                            <span className="flex h-8 w-8 items-center justify-center">
                              <button
                                type="button"
                                onClick={() => toggleActive(user)}
                                disabled={self}
                                className="rounded-md p-2 text-slate-500 transition hover:bg-orange-50 hover:text-[var(--ff-primary)] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-slate-500"
                                title={
                                  self
                                    ? 'You cannot deactivate your own account'
                                    : user.isActive
                                      ? 'Deactivate user'
                                      : 'Activate user'
                                }
                                aria-label={`${user.isActive ? 'Deactivate' : 'Activate'} ${user.name}`}
                              >
                                {user.isActive ? <PowerOff size={16} /> : <Power size={16} />}
                              </button>
                            </span>

                            <span className="flex h-8 w-8 items-center justify-center">
                              <button
                                type="button"
                                onClick={() => deleteUser(user)}
                                disabled={self}
                                className="rounded-md p-2 text-red-500 transition hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-red-500"
                                title={self ? 'You cannot delete your own account' : 'Delete user'}
                                aria-label={`Delete ${user.name}`}
                              >
                                <Trash2 size={16} />
                              </button>
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}

                  {filteredUsers.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-14 text-center">
                        <div className="mx-auto flex max-w-sm flex-col items-center">
                          <div className="rounded-full bg-[#FFF0E7] p-4">
                            <UsersIcon
                              size={28}
                              className="text-[var(--ff-primary)]"
                            />
                          </div>

                          <p className="mt-4 text-sm font-semibold text-[var(--ff-text)]">
                            {users.length === 0
                              ? 'No users yet'
                              : 'No matching users found'}
                          </p>

                          <p className="mt-1 text-xs text-[var(--ff-text-muted)]">
                            {users.length === 0
                              ? 'Add your first user to get started.'
                              : 'Try changing your search or filters, or add a user.'}
                          </p>

                          {hasFilters && (
                            <button
                              type="button"
                              onClick={clearFilters}
                              className="mt-4 text-sm font-semibold text-[var(--ff-primary)] hover:underline"
                            >
                              Clear all filters
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col justify-between gap-2 border-t border-[var(--ff-border-light)] px-5 py-3 text-xs text-[var(--ff-text-muted)] sm:flex-row sm:items-center">
              <span>
                Showing {filteredUsers.length} of {users.length} users
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                Deactivate instead of deleting to keep a user&apos;s history
              </span>
            </div>
          </section>
        </>
      )}

      <UserModal
        key={editingUser?._id || 'new-user'}
        open={modalOpen}
        onClose={closeModal}
        onSave={saveUser}
        user={editingUser}
        isSelf={editingUser ? isMe(editingUser) : false}
      />
    </div>
  );
}

/* ===========================================================
   REUSABLE COMPONENTS (same as Production page)
   =========================================================== */

function useEscape(handler) {
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') handler();
    };

    document.addEventListener('keydown', onKeyDown);

    return () => document.removeEventListener('keydown', onKeyDown);
  }, [handler]);
}

function StatusPill({ status }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold ${
        statusStyles[status] || 'border-slate-200 bg-slate-100 text-slate-600'
      }`}
    >
      {status}
    </span>
  );
}

const summaryToneStyles = {
  default: 'bg-[var(--ff-primary-light)] text-[var(--ff-primary-dark)]',
  success: 'bg-emerald-50 text-emerald-700',
  muted: 'bg-slate-100 text-slate-600',
};

function SummaryCard({ title, value, subtitle, icon: Icon, tone = 'default' }) {
  return (
    <div className="ff-card flex items-start justify-between gap-3 p-5">
      <div className="flex min-w-0 flex-col gap-1.5">
        <p className="text-sm font-medium text-[var(--ff-text-muted)]">
          {title}
        </p>

        <p className="truncate text-3xl font-bold leading-none tracking-tight text-[var(--ff-text)]">
          {value}
        </p>

        <p className="mt-1 text-xs text-[var(--ff-text-muted)]">{subtitle}</p>
      </div>

      <div
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
          summaryToneStyles[tone] || summaryToneStyles.default
        }`}
      >
        <Icon size={20} strokeWidth={1.8} />
      </div>
    </div>
  );
}

function FormField({ label, icon: Icon, htmlFor, aside, children }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={htmlFor}
          className="flex items-center gap-1.5 text-sm font-medium text-[var(--ff-text)]"
        >
          {Icon && <Icon size={14} className="text-[var(--ff-primary)]" />}
          {label}
        </label>
        {aside}
      </div>

      {children}
    </div>
  );
}

function FormError({ message }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-lg bg-[#F9EBE5] px-4 py-3 text-sm text-[#A64C23]"
    >
      <AlertCircle size={16} className="mt-0.5 shrink-0" />
      {message}
    </div>
  );
}

// Footer stays visible at the bottom of the scrolling modal body
function ModalFooter({ children }) {
  return (
    <div className="sticky bottom-0 -mx-5 -mb-5 mt-5 flex justify-end gap-3 border-t border-[var(--ff-border-light)] bg-white px-5 py-4">
      {children}
    </div>
  );
}

function Modal({ title, subtitle, onClose, children, size = 'max-w-xl' }) {
  useEscape(onClose);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className={`flex max-h-[90vh] w-full ${size} flex-col overflow-hidden rounded-xl border border-[var(--ff-border)] bg-white shadow-2xl`}
      >
        <div className="flex shrink-0 items-start justify-between border-b border-[var(--ff-border-light)] bg-white px-5 py-4">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-[var(--ff-text)]">{title}</h2>

            {subtitle && (
              <p className="mt-1 break-words text-xs text-[var(--ff-text-muted)]">
                {subtitle}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-lg p-2 text-[var(--ff-text-muted)] transition hover:bg-slate-100"
            aria-label="Close dialog"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
}

export default Users;
