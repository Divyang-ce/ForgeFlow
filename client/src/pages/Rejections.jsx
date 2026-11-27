import { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Pencil,
  Plus,
  X,
  Eye,
  PackageX,
  CheckCircle2,
  Clock,
  Filter,
  RefreshCw,
  Trash2,
  Loader2,
  Wrench,
  Flame,
  Factory,
  AlertCircle,
} from 'lucide-react';

import PageHeader from '../components/layout/PageHeader';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

const actionStyles = {
  REWORK: 'bg-amber-50 text-amber-700 border-amber-200',
  SCRAP: 'bg-red-50 text-red-700 border-red-200',
  HOLD: 'bg-slate-100 text-slate-700 border-slate-200',
};

const stagesList = [
  'CUTTING',
  'HEATING',
  'FORGING',
  'TRIMMING',
  'HEAT_TREATMENT',
  'MACHINING',
  'INSPECTION',
  'OTHER',
];

// Same table styling used on the Production page:
// equal cell padding, first column left, everything else centered.
const tableClass =
  'ff-table w-full table-fixed [&_td]:!px-5 [&_th]:!px-5 [&_td]:align-middle [&_th]:!text-center [&_td]:!text-center [&_th:first-child]:!text-left [&_td:first-child]:!text-left';

// A fresh, empty rejection form
const blankForm = () => ({
  batch: '',
  quantity: '',
  reason: 'Dimensional Defect',
  stage: 'FORGING',
  action: 'REWORK',
  remarks: '',
});

function Rejections() {
  const { user } = useAuth();

  // Same rules as the backend: ADMIN, PRODUCTION_MANAGER and QUALITY_MANAGER can log,
  // ADMIN and QUALITY_MANAGER can edit, only ADMIN can delete
  const canLog = ['ADMIN', 'PRODUCTION_MANAGER', 'QUALITY_MANAGER'].includes(user?.role);
  const canEdit = ['ADMIN', 'QUALITY_MANAGER'].includes(user?.role);
  const canDelete = user?.role === 'ADMIN';

  const [rejections, setRejections] = useState([]);
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState('All');
  const [actionFilter, setActionFilter] = useState('All');
  const [showModal, setShowModal] = useState(false);
  const [selectedRejection, setSelectedRejection] = useState(null);
  const [editingRejection, setEditingRejection] = useState(null);

  // Form State
  const [form, setForm] = useState({
    batch: '',
    quantity: '',
    reason: 'Dimensional Defect',
    stage: 'FORGING',
    action: 'REWORK',
    remarks: '',
  });

  // =========================================================
  // 1. FETCH REJECTIONS AND BATCHES
  // =========================================================
  const fetchData = async () => {
    setLoading(true);
    setError('');
    try {
      const [rejRes, batchRes] = await Promise.allSettled([
        api.get('/rejections'),
        api.get('/production-batches'),
      ]);

      if (rejRes.status === 'fulfilled' && rejRes.value.data) {
        setRejections(rejRes.value.data.rejections || rejRes.value.data.data || []);
      }
      if (batchRes.status === 'fulfilled' && batchRes.value.data) {
        setBatches(batchRes.value.data.batches || batchRes.value.data.data || []);
      }
    } catch {
      setError('Failed to fetch rejections or batches.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // =========================================================
  // 2. FILTERS & METRICS
  // =========================================================
  const filteredRejections = useMemo(() => {
    return rejections.filter((item) => {
      const q = search.toLowerCase();
      const bNumber = item.batch?.batchNumber || item.batch || '';
      const prodName = item.batch?.product?.name || '';
      const reason = item.reason || '';
      const reportedBy = item.reportedBy?.name || '';

      const matchesSearch = [bNumber, prodName, reason, reportedBy].some((val) =>
        String(val).toLowerCase().includes(q)
      );

      const matchesStage =
        stageFilter === 'All' || String(item.stage).toUpperCase() === stageFilter.toUpperCase();

      const matchesAction =
        actionFilter === 'All' || String(item.action).toUpperCase() === actionFilter.toUpperCase();

      return matchesSearch && matchesStage && matchesAction;
    });
  }, [rejections, search, stageFilter, actionFilter]);

  const totalRejectedQty = rejections.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
  const scrapQty = rejections
    .filter((i) => i.action === 'SCRAP')
    .reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
  const reworkQty = rejections
    .filter((i) => i.action === 'REWORK')
    .reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
  const holdQty = rejections
    .filter((i) => i.action === 'HOLD')
    .reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);

  const hasFilters = Boolean(search) || stageFilter !== 'All' || actionFilter !== 'All';

  const clearFilters = () => {
    setSearch('');
    setStageFilter('All');
    setActionFilter('All');
  };

  // =========================================================
  // 3. MODAL CONTROLS
  // =========================================================
  const openCreate = () => {
    setEditingRejection(null);
    setForm(blankForm());
    setShowModal(true);
  };

  const openEdit = (rejection) => {
    setEditingRejection(rejection);
    setForm({
      batch: rejection.batch?._id || rejection.batch || '',
      quantity: String(rejection.quantity ?? ''),
      reason: rejection.reason || '',
      stage: rejection.stage || 'FORGING',
      action: rejection.action || 'REWORK',
      remarks: rejection.remarks || '',
    });
    setSelectedRejection(null);
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingRejection(null);
  };

  const handleCloseModal = () => {
    if (submitting) return;
    closeModal();
  };

  // =========================================================
  // 4. SAVE REJECTION (log new, or save changes to existing)
  // =========================================================
  const handleSaveRejection = async (e) => {
    e.preventDefault();

    if (!form.batch) {
      alert('Please select a production batch.');
      return;
    }

    const qty = Number(form.quantity);

    if (!qty || qty <= 0) {
      alert('Rejection quantity must be a positive number.');
      return;
    }

    setSubmitting(true);

    try {
      const payload = {
        batch: form.batch,
        quantity: qty,
        reason: form.reason.trim(),
        stage: form.stage,
        action: form.action,
        remarks: form.remarks.trim(),
      };

      const res = editingRejection
        ? await api.put(`/rejections/${editingRejection._id}`, payload)
        : await api.post('/rejections', payload);

      if (res.data?.success) {
        closeModal();
        setForm(blankForm());
        await fetchData();
      }
    } catch (err) {
      alert(
        err.response?.data?.message ||
        (editingRejection
          ? 'Failed to update rejection.'
          : 'Failed to record rejection.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  // =========================================================
  // 5. DELETE REJECTION
  // =========================================================
  const handleDeleteRejection = async (id) => {
    if (!window.confirm('Are you sure you want to delete this rejection log?')) return;
    try {
      await api.delete(`/rejections/${id}`);
      setRejections((prev) => prev.filter((i) => i._id !== id));
      if (selectedRejection?._id === id) setSelectedRejection(null);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete rejection.');
    }
  };

  // =========================================================
  // UI
  // =========================================================
  return (
    <div className="ff-page space-y-6">
      <PageHeader
        title="Rejection & Scrap Management"
        description="Log defective forgeings, classify scrap vs rework, and pinpoint root-cause process stages."
        breadcrumbs={['Operations', 'Rejections']}
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={fetchData}
              disabled={loading}
              className="ff-btn-secondary"
              title="Refresh"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              Refresh
            </button>
            {canLog && (
              <button
                type="button"
                onClick={openCreate}
                className="ff-btn-primary"
              >
                <Plus size={16} />
                Log rejection
              </button>
            )}
          </div>
        }
      />

      {error && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-lg bg-[#F9EBE5] px-4 py-3 text-sm text-[#A64C23] sm:flex-row sm:items-center sm:justify-between"
        >
          <span className="flex items-start gap-2">
            <AlertCircle size={16} className="mt-0.5 shrink-0" />
            {error}
          </span>

          <button type="button" onClick={fetchData} className="ff-btn-secondary">
            <RefreshCw size={14} />
            Try again
          </button>
        </div>
      )}

      {/* Summary KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          title="Total Defect Volume"
          value={`${totalRejectedQty} PCS/KG`}
          subtitle={`${rejections.length} incidents reported`}
          icon={PackageX}
        />

        <SummaryCard
          title="Permanent Scrap"
          value={scrapQty}
          subtitle="Non-recoverable material"
          icon={Flame}
          tone="danger"
        />

        <SummaryCard
          title="Reworkable Quantity"
          value={reworkQty}
          subtitle="Can be remachined or treated"
          icon={Wrench}
          tone="warning"
        />

        <SummaryCard
          title="Hold / Under Audit"
          value={holdQty}
          subtitle="Quarantined for metallurgical review"
          icon={Clock}
          tone="muted"
        />
      </section>

      {/* Rejections Table */}
      <section className="ff-card overflow-hidden">
        {/* Header + Search and filters in one row */}
        <div className="flex flex-col justify-between gap-4 border-b border-[var(--ff-border-light)] p-5 xl:flex-row xl:items-center">
          <div className="shrink-0">
            <h2 className="text-base font-bold text-[var(--ff-text)]">
              Rejection log
            </h2>
            <p className="mt-1 text-sm text-[var(--ff-text-muted)]">
              {filteredRejections.length}{' '}
              {filteredRejections.length === 1 ? 'incident' : 'incidents'} found
            </p>
          </div>

          <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-3 xl:max-w-3xl">
            <div className="relative">
              <Search
                size={16}
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ff-text-muted)]"
              />

              <input
                type="text"
                aria-label="Search rejections"
                placeholder="Search batch, product, reason..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="ff-input pl-9"
              />
            </div>

            <select
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value)}
              className="ff-input"
              aria-label="Filter by stage"
            >
              <option value="All">All stages</option>
              {stagesList.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            <select
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              className="ff-input"
              aria-label="Filter by action"
            >
              <option value="All">All actions</option>
              <option value="REWORK">REWORK</option>
              <option value="SCRAP">SCRAP</option>
              <option value="HOLD">HOLD</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className={`${tableClass} min-w-[1300px]`}>
            <colgroup>
              <col style={{ width: '12%' }} />
              <col style={{ width: '17%' }} />
              <col style={{ width: '11%' }} />
              <col style={{ width: '15%' }} />
              <col style={{ width: '11%' }} />
              <col style={{ width: '12%' }} />
              <col style={{ width: '10%' }} />
              <col style={{ width: '12%' }} />
            </colgroup>

            <thead>
              <tr>
                <th>Batch Number</th>
                <th>Product</th>
                <th>Defect Quantity</th>
                <th>Reason</th>
                <th>Process Stage</th>
                <th>Action Disposition</th>
                <th>Reported By</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-14 text-center">
                    <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-[#F5763C]/20 border-t-[#F5763C]" />
                    <p className="mt-4 text-sm font-semibold text-[var(--ff-text)]">
                      Loading rejection data...
                    </p>
                    <p className="mt-1 text-xs text-[var(--ff-text-muted)]">
                      Please wait while we fetch your rejection records.
                    </p>
                  </td>
                </tr>
              ) : filteredRejections.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-14 text-center">
                    <div className="mx-auto flex max-w-sm flex-col items-center">
                      <div className="rounded-full bg-[#FFF0E7] p-4">
                        <PackageX
                          size={28}
                          className="text-[var(--ff-primary)]"
                        />
                      </div>

                      <p className="mt-4 text-sm font-semibold text-[var(--ff-text)]">
                        {rejections.length === 0
                          ? 'No rejections logged yet'
                          : 'No matching rejections found'}
                      </p>

                      <p className="mt-1 text-xs text-[var(--ff-text-muted)]">
                        {rejections.length === 0
                          ? 'Logged scrap and rework incidents will appear here.'
                          : 'No rejections found matching your search.'}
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
              ) : (
                filteredRejections.map((rej) => {
                  const bNumber = rej.batch?.batchNumber || '—';
                  const prodName = rej.batch?.product?.name || '—';
                  const reporter = rej.reportedBy?.name || 'Operator';

                  return (
                    <tr
                      key={rej._id || rej.id}
                      className="transition-colors hover:bg-slate-50/70"
                    >
                      <td>
                        <span className="font-semibold text-[var(--ff-primary-dark)]">
                          {bNumber}
                        </span>
                      </td>

                      <td>
                        <p
                          className="truncate font-medium text-[var(--ff-text)]"
                          title={prodName}
                        >
                          {prodName}
                        </p>
                        {rej.batch?.heatNumber && (
                          <div className="mt-1">
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-700">
                              {rej.batch.heatNumber}
                            </span>
                          </div>
                        )}
                      </td>

                      <td className="whitespace-nowrap">
                        <span className="text-sm font-bold text-[var(--ff-text)]">
                          {rej.quantity}
                        </span>{' '}
                        <span className="text-xs text-[var(--ff-text-muted)]">
                          units
                        </span>
                      </td>

                      <td>
                        <p
                          className="line-clamp-2 text-xs leading-5 text-[var(--ff-text)]"
                          title={rej.reason}
                        >
                          {rej.reason}
                        </p>
                      </td>

                      <td>
                        <span className="inline-block break-words rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-700">
                          {String(rej.stage || '').replace(/_/g, ' ')}
                        </span>
                      </td>

                      <td className="whitespace-nowrap">
                        <StatusPill status={rej.action} />
                      </td>

                      <td>
                        <span
                          className="block truncate text-sm text-[var(--ff-text)]"
                          title={reporter}
                        >
                          {reporter}
                        </span>
                      </td>

                      <td>
                        {/* Every icon has its own fixed slot, so View sits under View,
                            Edit under Edit, Delete under Delete in every row
                            (empty slot when an action is not available). */}
                        <div className="flex items-center justify-center gap-1">
                          <span className="flex h-8 w-8 items-center justify-center">
                            <button
                              type="button"
                              onClick={() => setSelectedRejection(rej)}
                              className="rounded-md p-2 text-slate-500 transition hover:bg-orange-50 hover:text-[var(--ff-primary)]"
                              title="View Incident Details"
                              aria-label={`View rejection for ${rej.batch?.batchNumber || 'batch'}`}
                            >
                              <Eye size={16} />
                            </button>
                          </span>

                          <span className="flex h-8 w-8 items-center justify-center">
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => openEdit(rej)}
                                className="rounded-md p-2 text-slate-500 transition hover:bg-emerald-50 hover:text-emerald-700"
                                title="Edit rejection"
                                aria-label={`Edit rejection for ${rej.batch?.batchNumber || 'batch'}`}
                              >
                                <Pencil size={16} />
                              </button>
                            )}
                          </span>

                          <span className="flex h-8 w-8 items-center justify-center">
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => handleDeleteRejection(rej._id)}
                                className="rounded-md p-2 text-red-500 transition hover:bg-red-50 hover:text-red-600"
                                title="Delete"
                                aria-label={`Delete rejection for ${rej.batch?.batchNumber || 'batch'}`}
                              >
                                <Trash2 size={16} />
                              </button>
                            )}
                          </span>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col justify-between gap-2 border-t border-[var(--ff-border-light)] px-5 py-3 text-xs text-[var(--ff-text-muted)] sm:flex-row sm:items-center">
          <span>
            Showing {filteredRejections.length} of {rejections.length} rejections
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            Live sync with MongoDB & Production Engine
          </span>
        </div>
      </section>

      {/* =========================================================
          MODAL 1: LOG / EDIT REJECTION
          ========================================================= */}
      {showModal && (
        <Modal
          size="max-w-lg"
          title={
            editingRejection
              ? 'Edit Manufacturing Rejection'
              : 'Log Manufacturing Rejection'
          }
          subtitle="Record scrap or rework volume to preserve batch yield accuracy."
          onClose={handleCloseModal}
        >
          <form onSubmit={handleSaveRejection} className="space-y-4">
            <FormField icon={Factory} label="Production Batch *">
              <select
                value={form.batch}
                onChange={(e) => setForm({ ...form, batch: e.target.value })}
                className="ff-input w-full"
                required
              >
                <option value="">-- Select Production Batch --</option>
                {form.batch && !batches.some((b) => b._id === form.batch) && (
                  <option value={form.batch}>
                    {editingRejection?.batch?.batchNumber || 'Current batch'}
                  </option>
                )}
                {batches.map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.batchNumber} - {b.product?.name || 'Product'} (Rejected Cap: {b.rejectedQuantity || 0})
                  </option>
                ))}
              </select>
            </FormField>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField icon={PackageX} label="Rejection Quantity *">
                <input
                  type="number"
                  min="1"
                  placeholder="e.g. 15"
                  value={form.quantity}
                  onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                  className="ff-input w-full"
                  required
                />
              </FormField>

              <FormField icon={Filter} label="Manufacturing Stage *">
                <select
                  value={form.stage}
                  onChange={(e) => setForm({ ...form, stage: e.target.value })}
                  className="ff-input w-full"
                  required
                >
                  {stagesList.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </FormField>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField icon={AlertCircle} label="Reason for Defect *">
                <input
                  type="text"
                  placeholder="e.g. Dimensional Defect, Surface Crack"
                  value={form.reason}
                  onChange={(e) => setForm({ ...form, reason: e.target.value })}
                  className="ff-input w-full"
                  required
                />
              </FormField>

              <FormField icon={Wrench} label="Action Disposition *">
                <select
                  value={form.action}
                  onChange={(e) => setForm({ ...form, action: e.target.value })}
                  className="ff-input w-full font-semibold"
                  required
                >
                  <option value="REWORK">REWORK - Reheat / Remachine</option>
                  <option value="SCRAP">SCRAP - Discard to scrap yard</option>
                  <option value="HOLD">HOLD - Metallurgist review</option>
                </select>
              </FormField>
            </div>

            <FormField label="Investigation Remarks & Root Cause">
              <textarea
                rows={3}
                placeholder="Notes on die wear, overheating temperature, or tooling misalignment..."
                value={form.remarks}
                onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                className="ff-input w-full resize-y"
              />
            </FormField>

            <ModalFooter>
              <button
                type="button"
                onClick={handleCloseModal}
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
                  <Loader2 size={15} className="animate-spin" />
                ) : (
                  <CheckCircle2 size={15} />
                )}
                {editingRejection ? 'Save Changes' : 'Save Rejection'}
              </button>
            </ModalFooter>
          </form>
        </Modal>
      )}

      {/* =========================================================
          MODAL 2: REJECTION DETAILS
          ========================================================= */}
      {selectedRejection && (
        <Modal
          size="max-w-md"
          title={`Defect Incident: ${selectedRejection.batch?.batchNumber || 'Batch'}`}
          subtitle={`Product: ${selectedRejection.batch?.product?.name || 'Component'} | Heat: ${
            selectedRejection.batch?.heatNumber || '—'
          }`}
          onClose={() => setSelectedRejection(null)}
        >
          <div className="mb-4 flex items-center gap-3">
            <div className="shrink-0 rounded-xl bg-[var(--ff-primary-light)] p-3">
              <PackageX size={24} className="text-[var(--ff-primary)]" />
            </div>

            <div className="min-w-0">
              <p className="truncate font-semibold text-[var(--ff-text)]">
                {selectedRejection.quantity} units rejected
              </p>
              <div className="mt-1.5">
                <StatusPill status={selectedRejection.action} />
              </div>
            </div>
          </div>

          <div className="space-y-2.5 text-sm">
            <DetailRow
              label="Defect Quantity"
              value={`${selectedRejection.quantity} units`}
            />
            <DetailRow
              label="Manufacturing Stage"
              value={String(selectedRejection.stage || '').replace(/_/g, ' ')}
            />
            <DetailRow
              label="Reported By"
              value={selectedRejection.reportedBy?.name || 'Operator'}
            />
            <DetailRow
              label="Report Date"
              value={
                selectedRejection.createdAt
                  ? new Date(selectedRejection.createdAt).toLocaleString()
                  : '—'
              }
            />
          </div>

          <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs font-medium text-[var(--ff-text-muted)]">
              Primary defect reason
            </p>
            <p className="mt-1 text-sm font-medium text-[var(--ff-text)]">
              {selectedRejection.reason}
            </p>
          </div>

          {selectedRejection.remarks && (
            <div className="mt-3 rounded-lg border border-orange-200/60 bg-orange-50/70 p-3">
              <p className="text-xs font-medium text-orange-700">
                Corrective investigation remarks
              </p>
              <p className="mt-1 text-sm text-orange-950">
                {selectedRejection.remarks}
              </p>
            </div>
          )}

          <ModalFooter>
            <button
              type="button"
              onClick={() => setSelectedRejection(null)}
              className="ff-btn-primary"
            >
              Close
            </button>
          </ModalFooter>
        </Modal>
      )}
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
        actionStyles[status] || 'border-slate-200 bg-slate-100 text-slate-700'
      }`}
    >
      {status}
    </span>
  );
}

const summaryToneStyles = {
  default: 'bg-[var(--ff-primary-light)] text-[var(--ff-primary-dark)]',
  danger: 'bg-red-50 text-red-600',
  warning: 'bg-amber-50 text-amber-700',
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

export default Rejections;
