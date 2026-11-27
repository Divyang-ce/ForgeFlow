import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Cog,
  Pencil,
  Trash2,
  X,
  Power,
  Wrench,
  TriangleAlert,
  MapPin,
  AlertCircle,
  CheckCircle2,
  Tag,
  Gauge,
} from 'lucide-react';

import PageHeader from '../components/layout/PageHeader';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

// Same values the backend accepts
const STATUS_OPTIONS = [
  {
    value: 'ACTIVE',
    label: 'Active',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  {
    value: 'MAINTENANCE',
    label: 'Maintenance',
    className: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  {
    value: 'BREAKDOWN',
    label: 'Breakdown',
    className: 'bg-red-50 text-red-700 border-red-200',
  },
  {
    value: 'INACTIVE',
    label: 'Inactive',
    className: 'bg-slate-100 text-slate-600 border-slate-200',
  },
];

const statusInfo = (value) =>
  STATUS_OPTIONS.find((option) => option.value === value) || STATUS_OPTIONS[3];

const MACHINE_TYPE_SUGGESTIONS = [
  'Hydraulic Press',
  'Forging Hammer',
  'Screw Press',
  'Mechanical Press',
  'Induction Furnace',
  'Trimming Press',
  'Heat Treatment Furnace',
];

const emptyForm = {
  machineName: '',
  machineCode: '',
  machineType: '',
  capacity: '',
  location: 'Plant 1',
  status: 'ACTIVE',
};

// Same table styling used on the Production page:
// equal cell padding, first column left, everything else centered.
const tableClass =
  'ff-table w-full table-fixed [&_td]:!px-5 [&_th]:!px-5 [&_td]:align-middle [&_th]:!text-center [&_td]:!text-center [&_th:first-child]:!text-left [&_td:first-child]:!text-left';

const formFromMachine = (machine) => ({
  machineName: machine.machineName || '',
  machineCode: machine.machineCode || '',
  machineType: machine.machineType || '',
  capacity: machine.capacity || '',
  location: machine.location || '',
  status: machine.status || 'ACTIVE',
});

// Read the most useful message out of an API error
const errorMessage = (error, fallback) =>
  error.response?.data?.message || error.response?.data?.error || fallback;

// ======================================================
// CREATE / EDIT MODAL
// ======================================================
function MachineModal({ open, onClose, onSave, machine }) {
  const [form, setForm] = useState(machine ? formFromMachine(machine) : emptyForm);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const isEdit = Boolean(machine);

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

    if (
      !form.machineName.trim() ||
      !form.machineCode.trim() ||
      !form.machineType.trim()
    ) {
      setError('Machine name, code and type are required.');
      return;
    }

    setSaving(true);
    setError('');

    try {
      await onSave({
        machineName: form.machineName.trim(),
        machineCode: form.machineCode.trim().toUpperCase(),
        machineType: form.machineType.trim(),
        capacity: form.capacity.trim(),
        location: form.location.trim(),
        status: form.status,
      });
    } catch (saveError) {
      setError(saveError.message || 'Failed to save machine. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={isEdit ? 'Edit Machine' : 'Add New Machine'}
      subtitle="Machines created here appear in the Production batch form."
      onClose={handleClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <FormError message={error} />}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField icon={Cog} label="Machine Name *" htmlFor="machineName">
            <input
              id="machineName"
              name="machineName"
              value={form.machineName}
              onChange={updateField}
              placeholder="e.g. 1600T Hydraulic Press"
              maxLength={100}
              className="ff-input w-full"
            />
          </FormField>

          <FormField icon={Tag} label="Machine Code *" htmlFor="machineCode">
            <input
              id="machineCode"
              name="machineCode"
              value={form.machineCode}
              onChange={updateField}
              placeholder="e.g. FP-01"
              className="ff-input w-full font-mono uppercase"
            />
          </FormField>

          <FormField icon={Wrench} label="Machine Type *" htmlFor="machineType">
            <input
              id="machineType"
              name="machineType"
              value={form.machineType}
              onChange={updateField}
              list="machine-type-options"
              placeholder="e.g. Hydraulic Press"
              className="ff-input w-full"
            />
            <datalist id="machine-type-options">
              {MACHINE_TYPE_SUGGESTIONS.map((type) => (
                <option key={type} value={type} />
              ))}
            </datalist>
          </FormField>

          <FormField icon={Gauge} label="Capacity" htmlFor="capacity">
            <input
              id="capacity"
              name="capacity"
              value={form.capacity}
              onChange={updateField}
              placeholder="e.g. 1600 Ton"
              className="ff-input w-full"
            />
          </FormField>

          <FormField icon={MapPin} label="Location" htmlFor="location">
            <input
              id="location"
              name="location"
              value={form.location}
              onChange={updateField}
              placeholder="e.g. Plant 1"
              className="ff-input w-full"
            />
          </FormField>

          <FormField icon={Power} label="Status" htmlFor="status">
            <select
              id="status"
              name="status"
              value={form.status}
              onChange={updateField}
              className="ff-input w-full"
            >
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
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
                {isEdit ? 'Save Changes' : 'Create Machine'}
              </>
            )}
          </button>
        </ModalFooter>
      </form>
    </Modal>
  );
}

// ======================================================
// MACHINES PAGE
// ======================================================
function Machines() {
  const { user } = useAuth();

  // Matches the backend: ADMIN and PRODUCTION_MANAGER can add/edit, only ADMIN can delete
  const canManage = ['ADMIN', 'PRODUCTION_MANAGER'].includes(user?.role);
  const canDelete = user?.role === 'ADMIN';

  const [machines, setMachines] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingMachine, setEditingMachine] = useState(null);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState('');

  // State is only updated inside promise callbacks
  const fetchMachines = useCallback(
    () =>
      api
        .get('/machines')
        .then((response) => {
          setMachines(response.data.machines || []);
          setApiError('');
        })
        .catch((error) => {
          setApiError(
            errorMessage(
              error,
              'Failed to load machines. Please check your backend connection.'
            )
          );
        })
        .finally(() => {
          setLoading(false);
        }),
    []
  );

  useEffect(() => {
    const firstLoad = window.setTimeout(fetchMachines, 0);

    return () => window.clearTimeout(firstLoad);
  }, [fetchMachines]);

  const filteredMachines = useMemo(() => {
    const query = search.trim().toLowerCase();

    return machines.filter((machine) => {
      const matchesSearch =
        !query ||
        [
          machine.machineName,
          machine.machineCode,
          machine.machineType,
          machine.location,
          machine.capacity,
        ].some((value) => String(value || '').toLowerCase().includes(query));

      const matchesStatus =
        statusFilter === 'All' || machine.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [machines, search, statusFilter]);

  const countByStatus = (status) =>
    machines.filter((machine) => machine.status === status).length;

  const hasFilters = Boolean(search) || statusFilter !== 'All';

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('All');
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingMachine(null);
  };

  const saveMachine = async (payload) => {
    try {
      setApiError('');

      if (editingMachine) {
        const response = await api.put(
          `/machines/${editingMachine._id}`,
          payload
        );
        const updated = response.data.machine;

        setMachines((previous) =>
          previous.map((machine) =>
            machine._id === updated._id ? updated : machine
          )
        );
      } else {
        const response = await api.post('/machines', payload);

        setMachines((previous) => [response.data.machine, ...previous]);
      }

      closeModal();
    } catch (error) {
      throw new Error(
        errorMessage(error, 'Failed to save machine. Please try again.'),
        {
          cause: error,
        }
      );
    }
  };

  const deleteMachine = async (machine) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${machine.machineName}" (${machine.machineCode})?`
    );

    if (!confirmed) return;

    try {
      setApiError('');
      await api.delete(`/machines/${machine._id}`);
      setMachines((previous) =>
        previous.filter((item) => item._id !== machine._id)
      );
    } catch (error) {
      const message = errorMessage(
        error,
        'Failed to delete machine. Please try again.'
      );

      window.alert(
        /history/i.test(message)
          ? `${message}\n\nTip: edit the machine and set its status to Inactive instead.`
          : message
      );
    }
  };

  const colWidths = canManage
    ? ['26%', '16%', '12%', '16%', '14%', '16%']
    : ['28%', '20%', '14%', '20%', '18%'];

  return (
    <div className="ff-page space-y-6">
      <PageHeader
        title="Machines"
        description="Manage forging presses, hammers and furnaces used in production."
        breadcrumbs={['Master Data', 'Machines']}
        actions={
          canManage ? (
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setEditingMachine(null);
                  setModalOpen(true);
                }}
                className="ff-btn-primary"
              >
                <Plus size={16} />
                Add machine
              </button>
            </div>
          ) : null
        }
      />

      {/* Loading state */}
      {loading && (
        <div className="ff-card flex min-h-64 flex-col items-center justify-center p-8">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#F5763C]/20 border-t-[#F5763C]" />
          <p className="mt-4 text-sm font-semibold text-[var(--ff-text)]">
            Loading machines...
          </p>
          <p className="mt-1 text-xs text-[var(--ff-text-muted)]">
            Please wait while we fetch your machine records.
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
            Unable to load machines
          </h3>
          <p className="mt-2 max-w-md text-sm text-[var(--ff-text-muted)]">
            {apiError}
          </p>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              fetchMachines();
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
              title="Total Machines"
              value={machines.length}
              subtitle="In the machine fleet"
              icon={Cog}
            />

            <SummaryCard
              title="Active"
              value={countByStatus('ACTIVE')}
              subtitle="Ready for production"
              icon={Power}
              tone="success"
            />

            <SummaryCard
              title="Maintenance"
              value={countByStatus('MAINTENANCE')}
              subtitle="Temporarily unavailable"
              icon={Wrench}
              tone="warning"
            />

            <SummaryCard
              title="Breakdown"
              value={countByStatus('BREAKDOWN')}
              subtitle="Needs repair"
              icon={TriangleAlert}
              tone="danger"
            />
          </section>

          {/* MACHINES TABLE */}
          <section className="ff-card overflow-hidden">
            <div className="flex flex-col justify-between gap-4 border-b border-[var(--ff-border-light)] p-5 lg:flex-row lg:items-center">
              <div className="shrink-0">
                <h2 className="text-base font-bold text-[var(--ff-text)]">
                  Machine fleet
                </h2>
                <p className="mt-1 text-sm text-[var(--ff-text-muted)]">
                  {filteredMachines.length}{' '}
                  {filteredMachines.length === 1 ? 'machine' : 'machines'} found
                  {!canManage && ' · View only'}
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
                    placeholder="Search by name, code, type..."
                    aria-label="Search machines"
                    className="ff-input pl-9"
                  />
                </div>

                <select
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value)}
                  className="ff-input"
                  aria-label="Filter machine status"
                >
                  <option value="All">All statuses</option>
                  {STATUS_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className={`${tableClass} min-w-[1000px]`}>
                <colgroup>
                  {colWidths.map((width, index) => (
                    <col key={index} style={{ width }} />
                  ))}
                </colgroup>

                <thead>
                  <tr>
                    <th>Machine</th>
                    <th>Type</th>
                    <th>Capacity</th>
                    <th>Location</th>
                    <th>Status</th>
                    {canManage && <th>Actions</th>}
                  </tr>
                </thead>

                <tbody>
                  {filteredMachines.map((machine) => {
                    const status = statusInfo(machine.status);

                    return (
                      <tr
                        key={machine._id}
                        className="transition-colors hover:bg-slate-50/70"
                      >
                        <td>
                          <div className="flex min-w-0 items-center gap-3">
                            <div className="shrink-0 rounded-lg bg-[var(--ff-primary-light)] p-2">
                              <Cog
                                size={17}
                                className="text-[var(--ff-primary)]"
                              />
                            </div>
                            <div className="min-w-0">
                              <p
                                className="truncate font-semibold text-[var(--ff-primary-dark)]"
                                title={machine.machineName}
                              >
                                {machine.machineName}
                              </p>
                              <div className="mt-1">
                                <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-700">
                                  {machine.machineCode}
                                </span>
                              </div>
                            </div>
                          </div>
                        </td>

                        <td>
                          <span
                            className="block truncate text-sm text-[var(--ff-text)]"
                            title={machine.machineType}
                          >
                            {machine.machineType}
                          </span>
                        </td>

                        <td className="whitespace-nowrap text-sm text-[var(--ff-text)]">
                          {machine.capacity || '—'}
                        </td>

                        <td>
                          <span className="flex min-w-0 items-center justify-center gap-2 text-sm text-[var(--ff-text)]">
                            <MapPin
                              size={14}
                              className="shrink-0 text-[var(--ff-text-muted)]"
                            />
                            <span className="truncate" title={machine.location}>
                              {machine.location || '—'}
                            </span>
                          </span>
                        </td>

                        <td className="whitespace-nowrap">
                          <StatusPill
                            label={status.label}
                            className={status.className}
                          />
                        </td>

                        {canManage && (
                          <td>
                            {/* Every icon has its own fixed slot, so Edit sits under Edit
                                and Delete under Delete in every row (empty slot when an
                                action is not available). */}
                            <div className="flex items-center justify-center gap-1">
                              <span className="flex h-8 w-8 items-center justify-center">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingMachine(machine);
                                    setModalOpen(true);
                                  }}
                                  className="rounded-md p-2 text-slate-500 transition hover:bg-emerald-50 hover:text-emerald-700"
                                  title="Edit machine"
                                  aria-label={`Edit ${machine.machineName}`}
                                >
                                  <Pencil size={16} />
                                </button>
                              </span>

                              <span className="flex h-8 w-8 items-center justify-center">
                                {canDelete && (
                                  <button
                                    type="button"
                                    onClick={() => deleteMachine(machine)}
                                    className="rounded-md p-2 text-red-500 transition hover:bg-red-50 hover:text-red-600"
                                    title="Delete machine"
                                    aria-label={`Delete ${machine.machineName}`}
                                  >
                                    <Trash2 size={16} />
                                  </button>
                                )}
                              </span>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}

                  {filteredMachines.length === 0 && (
                    <tr>
                      <td
                        colSpan={canManage ? 6 : 5}
                        className="py-14 text-center"
                      >
                        <div className="mx-auto flex max-w-sm flex-col items-center">
                          <div className="rounded-full bg-[#FFF0E7] p-4">
                            <Cog
                              size={28}
                              className="text-[var(--ff-primary)]"
                            />
                          </div>

                          <p className="mt-4 text-sm font-semibold text-[var(--ff-text)]">
                            {machines.length === 0
                              ? 'No machines yet'
                              : 'No matching machines found'}
                          </p>

                          <p className="mt-1 text-xs text-[var(--ff-text-muted)]">
                            {machines.length === 0
                              ? 'Add your first machine to use it in production batches.'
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
                Showing {filteredMachines.length} of {machines.length} machines
                {countByStatus('INACTIVE') > 0 &&
                  ` · ${countByStatus('INACTIVE')} inactive`}
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                Live sync with Machine Master database
              </span>
            </div>
          </section>
        </>
      )}

      <MachineModal
        key={editingMachine?._id || 'new-machine'}
        open={modalOpen}
        onClose={closeModal}
        onSave={saveMachine}
        machine={editingMachine}
      />
    </div>
  );
}

// ===========================================================
// REUSABLE COMPONENTS (same as Production page)
// ===========================================================

function useEscape(handler) {
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') handler();
    };

    document.addEventListener('keydown', onKeyDown);

    return () => document.removeEventListener('keydown', onKeyDown);
  }, [handler]);
}

function StatusPill({ label, className }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold ${className}`}
    >
      {label}
    </span>
  );
}

const summaryToneStyles = {
  default: 'bg-[var(--ff-primary-light)] text-[var(--ff-primary-dark)]',
  success: 'bg-emerald-50 text-emerald-700',
  warning: 'bg-amber-50 text-amber-600',
  danger: 'bg-red-50 text-red-600',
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

export default Machines;
