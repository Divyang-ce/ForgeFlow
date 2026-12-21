import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ClipboardCheck,
  CheckCircle2,
  XCircle,
  Clock,
  Search,
  Plus,
  Eye,
  X,
  RefreshCw,
  Trash2,
  Pencil,
  Loader2,
  FileCheck2,
  AlertCircle,
} from 'lucide-react';

import PageHeader from '../components/layout/PageHeader';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

const defaultParameters = [
  { name: 'Hardness', specification: '200–250 HB', actualValue: '225 HB', status: 'PASS' },
  { name: 'Diameter', specification: '50 ± 0.5 mm', actualValue: '50.1 mm', status: 'PASS' },
  { name: 'Surface Finish', specification: 'Ra ≤ 3.2 μm', actualValue: '2.8 μm', status: 'PASS' },
  { name: 'Visual Defect Check', specification: 'No cracks / cold shuts', actualValue: 'Clean', status: 'PASS' },
];

const resultStyles = {
  PASS: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  FAIL: 'bg-red-50 text-red-700 border-red-200',
  CONDITIONAL_PASS: 'bg-amber-50 text-amber-700 border-amber-200',
  HOLD: 'bg-slate-100 text-slate-700 border-slate-200',
};

// Same table styling used on every page:
// equal cell padding, first column left, everything else centered.
const tableClass =
  'ff-table w-full table-fixed [&_td]:!px-5 [&_th]:!px-5 [&_td]:align-middle [&_th]:!text-center [&_td]:!text-center [&_th:first-child]:!text-left [&_td:first-child]:!text-left';

// A fresh, empty inspection form
const blankForm = () => ({
  batch: '',
  inspectionDate: new Date().toISOString().slice(0, 10),
  result: 'PASS',
  remarks: '',
  parameters: defaultParameters.map((parameter) => ({ ...parameter })),
});

const formatResult = (result) => String(result || '—').replace(/_/g, ' ');

function Quality() {
  const { user } = useAuth();

  // Same rules as the backend: ADMIN and QUALITY_MANAGER record/edit, only ADMIN deletes
  const canRecord = ['ADMIN', 'QUALITY_MANAGER'].includes(user?.role);
  const canDelete = user?.role === 'ADMIN';

  const [inspections, setInspections] = useState([]);
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [toast, setToast] = useState(null);

  const [search, setSearch] = useState('');
  const [resultFilter, setResultFilter] = useState('All');
  const [showModal, setShowModal] = useState(false);
  const [selectedInspection, setSelectedInspection] = useState(null);
  const [editingInspection, setEditingInspection] = useState(null);

  const [form, setForm] = useState(blankForm());

  const closeToast = useCallback(() => setToast(null), []);
  const showToast = (message, type = 'success') => setToast({ message, type });

  const fetchData = useCallback(async () => {
    setLoading(true);
    setLoadError('');

    try {
      const [inspRes, batchRes] = await Promise.allSettled([
        api.get('/quality-inspections'),
        api.get('/production-batches'),
      ]);

      if (inspRes.status === 'rejected') {
        throw inspRes.reason;
      }

      setInspections(
        inspRes.value.data?.inspections || inspRes.value.data?.data || []
      );

      if (batchRes.status === 'fulfilled' && batchRes.value.data) {
        setBatches(
          batchRes.value.data.batches || batchRes.value.data.data || []
        );
      }
    } catch (err) {
      console.error('Failed to fetch inspections:', err);
      setLoadError(
        err.response?.data?.message ||
          'Failed to fetch inspections or batches.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      fetchData();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchData]);

  // Filtered Inspections
  const filteredInspections = useMemo(() => {
    const searchText = search.toLowerCase();

    return inspections.filter((item) => {
      const batchNo = item.batch?.batchNumber || item.batch || '';
      const prodName = item.batch?.product?.name || '';
      const inspectorName = item.inspector?.name || '';
      const heatNo = item.batch?.heatNumber || '';

      const matchesSearch = [batchNo, prodName, inspectorName, heatNo].some(
        (val) => String(val).toLowerCase().includes(searchText)
      );

      const matchesResult =
        resultFilter === 'All' ||
        String(item.result).toUpperCase() === resultFilter.toUpperCase();

      return matchesSearch && matchesResult;
    });
  }, [inspections, search, resultFilter]);

  // Statistics
  const passCount = inspections.filter((i) => i.result === 'PASS').length;
  const failCount = inspections.filter((i) => i.result === 'FAIL').length;
  const holdCount = inspections.filter(
    (i) => i.result === 'HOLD' || i.result === 'CONDITIONAL_PASS'
  ).length;
  const passRate =
    inspections.length > 0
      ? Math.round((passCount / inspections.length) * 100)
      : 100;

  const hasFilters = Boolean(search) || resultFilter !== 'All';

  // Parameters Handlers in Form
  const handleAddParam = () => {
    setForm((prev) => ({
      ...prev,
      parameters: [
        ...prev.parameters,
        { name: '', specification: '', actualValue: '', status: 'PASS' },
      ],
    }));
  };

  const handleUpdateParam = (index, field, value) => {
    setForm((prev) => {
      const updated = [...prev.parameters];
      updated[index] = { ...updated[index], [field]: value };
      return { ...prev, parameters: updated };
    });
    setFormError('');
  };

  const handleRemoveParam = (index) => {
    setForm((prev) => ({
      ...prev,
      parameters: prev.parameters.filter((_, i) => i !== index),
    }));
  };

  const updateField = (field, value) => {
    setForm((previous) => ({ ...previous, [field]: value }));
    setFormError('');
  };

  // Open / close the record & edit modal
  const openCreate = () => {
    setEditingInspection(null);
    setForm(blankForm());
    setFormError('');
    setShowModal(true);
  };

  const openEdit = (inspection) => {
    setEditingInspection(inspection);
    setForm({
      batch: inspection.batch?._id || inspection.batch || '',
      inspectionDate: inspection.inspectionDate
        ? new Date(inspection.inspectionDate).toISOString().slice(0, 10)
        : new Date().toISOString().slice(0, 10),
      result: inspection.result || 'PASS',
      remarks: inspection.remarks || '',
      parameters: (inspection.parameters || []).map((p) => ({
        name: p.name || '',
        specification: p.specification || '',
        actualValue: p.actualValue || '',
        status: p.status || 'PASS',
      })),
    });
    setFormError('');
    setSelectedInspection(null);
    setShowModal(true);
  };

  const closeModal = () => {
    if (submitting) return;
    setShowModal(false);
    setEditingInspection(null);
    setFormError('');
  };

  // Submit Handler (record a new inspection, or save changes to an existing one)
  const handleSaveInspection = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!form.batch) {
      setFormError('Please select a production batch to inspect.');
      return;
    }

    setSubmitting(true);

    try {
      const payload = {
        batch: form.batch,
        inspectionDate: form.inspectionDate,
        result: form.result,
        remarks: form.remarks,
        parameters: form.parameters.filter((p) => p.name.trim() !== ''),
      };

      const isEdit = Boolean(editingInspection);

      const res = isEdit
        ? await api.put(`/quality-inspections/${editingInspection._id}`, payload)
        : await api.post('/quality-inspections', payload);

      if (!res.data?.success) {
        throw new Error(
          res.data?.message ||
            (isEdit
              ? 'Failed to update quality inspection.'
              : 'Failed to record quality inspection.')
        );
      }

      setShowModal(false);
      setEditingInspection(null);
      setForm(blankForm());
      await fetchData();

      showToast(
        isEdit
          ? 'Inspection updated successfully.'
          : 'Inspection recorded successfully.'
      );
    } catch (err) {
      setFormError(
        err.response?.data?.message ||
          err.message ||
          (editingInspection
            ? 'Failed to update quality inspection.'
            : 'Failed to record quality inspection.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Delete Inspection
  const handleDeleteInspection = async (id) => {
    if (!window.confirm('Are you sure you want to delete this inspection record?')) {
      return;
    }

    try {
      await api.delete(`/quality-inspections/${id}`);
      setInspections((prev) => prev.filter((i) => i._id !== id));
      if (selectedInspection?._id === id) setSelectedInspection(null);
      showToast('Inspection deleted successfully.');
    } catch (err) {
      showToast(
        err.response?.data?.message || 'Failed to delete inspection.',
        'error'
      );
    }
  };

  return (
    <div className="ff-page space-y-6">
      <PageHeader
        title="Quality Assurance & Compliance"
        description="Inspect finished and in-process forged components against metallurgical specifications."
        breadcrumbs={['Operations', 'Quality']}
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={fetchData}
              disabled={loading}
              className="ff-btn-secondary"
              title="Refresh"
            >
              <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
              Refresh
            </button>

            {canRecord && (
              <button
                type="button"
                onClick={openCreate}
                className="ff-btn-primary"
              >
                <Plus size={16} />
                Record Inspection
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
            Loading quality inspections...
          </p>
          <p className="mt-1 text-xs text-[var(--ff-text-muted)]">
            Please wait while we fetch your inspection records.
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
            Unable to load inspections
          </h3>
          <p className="mt-2 max-w-md text-sm text-[var(--ff-text-muted)]">
            {loadError}
          </p>
          <button
            type="button"
            onClick={fetchData}
            className="ff-btn-primary mt-5"
          >
            Retry
          </button>
        </div>
      )}

      {!loading && !loadError && (
        <>
          {/* Stats overview */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Total Inspections"
              value={inspections.length}
              hint="Verified lots in registry"
              iconClass="bg-[var(--ff-primary-light)] text-[var(--ff-primary)]"
              icon={ClipboardCheck}
            />
            <StatCard
              label="Pass Rate"
              value={`${passRate}%`}
              valueClass="text-[#337A63]"
              hint={`${passCount} passed successfully`}
              iconClass="bg-emerald-50 text-[#337A63]"
              icon={CheckCircle2}
            />
            <StatCard
              label="Failures / Defects"
              value={failCount}
              valueClass="text-[#A64C23]"
              hint="Quarantined for review"
              iconClass="bg-red-50 text-[#A64C23]"
              icon={XCircle}
            />
            <StatCard
              label="Conditional / Hold"
              value={holdCount}
              valueClass="text-[#F5763C]"
              hint="Awaiting metallurgical review"
              iconClass="bg-orange-50 text-[#F5763C]"
              icon={Clock}
            />
          </div>

          {/* Inspections table */}
          <section className="ff-card overflow-hidden">
            <div className="flex flex-col gap-4 border-b border-[var(--ff-border-light)] p-5 lg:flex-row lg:items-center lg:justify-between">
              <div className="shrink-0">
                <h2 className="text-base font-bold text-[var(--ff-text)]">
                  Quality Inspections
                </h2>
                <p className="mt-1 text-sm text-[var(--ff-text-muted)]">
                  {filteredInspections.length}{' '}
                  {filteredInspections.length === 1
                    ? 'inspection'
                    : 'inspections'}{' '}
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
                    placeholder="Search batch, product, heat no or inspector..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="ff-input pl-9"
                    aria-label="Search inspections"
                  />
                </div>

                <select
                  value={resultFilter}
                  onChange={(e) => setResultFilter(e.target.value)}
                  className="ff-input"
                  aria-label="Filter by result"
                >
                  <option value="All">All Results</option>
                  <option value="PASS">PASS</option>
                  <option value="CONDITIONAL_PASS">CONDITIONAL PASS</option>
                  <option value="HOLD">HOLD</option>
                  <option value="FAIL">FAIL</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className={`${tableClass} min-w-[1150px]`}>
                <colgroup>
                  <col style={{ width: '13%' }} />
                  <col style={{ width: '16%' }} />
                  <col style={{ width: '11%' }} />
                  <col style={{ width: '10%' }} />
                  <col style={{ width: '12%' }} />
                  <col style={{ width: '14%' }} />
                  <col style={{ width: '12%' }} />
                  <col style={{ width: '12%' }} />
                </colgroup>

                <thead>
                  <tr>
                    <th>Batch Number</th>
                    <th>Product & Grade</th>
                    <th>Heat Number</th>
                    <th>Date</th>
                    <th>Parameters Checked</th>
                    <th>Result</th>
                    <th>Inspector</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredInspections.map((insp) => {
                    const bNumber = insp.batch?.batchNumber || '—';
                    const prodName = insp.batch?.product?.name || '—';
                    const heatNo = insp.batch?.heatNumber || '—';
                    const paramCount = insp.parameters?.length || 0;
                    const dateStr = insp.inspectionDate
                      ? new Date(insp.inspectionDate).toLocaleDateString()
                      : '—';
                    const inspUser = insp.inspector?.name || 'QC Inspector';

                    return (
                      <tr
                        key={insp._id || insp.id}
                        className="transition-colors hover:bg-slate-50/70"
                      >
                        <td className="truncate font-semibold text-[var(--ff-primary)]">
                          {bNumber}
                        </td>

                        <td>
                          <div
                            className="truncate font-medium text-[var(--ff-text)]"
                            title={prodName}
                          >
                            {prodName}
                          </div>
                          {insp.batch?.product?.productCode && (
                            <div className="mt-0.5 text-xs text-[var(--ff-text-muted)]">
                              {insp.batch.product.productCode}
                            </div>
                          )}
                        </td>

                        <td>
                          <span className="inline-block whitespace-nowrap rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-700">
                            {heatNo}
                          </span>
                        </td>

                        <td className="whitespace-nowrap text-xs">{dateStr}</td>

                        <td>
                          <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                            <FileCheck2 size={12} />
                            {paramCount} Tests
                          </span>
                        </td>

                        <td className="whitespace-nowrap">
                          <ResultPill result={insp.result} />
                        </td>

                        <td>
                          <span
                            className="block truncate text-xs text-[var(--ff-text-muted)]"
                            title={inspUser}
                          >
                            {inspUser}
                          </span>
                        </td>

                        <td>
                          {/* Fixed slots: View, Edit and Delete icons line up in every row */}
                          <div className="flex items-center justify-center translate-x-9 gap-1">
                            <span className="flex h-8 w-8 items-center justify-center">
                              <button
                                type="button"
                                onClick={() => setSelectedInspection(insp)}
                                className="rounded-md p-2 text-[var(--ff-text-muted)] transition hover:bg-slate-100 hover:text-[var(--ff-primary)]"
                                title="View Parameters & Report"
                                aria-label={`View inspection for ${bNumber}`}
                              >
                                <Eye size={16} />
                              </button>
                            </span>

                            <span className="flex h-8 w-8 items-center justify-center">
                              {canRecord && (
                                <button
                                  type="button"
                                  onClick={() => openEdit(insp)}
                                  className="rounded-md p-2 text-[var(--ff-text-muted)] transition hover:bg-slate-100 hover:text-[var(--ff-primary)]"
                                  title="Edit inspection"
                                  aria-label={`Edit inspection for ${bNumber}`}
                                >
                                  <Pencil size={16} />
                                </button>
                              )}
                            </span>

                            <span className="flex h-8 w-8 items-center justify-center">
                              {canDelete && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteInspection(insp._id)}
                                  className="rounded-md p-2 text-[var(--ff-text-muted)] transition hover:bg-red-50 hover:text-red-600"
                                  title="Delete"
                                  aria-label={`Delete inspection for ${bNumber}`}
                                >
                                  <Trash2 size={16} />
                                </button>
                              )}
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}

                  {filteredInspections.length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-14 text-center">
                        <div className="mx-auto flex max-w-sm flex-col items-center">
                          <div className="rounded-full bg-[#FFF0E7] p-4">
                            <ClipboardCheck
                              size={28}
                              className="text-[var(--ff-primary)]"
                            />
                          </div>

                          <p className="mt-4 text-sm font-semibold text-[var(--ff-text)]">
                            {inspections.length === 0
                              ? 'No quality inspections yet'
                              : 'No matching inspections found'}
                          </p>

                          <p className="mt-1 text-xs text-[var(--ff-text-muted)]">
                            {inspections.length === 0
                              ? 'Record your first inspection to get started.'
                              : 'Try changing your search or filters.'}
                          </p>

                          {hasFilters && (
                            <button
                              type="button"
                              onClick={() => {
                                setSearch('');
                                setResultFilter('All');
                              }}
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

            <div className="flex flex-col gap-2 border-t border-[var(--ff-border-light)] px-5 py-3 text-xs text-[var(--ff-text-muted)] sm:flex-row sm:items-center sm:justify-between">
              <span>
                Showing {filteredInspections.length} of {inspections.length}{' '}
                inspections
              </span>
              
            </div>
          </section>
        </>
      )}

      {/* RECORD / EDIT INSPECTION MODAL */}
      {showModal && (
        <Modal
          size="max-w-3xl"
          title={
            editingInspection
              ? 'Edit Quality Inspection'
              : 'Record Quality Inspection'
          }
          subtitle="Test sample against dimensional and metallurgical tolerances."
          onClose={closeModal}
        >
          <form onSubmit={handleSaveInspection} className="space-y-4">
            {formError && <FormError message={formError} />}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField label="Production Batch *">
                <select
                  value={form.batch}
                  onChange={(e) => updateField('batch', e.target.value)}
                  className="ff-input"
                  required
                >
                  <option value="">-- Select Production Batch --</option>
                  {form.batch && !batches.some((b) => b._id === form.batch) && (
                    <option value={form.batch}>
                      {editingInspection?.batch?.batchNumber || 'Current batch'}
                    </option>
                  )}
                  {batches.map((b) => (
                    <option key={b._id} value={b._id}>
                      {b.batchNumber} - {b.product?.name || 'Product'} (Heat:{' '}
                      {b.heatNumber})
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label="Inspection Date *">
                <input
                  type="date"
                  value={form.inspectionDate}
                  onChange={(e) => updateField('inspectionDate', e.target.value)}
                  className="ff-input"
                  required
                />
              </FormField>
            </div>

            {/* Parameters */}
            <div className="space-y-3 rounded-xl border border-[var(--ff-border)] bg-slate-50/50 p-4">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--ff-text-secondary)]">
                  Quality Parameters ({form.parameters.length})
                </h4>
                <button
                  type="button"
                  onClick={handleAddParam}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--ff-primary)] hover:underline"
                >
                  <Plus size={14} /> Add Parameter
                </button>
              </div>

              {/* Column labels (desktop only) */}
              <div className="hidden grid-cols-12 gap-2 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--ff-text-muted)] sm:grid">
                <span className="col-span-3">Parameter</span>
                <span className="col-span-3">Specification</span>
                <span className="col-span-3">Measured</span>
                <span className="col-span-2">Result</span>
                <span className="col-span-1" />
              </div>

              <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                {form.parameters.length === 0 && (
                  <p className="rounded-lg border border-dashed border-slate-300 bg-white p-4 text-center text-xs text-[var(--ff-text-muted)]">
                    No parameters added. Use “Add Parameter” to add a test.
                  </p>
                )}

                {form.parameters.map((param, index) => (
                  <div
                    key={index}
                    className="grid grid-cols-1 items-center gap-2 rounded-lg border border-slate-200 bg-white p-2.5 sm:grid-cols-12"
                  >
                    <div className="sm:col-span-3">
                      <input
                        type="text"
                        placeholder="Parameter Name"
                        value={param.name}
                        onChange={(e) =>
                          handleUpdateParam(index, 'name', e.target.value)
                        }
                        className="ff-input py-1.5 text-xs"
                        aria-label="Parameter name"
                        required
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <input
                        type="text"
                        placeholder="Specification"
                        value={param.specification}
                        onChange={(e) =>
                          handleUpdateParam(index, 'specification', e.target.value)
                        }
                        className="ff-input py-1.5 text-xs"
                        aria-label="Specification"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <input
                        type="text"
                        placeholder="Measured"
                        value={param.actualValue}
                        onChange={(e) =>
                          handleUpdateParam(index, 'actualValue', e.target.value)
                        }
                        className="ff-input py-1.5 text-xs"
                        aria-label="Measured value"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <select
                        value={param.status}
                        onChange={(e) =>
                          handleUpdateParam(index, 'status', e.target.value)
                        }
                        className="ff-input py-1.5 text-xs"
                        aria-label="Parameter result"
                      >
                        <option value="PASS">PASS</option>
                        <option value="FAIL">FAIL</option>
                      </select>
                    </div>
                    <div className="flex justify-end sm:col-span-1">
                      <button
                        type="button"
                        onClick={() => handleRemoveParam(index)}
                        className="rounded-md p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-500"
                        title="Remove Parameter"
                        aria-label="Remove parameter"
                      >
                        <X size={15} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Overall result and remarks */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField label="Overall Inspection Result *">
                <select
                  value={form.result}
                  onChange={(e) => updateField('result', e.target.value)}
                  className="ff-input font-semibold"
                  required
                >
                  <option value="PASS">PASS - Certified for dispatch</option>
                  <option value="CONDITIONAL_PASS">
                    CONDITIONAL PASS - Minor deviation
                  </option>
                  <option value="HOLD">HOLD - Pending metallurgist review</option>
                  <option value="FAIL">FAIL - Reject / Rework required</option>
                </select>
              </FormField>

              <FormField label="Remarks / Observations">
                <input
                  type="text"
                  placeholder="Surface appearance, microstructure notes..."
                  value={form.remarks}
                  onChange={(e) => updateField('remarks', e.target.value)}
                  className="ff-input"
                />
              </FormField>
            </div>

            <ModalFooter>
              <button
                type="button"
                onClick={closeModal}
                className="ff-btn-secondary"
                disabled={submitting}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="ff-btn-primary"
              >
                {submitting ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <CheckCircle2 size={16} />
                )}
                {submitting
                  ? 'Saving...'
                  : editingInspection
                    ? 'Save Changes'
                    : 'Save Inspection'}
              </button>
            </ModalFooter>
          </form>
        </Modal>
      )}

      {/* INSPECTION DETAILS MODAL */}
      {selectedInspection && (
        <Modal
          size="max-w-2xl"
          title={`Inspection Details: ${
            selectedInspection.batch?.batchNumber || 'Batch'
          }`}
          subtitle={`Product: ${
            selectedInspection.batch?.product?.name || 'Component'
          } | Heat: ${selectedInspection.batch?.heatNumber || '—'}`}
          onClose={() => setSelectedInspection(null)}
        >
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-[var(--ff-text-muted)]">
                Overall result:
              </span>
              <ResultPill result={selectedInspection.result} />
            </div>

            <div className="grid grid-cols-1 gap-3 rounded-lg border bg-slate-50 p-3 text-xs sm:grid-cols-2">
              <div>
                <span className="text-[var(--ff-text-muted)]">
                  Inspection Date:
                </span>
                <p className="mt-0.5 font-semibold text-[var(--ff-text)]">
                  {selectedInspection.inspectionDate
                    ? new Date(
                        selectedInspection.inspectionDate
                      ).toLocaleDateString()
                    : '—'}
                </p>
              </div>
              <div>
                <span className="text-[var(--ff-text-muted)]">
                  Certified Inspector:
                </span>
                <p className="mt-0.5 font-semibold text-[var(--ff-text)]">
                  {selectedInspection.inspector?.name || 'QC Inspector'} (
                  {String(
                    selectedInspection.inspector?.role || 'QUALITY_MANAGER'
                  ).replace(/_/g, ' ')}
                  )
                </p>
              </div>
            </div>

            <div>
              <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-[var(--ff-text-secondary)]">
                Measured Test Parameters
              </h4>

              <div className="overflow-x-auto rounded-lg border">
                <table className="w-full min-w-[480px] text-xs">
                  <thead className="border-b bg-slate-50 text-[var(--ff-text-muted)]">
                    <tr>
                      <th className="px-3 py-2 text-left">Test</th>
                      <th className="px-3 py-2 text-left">Specification</th>
                      <th className="px-3 py-2 text-left">Measured Value</th>
                      <th className="px-3 py-2 text-right">Result</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(selectedInspection.parameters || []).length === 0 && (
                      <tr>
                        <td
                          colSpan={4}
                          className="px-3 py-6 text-center text-[var(--ff-text-muted)]"
                        >
                          No parameters recorded.
                        </td>
                      </tr>
                    )}

                    {selectedInspection.parameters?.map((p, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/50">
                        <td className="px-3 py-2 font-semibold text-[var(--ff-text)]">
                          {p.name}
                        </td>
                        <td className="px-3 py-2 text-[var(--ff-text-muted)]">
                          {p.specification || '—'}
                        </td>
                        <td className="px-3 py-2 font-mono font-medium">
                          {p.actualValue || '—'}
                        </td>
                        <td className="px-3 py-2 text-right">
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              p.status === 'PASS'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-red-50 text-red-700'
                            }`}
                          >
                            {p.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {selectedInspection.remarks && (
              <div className="rounded-lg border border-orange-200/50 bg-orange-50/40 p-3">
                <span className="mb-1 block text-xs font-semibold text-[var(--ff-text-secondary)]">
                  Inspector Remarks:
                </span>
                <p className="break-words text-xs text-[var(--ff-text)]">
                  {selectedInspection.remarks}
                </p>
              </div>
            )}
          </div>

          <ModalFooter>
            <button
              type="button"
              onClick={() => setSelectedInspection(null)}
              className="ff-btn-secondary"
            >
              Close
            </button>

            {canRecord && (
              <button
                type="button"
                onClick={() => openEdit(selectedInspection)}
                className="ff-btn-primary"
              >
                <Pencil size={15} />
                Edit
              </button>
            )}
          </ModalFooter>
        </Modal>
      )}

      <Toast toast={toast} onClose={closeToast} />
    </div>
  );
}

/* ---------- Reusable components ---------- */

function useEscape(handler) {
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') handler();
    };

    document.addEventListener('keydown', onKeyDown);

    return () => document.removeEventListener('keydown', onKeyDown);
  }, [handler]);
}

function ResultPill({ result }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold ${
        resultStyles[result] || 'border-slate-200 bg-slate-100 text-slate-700'
      }`}
    >
      {formatResult(result)}
    </span>
  );
}

function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  iconClass,
  valueClass = 'text-[var(--ff-text)]',
}) {
  return (
    <div className="ff-card flex items-start justify-between gap-3 p-5">
      <div className="flex min-w-0 flex-col gap-1.5">
        <p className="text-sm font-medium text-[var(--ff-text-muted)]">
          {label}
        </p>

        <h3 className={`text-3xl font-bold leading-none ${valueClass}`}>
          {value}
        </h3>

        <p className="mt-1 text-xs text-[var(--ff-text-muted)]">{hint}</p>
      </div>

      <div className={`shrink-0 rounded-lg p-2 ${iconClass}`}>
        <Icon size={20} />
      </div>
    </div>
  );
}

function FormField({ label, children }) {
  return (
    <div className="space-y-1.5">
      <label className="block text-sm font-medium text-[var(--ff-text)]">
        {label}
      </label>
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

function Modal({ title, subtitle, onClose, children, size = 'max-w-2xl' }) {
  useEscape(onClose);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className={`flex max-h-[90vh] w-full ${size} flex-col overflow-hidden rounded-xl bg-white shadow-2xl`}
      >
        <div className="flex shrink-0 items-start justify-between border-b border-[var(--ff-border)] bg-white px-5 py-4">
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

export default Quality;
