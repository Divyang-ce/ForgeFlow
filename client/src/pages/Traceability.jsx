import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Search,
  Factory,
  Truck,
  Boxes,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  GitBranch,
  ClipboardCheck,
  X,
  FileSearch,
  ShieldCheck,
  RotateCcw,
  RefreshCw,
  Download,
  Building2,
} from 'lucide-react';
import PageHeader from '../components/layout/PageHeader';
import api from '../services/api';

const resultStyles = {
  PASS: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  FAIL: 'bg-red-50 text-red-700 border-red-200',
  CONDITIONAL_PASS: 'bg-amber-50 text-amber-700 border-amber-200',
  HOLD: 'bg-blue-50 text-blue-700 border-blue-200',
};

// Same pill colours as the Production page, keyed by the raw backend status
const statusStyles = {
  COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  IN_PROGRESS: 'bg-orange-50 text-orange-700 border-orange-200',
  PLANNED: 'bg-slate-100 text-slate-600 border-slate-200',
  ON_HOLD: 'bg-amber-50 text-amber-700 border-amber-200',
  CANCELLED: 'bg-red-50 text-red-700 border-red-200',
  AVAILABLE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  PARTIALLY_USED: 'bg-amber-50 text-amber-700 border-amber-200',
  CONSUMED: 'bg-slate-100 text-slate-600 border-slate-200',
  DELIVERED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

// Same table styling used on the Production page:
// equal cell padding, first column left, everything else centered.
const tableClass =
  'ff-table w-full table-fixed [&_td]:!px-5 [&_th]:!px-5 [&_td]:align-middle [&_th]:!text-center [&_td]:!text-center [&_th:first-child]:!text-left [&_td:first-child]:!text-left';

function Traceability() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState('forward'); // 'forward' | 'reverse'

  // Master records loaded from backend
  const [materials, setMaterials] = useState([]);
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Search in Forward view
  const [search, setSearch] = useState('');

  // Selected for Modal view
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [selectedBatchNumber, setSelectedBatchNumber] = useState(null);
  const [batchTraceData, setBatchTraceData] = useState(null);
  const [traceLoading, setTraceLoading] = useState(false);
  const [traceError, setTraceError] = useState('');

  // Reverse Traceability state
  const [reverseQuery, setReverseQuery] = useState({
    customerName: '',
    dispatchNumber: '',
    heatNumber: '',
    batchNumber: '',
  });
  const [reverseResults, setReverseResults] = useState(null);
  const [reverseLoading, setReverseLoading] = useState(false);
  const [reverseError, setReverseError] = useState('');

  // =========================================================
  // 1. FETCH ALL RAW MATERIALS & PRODUCTION BATCHES FROM BACKEND
  // =========================================================
  const fetchTraceabilityData = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError('');

      const [matRes, batchRes] = await Promise.all([
        api.get('/raw-materials'),
        api.get('/production-batches'),
      ]);

      const rawMatList = matRes.data?.materials || [];
      const batchList = batchRes.data?.batches || [];

      setMaterials(rawMatList);
      setBatches(batchList);
    } catch (err) {
      setLoadError(
        err.response?.data?.message ||
          err.message ||
          'Failed to load traceability data from server.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      fetchTraceabilityData();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchTraceabilityData]);

  // =========================================================
  // 2. CONSOLIDATE MATERIAL LOTS WITH LINKED BATCHES
  // =========================================================
  const consolidatedRecords = useMemo(() => {
    return materials.map((m) => {
      const linkedBatches = batches.filter((b) => {
        const batchMatId = b.rawMaterial?._id || b.rawMaterial;
        const batchHeat = (b.heatNumber || '').trim().toUpperCase();
        const matHeat = (m.heatNumber || '').trim().toUpperCase();

        return batchMatId === m._id || (batchHeat && batchHeat === matHeat);
      });

      return {
        id: m._id,
        heatNumber: m.heatNumber || 'N/A',
        material: m.materialName || 'Steel',
        materialCode: m.materialCode || '',
        grade: m.grade || 'EN8',
        supplier: m.supplier?.name || 'Unknown Supplier',
        supplierDetails: m.supplier || {},
        receivedDate: m.receivedDate
          ? new Date(m.receivedDate).toISOString().slice(0, 10)
          : 'N/A',
        receivedQty: Number(m.receivedQuantity) || 0,
        availableQty: Number(m.availableQuantity) || 0,
        unit: m.unit || 'KG',
        status: m.status || 'AVAILABLE',
        productionBatches: linkedBatches,
      };
    });
  }, [materials, batches]);

  // Filtered forward records
  const filteredRecords = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return consolidatedRecords;

    return consolidatedRecords.filter((rec) => {
      const matchesMain =
        rec.heatNumber.toLowerCase().includes(q) ||
        rec.material.toLowerCase().includes(q) ||
        rec.grade.toLowerCase().includes(q) ||
        rec.supplier.toLowerCase().includes(q) ||
        rec.materialCode.toLowerCase().includes(q);

      const matchesBatch = rec.productionBatches.some((b) =>
        (b.batchNumber || '').toLowerCase().includes(q) ||
        (b.product?.name || '').toLowerCase().includes(q) ||
        (b.machine?.machineName || '').toLowerCase().includes(q),
      );

      return matchesMain || matchesBatch;
    });
  }, [consolidatedRecords, search]);

  // Global KPI statistics
  const stats = useMemo(() => {
    const totalMaterials = materials.length;
    const totalBatches = batches.length;
    const totalInput = batches.reduce((sum, b) => sum + (Number(b.inputQuantity) || 0), 0);
    const totalGood = batches.reduce((sum, b) => sum + (Number(b.goodQuantity) || 0), 0);
    const overallYield = totalInput > 0 ? ((totalGood / totalInput) * 100).toFixed(1) : '100';

    return {
      materialLots: totalMaterials,
      batchesCount: totalBatches,
      totalOutputGood: totalGood,
      yieldEfficiency: `${overallYield}%`,
    };
  }, [materials, batches]);

  // =========================================================
  // 3. FETCH COMPLETE FORWARD TRACEABILITY FOR A SPECIFIC BATCH
  // =========================================================
  const handleTraceBatch = async (batchNumber) => {
    setSelectedBatchNumber(batchNumber);
    setTraceLoading(true);
    setTraceError('');
    setBatchTraceData(null);

    try {
      const response = await api.get(`/traceability/batch/${encodeURIComponent(batchNumber)}`);
      if (response.data?.success && response.data?.data) {
        setBatchTraceData(response.data.data);
      } else {
        throw new Error('Traceability data not found for this batch.');
      }
    } catch (err) {
      setTraceError(
        err.response?.data?.message ||
          err.message ||
          'Failed to retrieve forward traceability.',
      );
    } finally {
      setTraceLoading(false);
    }
  };

  // Open Forward Traceability modal automatically when linked via ?batch=...
  useEffect(() => {
    const batchParam = searchParams.get('batch');
    if (!batchParam) return undefined;
    const timer = window.setTimeout(() => {
      setActiveTab('forward');
      handleTraceBatch(batchParam);
      setSearchParams({}, { replace: true });
    }, 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  // =========================================================
  // 4. REVERSE TRACEABILITY SEARCH (Customer Complaint / Root-Cause)
  // =========================================================
  const handleReverseSearch = async (e) => {
    e?.preventDefault();
    setReverseLoading(true);
    setReverseError('');
    setReverseResults(null);

    const params = new URLSearchParams();
    if (reverseQuery.customerName.trim()) params.append('customerName', reverseQuery.customerName.trim());
    if (reverseQuery.dispatchNumber.trim()) params.append('dispatchNumber', reverseQuery.dispatchNumber.trim());
    if (reverseQuery.heatNumber.trim()) params.append('heatNumber', reverseQuery.heatNumber.trim());
    if (reverseQuery.batchNumber.trim()) params.append('batchNumber', reverseQuery.batchNumber.trim());

    if (!params.toString()) {
      setReverseError('Please enter at least one search parameter (Customer, Dispatch #, Heat #, or Batch #).');
      setReverseLoading(false);
      return;
    }

    try {
      const res = await api.get(`/traceability/reverse?${params.toString()}`);
      if (res.data?.success) {
        setReverseResults(res.data.data);
      } else {
        throw new Error(res.data?.message || 'Reverse traceability search failed.');
      }
    } catch (err) {
      setReverseError(
        err.response?.data?.message ||
          err.message ||
          'Error performing root-cause investigation.',
      );
    } finally {
      setReverseLoading(false);
    }
  };

  // =========================================================
  // 5. DOWNLOAD PDF TRACEABILITY CERTIFICATE
  // =========================================================
  const handleDownloadPdf = async (batchNumber) => {
    try {
      const response = await api.get(
        `/reports/export/pdf/traceability/${encodeURIComponent(batchNumber)}`,
        { responseType: 'blob' },
      );

      const url = window.URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `ForgeFlow_Certificate_${batchNumber}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
    } catch {
      setLoadError('Failed to download PDF Certificate. Please verify server connection.');
    }
  };

  const closeBatchModal = () => {
    setSelectedBatchNumber(null);
    setBatchTraceData(null);
  };

  const clearReverseSearch = () => {
    setReverseQuery({ customerName: '', dispatchNumber: '', heatNumber: '', batchNumber: '' });
    setReverseResults(null);
    setReverseError('');
  };

  return (
    <div className="ff-page space-y-6">
      <PageHeader
        title="Traceability"
        description="Comprehensive Forward and Reverse Lineage Engine from raw material supplier to customer delivery."
        breadcrumbs={['Analysis', 'Traceability']}
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              className="ff-btn-secondary"
              onClick={fetchTraceabilityData}
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              Refresh
            </button>
          </div>
        }
      />

      {/* Navigation Tabs */}
      <div className="flex flex-wrap border-b border-[var(--ff-border-light)]">
        <button
          type="button"
          onClick={() => setActiveTab('forward')}
          className={`-mb-px flex items-center gap-2 border-b-2 px-5 py-3 text-sm font-semibold transition ${
            activeTab === 'forward'
              ? 'border-[var(--ff-primary)] text-[var(--ff-primary)]'
              : 'border-transparent text-[var(--ff-text-muted)] hover:text-[var(--ff-text)]'
          }`}
        >
          <GitBranch size={17} />
          Forward Lineage (Supplier ➔ Batch ➔ Customer)
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('reverse')}
          className={`-mb-px flex items-center gap-2 border-b-2 px-5 py-3 text-sm font-semibold transition ${
            activeTab === 'reverse'
              ? 'border-[var(--ff-primary)] text-[var(--ff-primary)]'
              : 'border-transparent text-[var(--ff-text-muted)] hover:text-[var(--ff-text)]'
          }`}
        >
          <RotateCcw size={17} />
          Reverse Traceability (Customer Complaint & Root-Cause)
        </button>
      </div>

      {/* Summary KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          title="Tracked Material Lots"
          value={stats.materialLots}
          subtitle="Verified Heat Numbers"
          icon={Boxes}
        />
        <SummaryCard
          title="Manufacturing Batches"
          value={stats.batchesCount}
          subtitle="Live & completed runs"
          icon={Factory}
        />
        <SummaryCard
          title="Good Production"
          value={`${stats.totalOutputGood.toLocaleString()} KG`}
          subtitle="Inspected forged output"
          icon={CheckCircle2}
        />
        <SummaryCard
          title="Yield Efficiency"
          value={stats.yieldEfficiency}
          subtitle="Overall plant yield"
          icon={ShieldCheck}
        />
      </section>

      {/* =========================================================
          TAB 1: FORWARD TRACEABILITY
          ========================================================= */}
      {activeTab === 'forward' && (
        <div className="space-y-6">
          {/* Visual Lifecycle Pipeline */}
          <section className="ff-card p-5">
            <div className="mb-5 flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--ff-primary-light)] text-[var(--ff-primary-dark)]">
                <GitBranch size={20} strokeWidth={1.8} />
              </div>
              <div>
                <h2 className="text-base font-bold text-[var(--ff-text)]">
                  Complete manufacturing traceability chain
                </h2>
                <p className="mt-1 text-sm text-[var(--ff-text-muted)]">
                  Data points recorded across every stage of the forging process.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
              <FlowStep number="01" title="Supplier" description="Approved Mill & GST origin" icon={Building2} />
              <FlowStep number="02" title="Raw Material" description="Heat Number & Inward Qty" icon={Boxes} />
              <FlowStep number="03" title="Production Run" description="Batch, Machine & Operator" icon={Factory} />
              <FlowStep number="04" title="Quality Inspection" description="Hardness, Dimensions & Pass %" icon={ClipboardCheck} />
              <FlowStep number="05" title="Dispatch & Delivery" description="Invoice, Transporter & Client" icon={Truck} />
            </div>
          </section>

          {/* Material Lots Table */}
          <section className="ff-card overflow-hidden">
            <div className="flex flex-col justify-between gap-4 border-b border-[var(--ff-border-light)] p-5 lg:flex-row lg:items-center">
              <div className="shrink-0">
                <h2 className="text-base font-bold text-[var(--ff-text)]">
                  Material lots & production chains
                </h2>
                <p className="mt-1 text-sm text-[var(--ff-text-muted)]">
                  {filteredRecords.length}{' '}
                  {filteredRecords.length === 1 ? 'lot' : 'lots'} found · Search by heat number, grade, supplier or batch ID
                </p>
              </div>

              <div className="relative w-full lg:max-w-sm">
                <Search
                  size={16}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ff-text-muted)]"
                />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search heat #, supplier, batch..."
                  className="ff-input pl-9"
                  aria-label="Search material lots"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className={`${tableClass} min-w-[1300px]`}>
                <colgroup>
                  <col style={{ width: '13%' }} />
                  <col style={{ width: '14%' }} />
                  <col style={{ width: '15%' }} />
                  <col style={{ width: '12%' }} />
                  <col style={{ width: '11%' }} />
                  <col style={{ width: '10%' }} />
                  <col style={{ width: '11%' }} />
                  <col style={{ width: '14%' }} />
                </colgroup>

                <thead>
                  <tr>
                    <th>Heat Number</th>
                    <th>Raw Material & Grade</th>
                    <th>Supplier Origin</th>
                    <th>Received Inward</th>
                    <th>Available Stock</th>
                    <th>Linked Batches</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {loading && (
                    <tr>
                      <td colSpan={8} className="py-14 text-center">
                        <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-[#F5763C]/20 border-t-[#F5763C]" />
                        <p className="mt-4 text-sm font-semibold text-[var(--ff-text)]">
                          Connecting to Traceability Engine...
                        </p>
                        <p className="mt-1 text-xs text-[var(--ff-text-muted)]">
                          Please wait while we fetch your material lots and batches.
                        </p>
                      </td>
                    </tr>
                  )}

                  {!loading && loadError && (
                    <tr>
                      <td colSpan={8} className="py-14 text-center">
                        <div className="mx-auto flex max-w-md flex-col items-center">
                          <div className="rounded-full bg-red-50 p-4">
                            <AlertCircle size={28} className="text-[#DC2626]" />
                          </div>
                          <p className="mt-4 text-sm font-semibold text-[var(--ff-text)]">
                            Unable to load traceability data
                          </p>
                          <p className="mt-1 text-xs text-[var(--ff-text-muted)]">
                            {loadError}
                          </p>
                          <button
                            type="button"
                            onClick={fetchTraceabilityData}
                            className="ff-btn-primary mt-4"
                          >
                            Try again
                          </button>
                        </div>
                      </td>
                    </tr>
                  )}

                  {!loading &&
                    !loadError &&
                    filteredRecords.map((record) => (
                      <tr
                        key={record.id || record.heatNumber}
                        className="transition-colors hover:bg-slate-50/70"
                      >
                        <td>
                          <span className="inline-block break-all rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                            {record.heatNumber}
                          </span>
                          <p className="mt-1 truncate text-xs text-[var(--ff-text-muted)]">
                            {record.materialCode}
                          </p>
                        </td>

                        <td>
                          <p
                            className="truncate font-medium text-[var(--ff-text)]"
                            title={record.material}
                          >
                            {record.material}
                          </p>
                          <p className="mt-0.5 text-xs text-[var(--ff-text-muted)]">
                            Grade: <span className="font-semibold text-slate-700">{record.grade}</span>
                          </p>
                        </td>

                        <td>
                          <p
                            className="truncate text-sm font-medium text-[var(--ff-text)]"
                            title={record.supplier}
                          >
                            {record.supplier}
                          </p>
                          {record.supplierDetails?.gstNumber && (
                            <p className="mt-0.5 truncate font-mono text-[11px] text-[var(--ff-text-muted)]">
                              GST: {record.supplierDetails.gstNumber}
                            </p>
                          )}
                        </td>

                        <td>
                          <p className="whitespace-nowrap text-sm font-medium text-[var(--ff-text)]">
                            {record.receivedQty.toLocaleString()} {record.unit}
                          </p>
                          <p className="mt-0.5 text-xs text-[var(--ff-text-muted)]">
                            {record.receivedDate}
                          </p>
                        </td>

                        <td className="whitespace-nowrap">
                          <span
                            className={`text-sm font-semibold ${
                              record.availableQty <= 500 ? 'text-amber-600' : 'text-emerald-700'
                            }`}
                          >
                            {record.availableQty.toLocaleString()} {record.unit}
                          </span>
                        </td>

                        <td>
                          <div className="flex items-center justify-center gap-1.5">
                            <span className="inline-flex min-w-6 items-center justify-center rounded-full border border-orange-200 bg-orange-50 px-2 py-0.5 text-xs font-semibold text-orange-700">
                              {record.productionBatches.length}
                            </span>
                            <span className="text-xs text-[var(--ff-text-muted)]">
                              batch{record.productionBatches.length === 1 ? '' : 'es'}
                            </span>
                          </div>
                        </td>

                        <td className="whitespace-nowrap">
                          <StatusPill status={record.status} />
                        </td>

                        <td>
                          <button
                            type="button"
                            onClick={() => setSelectedRecord(record)}
                            className="ff-btn-secondary text-xs"
                          >
                            <FileSearch size={14} />
                            Trace Batches
                          </button>
                        </td>
                      </tr>
                    ))}

                  {!loading && !loadError && filteredRecords.length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-14 text-center">
                        <div className="mx-auto flex max-w-sm flex-col items-center">
                          <div className="rounded-full bg-[#FFF0E7] p-4">
                            <Boxes size={28} className="text-[var(--ff-primary)]" />
                          </div>

                          <p className="mt-4 text-sm font-semibold text-[var(--ff-text)]">
                            No matching material lots found
                          </p>

                          <p className="mt-1 text-xs text-[var(--ff-text-muted)]">
                            No material lots match your search query.
                          </p>

                          {search && (
                            <button
                              type="button"
                              onClick={() => setSearch('')}
                              className="mt-4 text-sm font-semibold text-[var(--ff-primary)] hover:underline"
                            >
                              Clear search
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
                Showing {filteredRecords.length} of {consolidatedRecords.length} material heat lots
              </span>
              
            </div>
          </section>
        </div>
      )}

      {/* =========================================================
          TAB 2: REVERSE TRACEABILITY (ROOT CAUSE INVESTIGATION)
          ========================================================= */}
      {activeTab === 'reverse' && (
        <div className="space-y-6">
          <section className="ff-card p-5">
            <div className="mb-4 flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--ff-primary-light)] text-[var(--ff-primary-dark)]">
                <RotateCcw size={20} strokeWidth={1.8} />
              </div>
              <div>
                <h2 className="text-base font-bold text-[var(--ff-text)]">
                  Defect root-cause & customer complaint investigation
                </h2>
                <p className="mt-1 text-sm text-[var(--ff-text-muted)]">
                  Enter any known parameter (Customer Name, Dispatch #, Batch #, or Heat #) to instantly track defective parts back to their mill origin, operator, and machine run.
                </p>
              </div>
            </div>

            <form onSubmit={handleReverseSearch} className="space-y-4">
              {reverseError && <FormError message={reverseError} />}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <FormField icon={Building2} label="Customer Name">
                  <input
                    value={reverseQuery.customerName}
                    onChange={(e) => setReverseQuery({ ...reverseQuery, customerName: e.target.value })}
                    placeholder="e.g. Precision Auto"
                    className="ff-input w-full"
                  />
                </FormField>

                <FormField icon={Truck} label="Dispatch / Invoice #">
                  <input
                    value={reverseQuery.dispatchNumber}
                    onChange={(e) => setReverseQuery({ ...reverseQuery, dispatchNumber: e.target.value })}
                    placeholder="e.g. DSP-2026-001"
                    className="ff-input w-full font-mono uppercase"
                  />
                </FormField>

                <FormField icon={Boxes} label="Heat Number">
                  <input
                    value={reverseQuery.heatNumber}
                    onChange={(e) => setReverseQuery({ ...reverseQuery, heatNumber: e.target.value })}
                    placeholder="e.g. HN-2026-001"
                    className="ff-input w-full font-mono uppercase"
                  />
                </FormField>

                <FormField icon={Factory} label="Batch Number">
                  <input
                    value={reverseQuery.batchNumber}
                    onChange={(e) => setReverseQuery({ ...reverseQuery, batchNumber: e.target.value })}
                    placeholder="e.g. BATCH-001"
                    className="ff-input w-full font-mono uppercase"
                  />
                </FormField>
              </div>

              <div className="flex flex-wrap justify-end gap-3 border-t border-[var(--ff-border-light)] pt-4">
                <button
                  type="button"
                  onClick={clearReverseSearch}
                  className="ff-btn-secondary"
                >
                  Clear
                </button>

                <button
                  type="submit"
                  disabled={reverseLoading}
                  className="ff-btn-primary"
                >
                  <Search size={15} />
                  {reverseLoading ? 'Investigating Lineage...' : 'Run Root-Cause Trace'}
                </button>
              </div>
            </form>
          </section>

          {/* Reverse Results */}
          {reverseResults && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-bold text-[var(--ff-text)]">
                  Investigation findings ({reverseResults.rootCauseOrigin?.length || 0} batches identified)
                </h3>
                <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                  {reverseResults.dispatchesMatched?.length || 0} Dispatches Linked
                </span>
              </div>

              {reverseResults.rootCauseOrigin?.length === 0 ? (
                <div className="ff-card flex flex-col items-center p-10 text-center">
                  <div className="rounded-full bg-[#FFF0E7] p-4">
                    <FileSearch size={28} className="text-[var(--ff-primary)]" />
                  </div>
                  <p className="mt-4 text-sm font-semibold text-[var(--ff-text)]">
                    No matching production runs found
                  </p>
                  <p className="mt-1 text-xs text-[var(--ff-text-muted)]">
                    No matching production runs found for the provided search criteria.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4">
                  {reverseResults.rootCauseOrigin.map((origin, idx) => (
                    <div key={idx} className="ff-card overflow-hidden p-5">
                      <div className="flex flex-col justify-between gap-3 border-b border-[var(--ff-border-light)] pb-4 sm:flex-row sm:items-center">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-base font-bold text-[var(--ff-primary-dark)]">
                              {origin.batchNumber}
                            </span>
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-700">
                              Heat: {origin.heatNumber}
                            </span>
                          </div>
                          <p className="mt-1 text-sm font-medium text-[var(--ff-text)]">
                            {origin.product} ({origin.productCode})
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                          <button
                            type="button"
                            onClick={() => handleTraceBatch(origin.batchNumber)}
                            className="ff-btn-secondary text-xs"
                          >
                            <FileSearch size={14} />
                            Deep Trace
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadPdf(origin.batchNumber)}
                            className="ff-btn-primary text-xs"
                          >
                            <Download size={14} />
                            Compliance PDF
                          </button>
                        </div>
                      </div>

                      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                        {/* Manufacturing Origin */}
                        <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs">
                          <p className="flex items-center gap-1.5 text-sm font-semibold text-[var(--ff-text)]">
                            <Factory size={15} className="text-[var(--ff-primary)]" />
                            Manufacturing lineage
                          </p>
                          <InfoRow label="Machine Run" value={origin.manufacturing?.machine || 'N/A'} />
                          <InfoRow label="Operator" value={origin.manufacturing?.operator || 'N/A'} />
                          <InfoRow
                            label="Production Date"
                            value={
                              origin.manufacturing?.productionDate
                                ? new Date(origin.manufacturing.productionDate).toLocaleDateString()
                                : 'N/A'
                            }
                          />
                          <InfoRow
                            label="Yield / Scrap Rate"
                            value={`${origin.yieldPercentage}% Yield (${origin.rejectionPercentage}% Scrap)`}
                            valueClassName="font-semibold text-emerald-700"
                          />
                        </div>

                        {/* Raw Material Mill Origin */}
                        <div className="space-y-2 rounded-lg border border-orange-200 bg-orange-50/60 p-3.5 text-xs">
                          <p className="flex items-center gap-1.5 text-sm font-semibold text-[var(--ff-text)]">
                            <Boxes size={15} className="text-[var(--ff-primary)]" />
                            Raw material source (supplier)
                          </p>
                          <InfoRow
                            label="Supplier Name"
                            value={origin.rawMaterialOrigin?.supplierName || 'N/A'}
                            valueClassName="font-bold text-slate-900"
                          />
                          <InfoRow label="Material Grade" value={origin.rawMaterialOrigin?.grade || 'N/A'} />
                          <InfoRow
                            label="Contact / Phone"
                            value={`${origin.rawMaterialOrigin?.supplierContact || 'N/A'} (${
                              origin.rawMaterialOrigin?.supplierPhone || 'N/A'
                            })`}
                          />
                          <InfoRow
                            label="Supplier GSTIN"
                            value={origin.rawMaterialOrigin?.supplierGst || 'N/A'}
                            valueClassName="font-mono text-slate-900"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {/* =========================================================
          MODAL 1: MATERIAL LOT LINKED BATCHES
          ========================================================= */}
      {selectedRecord && (
        <Modal
          size="max-w-3xl"
          title={`Material Lot Trace: ${selectedRecord.heatNumber}`}
          subtitle={`${selectedRecord.material} (${selectedRecord.grade}) · Supplier: ${selectedRecord.supplier}`}
          onClose={() => setSelectedRecord(null)}
        >
          <div className="mb-5 grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs sm:grid-cols-4">
            <div>
              <p className="text-slate-500">Heat Number</p>
              <p className="mt-0.5 font-mono font-bold text-slate-900">{selectedRecord.heatNumber}</p>
            </div>
            <div>
              <p className="text-slate-500">Material Grade</p>
              <p className="mt-0.5 font-bold text-slate-900">{selectedRecord.grade}</p>
            </div>
            <div>
              <p className="text-slate-500">Inward Received</p>
              <p className="mt-0.5 font-bold text-slate-900">
                {selectedRecord.receivedQty.toLocaleString()} {selectedRecord.unit}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Available Stock</p>
              <p className="mt-0.5 font-bold text-emerald-700">
                {selectedRecord.availableQty.toLocaleString()} {selectedRecord.unit}
              </p>
            </div>
          </div>

          <h3 className="mb-3 text-sm font-bold text-[var(--ff-text)]">
            Derived production batches ({selectedRecord.productionBatches.length})
          </h3>

          {selectedRecord.productionBatches.length === 0 ? (
            <div className="flex flex-col items-center py-8 text-center">
              <div className="rounded-full bg-[#FFF0E7] p-4">
                <Factory size={28} className="text-[var(--ff-primary)]" />
              </div>
              <p className="mt-4 max-w-sm text-xs text-[var(--ff-text-muted)]">
                No manufacturing batches have been planned or issued from this heat number yet.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {selectedRecord.productionBatches.map((b) => (
                <div
                  key={b._id}
                  className="flex flex-col justify-between gap-3 rounded-lg border border-slate-200 p-3.5 transition hover:bg-slate-50/70 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <span className="font-semibold text-[var(--ff-primary-dark)]">
                      {b.batchNumber}
                    </span>
                    <p className="mt-0.5 truncate text-sm font-medium text-[var(--ff-text)]">
                      {b.product?.name || 'Forged Product'}
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--ff-text-muted)]">
                      Machine: {b.machine?.machineName || 'Press'} • Input: {b.inputQuantity} KG • Yield: {b.yieldPercentage || 0}%
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <StatusPill status={b.status} />

                    <button
                      type="button"
                      onClick={() => handleTraceBatch(b.batchNumber)}
                      className="ff-btn-secondary text-xs"
                    >
                      <FileSearch size={14} />
                      Full Lineage
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <ModalFooter>
            <button
              type="button"
              onClick={() => setSelectedRecord(null)}
              className="ff-btn-primary"
            >
              Close
            </button>
          </ModalFooter>
        </Modal>
      )}

      {/* =========================================================
          MODAL 2: DEEP BATCH TRACEABILITY AUDIT
          ========================================================= */}
      {selectedBatchNumber && (
        <Modal
          size="max-w-3xl"
          title={`Batch Lineage: ${selectedBatchNumber}`}
          subtitle="Official end-to-end audit from raw ingot to customer delivery"
          onClose={closeBatchModal}
        >
          {traceLoading ? (
            <div className="py-12 text-center text-sm text-[var(--ff-text-muted)]">
              <RefreshCw size={24} className="mx-auto mb-2 animate-spin text-[var(--ff-primary)]" />
              Retrieving full forward lineage...
            </div>
          ) : traceError ? (
            <div className="py-8 text-center text-sm text-red-600">
              <AlertTriangle size={24} className="mx-auto mb-2" />
              {traceError}
            </div>
          ) : batchTraceData ? (
            <div className="space-y-6">
              {/* Top Banner with PDF Action */}
              <div className="flex flex-col justify-between gap-3 rounded-lg border border-orange-200 bg-orange-50/70 p-4 sm:flex-row sm:items-center">
                <div className="min-w-0">
                  <span className="text-xs font-semibold uppercase tracking-wide text-orange-800">
                    Official Trace Record
                  </span>
                  <h4 className="mt-0.5 text-base font-bold text-slate-900">
                    {batchTraceData.product?.name} ({batchTraceData.product?.productCode})
                  </h4>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Produced on: {new Date(batchTraceData.batchInfo?.productionDate).toLocaleDateString()}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleDownloadPdf(batchTraceData.batchInfo?.batchNumber)}
                  className="ff-btn-primary shrink-0 text-xs"
                >
                  <Download size={14} />
                  Download Traceability Certificate (PDF)
                </button>
              </div>

              {/* 1. Production Run Details */}
              <TraceSection number="1" title="Production & efficiency metrics">
                <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs sm:grid-cols-4">
                  <div>
                    <span className="text-slate-500">Planned Input:</span>
                    <p className="font-bold text-slate-900">{batchTraceData.batchInfo?.inputQuantity} KG</p>
                  </div>
                  <div>
                    <span className="text-slate-500">Good Output:</span>
                    <p className="font-bold text-emerald-700">{batchTraceData.batchInfo?.goodQuantity} KG</p>
                  </div>
                  <div>
                    <span className="text-slate-500">Scrap / Rejected:</span>
                    <p className="font-bold text-red-600">{batchTraceData.batchInfo?.rejectedQuantity} KG</p>
                  </div>
                  <div>
                    <span className="text-slate-500">Yield Efficiency:</span>
                    <p className="font-bold text-slate-900">{batchTraceData.batchInfo?.yieldPercentage}%</p>
                  </div>
                </div>
              </TraceSection>

              {/* 2. Raw Material Origin */}
              <TraceSection number="2" title="Raw material & mill origin">
                <div className="space-y-2 rounded-lg border border-slate-200 p-3.5 text-xs">
                  <InfoRow
                    label="Heat Number"
                    value={batchTraceData.rawMaterial?.heatNumber}
                    valueClassName="font-mono font-bold text-slate-900"
                  />
                  <InfoRow
                    label="Material Specification"
                    value={`${batchTraceData.rawMaterial?.materialName} (${batchTraceData.rawMaterial?.grade})`}
                  />
                  <InfoRow
                    label="Supplier Company"
                    value={batchTraceData.rawMaterial?.supplier?.name || 'N/A'}
                    valueClassName="font-bold text-slate-900"
                  />
                  <InfoRow
                    label="Supplier GSTIN"
                    value={batchTraceData.rawMaterial?.supplier?.gstNumber || 'N/A'}
                    valueClassName="font-mono text-slate-900"
                  />
                </div>
              </TraceSection>

              {/* 3. Resources (Machine & Operator) */}
              <TraceSection number="3" title="Manufacturing resources">
                <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                  <div className="rounded-lg border border-slate-200 p-3">
                    <span className="text-slate-500">Forging Equipment:</span>
                    <p className="mt-1 font-bold text-slate-900">
                      {batchTraceData.productionResources?.machine?.machineName || 'Machine'}{' '}
                      ({batchTraceData.productionResources?.machine?.machineCode})
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-3">
                    <span className="text-slate-500">Operator In Charge:</span>
                    <p className="mt-1 font-bold text-slate-900">
                      {batchTraceData.productionResources?.operator?.name || 'Operator'}
                    </p>
                  </div>
                </div>
              </TraceSection>

              {/* 4. Quality Inspection Parameters */}
              <TraceSection
                number="4"
                title={`Quality inspections & tests (${batchTraceData.qualityInspections?.length || 0})`}
              >
                {batchTraceData.qualityInspections?.length === 0 ? (
                  <p className="text-xs italic text-[var(--ff-text-muted)]">
                    No quality inspection recorded yet for this batch.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {batchTraceData.qualityInspections.map((q) => (
                      <div key={q.id} className="rounded-lg border border-slate-200 p-3 text-xs">
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900">
                            Inspection by {q.inspector?.name || 'Quality Officer'}
                          </span>
                          <span
                            className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold ${
                              resultStyles[q.result] || 'border-slate-200 bg-slate-100 text-slate-600'
                            }`}
                          >
                            {String(q.result || '').replace(/_/g, ' ')}
                          </span>
                        </div>
                        {q.parameters?.length > 0 && (
                          <div className="mt-2 grid grid-cols-1 gap-2 border-t border-slate-100 pt-2 sm:grid-cols-2">
                            {q.parameters.map((param, pIdx) => (
                              <div key={pIdx} className="rounded bg-slate-50 p-2">
                                <span className="font-medium text-slate-900">{param.name}: </span>
                                <span className="text-slate-600">
                                  {param.actualValue} (Spec: {param.specification})
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </TraceSection>

              {/* 5. Customer Dispatches */}
              <TraceSection
                number="5"
                title={`Customer dispatches & shipments (${batchTraceData.dispatches?.length || 0})`}
              >
                {batchTraceData.dispatches?.length === 0 ? (
                  <p className="text-xs italic text-[var(--ff-text-muted)]">
                    This batch has not yet been dispatched to any customer.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {batchTraceData.dispatches.map((d) => (
                      <div key={d.id} className="rounded-lg border border-slate-200 p-3 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <span className="font-semibold text-[var(--ff-primary-dark)]">
                              {d.dispatchNumber}
                            </span>
                            <p className="mt-0.5 truncate font-semibold text-slate-900">
                              {d.customer?.name}
                            </p>
                          </div>
                          <StatusPill status={d.status} fallbackStyle={statusStyles.DELIVERED} />
                        </div>
                        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-slate-600">
                          <span>Quantity: {d.quantity} KG</span>
                          <span>Vehicle: {d.transportDetails?.vehicleNumber || 'N/A'}</span>
                          <span>Transporter: {d.transportDetails?.transporterName || 'N/A'}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </TraceSection>
            </div>
          ) : null}

          <ModalFooter>
            <button
              type="button"
              onClick={closeBatchModal}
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

function StatusPill({ status, fallbackStyle }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold ${
        statusStyles[status] ||
        fallbackStyle ||
        'border-slate-200 bg-slate-100 text-slate-600'
      }`}
    >
      {String(status || '').replace(/_/g, ' ')}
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

function FlowStep({ number, title, description, icon: Icon }) {
  return (
    <div className="relative rounded-lg border border-slate-200 bg-slate-50 p-4">
      <div className="mb-3 flex items-center justify-between">
        <span className="text-xs font-bold tracking-wider text-[var(--ff-primary)]">
          STEP {number}
        </span>
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--ff-primary-light)] text-[var(--ff-primary-dark)]">
          <Icon size={16} strokeWidth={1.8} />
        </div>
      </div>
      <h3 className="text-sm font-semibold text-[var(--ff-text)]">{title}</h3>
      <p className="mt-1 text-xs leading-5 text-[var(--ff-text-muted)]">{description}</p>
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

function InfoRow({ label, value, valueClassName = 'font-medium text-slate-900' }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="shrink-0 text-slate-500">{label}:</span>
      <span className={`break-words text-right ${valueClassName}`}>{value || '—'}</span>
    </div>
  );
}

function TraceSection({ number, title, children }) {
  return (
    <div>
      <h4 className="mb-2 flex items-center gap-2 text-sm font-bold text-[var(--ff-text)]">
        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--ff-primary-light)] text-[11px] font-bold text-[var(--ff-primary-dark)]">
          {number}
        </span>
        {title}
      </h4>
      {children}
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

export default Traceability;
