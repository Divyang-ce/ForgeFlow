import { useCallback, useEffect, useMemo, useState } from 'react';

import {
  Plus,
  Search,
  Box,
  Trash2,
  Eye,
  X,
  Truck,
  PackageCheck,
  Clock3,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  Loader2,
} from 'lucide-react';

import PageHeader from '../components/layout/PageHeader';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

/* =========================================================
   CONSTANTS & HELPERS
========================================================= */

const statusStyles = {
  READY: 'bg-[#EAF1FB] text-[#3867A8]',
  DISPATCHED: 'bg-[#FFF2DF] text-[#B7791F]',
  DELIVERED: 'bg-[#EAF4EF] text-[#337A63]',
  CANCELLED: 'bg-[#F9EBE5] text-[#A64C23]',
};

const ACTIVE_DISPATCH_STATUSES = ['READY', 'DISPATCHED', 'DELIVERED'];

const emptyForm = {
  dispatchNumber: '',
  customer: '',
  batch: '',
  product: '',
  quantity: '',
  dispatchDate: new Date().toISOString().slice(0, 10),
  status: 'READY',

  transportDetails: {
    vehicleNumber: '',
    driverName: '',
    driverPhone: '',
    lrNumber: '',
    transporterName: '',
  },
};

// Same table styling used on every page:
// equal cell padding, first column left, everything else centered.
const tableClass =
  'ff-table w-full table-fixed [&_td]:!px-5 [&_th]:!px-5 [&_td]:align-middle [&_th]:!text-center [&_td]:!text-center [&_th:first-child]:!text-left [&_td:first-child]:!text-left';

const getId = (value) => {
  if (!value) return '';

  return typeof value === 'object' ? value._id : value;
};

const normalizeStatus = (status) => String(status || 'READY').toUpperCase();

const getErrorMessage = (error, fallback) =>
  error?.response?.data?.message ||
  error?.response?.data?.error ||
  error?.message ||
  fallback;

// Finished quantity of a batch that has not been dispatched yet
const computeAvailableQuantity = (batch, dispatches) => {
  if (!batch) return 0;

  const alreadyDispatched = dispatches
    .filter((dispatch) => {
      const sameBatch = String(getId(dispatch.batch)) === String(batch._id);

      const activeStatus = ACTIVE_DISPATCH_STATUSES.includes(
        normalizeStatus(dispatch.status)
      );

      return sameBatch && activeStatus;
    })
    .reduce((total, dispatch) => total + Number(dispatch.quantity || 0), 0);

  return Math.max(0, Number(batch.goodQuantity || 0) - alreadyDispatched);
};

/* =========================================================
   SHARED COMPONENTS
========================================================= */

function useEscape(active, handler) {
  useEffect(() => {
    if (!active) return undefined;

    const onKey = (event) => {
      if (event.key === 'Escape') handler();
    };

    document.addEventListener('keydown', onKey);

    return () => document.removeEventListener('keydown', onKey);
  }, [active, handler]);
}

function StatusBadge({ status }) {
  const normalized = normalizeStatus(status);

  const dotStyles = {
    READY: 'bg-[#3867A8]',
    DISPATCHED: 'bg-[#B7791F]',
    DELIVERED: 'bg-[#337A63]',
    CANCELLED: 'bg-[#A64C23]',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${
        statusStyles[normalized] || 'bg-[#EEF2F4] text-[#617078]'
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          dotStyles[normalized] || 'bg-gray-500'
        }`}
      />

      {normalized}
    </span>
  );
}

function StatCard({ label, value, hint, icon, iconStyle }) {
  return (
    <div className="ff-card flex items-start justify-between gap-3 p-5">
      <div className="flex min-w-0 flex-col gap-1.5">
        <p className="text-sm font-medium text-[var(--ff-text-muted)]">
          {label}
        </p>

        <h3 className="text-3xl font-bold leading-none text-[var(--ff-text)]">
          {value}
        </h3>

        <p className="mt-1 text-xs text-[var(--ff-text-muted)]">{hint}</p>
      </div>

      <div className={`shrink-0 rounded-lg p-2 ${iconStyle}`}>{icon}</div>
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
      className={`fixed bottom-6 right-6 z-[70] flex max-w-sm items-start gap-3 rounded-xl border px-4 py-3 shadow-lg ${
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

function Field({ label, children, className = '' }) {
  return (
    <div className={className}>
      <label className="mb-1.5 block text-sm font-medium text-[var(--ff-text)]">
        {label}
      </label>

      {children}
    </div>
  );
}

/* =========================================================
   CREATE DISPATCH MODAL
========================================================= */

const APPROVED_INSPECTION_RESULTS = ['PASS', 'CONDITIONAL_PASS'];

// Build map of batchId -> latest quality inspection result
const buildLatestInspectionMap = (inspections = []) => {
  const map = new Map();
  const sorted = [...inspections].sort((a, b) => {
    const aTime = new Date(a.inspectionDate || a.createdAt || 0).getTime();
    const bTime = new Date(b.inspectionDate || b.createdAt || 0).getTime();
    return bTime - aTime;
  });

  for (const insp of sorted) {
    const batchId = String(getId(insp.batch));
    if (batchId && !map.has(batchId)) {
      map.set(batchId, String(insp.result || '').toUpperCase());
    }
  }

  return map;
};

const getBatchDispatchEligibility = (batch, inspectionMap) => {
  if (!batch) return { eligible: false, reason: 'No batch selected' };

  const status = String(batch.status || '').toUpperCase();
  if (status !== 'COMPLETED') {
    return { eligible: false, reason: `Status: ${status}` };
  }

  const qcResult = inspectionMap?.get(String(batch._id));
  if (!qcResult) {
    return { eligible: false, reason: 'QC inspection pending' };
  }

  if (!APPROVED_INSPECTION_RESULTS.includes(qcResult)) {
    return { eligible: false, reason: `QC: ${qcResult}` };
  }

  return { eligible: true, reason: `QC: ${qcResult}` };
};

const createInitialDispatchForm = () => ({
  ...emptyForm,
  dispatchNumber: `DSP-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`,
  dispatchDate: new Date().toISOString().slice(0, 10),
  transportDetails: { ...emptyForm.transportDetails },
});

function DispatchModal({
  onClose,
  onSave,
  customers,
  batches,
  dispatches,
  inspectionMap,
  saving,
}) {
  const [form, setForm] = useState(createInitialDispatchForm);
  const [error, setError] = useState('');

  useEscape(true, onClose);

  const selectedBatch = batches.find(
    (batch) => String(batch._id) === String(form.batch)
  );

  const availableQuantity = selectedBatch
    ? computeAvailableQuantity(selectedBatch, dispatches)
    : 0;

  const selectedProduct = selectedBatch?.product || null;
  const selectedUnit = 'KG';

  const updateField = (event) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    setError('');
  };

  const updateTransportField = (field, value) => {
    setForm((previous) => ({
      ...previous,
      transportDetails: {
        ...previous.transportDetails,
        [field]: value,
      },
    }));

    setError('');
  };

  const handleBatchSelect = (batchId) => {
    const batch = batches.find((item) => String(item._id) === String(batchId));

    setForm((previous) => ({
      ...previous,
      batch: batchId,
      product: getId(batch?.product),
      quantity: '',
    }));

    setError('');
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    setError('');

    if (!form.dispatchNumber.trim()) {
      setError('Dispatch number is required.');
      return;
    }

    if (!form.customer) {
      setError('Please select a customer.');
      return;
    }

    if (!form.batch) {
      setError('Please select a production batch.');
      return;
    }

    if (!form.dispatchDate) {
      setError('Please select dispatch date.');
      return;
    }

    const quantity = Number(form.quantity);

    if (!Number.isFinite(quantity) || quantity <= 0) {
      setError('Quantity must be greater than zero.');
      return;
    }

    if (quantity > availableQuantity) {
      setError(
        `Insufficient finished stock. Available quantity: ${availableQuantity} ${selectedUnit}.`
      );
      return;
    }

    const phone = form.transportDetails.driverPhone.trim();

    if (phone && !/^\+?[0-9\s-]{10,15}$/.test(phone)) {
      setError('Please enter a valid driver phone number.');
      return;
    }

    const selectedDate = new Date(form.dispatchDate);

    if (Number.isNaN(selectedDate.getTime())) {
      setError('Please enter a valid dispatch date.');
      return;
    }

    onSave({
      ...form,

      dispatchNumber: form.dispatchNumber.trim().toUpperCase(),
      customer: form.customer,
      batch: form.batch,
      product: form.product,
      quantity,
      dispatchDate: form.dispatchDate,
      status: form.status,

      transportDetails: {
        vehicleNumber: form.transportDetails.vehicleNumber
          .trim()
          .toUpperCase(),

        driverName: form.transportDetails.driverName.trim(),

        driverPhone: phone,

        lrNumber: form.transportDetails.lrNumber.trim().toUpperCase(),

        transporterName: form.transportDetails.transporterName.trim(),
      },
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl"
      >
        {/* HEADER */}
        <div className="flex shrink-0 items-start justify-between border-b border-[var(--ff-border)] px-6 py-4">
          <div>
            <h2 className="text-lg font-bold text-[var(--ff-text)]">
              Create Dispatch Order
            </h2>

            <p className="mt-1 text-xs text-[var(--ff-text-muted)]">
              Allocate finished goods and record transportation details.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-lg p-2 text-[var(--ff-text-muted)] hover:bg-gray-100"
            aria-label="Close modal"
          >
            <X size={19} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          {/* BODY */}
          <div className="flex-1 space-y-6 overflow-y-auto p-6">
            {error && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-lg bg-[#F9EBE5] px-4 py-3 text-sm text-[#A64C23]"
              >
                <AlertCircle size={16} className="shrink-0" />
                {error}
              </div>
            )}

            {/* DISPATCH INFORMATION */}
            <section>
              <h3 className="mb-4 text-xs font-bold uppercase tracking-wider text-[var(--ff-text-muted)]">
                Dispatch Information
              </h3>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Dispatch Number *">
                  <input
                    name="dispatchNumber"
                    value={form.dispatchNumber}
                    onChange={updateField}
                    placeholder="DSP-2026-001"
                    className="ff-input font-mono uppercase"
                    required
                  />
                </Field>

                <Field label="Dispatch Date *">
                  <input
                    type="date"
                    name="dispatchDate"
                    value={form.dispatchDate}
                    onChange={updateField}
                    className="ff-input"
                    required
                  />
                </Field>

                <Field label="Customer *">
                  <select
                    name="customer"
                    value={form.customer}
                    onChange={updateField}
                    className="ff-input"
                    required
                  >
                    <option value="">Select Customer</option>

                    {customers.map((customer) => (
                      <option key={customer._id} value={customer._id}>
                        {customer.name}
                      </option>
                    ))}
                  </select>
                </Field>

                <Field label="Initial Status *">
                  <select
                    name="status"
                    value={form.status}
                    onChange={updateField}
                    className="ff-input"
                  >
                    <option value="READY">READY</option>
                    <option value="DISPATCHED">DISPATCHED</option>
                    <option value="DELIVERED">DELIVERED</option>
                  </select>
                </Field>
              </div>

              {customers.length === 0 && (
                <p className="mt-2 text-xs text-amber-600">
                  No customers available. Please add a customer first.
                </p>
              )}
            </section>

            {/* FINISHED GOODS */}
            <section className="border-t border-[var(--ff-border-light)] pt-5">
              <h3 className="mb-4 text-xs font-bold uppercase tracking-wider text-[var(--ff-text-muted)]">
                Finished Goods Information
              </h3>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Production Batch *">
                  <select
                    value={form.batch}
                    onChange={(event) => handleBatchSelect(event.target.value)}
                    className="ff-input"
                    required
                  >
                    <option value="">Select Production Batch</option>

                    {batches.map((batch) => {
                      const available = computeAvailableQuantity(
                        batch,
                        dispatches
                      );
                      const eligibility = getBatchDispatchEligibility(
                        batch,
                        inspectionMap
                      );
                      const isDisabled = available <= 0 || !eligibility.eligible;

                      return (
                        <option
                          key={batch._id}
                          value={batch._id}
                          disabled={isDisabled}
                        >
                          {batch.batchNumber} -{' '}
                          {batch.product?.name || 'Product'} ({available} KG
                          available · {eligibility.reason})
                        </option>
                      );
                    })}
                  </select>

                  {batches.length === 0 && (
                    <p className="mt-2 text-xs text-amber-600">
                      No production batches available.
                    </p>
                  )}
                </Field>

                <Field label="Dispatch Quantity *">
                  <input
                    type="number"
                    min="0.001"
                    step="any"
                    max={availableQuantity}
                    value={form.quantity}
                    onChange={updateField}
                    name="quantity"
                    disabled={!form.batch || availableQuantity <= 0}
                    placeholder={
                      selectedBatch
                        ? `Maximum ${availableQuantity}`
                        : 'Select batch first'
                    }
                    className="ff-input"
                    required
                  />

                  {selectedBatch && (
                    <p className="mt-1.5 text-xs text-[var(--ff-text-muted)]">
                      Available stock:{' '}
                      <span className="font-semibold text-[#337A63]">
                        {availableQuantity} {selectedUnit}
                      </span>
                    </p>
                  )}
                </Field>
              </div>

              {selectedBatch && (
                <div className="mt-4 rounded-lg border border-[var(--ff-border-light)] bg-[#F8FAFB] p-4">
                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                    <div>
                      <p className="text-xs text-[var(--ff-text-muted)]">
                        Batch Number
                      </p>

                      <p className="mt-1 text-sm font-semibold text-[var(--ff-text)]">
                        {selectedBatch.batchNumber}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-[var(--ff-text-muted)]">
                        Product
                      </p>

                      <p className="mt-1 text-sm font-semibold text-[var(--ff-text)]">
                        {selectedProduct?.name || '—'}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-[var(--ff-text-muted)]">
                        Good Quantity
                      </p>

                      <p className="mt-1 text-sm font-semibold text-[var(--ff-text)]">
                        {selectedBatch.goodQuantity || 0} {selectedUnit}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </section>

            {/* TRANSPORT DETAILS */}
            <section className="border-t border-[var(--ff-border-light)] pt-5">
              <h3 className="mb-4 text-xs font-bold uppercase tracking-wider text-[var(--ff-text-muted)]">
                Logistics & Transport Details
              </h3>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Vehicle Number">
                  <input
                    value={form.transportDetails.vehicleNumber}
                    onChange={(event) =>
                      updateTransportField('vehicleNumber', event.target.value)
                    }
                    placeholder="GJ-03-AB-1234"
                    className="ff-input font-mono uppercase"
                  />
                </Field>

                <Field label="Transporter Name">
                  <input
                    value={form.transportDetails.transporterName}
                    onChange={(event) =>
                      updateTransportField(
                        'transporterName',
                        event.target.value
                      )
                    }
                    placeholder="Shree Logistics"
                    className="ff-input"
                  />
                </Field>

                <Field label="Driver Name">
                  <input
                    value={form.transportDetails.driverName}
                    onChange={(event) =>
                      updateTransportField('driverName', event.target.value)
                    }
                    placeholder="Driver full name"
                    className="ff-input"
                  />
                </Field>

                <Field label="Driver Mobile Number">
                  <input
                    type="tel"
                    value={form.transportDetails.driverPhone}
                    onChange={(event) =>
                      updateTransportField('driverPhone', event.target.value)
                    }
                    placeholder="+91 98765 43210"
                    className="ff-input"
                  />
                </Field>

                <Field label="LR / Bilty Number" className="sm:col-span-2">
                  <input
                    value={form.transportDetails.lrNumber}
                    onChange={(event) =>
                      updateTransportField('lrNumber', event.target.value)
                    }
                    placeholder="LR-98741"
                    className="ff-input font-mono uppercase"
                  />
                </Field>
              </div>
            </section>
          </div>

          {/* FOOTER */}
          <div className="flex shrink-0 justify-end gap-3 border-t border-[var(--ff-border-light)] bg-white px-6 py-4">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="ff-btn-secondary"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={saving || customers.length === 0 || batches.length === 0}
              className="ff-btn-primary disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <Truck size={16} />
              )}

              {saving ? 'Saving...' : 'Create Dispatch'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* =========================================================
   DISPATCH DETAILS MODAL
========================================================= */

function DispatchDetails({
  dispatch,
  onClose,
  canManage,
  onUpdateStatus,
  updatingStatus,
}) {
  useEscape(Boolean(dispatch), onClose);

  if (!dispatch) return null;

  const details = [
    ['Customer', dispatch.customer?.name || '—'],
    ['Customer Contact', dispatch.customer?.phone || '—'],
    ['Product', dispatch.product?.name || '—'],
    ['Batch Number', dispatch.batch?.batchNumber || '—'],
    ['Heat Number', dispatch.batch?.heatNumber || '—'],
    ['Quantity', `${dispatch.quantity || 0} KG`],
    [
      'Dispatch Date',
      dispatch.dispatchDate
        ? new Date(dispatch.dispatchDate).toLocaleDateString('en-IN')
        : '—',
    ],
  ];

  const transport = [
    ['Vehicle Number', dispatch.transportDetails?.vehicleNumber || 'Unassigned'],
    ['Transporter', dispatch.transportDetails?.transporterName || 'Self / Direct'],
    ['Driver Name', dispatch.transportDetails?.driverName || '—'],
    ['Driver Phone', dispatch.transportDetails?.driverPhone || '—'],
    ['LR / Bilty Number', dispatch.transportDetails?.lrNumber || '—'],
  ];

  const statusOptions = [
    {
      value: 'READY',
      label: 'READY',
      active: 'bg-[#3867A8] text-white',
      inactive:
        'border border-[#D4E1F2] bg-white text-[#3867A8] hover:bg-[#EAF1FB]',
    },
    {
      value: 'DISPATCHED',
      label: 'DISPATCHED',
      active: 'bg-[#B7791F] text-white',
      inactive:
        'border border-[#F2DFC0] bg-white text-[#B7791F] hover:bg-[#FFF2DF]',
    },
    {
      value: 'DELIVERED',
      label: 'DELIVERED',
      active: 'bg-[#337A63] text-white',
      inactive:
        'border border-[#CFE5DA] bg-white text-[#337A63] hover:bg-[#EAF4EF]',
    },
    {
      value: 'CANCELLED',
      label: 'CANCELLED',
      active: 'bg-[#A64C23] text-white',
      inactive:
        'border border-[#F0D2C5] bg-white text-[#A64C23] hover:bg-[#F9EBE5]',
    },
  ];

  const steps = ['READY', 'DISPATCHED', 'DELIVERED'];
  const currentStatus = normalizeStatus(dispatch.status);
  const currentIndex = steps.indexOf(currentStatus);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl"
      >
        {/* HEADER */}
        <div className="flex shrink-0 items-start justify-between border-b border-[var(--ff-border)] px-6 py-4">
          <div>
            <StatusBadge status={dispatch.status} />

            <h2 className="mt-2 text-lg font-bold text-[var(--ff-text)]">
              {dispatch.dispatchNumber}
            </h2>

            <p className="mt-1 text-xs text-[var(--ff-text-muted)]">
              Dispatch order details and tracking information.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-[var(--ff-text-muted)] hover:bg-gray-100"
            aria-label="Close details"
          >
            <X size={19} />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto p-6">
          {/* ORDER INFORMATION */}
          <section>
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-[var(--ff-text-muted)]">
              Order Information
            </h3>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {details.map(([label, value]) => (
                <div
                  key={label}
                  className="min-w-0 rounded-lg border border-[var(--ff-border-light)] p-3"
                >
                  <p className="text-xs text-[var(--ff-text-muted)]">{label}</p>

                  <p className="mt-1 break-words text-sm font-semibold text-[var(--ff-text)]">
                    {value}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* TRANSPORT INFORMATION */}
          <section className="border-t border-[var(--ff-border-light)] pt-5">
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-[var(--ff-text-muted)]">
              Transportation Details
            </h3>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {transport.map(([label, value]) => (
                <div
                  key={label}
                  className="min-w-0 rounded-lg border border-[var(--ff-border-light)] p-3"
                >
                  <p className="text-xs text-[var(--ff-text-muted)]">{label}</p>

                  <p className="mt-1 break-words text-sm font-semibold text-[var(--ff-text)]">
                    {value}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* STATUS TRACKING */}
          <section className="rounded-xl border border-[var(--ff-border-light)] bg-[#F8FAFB] p-4">
            <h3 className="mb-4 text-xs font-bold uppercase tracking-wider text-[var(--ff-text-muted)]">
              Order Status
            </h3>

            <div className="mb-5 flex items-center gap-2">
              {steps.map((status, index) => {
                const completed = currentIndex >= 0 && index <= currentIndex;

                return (
                  <div key={status} className="flex flex-1 items-center">
                    <div className="flex flex-col items-center gap-2">
                      <div
                        className={`flex h-7 w-7 items-center justify-center rounded-full ${
                          completed
                            ? 'bg-[#337A63] text-white'
                            : 'bg-[#E5E9EC] text-[#617078]'
                        }`}
                      >
                        {completed ? (
                          <CheckCircle2 size={16} />
                        ) : (
                          <span className="text-xs font-bold">{index + 1}</span>
                        )}
                      </div>

                      <span className="text-center text-[10px] font-semibold text-[var(--ff-text-muted)] sm:text-xs">
                        {status}
                      </span>
                    </div>

                    {index < steps.length - 1 && (
                      <div
                        className={`mb-5 h-0.5 flex-1 ${
                          currentIndex > index ? 'bg-[#337A63]' : 'bg-[#E5E9EC]'
                        }`}
                      />
                    )}
                  </div>
                );
              })}
            </div>

            {currentStatus === 'CANCELLED' && (
              <div className="mb-4 rounded-lg bg-[#F9EBE5] p-3 text-xs font-semibold text-[#A64C23]">
                This dispatch order has been cancelled.
              </div>
            )}

            {canManage && (
              <>
                <p className="mb-3 text-xs font-semibold text-[var(--ff-text-muted)]">
                  Update dispatch status
                </p>

                <div className="flex flex-wrap gap-2">
                  {statusOptions.map((item) => {
                    const isActive = currentStatus === item.value;

                    return (
                      <button
                        key={item.value}
                        type="button"
                        disabled={updatingStatus || isActive}
                        onClick={() => onUpdateStatus(dispatch._id, item.value)}
                        className={`rounded-lg px-3 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                          isActive ? item.active : item.inactive
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>

                {updatingStatus && (
                  <p className="mt-3 flex items-center gap-2 text-xs text-[var(--ff-text-muted)]">
                    <Loader2 size={13} className="animate-spin" />
                    Updating status...
                  </p>
                )}
              </>
            )}
          </section>
        </div>

        {/* FOOTER */}
        <div className="flex shrink-0 justify-end border-t border-[var(--ff-border-light)] px-6 py-4">
          <button type="button" onClick={onClose} className="ff-btn-secondary">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

/* =========================================================
   DISPATCH PAGE
========================================================= */

function Dispatch() {
  const { user } = useAuth();

  const canManageDispatch = [
    'ADMIN',
    'PRODUCTION_MANAGER',
    'STORE_MANAGER',
  ].includes(user?.role);

  const canDelete = user?.role === 'ADMIN';

  const [dispatches, setDispatches] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [batches, setBatches] = useState([]);
  const [inspections, setInspections] = useState([]);
  const [modalKey, setModalKey] = useState(0);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  const [showModal, setShowModal] = useState(false);
  const [selectedDispatchId, setSelectedDispatchId] = useState(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const [toast, setToast] = useState(null);

  const closeToast = useCallback(() => setToast(null), []);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
  };

  const inspectionMap = useMemo(
    () => buildLatestInspectionMap(inspections),
    [inspections]
  );

  // The open details modal always reflects the latest data from the list
  const selectedDispatch = useMemo(
    () =>
      dispatches.find((item) => item._id === selectedDispatchId) || null,
    [dispatches, selectedDispatchId]
  );

  /* =====================================================
     FETCH DATA
     silent = refresh in the background (page and modals stay open)
  ===================================================== */

  const fetchData = useCallback(async ({ silent = false } = {}) => {
    if (silent) {
      setRefreshing(true);
    } else {
      setLoading(true);
      setLoadError('');
    }

    try {
      const [dispRes, custRes, batchRes, qcRes] = await Promise.allSettled([
        api.get('/dispatches'),
        api.get('/customers'),
        api.get('/production-batches'),
        api.get('/quality-inspections'),
      ]);

      if (dispRes.status === 'fulfilled') {
        const data = dispRes.value.data;

        setDispatches(data.dispatches || data.data || []);
        setLoadError('');
      } else if (silent) {
        showToast(
          getErrorMessage(dispRes.reason, 'Failed to refresh dispatches.'),
          'error'
        );
      } else {
        setLoadError(
          getErrorMessage(dispRes.reason, 'Failed to load dispatch records.')
        );
      }

      const warnings = [];

      if (custRes.status === 'fulfilled') {
        const data = custRes.value.data;

        setCustomers(data.customers || data.data || []);
      } else {
        warnings.push('customers');
      }

      if (batchRes.status === 'fulfilled') {
        const data = batchRes.value.data;

        setBatches(data.batches || data.data || []);
      } else {
        warnings.push('production batches');
      }

      if (qcRes.status === 'fulfilled') {
        const data = qcRes.value.data;

        setInspections(data.inspections || data.data || []);
      } else {
        warnings.push('quality inspections');
      }

      // Dispatch list still works without these, so only warn
      if (warnings.length > 0 && dispRes.status === 'fulfilled') {
        showToast(
          `Could not load ${warnings.join(' and ')}. Creating a dispatch may be limited.`,
          'error'
        );
      }
    } catch (error) {
      if (silent) {
        showToast(getErrorMessage(error, 'Failed to refresh data.'), 'error');
      } else {
        setLoadError(getErrorMessage(error, 'Failed to fetch dispatch data.'));
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      fetchData();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchData]);

  /* =====================================================
     FILTERING
  ===================================================== */

  const filteredDispatches = useMemo(() => {
    const query = search.trim().toLowerCase();

    return dispatches.filter((item) => {
      const values = [
        item.dispatchNumber,
        item.customer?.name,
        item.batch?.batchNumber,
        item.product?.name,
        item.transportDetails?.vehicleNumber,
        item.transportDetails?.transporterName,
      ];

      const matchesSearch =
        !query ||
        values.some((value) =>
          String(value || '').toLowerCase().includes(query)
        );

      const matchesStatus =
        statusFilter === 'All' || normalizeStatus(item.status) === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [dispatches, search, statusFilter]);

  /* =====================================================
     STATISTICS
  ===================================================== */

  const totalCount = dispatches.length;

  const readyCount = dispatches.filter(
    (item) => normalizeStatus(item.status) === 'READY'
  ).length;

  const inTransitCount = dispatches.filter(
    (item) => normalizeStatus(item.status) === 'DISPATCHED'
  ).length;

  const deliveredCount = dispatches.filter(
    (item) => normalizeStatus(item.status) === 'DELIVERED'
  ).length;

  const hasFilters = Boolean(search) || statusFilter !== 'All';

  /* =====================================================
     MODAL CONTROLS
  ===================================================== */

  const closeCreateModal = useCallback(() => {
    if (!submitting) {
      setShowModal(false);
    }
  }, [submitting]);

  const closeDetailsModal = useCallback(() => {
    setSelectedDispatchId(null);
  }, []);

  const openCreateModal = () => {
    setModalKey((key) => key + 1);
    setShowModal(true);
  };

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('All');
  };

  /* =====================================================
     CREATE DISPATCH
  ===================================================== */

  const handleCreateDispatch = async (payload) => {
    setSubmitting(true);

    try {
      const response = await api.post('/dispatches', payload);

      if (response.data?.success === false) {
        throw new Error(response.data.message || 'Failed to create dispatch.');
      }

      setShowModal(false);

      showToast(response.data?.message || 'Dispatch created successfully.');

      await fetchData({ silent: true });
    } catch (error) {
      showToast(getErrorMessage(error, 'Failed to create dispatch.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  /* =====================================================
     UPDATE STATUS
  ===================================================== */

  const handleUpdateStatus = async (id, newStatus) => {
    if (updatingStatus) return;

    const currentDispatch = dispatches.find((item) => item._id === id);

    if (
      !currentDispatch ||
      normalizeStatus(currentDispatch.status) === newStatus
    ) {
      return;
    }

    setUpdatingStatus(true);

    try {
      const response = await api.put(`/dispatches/${id}`, {
        status: newStatus,
      });

      if (response.data?.success === false) {
        throw new Error(response.data.message || 'Status update failed.');
      }

      setDispatches((previous) =>
        previous.map((item) =>
          item._id === id ? { ...item, status: newStatus } : item
        )
      );

      showToast(`Dispatch status updated to ${newStatus}.`);

      // Background refresh: the details modal stays open
      await fetchData({ silent: true });
    } catch (error) {
      showToast(
        getErrorMessage(error, 'Failed to update dispatch status.'),
        'error'
      );
    } finally {
      setUpdatingStatus(false);
    }
  };

  /* =====================================================
     DELETE DISPATCH
  ===================================================== */

  const handleDeleteDispatch = async (id) => {
    const confirmed = window.confirm(
      'Are you sure you want to delete this dispatch record?'
    );

    if (!confirmed) return;

    setDeletingId(id);

    try {
      await api.delete(`/dispatches/${id}`);

      setDispatches((previous) => previous.filter((item) => item._id !== id));

      if (selectedDispatchId === id) {
        setSelectedDispatchId(null);
      }

      showToast('Dispatch deleted successfully.');
    } catch (error) {
      showToast(getErrorMessage(error, 'Failed to delete dispatch.'), 'error');
    } finally {
      setDeletingId(null);
    }
  };

  /* =====================================================
     RENDER
  ===================================================== */

  return (
    <div className="ff-page space-y-6">
      {/* PAGE HEADER */}
      <PageHeader
        title="Dispatch & Order Fulfillment"
        description="Manage customer orders, finished goods and transportation."
        breadcrumbs={['Operations', 'Dispatch']}
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => fetchData({ silent: true })}
              disabled={loading || refreshing}
              className="ff-btn-secondary"
            >
              <RefreshCw
                size={16}
                className={refreshing ? 'animate-spin' : ''}
              />
              Refresh
            </button>

            {canManageDispatch && (
              <button
                type="button"
                onClick={openCreateModal}
                className="ff-btn-primary"
              >
                <Plus size={16} />
                Create Dispatch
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
            Loading dispatch records...
          </p>

          <p className="mt-1 text-xs text-[var(--ff-text-muted)]">
            Please wait while we fetch your dispatch data.
          </p>
        </div>
      )}

      {/* Load error state */}
      {!loading && loadError && (
        <div className="ff-card flex min-h-64 flex-col items-center justify-center p-8 text-center">
          <div className="rounded-full bg-[#F9EBE5] p-4">
            <AlertCircle size={28} className="text-[#A64C23]" />
          </div>

          <h3 className="mt-4 text-base font-semibold text-[var(--ff-text)]">
            Unable to load dispatch records
          </h3>

          <p className="mt-2 max-w-md text-sm text-[var(--ff-text-muted)]">
            {loadError}
          </p>

          <button
            type="button"
            onClick={() => fetchData()}
            className="ff-btn-primary mt-5"
          >
            <RefreshCw size={16} />
            Retry
          </button>
        </div>
      )}

      {!loading && !loadError && (
        <>
          {/* STATISTICS */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Total Orders"
              value={totalCount}
              hint="All registered dispatches"
              icon={<Box size={21} className="text-[var(--ff-primary)]" />}
              iconStyle="bg-[var(--ff-primary-light)]"
            />

            <StatCard
              label="Ready for Pickup"
              value={readyCount}
              hint="Packaged and staged"
              icon={<Clock3 size={21} className="text-[#3867A8]" />}
              iconStyle="bg-[#EAF1FB]"
            />

            <StatCard
              label="In Transit"
              value={inTransitCount}
              hint="Orders with transporter"
              icon={<Truck size={21} className="text-[#B7791F]" />}
              iconStyle="bg-[#FFF2DF]"
            />

            <StatCard
              label="Delivered"
              value={deliveredCount}
              hint="Successfully fulfilled orders"
              icon={<PackageCheck size={21} className="text-[#337A63]" />}
              iconStyle="bg-[#EAF4EF]"
            />
          </div>

          {/* DISPATCH CATALOGUE */}
          <section className="ff-card overflow-hidden">
            {/* TABLE HEADER */}
            <div className="flex flex-col gap-4 border-b border-[var(--ff-border-light)] p-5 lg:flex-row lg:items-center lg:justify-between">
              <div className="shrink-0">
                <h2 className="text-base font-bold text-[var(--ff-text)]">
                  Dispatch Catalogue
                </h2>

                <p className="mt-1 text-sm text-[var(--ff-text-muted)]">
                  {filteredDispatches.length}{' '}
                  {filteredDispatches.length === 1 ? 'dispatch' : 'dispatches'}{' '}
                  found
                </p>
              </div>

              {/* SEARCH AND FILTERS */}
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
                    placeholder="Search dispatches..."
                    className="ff-input pl-9"
                    aria-label="Search dispatches"
                  />
                </div>

                <select
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value)}
                  className="ff-input"
                  aria-label="Filter by status"
                >
                  <option value="All">All Statuses</option>
                  <option value="READY">READY</option>
                  <option value="DISPATCHED">DISPATCHED</option>
                  <option value="DELIVERED">DELIVERED</option>
                  <option value="CANCELLED">CANCELLED</option>
                </select>
              </div>
            </div>

            {/* TABLE */}
            <div className="overflow-x-auto">
              <table className={`${tableClass} min-w-[1300px]`}>
                <colgroup>
                  <col style={{ width: '12%' }} />
                  <col style={{ width: '14%' }} />
                  <col style={{ width: '12%' }} />
                  <col style={{ width: '11%' }} />
                  <col style={{ width: '8%' }} />
                  <col style={{ width: '9%' }} />
                  <col style={{ width: '12%' }} />
                  <col style={{ width: '12%' }} />
                  <col style={{ width: '10%' }} />
                </colgroup>

                <thead>
                  <tr>
                    <th>Dispatch #</th>
                    <th>Customer</th>
                    <th>Batch Number</th>
                    <th>Product</th>
                    <th>Quantity</th>
                    <th>Date</th>
                    <th>Vehicle / Transporter</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredDispatches.map((dispatch) => {
                    const dispatchNumber = dispatch.dispatchNumber || '—';
                    const customerName = dispatch.customer?.name || 'Customer';
                    const batchNumber = dispatch.batch?.batchNumber || '—';
                    const productName = dispatch.product?.name || 'Product';
                    const vehicle =
                      dispatch.transportDetails?.vehicleNumber || '—';
                    const transporter =
                      dispatch.transportDetails?.transporterName || '';
                    const unit = 'KG';

                    const date = dispatch.dispatchDate
                      ? new Date(dispatch.dispatchDate).toLocaleDateString(
                          'en-IN'
                        )
                      : '—';

                    return (
                      <tr
                        key={dispatch._id}
                        className="transition-colors hover:bg-[var(--ff-bg)]"
                      >
                        <td>
                          <span
                            className="block truncate font-semibold text-[var(--ff-primary)]"
                            title={dispatchNumber}
                          >
                            {dispatchNumber}
                          </span>
                        </td>

                        <td>
                          <p
                            className="truncate font-semibold text-[var(--ff-text)]"
                            title={customerName}
                          >
                            {customerName}
                          </p>

                          {dispatch.customer?.phone && (
                            <p className="mt-0.5 text-xs text-[var(--ff-text-muted)]">
                              {dispatch.customer.phone}
                            </p>
                          )}
                        </td>

                        <td>
                          <span
                            className="block truncate font-mono text-xs font-semibold text-[var(--ff-text)]"
                            title={batchNumber}
                          >
                            {batchNumber}
                          </span>
                        </td>

                        <td>
                          <span
                            className="block truncate text-sm text-[var(--ff-text-secondary)]"
                            title={productName}
                          >
                            {productName}
                          </span>
                        </td>

                        <td className="whitespace-nowrap">
                          <span className="font-semibold text-[var(--ff-text)]">
                            {dispatch.quantity}
                          </span>

                          <span className="ml-1 text-xs text-[var(--ff-text-muted)]">
                            {unit}
                          </span>
                        </td>

                        <td className="whitespace-nowrap text-xs text-[var(--ff-text-secondary)]">
                          {date}
                        </td>

                        <td>
                          <p
                            className="truncate font-mono text-xs font-semibold text-[var(--ff-text)]"
                            title={vehicle}
                          >
                            {vehicle}
                          </p>

                          {transporter && (
                            <p
                              className="mt-0.5 truncate text-xs text-[var(--ff-text-muted)]"
                              title={transporter}
                            >
                              {transporter}
                            </p>
                          )}
                        </td>

                        <td className="whitespace-nowrap">
                          <StatusBadge status={dispatch.status} />
                        </td>

                        <td>
                          {/* Fixed slots: View and Delete line up in every row */}
                          <div className="flex items-center justify-center translate-x-5 gap-1">
                            <span className="flex h-8 w-8 items-center justify-center">
                              <button
                                type="button"
                                onClick={() =>
                                  setSelectedDispatchId(dispatch._id)
                                }
                                className="rounded-md p-2 text-[var(--ff-text-muted)] transition hover:bg-[#EEF2F4] hover:text-[var(--ff-text)]"
                                title="View dispatch"
                                aria-label={`View ${dispatchNumber}`}
                              >
                                <Eye size={16} />
                              </button>
                            </span>

                            <span className="flex h-8 w-8 items-center justify-center">
                              {canDelete && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleDeleteDispatch(dispatch._id)
                                  }
                                  disabled={deletingId === dispatch._id}
                                  className="rounded-md p-2 text-[var(--ff-text-muted)] transition hover:bg-[#F9EBE5] hover:text-[#A64C23] disabled:opacity-50"
                                  title="Delete dispatch"
                                  aria-label={`Delete ${dispatchNumber}`}
                                >
                                  {deletingId === dispatch._id ? (
                                    <Loader2
                                      size={16}
                                      className="animate-spin"
                                    />
                                  ) : (
                                    <Trash2 size={16} />
                                  )}
                                </button>
                              )}
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}

                  {/* EMPTY STATE */}
                  {filteredDispatches.length === 0 && (
                    <tr>
                      <td colSpan={9} className="py-14 text-center">
                        <div className="mx-auto flex max-w-sm flex-col items-center">
                          <div className="rounded-full bg-[#FFF0E7] p-4">
                            <Truck
                              size={28}
                              className="text-[var(--ff-primary)]"
                            />
                          </div>

                          <p className="mt-4 text-sm font-semibold text-[var(--ff-text)]">
                            {dispatches.length === 0
                              ? 'No dispatch records available'
                              : 'No matching dispatches found'}
                          </p>

                          <p className="mt-1 text-xs text-[var(--ff-text-muted)]">
                            {dispatches.length === 0
                              ? 'Start by creating your first dispatch order.'
                              : 'Try changing your search or status filter.'}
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

                          {dispatches.length === 0 && canManageDispatch && (
                            <button
                              type="button"
                              onClick={openCreateModal}
                              className="ff-btn-primary mt-4"
                            >
                              <Plus size={16} />
                              Create Dispatch
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* TABLE FOOTER */}
            <div className="flex flex-col gap-2 border-t border-[var(--ff-border-light)] px-5 py-3 text-xs text-[var(--ff-text-muted)] sm:flex-row sm:items-center sm:justify-between">
              <span>
                Showing {filteredDispatches.length} of {dispatches.length}{' '}
                dispatches
              </span>

             
            </div>
          </section>
        </>
      )}

      {/* CREATE DISPATCH MODAL */}
      {showModal && (
        <DispatchModal
          key={modalKey}
          onClose={closeCreateModal}
          onSave={handleCreateDispatch}
          customers={customers}
          batches={batches}
          dispatches={dispatches}
          inspectionMap={inspectionMap}
          saving={submitting}
        />
      )}

      {/* DISPATCH DETAILS MODAL */}
      {selectedDispatch && (
        <DispatchDetails
          dispatch={selectedDispatch}
          onClose={closeDetailsModal}
          canManage={canManageDispatch}
          onUpdateStatus={handleUpdateStatus}
          updatingStatus={updatingStatus}
        />
      )}

      {/* TOAST */}
      <Toast toast={toast} onClose={closeToast} />
    </div>
  );
}

export default Dispatch;
