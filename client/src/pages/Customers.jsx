import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Users,
  Plus,
  Search,
  Download,
  Eye,
  Pencil,
  Trash2,
  X,
  Mail,
  Phone,
  MapPin,
  Building2,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Ban,
  UserCheck,
  FileText,
} from 'lucide-react';

import PageHeader from '../components/layout/PageHeader';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

const statusStyles = {
  Active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Inactive: 'bg-slate-100 text-slate-600 border-slate-200',
};

const emptyForm = {
  name: '',
  contactPerson: '',
  email: '',
  phone: '',
  address: '',
  gstNumber: '',
  isActive: true,
};

// Same table styling used on the Production page:
// equal cell padding, first column left, everything else centered.
const tableClass =
  'ff-table w-full table-fixed [&_td]:!px-5 [&_th]:!px-5 [&_td]:align-middle [&_th]:!text-center [&_td]:!text-center [&_th:first-child]:!text-left [&_td:first-child]:!text-left';

const getErrorMessage = (error, fallback) =>
  error.response?.data?.message ||
  error.response?.data?.error ||
  fallback;

/* ===========================================================
   MAIN CUSTOMERS PAGE
   =========================================================== */

function Customers() {
  const { user } = useAuth();

  const canManageCustomers = ['ADMIN', 'PRODUCTION_MANAGER'].includes(
    user?.role
  );

  const canDeleteCustomers = user?.role === 'ADMIN';

  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [detailsCustomer, setDetailsCustomer] = useState(null);

  const [loadError, setLoadError] = useState('');
  const [toast, setToast] = useState(null);

  const closeToast = useCallback(() => setToast(null), []);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
  };

  // =========================================================
  // 1. FETCH CUSTOMERS
  // =========================================================
  const fetchCustomers = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError('');

      const response = await api.get('/customers');

      if (!response.data?.success) {
        throw new Error(
          response.data?.message || 'Failed to fetch customers.'
        );
      }

      setCustomers(response.data.customers || []);
    } catch (error) {
      console.error('Failed to fetch customers:', error);

      setLoadError(
        getErrorMessage(
          error,
          'Failed to load customers. Please check your backend connection.'
        )
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);

  // =========================================================
  // 2. SEARCH, FILTERS & METRICS
  // =========================================================
  const filteredCustomers = useMemo(() => {
    const query = search.trim().toLowerCase();

    return customers.filter((customer) => {
      const matchesSearch =
        !query ||
        [
          customer.name,
          customer.contactPerson,
          customer.email,
          customer.phone,
          customer.address,
          customer.gstNumber,
        ].some((value) =>
          String(value || '').toLowerCase().includes(query)
        );

      const matchesStatus =
        statusFilter === 'All' ||
        (statusFilter === 'Active' && customer.isActive) ||
        (statusFilter === 'Inactive' && !customer.isActive);

      return matchesSearch && matchesStatus;
    });
  }, [customers, search, statusFilter]);

  const activeCount = customers.filter((customer) => customer.isActive).length;

  const inactiveCount = customers.filter(
    (customer) => !customer.isActive
  ).length;

  const locationCount = new Set(
    customers
      .map((customer) => {
        const address = customer.address || '';
        const parts = address.split(',');
        return parts.length > 1
          ? parts[parts.length - 2].trim().toLowerCase()
          : '';
      })
      .filter(Boolean)
  ).size;

  const hasFilters = Boolean(search) || statusFilter !== 'All';

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('All');
  };

  // =========================================================
  // 3. MODAL CONTROLS
  // =========================================================
  const closeModal = () => {
    setModalOpen(false);
    setEditingCustomer(null);
  };

  const openCreateModal = () => {
    setEditingCustomer(null);
    setModalOpen(true);
  };

  const openEditModal = (customer) => {
    setDetailsCustomer(null);
    setEditingCustomer(customer);
    setModalOpen(true);
  };

  // =========================================================
  // 4. CREATE / UPDATE CUSTOMER
  // =========================================================
  const saveCustomer = async (form) => {
    try {
      const payload = {
        ...form,
        name: form.name.trim(),
        contactPerson: form.contactPerson.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim(),
        address: form.address.trim(),
        gstNumber: form.gstNumber.trim().toUpperCase(),
        isActive: Boolean(form.isActive),
      };

      if (editingCustomer) {
        const response = await api.put(
          `/customers/${editingCustomer._id}`,
          payload
        );

        if (!response.data?.success) {
          throw new Error(
            response.data?.message || 'Failed to update customer.'
          );
        }

        const updatedCustomer = response.data.customer;

        setCustomers((previous) =>
          previous.map((customer) =>
            customer._id === editingCustomer._id
              ? updatedCustomer
              : customer
          )
        );

        setDetailsCustomer((previous) =>
          previous?._id === editingCustomer._id ? updatedCustomer : previous
        );

        showToast('Customer updated successfully.');
      } else {
        const response = await api.post('/customers', payload);

        if (!response.data?.success) {
          throw new Error(
            response.data?.message || 'Failed to create customer.'
          );
        }

        setCustomers((previous) => [response.data.customer, ...previous]);

        showToast('Customer created successfully.');
      }

      closeModal();
    } catch (error) {
      console.error('Failed to save customer:', error);

      throw new Error(
        getErrorMessage(
          error,
          'Failed to save customer. Please try again.'
        )
      );
    }
  };

  // =========================================================
  // 5. DELETE CUSTOMER
  // =========================================================
  const deleteCustomer = async (customer) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${customer.name}"?`
    );

    if (!confirmed) return;

    try {
      const response = await api.delete(`/customers/${customer._id}`);

      if (response.data?.success === false) {
        throw new Error(
          response.data?.message || 'Failed to delete customer.'
        );
      }

      setCustomers((previous) =>
        previous.filter((item) => item._id !== customer._id)
      );

      if (detailsCustomer?._id === customer._id) {
        setDetailsCustomer(null);
      }

      showToast('Customer deleted successfully.');
    } catch (error) {
      console.error('Failed to delete customer:', error);

      showToast(
        getErrorMessage(
          error,
          'Failed to delete customer. Please try again.'
        ),
        'error'
      );
    }
  };

  // =========================================================
  // 6. CSV EXPORT
  // =========================================================
  const exportCSV = () => {
    if (filteredCustomers.length === 0) {
      showToast('There are no customers to export.', 'error');
      return;
    }

    const headers = [
      'Company Name',
      'Contact Person',
      'Phone',
      'Email',
      'Address',
      'GST Number',
      'Status',
    ];

    const escapeCSV = (value) =>
      `"${String(value ?? '').replace(/"/g, '""')}"`;

    const rows = filteredCustomers.map((customer) => [
      customer.name,
      customer.contactPerson,
      customer.phone,
      customer.email,
      customer.address,
      customer.gstNumber,
      customer.isActive ? 'Active' : 'Inactive',
    ]);

    const csv = [
      headers.map(escapeCSV).join(','),
      ...rows.map((row) => row.map(escapeCSV).join(',')),
    ].join('\r\n');

    const blob = new Blob(['\uFEFF' + csv], {
      type: 'text/csv;charset=utf-8;',
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = `ForgeFlow_Customers_${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);
  };

  // =========================================================
  // UI
  // =========================================================
  return (
    <div className="ff-page space-y-6">
      <PageHeader
        title="Customers"
        description="Manage customer accounts, contact information, GST details and billing addresses."
        breadcrumbs={['Master Data', 'Customers']}
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={fetchCustomers}
              disabled={loading}
              className="ff-btn-secondary"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              Refresh
            </button>

            <button
              type="button"
              onClick={exportCSV}
              disabled={loading || filteredCustomers.length === 0}
              className="ff-btn-secondary"
            >
              <Download size={14} />
              Export
            </button>

            {canManageCustomers && (
              <button
                type="button"
                onClick={openCreateModal}
                className="ff-btn-primary"
              >
                <Plus size={16} />
                Add customer
              </button>
            )}
          </div>
        }
      />

      {/* Loading state */}
      {loading && (
        <div className="ff-card flex min-h-64 flex-col items-center justify-center p-8">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#F5763C]/20 border-t-[#F5763C]" />
          <p className="mt-4 text-sm font-semibold text-[var(--ff-text)]">
            Loading customers...
          </p>
          <p className="mt-1 text-xs text-[var(--ff-text-muted)]">
            Please wait while we fetch your customer records.
          </p>
        </div>
      )}

      {/* Load error state */}
      {!loading && loadError && (
        <div className="ff-card flex min-h-64 flex-col items-center justify-center p-8 text-center">
          <div className="rounded-full bg-red-50 p-4">
            <AlertCircle size={28} className="text-[#DC2626]" />
          </div>
          <h3 className="mt-4 text-base font-semibold text-[var(--ff-text)]">
            Unable to load customers
          </h3>
          <p className="mt-2 max-w-md text-sm text-[var(--ff-text-muted)]">
            {loadError}
          </p>
          <button
            type="button"
            onClick={fetchCustomers}
            className="ff-btn-primary mt-5"
          >
            Try again
          </button>
        </div>
      )}

      {!loading && !loadError && (
        <>
          {/* Summary KPI Cards */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <SummaryCard
              title="Total Customers"
              value={customers.length}
              subtitle="Registered customer accounts"
              icon={Users}
            />

            <SummaryCard
              title="Active Customers"
              value={activeCount}
              subtitle="Eligible for orders and dispatch"
              icon={CheckCircle2}
            />

            <SummaryCard
              title="Inactive Customers"
              value={inactiveCount}
              subtitle="Currently unavailable accounts"
              icon={Ban}
            />

            <SummaryCard
              title="Customer Locations"
              value={locationCount}
              subtitle="Distinct address locations"
              icon={MapPin}
            />
          </section>

          {/* Customer Directory Table */}
          <section className="ff-card overflow-hidden">
            <div className="flex flex-col justify-between gap-4 border-b border-[var(--ff-border-light)] p-5 lg:flex-row lg:items-center">
              <div className="shrink-0">
                <h2 className="text-base font-bold text-[var(--ff-text)]">
                  Customer directory
                </h2>
                <p className="mt-1 text-sm text-[var(--ff-text-muted)]">
                  {filteredCustomers.length}{' '}
                  {filteredCustomers.length === 1 ? 'customer' : 'customers'}{' '}
                  found
                </p>
              </div>

              <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2 lg:max-w-xl">
                <div className="relative">
                  <Search
                    size={16}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ff-text-muted)]"
                  />

                  <input
                    type="text"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search by name, contact, GST..."
                    className="ff-input pl-9"
                    aria-label="Search customers"
                  />
                </div>

                <select
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value)}
                  className="ff-input"
                  aria-label="Filter customer status"
                >
                  <option value="All">All statuses</option>
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className={`${tableClass} min-w-[1300px]`}>
                <colgroup>
                  <col style={{ width: '20%' }} />
                  <col style={{ width: '13%' }} />
                  <col style={{ width: '18%' }} />
                  <col style={{ width: '15%' }} />
                  <col style={{ width: '12%' }} />
                  <col style={{ width: '10%' }} />
                  <col style={{ width: '12%' }} />
                </colgroup>

                <thead>
                  <tr>
                    <th>Customer</th>
                    <th>Contact Person</th>
                    <th>Contact Details</th>
                    <th>Address</th>
                    <th>GST Number</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredCustomers.map((customer) => (
                    <tr
                      key={customer._id}
                      className="transition-colors hover:bg-slate-50/70"
                    >
                      <td>
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="shrink-0 rounded-lg bg-[var(--ff-primary-light)] p-2">
                            <Building2
                              size={17}
                              className="text-[var(--ff-primary)]"
                            />
                          </div>

                          <div className="min-w-0">
                            <p
                              className="truncate font-semibold text-[var(--ff-primary-dark)]"
                              title={customer.name}
                            >
                              {customer.name}
                            </p>
                            <p className="mt-0.5 text-xs text-[var(--ff-text-muted)]">
                              Customer account
                            </p>
                          </div>
                        </div>
                      </td>

                      <td>
                        <span
                          className="block truncate text-sm text-[var(--ff-text)]"
                          title={customer.contactPerson}
                        >
                          {customer.contactPerson || '—'}
                        </span>
                      </td>

                      <td>
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-center gap-2 text-xs text-[var(--ff-text-secondary)]">
                            <Phone
                              size={13}
                              className="shrink-0 text-[var(--ff-text-muted)]"
                            />
                            <span className="whitespace-nowrap">
                              {customer.phone || '—'}
                            </span>
                          </div>

                          <div className="flex min-w-0 items-center justify-center gap-2 text-xs text-[var(--ff-text-secondary)]">
                            <Mail
                              size={13}
                              className="shrink-0 text-[var(--ff-text-muted)]"
                            />
                            <span className="truncate" title={customer.email}>
                              {customer.email || '—'}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td>
                        <p
                          className="line-clamp-2 text-xs leading-5 text-[var(--ff-text-secondary)]"
                          title={customer.address}
                        >
                          {customer.address || '—'}
                        </p>
                      </td>

                      <td>
                        {customer.gstNumber ? (
                          <span className="inline-block break-all rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-700">
                            {customer.gstNumber}
                          </span>
                        ) : (
                          <span className="text-[var(--ff-text-muted)]">—</span>
                        )}
                      </td>

                      <td className="whitespace-nowrap">
                        <StatusPill
                          status={customer.isActive ? 'Active' : 'Inactive'}
                        />
                      </td>

                      <td>
                        {/* Every icon has its own fixed slot, so View sits under View,
                            Edit under Edit, Delete under Delete in every row
                            (empty slot when an action is not available). */}
                        <div className="flex items-center justify-center translate-x-9 gap-1">
                          <span className="flex h-8 w-8 items-center justify-center">
                            <button
                              type="button"
                              title="View customer details"
                              aria-label={`View ${customer.name}`}
                              onClick={() => setDetailsCustomer(customer)}
                              className="rounded-md p-2 text-slate-500 transition hover:bg-orange-50 hover:text-[var(--ff-primary)]"
                            >
                              <Eye size={16} />
                            </button>
                          </span>

                          <span className="flex h-8 w-8 items-center justify-center">
                            {canManageCustomers && (
                              <button
                                type="button"
                                title="Edit customer"
                                aria-label={`Edit ${customer.name}`}
                                onClick={() => openEditModal(customer)}
                                className="rounded-md p-2 text-slate-500 transition hover:bg-emerald-50 hover:text-emerald-700"
                              >
                                <Pencil size={16} />
                              </button>
                            )}
                          </span>

                          <span className="flex h-8 w-8 items-center justify-center">
                            {canDeleteCustomers && (
                              <button
                                type="button"
                                title="Delete customer"
                                aria-label={`Delete ${customer.name}`}
                                onClick={() => deleteCustomer(customer)}
                                className="rounded-md p-2 text-red-500 transition hover:bg-red-50 hover:text-red-600"
                              >
                                <Trash2 size={16} />
                              </button>
                            )}
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))}

                  {filteredCustomers.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-14 text-center">
                        <div className="mx-auto flex max-w-sm flex-col items-center">
                          <div className="rounded-full bg-[#FFF0E7] p-4">
                            <Users
                              size={28}
                              className="text-[var(--ff-primary)]"
                            />
                          </div>

                          <p className="mt-4 text-sm font-semibold text-[var(--ff-text)]">
                            {customers.length === 0
                              ? 'No customers yet'
                              : 'No matching customers found'}
                          </p>

                          <p className="mt-1 text-xs text-[var(--ff-text-muted)]">
                            {customers.length === 0
                              ? 'Add your first customer to get started.'
                              : 'Try changing your search or filters.'}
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
                Showing {filteredCustomers.length} of {customers.length}{' '}
                customers
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                Live sync with Customer Master database
              </span>
            </div>
          </section>
        </>
      )}

      {/* Create / Edit Modal */}
      <CustomerModal
        key={editingCustomer?._id || 'new-customer'}
        open={modalOpen}
        onClose={closeModal}
        onSave={saveCustomer}
        customer={editingCustomer}
        mode={editingCustomer ? 'edit' : 'create'}
      />

      {/* Details Modal */}
      {detailsCustomer && (
        <CustomerDetails
          customer={detailsCustomer}
          onClose={() => setDetailsCustomer(null)}
          onEdit={openEditModal}
          canManage={canManageCustomers}
        />
      )}

      <Toast toast={toast} onClose={closeToast} />
    </div>
  );
}

/* ===========================================================
   MODAL 1: CREATE / EDIT CUSTOMER
   =========================================================== */

function CustomerModal({ open, onClose, onSave, customer, mode }) {
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;

    setForm(
      customer
        ? {
            name: customer.name || '',
            contactPerson: customer.contactPerson || '',
            email: customer.email || '',
            phone: customer.phone || '',
            address: customer.address || '',
            gstNumber: customer.gstNumber || '',
            isActive: customer.isActive ?? true,
          }
        : { ...emptyForm }
    );

    setError('');
  }, [open, customer]);

  if (!open) return null;

  const handleClose = () => {
    if (saving) return;
    onClose();
  };

  const updateField = (event) => {
    const { name, value, type, checked } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: type === 'checkbox' ? checked : value,
    }));

    setError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!form.name.trim()) {
      setError('Company name is required.');
      return;
    }

    if (form.phone.trim() && !/^[6-9]\d{9}$/.test(form.phone.trim())) {
      setError('Enter a valid 10-digit Indian mobile number.');
      return;
    }

    if (
      form.email.trim() &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())
    ) {
      setError('Enter a valid email address.');
      return;
    }

    if (
      form.gstNumber.trim() &&
      !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(
        form.gstNumber.trim().toUpperCase()
      )
    ) {
      setError('Enter a valid GSTIN format or leave it empty.');
      return;
    }

    setSaving(true);
    setError('');

    try {
      await onSave({
        name: form.name.trim(),
        contactPerson: form.contactPerson.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim(),
        address: form.address.trim(),
        gstNumber: form.gstNumber.trim().toUpperCase(),
        isActive: Boolean(form.isActive),
      });
    } catch (saveError) {
      setError(
        saveError.message || 'Failed to save customer. Please try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      size="max-w-2xl"
      title={mode === 'edit' ? 'Edit Customer' : 'Add New Customer'}
      subtitle="Maintain customer and business information."
      onClose={handleClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <FormError message={error} />}

        <FormField icon={Building2} label="Company / Customer Name *">
          <input
            name="name"
            value={form.name}
            onChange={updateField}
            placeholder="e.g. Apex Auto Components Pvt Ltd"
            className="ff-input w-full"
            required
          />
        </FormField>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField icon={UserCheck} label="Contact Person">
            <input
              name="contactPerson"
              value={form.contactPerson}
              onChange={updateField}
              placeholder="Contact person's name"
              className="ff-input w-full"
            />
          </FormField>

          <FormField icon={Phone} label="Phone Number">
            <input
              name="phone"
              type="tel"
              value={form.phone}
              onChange={updateField}
              placeholder="10-digit mobile number"
              className="ff-input w-full"
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField icon={Mail} label="Email Address">
            <input
              name="email"
              type="email"
              value={form.email}
              onChange={updateField}
              placeholder="contact@customer.com"
              className="ff-input w-full"
            />
          </FormField>

          <FormField icon={FileText} label="GST Number">
            <input
              name="gstNumber"
              value={form.gstNumber}
              onChange={updateField}
              placeholder="24ABCDE1234F1Z5"
              maxLength={15}
              className="ff-input w-full font-mono uppercase"
            />
          </FormField>
        </div>

        <FormField icon={MapPin} label="Billing & Delivery Address">
          <textarea
            name="address"
            rows={3}
            value={form.address}
            onChange={updateField}
            placeholder="Customer business address"
            className="ff-input w-full resize-y"
          />
        </FormField>

        <label className="flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            name="isActive"
            checked={form.isActive}
            onChange={updateField}
            className="h-4 w-4 rounded border-gray-300 text-[var(--ff-primary)] focus:ring-[var(--ff-primary)]"
          />

          <span className="text-sm font-medium text-[var(--ff-text)]">
            Account is active for orders and dispatches
          </span>
        </label>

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
              <>
                <RefreshCw size={15} className="animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <CheckCircle2 size={15} />
                {mode === 'edit' ? 'Save Changes' : 'Create Customer'}
              </>
            )}
          </button>
        </ModalFooter>
      </form>
    </Modal>
  );
}

/* ===========================================================
   MODAL 2: CUSTOMER DETAILS
   =========================================================== */

function CustomerDetails({ customer, onClose, onEdit, canManage }) {
  if (!customer) return null;

  const details = [
    ['Contact Person', customer.contactPerson],
    ['Phone', customer.phone],
    ['Email', customer.email],
    ['GST Number', customer.gstNumber || 'Not provided'],
    ['Address', customer.address || 'Not provided'],
  ];

  return (
    <Modal
      size="max-w-md"
      title="Customer Details"
      subtitle={customer.name}
      onClose={onClose}
    >
      <div className="mb-4 flex items-center gap-3">
        <div className="shrink-0 rounded-xl bg-[var(--ff-primary-light)] p-3">
          <Building2 size={24} className="text-[var(--ff-primary)]" />
        </div>

        <div className="min-w-0">
          <p className="truncate font-semibold text-[var(--ff-text)]">
            {customer.name}
          </p>
          <div className="mt-1.5">
            <StatusPill status={customer.isActive ? 'Active' : 'Inactive'} />
          </div>
        </div>
      </div>

      <div className="space-y-2.5 text-sm">
        {details.map(([label, value]) => (
          <DetailRow
            key={label}
            label={label}
            value={value || 'Not provided'}
          />
        ))}
      </div>

      <ModalFooter>
        <button type="button" onClick={onClose} className="ff-btn-secondary">
          Close
        </button>

        {canManage && (
          <button
            type="button"
            onClick={() => onEdit(customer)}
            className="ff-btn-primary"
          >
            <Pencil size={15} />
            Edit
          </button>
        )}
      </ModalFooter>
    </Modal>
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

function SummaryCard({ title, value, subtitle, icon: Icon }) {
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

      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--ff-primary-light)] text-[var(--ff-primary-dark)]">
        <Icon size={20} strokeWidth={1.8} />
      </div>
    </div>
  );
}

function FormField({ label, icon: Icon, aside, children }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label className="flex items-center gap-1.5 text-sm font-medium text-[var(--ff-text)]">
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

function DetailRow({ label, value }) {
  return (
    <div className="grid grid-cols-1 gap-1 border-b border-[var(--ff-border-light)] pb-2.5 last:border-0 sm:grid-cols-[160px_1fr] sm:gap-3">
      <span className="text-xs text-[var(--ff-text-muted)]">{label}</span>
      <span className="break-words text-sm font-medium text-[var(--ff-text)] sm:text-right">
        {value || '—'}
      </span>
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

function Toast({ toast, onClose }) {
  useEffect(() => {
    if (!toast) return undefined;

    const timer = setTimeout(onClose, 3500);

    return () => clearTimeout(timer);
  }, [toast, onClose]);

  if (!toast) return null;

  const isError = toast.type === 'error';

  return (
    <div
      role="status"
      className={`fixed bottom-6 right-6 z-[60] flex max-w-sm items-start gap-3 rounded-xl border px-4 py-3 shadow-lg ${
        isError
          ? 'border-[#F0D2C5] bg-[#F9EBE5] text-[#A64C23]'
          : 'border-[#CFE5DA] bg-[#EAF4EF] text-[#337A63]'
      }`}
    >
      {isError ? (
        <AlertCircle size={18} className="mt-0.5 shrink-0" />
      ) : (
        <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
      )}

      <p className="text-sm font-medium">{toast.message}</p>

      <button
        type="button"
        onClick={onClose}
        className="ml-1 shrink-0 opacity-70 hover:opacity-100"
        aria-label="Dismiss notification"
      >
        <X size={16} />
      </button>
    </div>
  );
}

export default Customers;
