import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Search,
  RefreshCw,
  Factory,
  PackageCheck,
  Clock,
  CheckCircle2,
  Eye,
  Sliders,
  X,
  QrCode,
  Download,
  Printer,
  AlertTriangle,
  AlertCircle,
  Boxes,
  Cpu,
  UserCheck,
  Ban,
} from 'lucide-react';
import PageHeader from '../components/layout/PageHeader';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

const statusStyles = {
  Completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'In Progress': 'bg-orange-50 text-orange-700 border-orange-200',
  Planned: 'bg-slate-100 text-slate-600 border-slate-200',
  'On Hold': 'bg-amber-50 text-amber-700 border-amber-200',
  Cancelled: 'bg-red-50 text-red-700 border-red-200',
};

const initialCreateForm = {
  batchNumber: '',
  productId: '',
  rawMaterialId: '',
  machineId: '',
  operatorId: '',
  inputQuantity: '',
  productionDate: new Date().toISOString().slice(0, 10),
  status: 'IN_PROGRESS',
  remarks: '',
};

// Same table styling used on the other pages:
// equal cell padding, first column left, everything else centered.
const tableClass =
  'ff-table w-full table-fixed [&_td]:!px-5 [&_th]:!px-5 [&_td]:align-middle [&_th]:!text-center [&_td]:!text-center [&_th:first-child]:!text-left [&_td:first-child]:!text-left';

function Production() {
  const { user } = useAuth();

  // Same rules as the backend: ADMIN and PRODUCTION_MANAGER create, update and cancel batches.
  // Everyone else can view batches and print QR codes.
  const canManageProduction = ['ADMIN', 'PRODUCTION_MANAGER'].includes(user?.role);

  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [cancellingId, setCancellingId] = useState(null);
  const [toast, setToast] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  // Master dependencies for creating batches
  const [products, setProducts] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [machines, setMachines] = useState([]);
  const [operators, setOperators] = useState([]);
  const [depsLoading, setDepsLoading] = useState(false);

  // Create modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createSubmitting, setCreateSubmitting] = useState(false);
  const [createForm, setCreateForm] = useState(initialCreateForm);
  const [createError, setCreateError] = useState('');

  const [selectedBatch, setSelectedBatch] = useState(null);

  // Update Output / Progress Modal
  const [updatingBatch, setUpdatingBatch] = useState(null);
  const [updateSubmitting, setUpdateSubmitting] = useState(false);
  const [updateError, setUpdateError] = useState('');
  const [updateForm, setUpdateForm] = useState({
    goodQuantity: 0,
    rejectedQuantity: 0,
    status: 'IN_PROGRESS',
  });

  // QR Code Modal
  const [qrModal, setQrModal] = useState({
    isOpen: false,
    batch: null,
    loading: false,
    qrDataUrl: '',
    qrPayload: null,
    error: '',
  });

  const closeToast = useCallback(() => setToast(null), []);
  const showToast = (message, type = 'success') => setToast({ message, type });

  // =========================================================
  // 1. FETCH BATCHES FROM BACKEND
  // =========================================================
  const fetchBatches = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError('');

      const response = await api.get('/production-batches');
      const batchList = response.data?.batches;

      if (!Array.isArray(batchList)) {
        throw new Error('Invalid response from production batches API.');
      }

      const formattedBatches = batchList.map((batch) => ({
        id: batch._id,
        batchNumber: batch.batchNumber || batch._id,
        product: batch.product?.name || 'Unknown Product',
        productCode: batch.product?.productCode || '',
        materialGrade: batch.product?.materialGrade || '',
        productId: batch.product?._id,
        machine: batch.machine?.machineName || 'Unknown Machine',
        machineCode: batch.machine?.machineCode || '',
        machineId: batch.machine?._id,
        operator: batch.operator?.name || 'Unknown Operator',
        operatorId: batch.operator?._id,
        rawMaterial: batch.rawMaterial?.materialName || 'Steel',
        rawMaterialId: batch.rawMaterial?._id,
        heatNumber: batch.heatNumber || batch.rawMaterial?.heatNumber || 'N/A',
        planned: Number(batch.inputQuantity) || 0,
        good: Number(batch.goodQuantity) || 0,
        rejected: Number(batch.rejectedQuantity) || 0,
        yieldPercentage:
          batch.yieldPercentage !== undefined ? Number(batch.yieldPercentage) : 0,
        rejectionPercentage:
          batch.rejectionPercentage !== undefined
            ? Number(batch.rejectionPercentage)
            : 0,
        rawStatus: batch.status,
        status:
          {
            PLANNED: 'Planned',
            IN_PROGRESS: 'In Progress',
            COMPLETED: 'Completed',
            ON_HOLD: 'On Hold',
            CANCELLED: 'Cancelled',
          }[batch.status] ||
          batch.status ||
          'Unknown',
        date: batch.productionDate
          ? new Date(batch.productionDate).toISOString().slice(0, 10)
          : '',
      }));

      setBatches(formattedBatches);
    } catch (error) {
      setLoadError(
        error.response?.data?.message ||
          error.message ||
          'Failed to load production batches.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  // =========================================================
  // 2. FETCH DEPENDENCY DROPDOWNS (Products, Materials, Machines, Users)
  // =========================================================
  const fetchDependencies = useCallback(async () => {
    try {
      setDepsLoading(true);
      const [prodRes, matRes, machRes, userRes] = await Promise.allSettled([
        api.get('/products'),
        api.get('/raw-materials'),
        api.get('/machines'),
        api.get('/users'),
      ]);

      if (prodRes.status === 'fulfilled') {
        const prodData = prodRes.value.data?.products || [];
        setProducts(prodData.filter((p) => p.isActive !== false));
      }

      if (matRes.status === 'fulfilled') {
        const matData = matRes.value.data?.materials || [];
        // Only show materials that are AVAILABLE or PARTIALLY_USED with available stock > 0
        setMaterials(
          matData.filter(
            (m) =>
              m.status !== 'CONSUMED' && Number(m.availableQuantity || 0) > 0
          )
        );
      }

      if (machRes.status === 'fulfilled') {
        const machData = machRes.value.data?.machines || [];
        setMachines(machData.filter((m) => m.status === 'ACTIVE'));
      }

      if (userRes.status === 'fulfilled') {
        const userData =
          userRes.value.data?.data || userRes.value.data?.users || [];
        setOperators(userData.filter((u) => u.isActive !== false));
      }
    } catch (err) {
      console.error('Failed to load batch dependencies:', err);
    } finally {
      setDepsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBatches();

    // The dropdown data is only used by the "New batch" form, which only
    // ADMIN / PRODUCTION_MANAGER can open. Skipping it for other roles avoids
    // requests the server would refuse (for example /users for an OPERATOR).
    if (canManageProduction) {
      fetchDependencies();
    }
  }, [fetchBatches, fetchDependencies, canManageProduction]);

  // Open Create Batch Modal and suggest a batch number
  const handleOpenCreateModal = () => {
    const nextNumber = `BATCH-${new Date().getFullYear()}-${String(
      batches.length + 1
    ).padStart(3, '0')}`;

    setCreateForm({
      ...initialCreateForm,
      batchNumber: nextNumber,
      productionDate: new Date().toISOString().slice(0, 10),
    });
    setCreateError('');
    setShowCreateModal(true);
    fetchDependencies();
  };

  const closeCreateModal = () => {
    if (createSubmitting) return;
    setShowCreateModal(false);
    setCreateError('');
  };

  // Selected Raw Material Helper
  const selectedMaterial = useMemo(() => {
    return materials.find((m) => m._id === createForm.rawMaterialId) || null;
  }, [materials, createForm.rawMaterialId]);

  const updateCreateField = (field, value) => {
    setCreateForm((previous) => ({ ...previous, [field]: value }));
    setCreateError('');
  };

  // =========================================================
  // 3. CREATE PRODUCTION BATCH SUBMIT
  // =========================================================
  const handleCreateBatch = async (event) => {
    event.preventDefault();
    setCreateError('');

    if (
      !createForm.batchNumber.trim() ||
      !createForm.productId ||
      !createForm.rawMaterialId ||
      !createForm.machineId ||
      !createForm.operatorId ||
      !createForm.inputQuantity
    ) {
      setCreateError('Please complete all required fields (*).');
      return;
    }

    const inputQty = Number(createForm.inputQuantity);
    if (!Number.isFinite(inputQty) || inputQty <= 0) {
      setCreateError('Input quantity must be a positive number greater than 0.');
      return;
    }

    if (
      selectedMaterial &&
      inputQty > Number(selectedMaterial.availableQuantity || 0)
    ) {
      setCreateError(
        `Input quantity (${inputQty} KG) exceeds available stock (${selectedMaterial.availableQuantity} ${
          selectedMaterial.unit || 'KG'
        }) for ${selectedMaterial.materialName}.`
      );
      return;
    }

    try {
      setCreateSubmitting(true);

      const payload = {
        batchNumber: createForm.batchNumber.trim().toUpperCase(),
        product: createForm.productId,
        rawMaterial: createForm.rawMaterialId,
        heatNumber: selectedMaterial?.heatNumber || undefined,
        machine: createForm.machineId,
        operator: createForm.operatorId,
        inputQuantity: inputQty,
        goodQuantity: 0,
        rejectedQuantity: 0,
        productionDate: createForm.productionDate,
        status: createForm.status,
        remarks: createForm.remarks?.trim() || undefined,
      };

      const res = await api.post('/production-batches', payload);

      if (!res.data?.success) {
        throw new Error(res.data?.message || 'Failed to create production batch.');
      }

      setShowCreateModal(false);
      setCreateForm(initialCreateForm);
      await fetchBatches();
      await fetchDependencies();

      showToast(
        `Batch ${payload.batchNumber} created successfully! Stock has been deducted.`
      );
    } catch (error) {
      setCreateError(
        error.response?.data?.message ||
          error.message ||
          'Failed to create production batch.'
      );
    } finally {
      setCreateSubmitting(false);
    }
  };

  // =========================================================
  // 4. UPDATE BATCH OUTPUT (Good Qty, Rejected Qty, Status)
  // =========================================================
  const handleOpenUpdateModal = (batch) => {
    setUpdatingBatch(batch);
    setUpdateError('');
    setUpdateForm({
      goodQuantity: batch.good,
      rejectedQuantity: batch.rejected,
      status: batch.rawStatus || 'IN_PROGRESS',
    });
  };

  const closeUpdateModal = () => {
    if (updateSubmitting) return;
    setUpdatingBatch(null);
    setUpdateError('');
  };

  const handleUpdateBatchOutput = async (event) => {
    event.preventDefault();
    if (!updatingBatch) return;

    setUpdateError('');

    const good = Number(updateForm.goodQuantity) || 0;
    const rejected = Number(updateForm.rejectedQuantity) || 0;

    if (good < 0 || rejected < 0) {
      setUpdateError('Good and rejected quantities cannot be negative.');
      return;
    }

    if (good + rejected > updatingBatch.planned) {
      setUpdateError(
        `Total output (${good + rejected}) cannot exceed batch input quantity (${updatingBatch.planned}).`
      );
      return;
    }

    try {
      setUpdateSubmitting(true);
      const res = await api.put(`/production-batches/${updatingBatch.id}`, {
        goodQuantity: good,
        rejectedQuantity: rejected,
        status: updateForm.status,
      });

      if (!res.data?.success) {
        throw new Error(res.data?.message || 'Failed to update batch output.');
      }

      const batchNumber = updatingBatch.batchNumber;

      setUpdatingBatch(null);
      await fetchBatches();

      showToast(`Batch ${batchNumber} output updated successfully.`);
    } catch (error) {
      setUpdateError(
        error.response?.data?.message ||
          error.message ||
          'Failed to update batch.'
      );
    } finally {
      setUpdateSubmitting(false);
    }
  };

  // =========================================================
  // 5. QR CODE VIEWER & DOWNLOADER
  // =========================================================
  const handleOpenQRCode = async (batch) => {
    setQrModal({
      isOpen: true,
      batch,
      loading: true,
      qrDataUrl: '',
      qrPayload: null,
      error: '',
    });

    try {
      const response = await api.get(`/production-batches/${batch.id}/qrcode`);
      if (response.data?.success && response.data?.qrDataUrl) {
        setQrModal({
          isOpen: true,
          batch,
          loading: false,
          qrDataUrl: response.data.qrDataUrl,
          qrPayload: response.data.qrPayload || {},
          error: '',
        });
      } else {
        throw new Error('QR Code image data not found in response.');
      }
    } catch (err) {
      setQrModal((prev) => ({
        ...prev,
        loading: false,
        error:
          err.response?.data?.message ||
          err.message ||
          'Failed to load QR code for this batch.',
      }));
    }
  };

  const closeQrModal = () =>
    setQrModal((previous) => ({ ...previous, isOpen: false }));

  const handlePrintQRCode = () => {
    if (!qrModal.qrDataUrl || !qrModal.batch) return;

    const printWindow = window.open('', '_blank', 'width=600,height=700');
    if (!printWindow) {
      showToast('Please allow popups to print the batch QR Code label.', 'error');
      return;
    }

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>QR Label - ${qrModal.batch.batchNumber}</title>
          <style>
            body {
              font-family: Arial, sans-serif;
              margin: 20px;
              display: flex;
              flex-direction: column;
              align-items: center;
              color: #0f172a;
            }
            .label-card {
              border: 2px dashed #334155;
              padding: 24px;
              border-radius: 12px;
              width: 380px;
              text-align: center;
            }
            .title {
              font-size: 20px;
              font-weight: bold;
              margin-bottom: 4px;
              text-transform: uppercase;
              color: #f5763c;
            }
            .sub {
              font-size: 11px;
              color: #64748b;
              margin-bottom: 16px;
              text-transform: uppercase;
              letter-spacing: 1px;
            }
            .qr-img {
              width: 240px;
              height: 240px;
              margin: 0 auto 16px auto;
              border: 1px solid #cbd5e1;
              padding: 8px;
              border-radius: 8px;
            }
            .info-table {
              width: 100%;
              text-align: left;
              font-size: 13px;
              border-collapse: collapse;
              margin-top: 8px;
            }
            .info-table td {
              padding: 6px 4px;
              border-bottom: 1px solid #f1f5f9;
            }
            .label {
              color: #64748b;
              font-weight: 500;
            }
            .value {
              font-weight: bold;
              text-align: right;
            }
          </style>
        </head>
        <body>
          <div class="label-card">
            <div class="title">ForgeTrack QR Label</div>
            <div class="sub">Production Batch Verification</div>
            <img class="qr-img" src="${qrModal.qrDataUrl}" alt="Batch QR Code" />
            <table class="info-table">
              <tr><td class="label">Batch Number:</td><td class="value">${qrModal.batch.batchNumber}</td></tr>
              <tr><td class="label">Product:</td><td class="value">${qrModal.batch.product}</td></tr>
              <tr><td class="label">Heat Number:</td><td class="value">${qrModal.batch.heatNumber}</td></tr>
              <tr><td class="label">Machine:</td><td class="value">${qrModal.batch.machine}</td></tr>
              <tr><td class="label">Planned Input:</td><td class="value">${qrModal.batch.planned} KG</td></tr>
              <tr><td class="label">Yield Rate:</td><td class="value">${qrModal.batch.yieldPercentage}%</td></tr>
              <tr><td class="label">Status:</td><td class="value">${qrModal.batch.status}</td></tr>
              <tr><td class="label">Date:</td><td class="value">${qrModal.batch.date || new Date().toISOString().slice(0, 10)}</td></tr>
            </table>
          </div>
          <script>
            window.onload = function() {
              window.print();
              setTimeout(() => window.close(), 500);
            };
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  // =========================================================
  // 6. CANCEL BATCH
  // =========================================================
  async function handleCancelBatch(batch) {
    if (batch.status === 'Cancelled') return;

    const confirmed = window.confirm(
      `Are you sure you want to cancel batch ${batch.batchNumber || batch.id}?\n\n` +
        'This will attempt to restore the raw material stock.'
    );

    if (!confirmed) return;

    try {
      setCancellingId(batch.id);

      const response = await api.post(`/production-batches/${batch.id}/cancel`);

      if (!response.data?.success) {
        throw new Error(
          response.data?.message || 'Failed to cancel production batch.'
        );
      }

      await fetchBatches();
      await fetchDependencies();

      setSelectedBatch((current) =>
        current?.id === batch.id ? { ...current, status: 'Cancelled' } : current
      );

      showToast(
        `Batch ${batch.batchNumber || batch.id} cancelled successfully and stock restored.`
      );
    } catch (error) {
      showToast(
        error.response?.data?.message ||
          error.message ||
          'Unable to cancel production batch.',
        'error'
      );
    } finally {
      setCancellingId(null);
    }
  }

  // =========================================================
  // 7. FILTERS & METRICS
  // =========================================================
  const filteredBatches = useMemo(() => {
    const query = search.toLowerCase();

    return batches.filter((batch) => {
      const matchesSearch =
        String(batch.batchNumber || batch.id).toLowerCase().includes(query) ||
        batch.product.toLowerCase().includes(query) ||
        batch.machine.toLowerCase().includes(query) ||
        batch.heatNumber.toLowerCase().includes(query) ||
        batch.operator.toLowerCase().includes(query);

      const matchesStatus =
        statusFilter === 'All' || batch.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [batches, search, statusFilter]);

  const completedCount = batches.filter((b) => b.status === 'Completed').length;
  const activeCount = batches.filter((b) => b.status === 'In Progress').length;
  const plannedCount = batches.filter((b) => b.status === 'Planned').length;
  const totalGood = batches.reduce((sum, b) => sum + b.good, 0);
  const hasFilters = Boolean(search) || statusFilter !== 'All';

  function refreshBatches() {
    setSearch('');
    setStatusFilter('All');
    fetchBatches();
    if (canManageProduction) fetchDependencies();
  }

  const stockExceeded =
    selectedMaterial &&
    Number(createForm.inputQuantity) >
      Number(selectedMaterial.availableQuantity || 0);

  return (
    <div className="ff-page space-y-6">
      <PageHeader
        title="Production"
        description="Plan production runs, monitor manufacturing batches, track yields, and generate batch QR codes."
        breadcrumbs={['Operations', 'Production']}
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              className="ff-btn-secondary"
              onClick={refreshBatches}
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              Reset filters
            </button>

            {canManageProduction && (
              <button
                type="button"
                className="ff-btn-primary"
                onClick={handleOpenCreateModal}
              >
                <Plus size={16} />
                New batch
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
            Loading production batches...
          </p>
          <p className="mt-1 text-xs text-[var(--ff-text-muted)]">
            Please wait while we fetch your batch records.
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
            Unable to load production batches
          </h3>
          <p className="mt-2 max-w-md text-sm text-[var(--ff-text-muted)]">
            {loadError}
          </p>
          <button
            type="button"
            onClick={fetchBatches}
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
              title="Total Batches"
              value={batches.length}
              subtitle="All manufacturing runs"
              icon={Factory}
            />

            <SummaryCard
              title="In Progress"
              value={activeCount}
              subtitle="Currently running batches"
              icon={Clock}
            />

            <SummaryCard
              title="Completed"
              value={completedCount}
              subtitle="Finished & inspected runs"
              icon={CheckCircle2}
            />

            <SummaryCard
              title="Good Production"
              value={`${totalGood.toLocaleString()} pcs`}
              subtitle={`${plannedCount} batches planned`}
              icon={PackageCheck}
            />
          </section>

          {/* Production Batches Table */}
          <section className="ff-card overflow-hidden">
            <div className="flex flex-col justify-between gap-4 border-b border-[var(--ff-border-light)] p-5 lg:flex-row lg:items-center">
              <div className="shrink-0">
                <h2 className="text-base font-bold text-[var(--ff-text)]">
                  Production batches
                </h2>
                <p className="mt-1 text-sm text-[var(--ff-text-muted)]">
                  {filteredBatches.length}{' '}
                  {filteredBatches.length === 1 ? 'batch' : 'batches'} found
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
                    placeholder="Search by batch, product, heat #..."
                    className="ff-input pl-9"
                    aria-label="Search batches"
                  />
                </div>

                <select
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value)}
                  className="ff-input"
                  aria-label="Filter by status"
                >
                  <option value="All">All statuses</option>
                  <option value="Planned">Planned</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Completed">Completed</option>
                  <option value="On Hold">On Hold</option>
                  <option value="Cancelled">Cancelled</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className={`${tableClass} min-w-[1200px]`}>
                <colgroup>
                  <col style={{ width: '15%' }} />
                  <col style={{ width: '16%' }} />
                  <col style={{ width: '10%' }} />
                  <col style={{ width: '9%' }} />
                  <col style={{ width: '13%' }} />
                  <col style={{ width: '9%' }} />
                  <col style={{ width: '12%' }} />
                  <col style={{ width: '16%' }} />
                </colgroup>

                <thead>
                  <tr>
                    <th>Batch & Heat #</th>
                    <th>Product / Machine</th>
                    <th>Operator</th>
                    <th>Planned</th>
                    <th>Good / Rejected</th>
                    <th>Yield Rate</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredBatches.map((batch) => {
                    const progress =
                      batch.planned > 0
                        ? Math.min(
                            100,
                            Math.round(
                              ((batch.good + batch.rejected) / batch.planned) *
                                100
                            )
                          )
                        : 0;

                    return (
                      <tr
                        key={batch.id}
                        className="transition-colors hover:bg-slate-50/70"
                      >
                        <td>
                          <span className="font-semibold text-[var(--ff-primary-dark)]">
                            {batch.batchNumber || batch.id}
                          </span>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-[var(--ff-text-muted)]">
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-700">
                              {batch.heatNumber}
                            </span>
                            <span>{batch.date}</span>
                          </div>
                        </td>

                        <td>
                          <p
                            className="truncate font-medium text-[var(--ff-text)]"
                            title={batch.product}
                          >
                            {batch.product}
                          </p>
                          <p
                            className="mt-0.5 truncate text-xs text-[var(--ff-text-muted)]"
                            title={batch.machine}
                          >
                            {batch.machine}{' '}
                            {batch.machineCode && `(${batch.machineCode})`}
                          </p>
                        </td>

                        <td>
                          <span
                            className="block truncate text-sm text-[var(--ff-text)]"
                            title={batch.operator}
                          >
                            {batch.operator}
                          </span>
                        </td>

                        <td className="whitespace-nowrap font-medium">
                          {batch.planned.toLocaleString()} pcs
                        </td>

                        <td>
                          <div className="whitespace-nowrap text-sm">
                            <span className="font-medium text-emerald-700">
                              {batch.good.toLocaleString()}
                            </span>
                            <span className="mx-1 text-slate-400">/</span>
                            <span
                              className={
                                batch.rejected > 0
                                  ? 'font-medium text-red-600'
                                  : 'text-[var(--ff-text-muted)]'
                              }
                            >
                              {batch.rejected.toLocaleString()}
                            </span>
                          </div>
                          <div className="mx-auto mt-1.5 h-1.5 w-24 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-[var(--ff-primary)]"
                              style={{ width: `${progress}%` }}
                            />
                          </div>
                        </td>

                        <td className="whitespace-nowrap">
                          <span className="text-sm font-semibold text-[var(--ff-text)]">
                            {batch.yieldPercentage}%
                          </span>
                          {batch.rejectionPercentage > 0 && (
                            <span className="ml-1.5 text-xs text-red-600">
                              (-{batch.rejectionPercentage}%)
                            </span>
                          )}
                        </td>

                        <td className="whitespace-nowrap">
                          <StatusPill status={batch.status} />
                        </td>

                        <td>
                          {/* Every icon has its own fixed slot, so QR sits under QR,
                              View under View, Update under Update, Cancel under Cancel
                              in every row (empty slot when an action is not available). */}
                          <div className="flex items-center justify-center gap-1">
                            <span className="flex h-8 w-8 items-center justify-center">
                              <button
                                type="button"
                                title="View / Print Batch QR Code"
                                aria-label={`QR code for ${batch.batchNumber}`}
                                onClick={() => handleOpenQRCode(batch)}
                                className="rounded-md p-2 text-slate-500 transition hover:bg-orange-50 hover:text-[var(--ff-primary)]"
                              >
                                <QrCode size={16} />
                              </button>
                            </span>

                            <span className="flex h-8 w-8 items-center justify-center">
                              <button
                                type="button"
                                title="View batch profile"
                                aria-label={`View ${batch.batchNumber}`}
                                onClick={() => setSelectedBatch(batch)}
                                className="rounded-md p-2 text-slate-500 transition hover:bg-orange-50 hover:text-[var(--ff-primary)]"
                              >
                                <Eye size={16} />
                              </button>
                            </span>

                            <span className="flex h-8 w-8 items-center justify-center">
                              {canManageProduction &&
                                batch.status !== 'Cancelled' && (
                                  <button
                                    type="button"
                                    title="Update good/rejected output"
                                    aria-label={`Update output of ${batch.batchNumber}`}
                                    onClick={() => handleOpenUpdateModal(batch)}
                                    className="rounded-md p-2 text-slate-500 transition hover:bg-emerald-50 hover:text-emerald-700"
                                  >
                                    <Sliders size={16} />
                                  </button>
                                )}
                            </span>

                            <span className="flex h-8 w-8 items-center justify-center">
                              {canManageProduction &&
                                batch.status !== 'Cancelled' &&
                                batch.status !== 'Completed' && (
                                  <button
                                    type="button"
                                    title="Cancel batch & restore stock"
                                    aria-label={`Cancel ${batch.batchNumber}`}
                                    disabled={cancellingId === batch.id}
                                    onClick={() => handleCancelBatch(batch)}
                                    className="rounded-md p-2 text-red-500 transition hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-50"
                                  >
                                    {cancellingId === batch.id ? (
                                      <RefreshCw
                                        size={16}
                                        className="animate-spin"
                                      />
                                    ) : (
                                      <Ban size={16} />
                                    )}
                                  </button>
                                )}
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}

                  {filteredBatches.length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-14 text-center">
                        <div className="mx-auto flex max-w-sm flex-col items-center">
                          <div className="rounded-full bg-[#FFF0E7] p-4">
                            <Factory
                              size={28}
                              className="text-[var(--ff-primary)]"
                            />
                          </div>

                          <p className="mt-4 text-sm font-semibold text-[var(--ff-text)]">
                            {batches.length === 0
                              ? 'No production batches yet'
                              : 'No matching batches found'}
                          </p>

                          <p className="mt-1 text-xs text-[var(--ff-text-muted)]">
                            {batches.length === 0
                              ? 'Create your first batch to get started.'
                              : 'Try changing your search or filters.'}
                          </p>

                          {hasFilters && (
                            <button
                              type="button"
                              onClick={() => {
                                setSearch('');
                                setStatusFilter('All');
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

            <div className="flex flex-col justify-between gap-2 border-t border-[var(--ff-border-light)] px-5 py-3 text-xs text-[var(--ff-text-muted)] sm:flex-row sm:items-center">
              <span>
                Showing {filteredBatches.length} of {batches.length} production
                batches
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                Live sync with MongoDB & Inventory Engine
              </span>
            </div>
          </section>
        </>
      )}

      {/* =========================================================
          MODAL 1: CREATE PRODUCTION BATCH
          ========================================================= */}
      {showCreateModal && (
        <Modal
          title="Create Production Batch"
          subtitle="Allocates raw material, deducts available stock, and establishes traceability."
          onClose={closeCreateModal}
        >
          <form onSubmit={handleCreateBatch} className="space-y-4">
            {createError && <FormError message={createError} />}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField label="Batch Number *">
                <input
                  required
                  value={createForm.batchNumber}
                  onChange={(e) =>
                    updateCreateField('batchNumber', e.target.value.toUpperCase())
                  }
                  placeholder="BATCH-2026-001"
                  className="ff-input w-full font-mono uppercase"
                />
              </FormField>

              <FormField label="Production Date *">
                <input
                  required
                  type="date"
                  value={createForm.productionDate}
                  onChange={(e) =>
                    updateCreateField('productionDate', e.target.value)
                  }
                  className="ff-input w-full"
                />
              </FormField>
            </div>

            <FormField
              icon={Boxes}
              label="Product Specification *"
              aside={
                products.length === 0 && !depsLoading ? (
                  <span className="text-xs font-normal text-amber-600">
                    No products registered
                  </span>
                ) : null
              }
            >
              <select
                required
                value={createForm.productId}
                onChange={(e) => updateCreateField('productId', e.target.value)}
                className="ff-input w-full"
              >
                <option value="">Select Finished Product</option>
                {products.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name} ({p.productCode}) — Grade:{' '}
                    {p.materialGrade || 'Standard'}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField
              icon={Factory}
              label="Raw Material Lot (Heat Number) *"
              aside={
                selectedMaterial ? (
                  <span className="text-xs font-semibold text-emerald-700">
                    Available: {selectedMaterial.availableQuantity}{' '}
                    {selectedMaterial.unit || 'KG'}
                  </span>
                ) : null
              }
            >
              <select
                required
                value={createForm.rawMaterialId}
                onChange={(e) =>
                  updateCreateField('rawMaterialId', e.target.value)
                }
                className="ff-input w-full font-mono text-sm"
              >
                <option value="">Select Inward Raw Material</option>
                {materials.map((m) => (
                  <option key={m._id} value={m._id}>
                    {m.materialName} ({m.grade}) | Heat: {m.heatNumber} | Stock:{' '}
                    {m.availableQuantity} {m.unit || 'KG'}
                  </option>
                ))}
              </select>

              {selectedMaterial && (
                <div className="rounded-lg border border-orange-200/60 bg-orange-50/70 p-2.5 text-xs text-orange-950">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <span className="text-orange-700">Heat Number:</span>{' '}
                      <strong>{selectedMaterial.heatNumber}</strong>
                    </div>
                    <div>
                      <span className="text-orange-700">Grade:</span>{' '}
                      <strong>{selectedMaterial.grade}</strong>
                    </div>
                  </div>
                </div>
              )}
            </FormField>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField label="Input Quantity (KG) *">
                <input
                  required
                  min="1"
                  type="number"
                  value={createForm.inputQuantity}
                  onChange={(e) =>
                    updateCreateField('inputQuantity', e.target.value)
                  }
                  placeholder="e.g. 1000"
                  className="ff-input w-full"
                />
                {stockExceeded && (
                  <p className="text-xs font-medium text-red-600">
                    Exceeds available stock ({selectedMaterial.availableQuantity}{' '}
                    KG)
                  </p>
                )}
              </FormField>

              <FormField icon={Cpu} label="Machine / Press *">
                <select
                  required
                  value={createForm.machineId}
                  onChange={(e) => updateCreateField('machineId', e.target.value)}
                  className="ff-input w-full"
                >
                  <option value="">Select Machine</option>
                  {machines.map((mach) => (
                    <option key={mach._id} value={mach._id}>
                      {mach.machineName} ({mach.machineCode})
                    </option>
                  ))}
                </select>
              </FormField>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField icon={UserCheck} label="Operator Assigned *">
                <select
                  required
                  value={createForm.operatorId}
                  onChange={(e) =>
                    updateCreateField('operatorId', e.target.value)
                  }
                  className="ff-input w-full"
                >
                  <option value="">Select Operator</option>
                  {operators.map((op) => (
                    <option key={op._id} value={op._id}>
                      {op.name} ({String(op.role || '').replace(/_/g, ' ')})
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label="Initial Status *">
                <select
                  value={createForm.status}
                  onChange={(e) => updateCreateField('status', e.target.value)}
                  className="ff-input w-full"
                >
                  <option value="IN_PROGRESS">In Progress (Active Run)</option>
                  <option value="PLANNED">Planned (Scheduled)</option>
                </select>
              </FormField>
            </div>

            <FormField label="Production Remarks / Note">
              <input
                value={createForm.remarks}
                onChange={(e) => updateCreateField('remarks', e.target.value)}
                placeholder="e.g. Standard forging tolerance, dies calibrated"
                className="ff-input w-full"
              />
            </FormField>

            <ModalFooter>
              <button
                type="button"
                onClick={closeCreateModal}
                className="ff-btn-secondary"
                disabled={createSubmitting}
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={createSubmitting}
                className="ff-btn-primary"
              >
                <Plus size={15} />
                {createSubmitting ? 'Creating & Deducting Stock...' : 'Create Batch'}
              </button>
            </ModalFooter>
          </form>
        </Modal>
      )}

      {/* =========================================================
          MODAL 2: UPDATE BATCH OUTPUT & COMPLETE RUN
          ========================================================= */}
      {updatingBatch && (
        <Modal
          size="max-w-md"
          title="Record Batch Output"
          subtitle={updatingBatch.batchNumber}
          onClose={closeUpdateModal}
        >
          <form onSubmit={handleUpdateBatchOutput} className="space-y-4">
            {updateError && <FormError message={updateError} />}

            <div className="space-y-1.5 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
              <div className="flex justify-between gap-4">
                <span className="text-[var(--ff-text-muted)]">Product:</span>
                <span className="text-right font-semibold text-[var(--ff-text)]">
                  {updatingBatch.product}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[var(--ff-text-muted)]">
                  Total Planned Input:
                </span>
                <span className="font-semibold text-[var(--ff-text)]">
                  {updatingBatch.planned} KG
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <FormField label="Good Quantity (KG) *">
                <input
                  required
                  min="0"
                  type="number"
                  value={updateForm.goodQuantity}
                  onChange={(e) => {
                    setUpdateForm({ ...updateForm, goodQuantity: e.target.value });
                    setUpdateError('');
                  }}
                  className="ff-input w-full font-semibold text-emerald-700"
                />
              </FormField>

              <FormField label="Rejected Qty (KG) *">
                <input
                  required
                  min="0"
                  type="number"
                  value={updateForm.rejectedQuantity}
                  onChange={(e) => {
                    setUpdateForm({
                      ...updateForm,
                      rejectedQuantity: e.target.value,
                    });
                    setUpdateError('');
                  }}
                  className="ff-input w-full font-semibold text-red-600"
                />
              </FormField>
            </div>

            {/* Live Yield Calculation Preview */}
            {updatingBatch.planned > 0 && (
              <div className="space-y-1.5 rounded-lg border border-slate-200 bg-slate-50/50 p-3">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-500">Yield Calculation:</span>
                  <span className="font-bold text-emerald-700">
                    {(
                      ((Number(updateForm.goodQuantity) || 0) /
                        updatingBatch.planned) *
                      100
                    ).toFixed(1)}
                    % Yield
                  </span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-500">Rejection Rate:</span>
                  <span className="font-bold text-red-600">
                    {(
                      ((Number(updateForm.rejectedQuantity) || 0) /
                        updatingBatch.planned) *
                      100
                    ).toFixed(1)}
                    % Scrap
                  </span>
                </div>
              </div>
            )}

            <FormField label="Batch Status *">
              <select
                value={updateForm.status}
                onChange={(e) =>
                  setUpdateForm({ ...updateForm, status: e.target.value })
                }
                className="ff-input w-full"
              >
                <option value="IN_PROGRESS">In Progress</option>
                <option value="COMPLETED">Completed (Production Finished)</option>
                <option value="ON_HOLD">On Hold</option>
              </select>
            </FormField>

            <ModalFooter>
              <button
                type="button"
                onClick={closeUpdateModal}
                className="ff-btn-secondary"
                disabled={updateSubmitting}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={updateSubmitting}
                className="ff-btn-primary"
              >
                {updateSubmitting ? 'Saving...' : 'Save Output'}
              </button>
            </ModalFooter>
          </form>
        </Modal>
      )}

      {/* =========================================================
          MODAL 3: BATCH QR CODE VIEWER & DOWNLOADER
          ========================================================= */}
      {qrModal.isOpen && (
        <Modal
          size="max-w-sm"
          title="Batch QR Verification"
          subtitle={qrModal.batch?.batchNumber}
          onClose={closeQrModal}
        >
          {qrModal.loading ? (
            <div className="py-12 text-center text-sm text-[var(--ff-text-muted)]">
              <RefreshCw
                size={24}
                className="mx-auto mb-2 animate-spin text-[var(--ff-primary)]"
              />
              Generating high-resolution QR code...
            </div>
          ) : qrModal.error ? (
            <div className="py-8 text-center text-sm text-red-600">
              <AlertTriangle size={24} className="mx-auto mb-2" />
              {qrModal.error}
            </div>
          ) : (
            <div className="space-y-4 text-center">
              <div className="inline-block rounded-xl border border-slate-200 bg-white p-3 shadow-inner">
                <img
                  src={qrModal.qrDataUrl}
                  alt={`QR Code for ${qrModal.batch?.batchNumber}`}
                  className="h-52 w-52"
                />
              </div>

              <div className="space-y-1.5 rounded-lg border border-slate-100 bg-slate-50 p-3 text-left text-xs">
                <QrRow label="Product" value={qrModal.batch?.product} />
                <QrRow
                  label="Heat Number"
                  value={qrModal.batch?.heatNumber}
                  mono
                />
                <QrRow
                  label="Yield Rate"
                  value={`${qrModal.batch?.yieldPercentage}%`}
                  highlight
                />
                <QrRow label="Machine" value={qrModal.batch?.machine} />
              </div>

              <div className="flex gap-2">
                <a
                  href={qrModal.qrDataUrl}
                  download={`QR_${qrModal.batch?.batchNumber}.png`}
                  className="ff-btn-secondary flex-1 justify-center text-xs"
                >
                  <Download size={14} />
                  Download
                </a>

                <button
                  type="button"
                  onClick={handlePrintQRCode}
                  className="ff-btn-primary flex-1 justify-center text-xs"
                >
                  <Printer size={14} />
                  Print Label
                </button>
              </div>
            </div>
          )}
        </Modal>
      )}

      {/* =========================================================
          MODAL 4: FULL BATCH DETAILS PROFILE
          ========================================================= */}
      {selectedBatch && (
        <Modal
          size="max-w-md"
          title="Batch Detailed Record"
          subtitle={selectedBatch.batchNumber || selectedBatch.id}
          onClose={() => setSelectedBatch(null)}
        >
          <div className="mb-4 flex items-center gap-3">
            <div className="shrink-0 rounded-xl bg-[var(--ff-primary-light)] p-3">
              <Factory size={24} className="text-[var(--ff-primary)]" />
            </div>

            <div className="min-w-0">
              <p className="truncate font-semibold text-[var(--ff-text)]">
                {selectedBatch.product}
              </p>
              <div className="mt-1.5">
                <StatusPill status={selectedBatch.status} />
              </div>
            </div>
          </div>

          <div className="space-y-2.5 text-sm">
            <DetailRow label="Steel Heat Number" value={selectedBatch.heatNumber} />
            <DetailRow label="Raw Material Used" value={selectedBatch.rawMaterial} />
            <DetailRow label="Forging Equipment" value={selectedBatch.machine} />
            <DetailRow label="Assigned Operator" value={selectedBatch.operator} />
            <DetailRow
              label="Planned Input Quantity"
              value={`${selectedBatch.planned.toLocaleString()} KG`}
            />
            <DetailRow
              label="Good Quantity Produced"
              value={`${selectedBatch.good.toLocaleString()} KG`}
            />
            <DetailRow
              label="Rejected Scrap"
              value={`${selectedBatch.rejected.toLocaleString()} KG`}
            />
            <DetailRow
              label="Yield Efficiency"
              value={`${selectedBatch.yieldPercentage}% (Rejection: ${selectedBatch.rejectionPercentage}%)`}
            />
            <DetailRow label="Production Date" value={selectedBatch.date} />
          </div>

          <ModalFooter>
            <button
              type="button"
              onClick={() => {
                const b = selectedBatch;
                setSelectedBatch(null);
                handleOpenQRCode(b);
              }}
              className="ff-btn-secondary"
            >
              <QrCode size={15} />
              View QR Code
            </button>

            <button
              type="button"
              onClick={() => setSelectedBatch(null)}
              className="ff-btn-primary"
            >
              Close
            </button>
          </ModalFooter>
        </Modal>
      )}

      <Toast toast={toast} onClose={closeToast} />
    </div>
  );
}

// ===========================================================
// REUSABLE COMPONENTS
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

function QrRow({ label, value, mono = false, highlight = false }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-slate-500">{label}:</span>
      <span
        className={`text-right ${mono ? 'font-mono' : ''} ${
          highlight ? 'font-semibold text-emerald-700' : 'font-medium text-slate-900'
        }`}
      >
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

export default Production;
