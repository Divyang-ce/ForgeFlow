import { useCallback, useEffect, useMemo, useState } from 'react';

import {
  Plus,
  Search,
  Truck,
  Pencil,
  Trash2,
  Eye,
  Download,
  X,
  Phone,
  Mail,
  MapPin,
  Building2,
  Users,
  AlertCircle,
  CheckCircle2,
  Tag,
  UserCheck,
  FileText,
  Package,
} from 'lucide-react';

import PageHeader from '../components/layout/PageHeader';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

const statusStyles = {
  Active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Inactive: 'bg-slate-100 text-slate-600 border-slate-200',
};

// Same table styling used on the Production page:
// equal cell padding, first column left, everything else centered.
const tableClass =
  'ff-table w-full table-fixed [&_td]:!px-5 [&_th]:!px-5 [&_td]:align-middle [&_th]:!text-center [&_td]:!text-center [&_th:first-child]:!text-left [&_td:first-child]:!text-left';

/* ---------- Data helpers ---------- */

const emptyForm = {
  name: '',
  code: '',
  contactPerson: '',
  phone: '',
  email: '',
  gstNumber: '',
  city: '',
  state: 'Gujarat',
  materials: '',
  paymentTerms: '30 Days',
  status: 'Active',
  address: '',
};

// Backend -> frontend format
const mapSupplier = (supplier) => ({
  ...supplier,
  id: supplier._id,
  materials: Array.isArray(supplier.materials)
    ? supplier.materials.join(', ')
    : supplier.materials || '',
  status: supplier.isActive === false ? 'Inactive' : 'Active',
});

const getErrorMessage = (err, fallback) =>
  err.response?.data?.message || err.response?.data?.error || fallback;

/* ===========================================================
   MODAL 1: CREATE / EDIT SUPPLIER
   =========================================================== */

function SupplierModal({ open, onClose, onSave, supplier, mode }) {
  const [form, setForm] = useState(supplier || emptyForm);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const handleClose = () => {
    if (saving) return;
    onClose();
  };

  const updateField = (event) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    setError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (
      !form.name.trim() ||
      !form.code.trim() ||
      !form.contactPerson.trim() ||
      !form.phone.trim() ||
      !form.email.trim() ||
      !form.city.trim() ||
      !form.materials.trim()
    ) {
      setError('Please fill in all required fields.');
      return;
    }

    // Indian mobile number validation
    if (!/^[6-9]\d{9}$/.test(form.phone.trim())) {
      setError('Enter a valid 10-digit Indian mobile number.');
      return;
    }

    // Email validation
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setError('Enter a valid email address.');
      return;
    }

    // GSTIN validation
    if (
      form.gstNumber.trim() &&
      !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(
        form.gstNumber.trim().toUpperCase()
      )
    ) {
      setError('Enter a valid GSTIN format or leave the field empty.');
      return;
    }

    setSaving(true);
    setError('');

    try {
      await onSave({
        ...form,
        name: form.name.trim(),
        code: form.code.trim().toUpperCase(),
        contactPerson: form.contactPerson.trim(),
        phone: form.phone.trim(),
        email: form.email.trim().toLowerCase(),
        gstNumber: form.gstNumber.trim().toUpperCase(),
        city: form.city.trim(),
        state: form.state.trim(),
        materials: form.materials.trim(),
        address: form.address.trim(),
      });
    } catch (saveError) {
      setError(
        saveError.message || 'Failed to save supplier. Please try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      size="max-w-2xl"
      title={mode === 'edit' ? 'Edit Supplier' : 'Add New Supplier'}
      subtitle="Maintain supplier and contact information."
      onClose={handleClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <FormError message={error} />}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField icon={Building2} label="Supplier Name *">
            <input
              name="name"
              value={form.name}
              onChange={updateField}
              placeholder="Company name"
              className="ff-input w-full"
              required
            />
          </FormField>

          <FormField icon={Tag} label="Supplier Code *">
            <input
              name="code"
              value={form.code}
              onChange={updateField}
              placeholder="SUP-005"
              className="ff-input w-full font-mono"
              required
            />
          </FormField>

          <FormField icon={UserCheck} label="Contact Person *">
            <input
              name="contactPerson"
              value={form.contactPerson}
              onChange={updateField}
              placeholder="Contact person's name"
              className="ff-input w-full"
              required
            />
          </FormField>

          <FormField icon={Phone} label="Phone Number *">
            <input
              name="phone"
              type="tel"
              value={form.phone}
              onChange={updateField}
              placeholder="10-digit mobile number"
              className="ff-input w-full"
              required
            />
          </FormField>

          <FormField icon={Mail} label="Email *">
            <input
              name="email"
              type="email"
              value={form.email}
              onChange={updateField}
              placeholder="supplier@example.com"
              className="ff-input w-full"
              required
            />
          </FormField>

          <FormField icon={FileText} label="GST Number">
            <input
              name="gstNumber"
              value={form.gstNumber}
              onChange={updateField}
              placeholder="GSTIN (optional)"
              className="ff-input w-full font-mono"
              maxLength={15}
            />
          </FormField>

          <FormField icon={MapPin} label="City *">
            <input
              name="city"
              value={form.city}
              onChange={updateField}
              placeholder="e.g. Rajkot"
              className="ff-input w-full"
              required
            />
          </FormField>

          <FormField label="State">
            <input
              name="state"
              value={form.state}
              onChange={updateField}
              className="ff-input w-full"
            />
          </FormField>

          <FormField label="Payment Terms">
            <select
              name="paymentTerms"
              value={form.paymentTerms}
              onChange={updateField}
              className="ff-input w-full"
            >
              <option value="Immediate">Immediate</option>
              <option value="15 Days">15 Days</option>
              <option value="30 Days">30 Days</option>
              <option value="45 Days">45 Days</option>
              <option value="60 Days">60 Days</option>
            </select>
          </FormField>

          <FormField label="Status">
            <select
              name="status"
              value={form.status}
              onChange={updateField}
              className="ff-input w-full"
            >
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </FormField>
        </div>

        <FormField icon={Package} label="Supplied Materials *">
          <input
            name="materials"
            value={form.materials}
            onChange={updateField}
            placeholder="EN8 Steel, EN9 Steel, MS Billets"
            className="ff-input w-full"
            required
          />
        </FormField>

        <FormField label="Address">
          <textarea
            name="address"
            value={form.address}
            onChange={updateField}
            rows={2}
            placeholder="Supplier's business address"
            className="ff-input w-full resize-y"
          />
        </FormField>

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
                {mode === 'edit' ? 'Save Changes' : 'Create Supplier'}
              </>
            )}
          </button>
        </ModalFooter>
      </form>
    </Modal>
  );
}

/* ===========================================================
   MODAL 2: SUPPLIER DETAILS
   =========================================================== */

function SupplierDetails({ supplier, onClose, onEdit, canEdit }) {
  if (!supplier) return null;

  const details = [
    ['Supplier Code', supplier.code],
    ['Contact Person', supplier.contactPerson],
    ['Phone', supplier.phone],
    ['Email', supplier.email],
    ['GST Number', supplier.gstNumber || 'Not provided'],
    ['City', supplier.city],
    ['State', supplier.state],
    ['Payment Terms', supplier.paymentTerms],
    ['Materials Supplied', supplier.materials],
    ['Address', supplier.address || 'Not provided'],
  ];

  return (
    <Modal
      size="max-w-md"
      title="Supplier Details"
      subtitle={`${supplier.city}, ${supplier.state}`}
      onClose={onClose}
    >
      <div className="mb-4 flex items-center gap-3">
        <div className="shrink-0 rounded-xl bg-[var(--ff-primary-light)] p-3">
          <Building2 size={24} className="text-[var(--ff-primary)]" />
        </div>

        <div className="min-w-0">
          <p className="break-words font-semibold text-[var(--ff-text)]">
            {supplier.name}
          </p>
          <div className="mt-1.5">
            <StatusPill status={supplier.status} />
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

        {canEdit && (
          <button
            type="button"
            onClick={() => onEdit(supplier)}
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
   MAIN SUPPLIERS PAGE
   =========================================================== */

function Suppliers() {
  const { user } = useAuth();

  // Role-based permissions
  const canManageSuppliers = ['ADMIN', 'PRODUCTION_MANAGER'].includes(
    user?.role
  );

  const canDeleteSuppliers = user?.role === 'ADMIN';

  const [suppliers, setSuppliers] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState(null);
  const [detailsSupplier, setDetailsSupplier] = useState(null);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [toast, setToast] = useState(null);

  const closeToast = useCallback(() => {
    setToast(null);
  }, []);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
  };

  // =========================================================
  // 1. FETCH SUPPLIERS
  // =========================================================
  const fetchSuppliers = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError('');

      const response = await api.get('/suppliers');

      const supplierData = response.data.suppliers || [];

      setSuppliers(supplierData.map(mapSupplier));
    } catch (error) {
      console.error('Failed to fetch suppliers:', error);

      setLoadError(
        getErrorMessage(
          error,
          'Failed to load suppliers. Please check your backend connection.'
        )
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSuppliers();
  }, [fetchSuppliers]);

  // =========================================================
  // 2. SEARCH, FILTERS & METRICS
  // =========================================================
  const filteredSuppliers = useMemo(() => {
    const query = search.trim().toLowerCase();

    return suppliers.filter((supplier) => {
      const matchesSearch =
        !query ||
        [
          supplier.name,
          supplier.code,
          supplier.contactPerson,
          supplier.phone,
          supplier.email,
          supplier.city,
          supplier.materials,
        ].some((value) => String(value || '').toLowerCase().includes(query));

      const matchesStatus =
        statusFilter === 'All' || supplier.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [suppliers, search, statusFilter]);

  const activeCount = suppliers.filter(
    (supplier) => supplier.status === 'Active'
  ).length;

  const inactiveCount = suppliers.filter(
    (supplier) => supplier.status === 'Inactive'
  ).length;

  const cityCount = new Set(
    suppliers
      .map((supplier) => (supplier.city || '').trim().toLowerCase())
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
    setEditingSupplier(null);
  };

  const openCreateModal = () => {
    setEditingSupplier(null);
    setModalOpen(true);
  };

  const openEditModal = (supplier) => {
    if (!canManageSuppliers) return;

    setDetailsSupplier(null);
    setEditingSupplier(supplier);
    setModalOpen(true);
  };

  // =========================================================
  // 4. CREATE / UPDATE SUPPLIER
  // =========================================================
  const saveSupplier = async (form) => {
    if (!canManageSuppliers) {
      throw new Error('You do not have permission to manage suppliers.');
    }

    try {
      const payload = {
        name: form.name.trim(),
        code: form.code.trim().toUpperCase(),
        contactPerson: form.contactPerson.trim(),
        phone: form.phone.trim(),
        email: form.email.trim().toLowerCase(),
        gstNumber: form.gstNumber.trim().toUpperCase(),
        city: form.city.trim(),
        state: form.state.trim(),

        materials: form.materials
          .split(',')
          .map((material) => material.trim())
          .filter(Boolean),

        paymentTerms: form.paymentTerms,
        status: form.status,
        address: form.address.trim(),
      };

      if (editingSupplier) {
        const response = await api.put(
          `/suppliers/${editingSupplier._id}`,
          payload
        );

        const updated = mapSupplier(response.data.supplier);

        setSuppliers((previous) =>
          previous.map((supplier) =>
            supplier._id === updated._id ? updated : supplier
          )
        );

        setDetailsSupplier((previous) =>
          previous?._id === updated._id ? updated : previous
        );
      } else {
        const response = await api.post('/suppliers', payload);

        const created = mapSupplier(response.data.supplier);

        setSuppliers((previous) => [created, ...previous]);
      }

      showToast(
        editingSupplier
          ? 'Supplier updated successfully.'
          : 'Supplier created successfully.'
      );

      closeModal();
    } catch (error) {
      console.error('Failed to save supplier:', error);

      throw new Error(
        getErrorMessage(error, 'Failed to save supplier. Please try again.')
      );
    }
  };

  // =========================================================
  // 5. DELETE SUPPLIER
  // =========================================================
  const deleteSupplier = async (supplier) => {
    if (!canDeleteSuppliers) {
      showToast('You do not have permission to delete suppliers.', 'error');
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to delete "${supplier.name}"?`
    );

    if (!confirmed) return;

    try {
      await api.delete(`/suppliers/${supplier._id}`);

      setSuppliers((previous) =>
        previous.filter((item) => item._id !== supplier._id)
      );

      if (detailsSupplier?._id === supplier._id) {
        setDetailsSupplier(null);
      }

      showToast('Supplier deleted successfully.');
    } catch (error) {
      console.error('Failed to delete supplier:', error);

      showToast(
        getErrorMessage(error, 'Failed to delete supplier. Please try again.'),
        'error'
      );
    }
  };

  // =========================================================
  // 6. CSV EXPORT
  // =========================================================
  const exportCSV = () => {
    if (filteredSuppliers.length === 0) {
      showToast('There are no suppliers to export.', 'error');
      return;
    }

    const headers = [
      'Supplier ID',
      'Supplier Name',
      'Supplier Code',
      'Contact Person',
      'Phone',
      'Email',
      'GST Number',
      'City',
      'State',
      'Materials',
      'Payment Terms',
      'Status',
    ];

    const escapeCSV = (value) =>
      `"${String(value ?? '').replace(/"/g, '""')}"`;

    const rows = filteredSuppliers.map((supplier) => [
      supplier.id,
      supplier.name,
      supplier.code,
      supplier.contactPerson,
      supplier.phone,
      supplier.email,
      supplier.gstNumber,
      supplier.city,
      supplier.state,
      supplier.materials,
      supplier.paymentTerms,
      supplier.status,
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
    link.download = 'forgeflow-suppliers.csv';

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
        title="Suppliers"
        description="Manage raw material suppliers, contact information and payment terms."
        breadcrumbs={['Master Data', 'Suppliers']}
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={exportCSV}
              className="ff-btn-secondary"
              disabled={loading || filteredSuppliers.length === 0}
            >
              <Download size={14} />
              Export
            </button>

            {canManageSuppliers && (
              <button
                type="button"
                onClick={openCreateModal}
                className="ff-btn-primary"
              >
                <Plus size={16} />
                Add supplier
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
            Loading suppliers...
          </p>
          <p className="mt-1 text-xs text-[var(--ff-text-muted)]">
            Please wait while we fetch your supplier records.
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
            Unable to load suppliers
          </h3>
          <p className="mt-2 max-w-md text-sm text-[var(--ff-text-muted)]">
            {loadError}
          </p>
          <button
            type="button"
            onClick={fetchSuppliers}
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
              title="Total Suppliers"
              value={suppliers.length}
              subtitle="Registered suppliers"
              icon={Users}
            />

            <SummaryCard
              title="Active Suppliers"
              value={activeCount}
              subtitle="Available suppliers"
              icon={Truck}
              tone="success"
            />

            <SummaryCard
              title="Supplier Locations"
              value={cityCount}
              subtitle="Distinct cities"
              icon={MapPin}
            />

            <SummaryCard
              title="Inactive Suppliers"
              value={inactiveCount}
              subtitle="Currently unavailable suppliers"
              icon={Users}
              tone="muted"
            />
          </section>

          {/* Suppliers Table */}
          <section className="ff-card overflow-hidden">
            <div className="flex flex-col justify-between gap-4 border-b border-[var(--ff-border-light)] p-5 lg:flex-row lg:items-center">
              <div className="shrink-0">
                <h2 className="text-base font-bold text-[var(--ff-text)]">
                  Supplier directory
                </h2>
                <p className="mt-1 text-sm text-[var(--ff-text-muted)]">
                  {filteredSuppliers.length}{' '}
                  {filteredSuppliers.length === 1 ? 'supplier' : 'suppliers'}{' '}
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
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search by name, code, city..."
                    className="ff-input pl-9"
                    aria-label="Search suppliers"
                  />
                </div>

                <select
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value)}
                  className="ff-input"
                  aria-label="Filter supplier status"
                >
                  <option value="All">All statuses</option>
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className={`${tableClass} min-w-[1350px]`}>
                <colgroup>
                  <col style={{ width: '17%' }} />
                  <col style={{ width: '11%' }} />
                  <col style={{ width: '16%' }} />
                  <col style={{ width: '12%' }} />
                  <col style={{ width: '14%' }} />
                  <col style={{ width: '9%' }} />
                  <col style={{ width: '10%' }} />
                  <col style={{ width: '11%' }} />
                </colgroup>

                <thead>
                  <tr>
                    <th>Supplier</th>
                    <th>Contact Person</th>
                    <th>Contact Details</th>
                    <th>Location</th>
                    <th>Materials Supplied</th>
                    <th>Payment Terms</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredSuppliers.map((supplier) => (
                    <tr
                      key={supplier._id}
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
                              title={supplier.name}
                            >
                              {supplier.name}
                            </p>

                            <div className="mt-1">
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-700">
                                {supplier.code}
                              </span>
                            </div>
                          </div>
                        </div>
                      </td>

                      <td>
                        <span
                          className="block truncate text-sm text-[var(--ff-text)]"
                          title={supplier.contactPerson}
                        >
                          {supplier.contactPerson || '—'}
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
                              {supplier.phone || '—'}
                            </span>
                          </div>

                          <div className="flex min-w-0 items-center justify-center gap-2 text-xs text-[var(--ff-text-secondary)]">
                            <Mail
                              size={13}
                              className="shrink-0 text-[var(--ff-text-muted)]"
                            />
                            <span className="truncate" title={supplier.email}>
                              {supplier.email || '—'}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td>
                        <div className="flex items-center justify-center gap-2 text-sm text-[var(--ff-text-secondary)]">
                          <MapPin
                            size={14}
                            className="shrink-0 text-[var(--ff-text-muted)]"
                          />
                          <span className="break-words">
                            {supplier.city || '—'}
                            {supplier.state ? `, ${supplier.state}` : ''}
                          </span>
                        </div>
                      </td>

                      <td>
                        <p
                          className="line-clamp-2 text-xs leading-5 text-[var(--ff-text-secondary)]"
                          title={supplier.materials}
                        >
                          {supplier.materials || '—'}
                        </p>
                      </td>

                      <td className="whitespace-nowrap text-sm text-[var(--ff-text)]">
                        {supplier.paymentTerms || '—'}
                      </td>

                      <td className="whitespace-nowrap">
                        <StatusPill status={supplier.status} />
                      </td>

                      <td>
                        {/* Every icon has its own fixed slot, so View sits under View,
                            Edit under Edit, Delete under Delete in every row
                            (empty slot when an action is not available). */}
                        <div className="flex items-center justify-center gap-1">
                          <span className="flex h-8 w-8 items-center justify-center">
                            <button
                              type="button"
                              onClick={() => setDetailsSupplier(supplier)}
                              className="rounded-md p-2 text-slate-500 transition hover:bg-orange-50 hover:text-[var(--ff-primary)]"
                              title="View details"
                              aria-label={`View ${supplier.name}`}
                            >
                              <Eye size={16} />
                            </button>
                          </span>

                          <span className="flex h-8 w-8 items-center justify-center">
                            {canManageSuppliers && (
                              <button
                                type="button"
                                onClick={() => openEditModal(supplier)}
                                className="rounded-md p-2 text-slate-500 transition hover:bg-emerald-50 hover:text-emerald-700"
                                title="Edit supplier"
                                aria-label={`Edit ${supplier.name}`}
                              >
                                <Pencil size={16} />
                              </button>
                            )}
                          </span>

                          <span className="flex h-8 w-8 items-center justify-center">
                            {canDeleteSuppliers && (
                              <button
                                type="button"
                                onClick={() => deleteSupplier(supplier)}
                                className="rounded-md p-2 text-red-500 transition hover:bg-red-50 hover:text-red-600"
                                title="Delete supplier"
                                aria-label={`Delete ${supplier.name}`}
                              >
                                <Trash2 size={16} />
                              </button>
                            )}
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))}

                  {filteredSuppliers.length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-14 text-center">
                        <div className="mx-auto flex max-w-sm flex-col items-center">
                          <div className="rounded-full bg-[#FFF0E7] p-4">
                            <Users
                              size={28}
                              className="text-[var(--ff-primary)]"
                            />
                          </div>

                          <p className="mt-4 text-sm font-semibold text-[var(--ff-text)]">
                            {suppliers.length === 0
                              ? 'No suppliers yet'
                              : 'No matching suppliers found'}
                          </p>

                          <p className="mt-1 text-xs text-[var(--ff-text-muted)]">
                            {suppliers.length === 0
                              ? 'Add your first supplier to get started.'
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
                Showing {filteredSuppliers.length} of {suppliers.length}{' '}
                suppliers
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                Live sync with Supplier Master database
              </span>
            </div>
          </section>
        </>
      )}

      {/* Create / Edit Modal */}
      <SupplierModal
        key={editingSupplier?._id || 'new-supplier'}
        open={modalOpen}
        onClose={closeModal}
        onSave={saveSupplier}
        supplier={editingSupplier}
        mode={editingSupplier ? 'edit' : 'create'}
      />

      {/* Details Modal */}
      {detailsSupplier && (
        <SupplierDetails
          supplier={detailsSupplier}
          onClose={() => setDetailsSupplier(null)}
          onEdit={openEditModal}
          canEdit={canManageSuppliers}
        />
      )}

      <Toast toast={toast} onClose={closeToast} />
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

function FormField({ label, icon: Icon, aside, className = '', children }) {
  return (
    <div className={`space-y-1.5 ${className}`}>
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

export default Suppliers;
