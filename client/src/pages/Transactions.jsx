import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowDownLeft,
  ArrowUpRight,
  Boxes,
  Eye,
  Search,
  X,
  CalendarDays,
  ClipboardList,
  Plus,
  RefreshCw,
  LoaderCircle,
  FileText,
  AlertCircle,
  CheckCircle2,
  Sliders,
} from 'lucide-react';
import PageHeader from '../components/layout/PageHeader';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

const movementStyles = {
  in: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  out: 'bg-orange-50 text-orange-700 border-orange-200',
};

// Same table styling used on the Production page:
// equal cell padding, first column left, everything else centered.
const tableClass =
  'ff-table w-full table-fixed [&_td]:!px-5 [&_th]:!px-5 [&_td]:align-middle [&_th]:!text-center [&_td]:!text-center [&_th:first-child]:!text-left [&_td:first-child]:!text-left';

const emptyForm = {
  materialId: '',
  transactionType: 'ISSUE', // 'RECEIVE' | 'ISSUE' | 'RETURN' | 'ADJUSTMENT'
  adjustmentType: 'DECREASE', // 'INCREASE' | 'DECREASE'
  quantity: '',
  referenceType: 'SUPPLIER_INWARD', // Matches backend enum
  referenceId: '',
  date: new Date().toISOString().slice(0, 10),
  remarks: '',
};

function Transactions() {
  const { user } = useAuth();
  const canManageInventory = ['ADMIN', 'STORE_MANAGER'].includes(user?.role);

  const [transactions, setTransactions] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [loadError, setLoadError] = useState('');

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [showForm, setShowForm] = useState(false);
  const [selectedTransaction, setSelectedTransaction] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState('');

  // =========================================================
  // 1. FETCH TRANSACTIONS AND RAW MATERIALS
  // =========================================================
  const fetchData = useCallback(async () => {
    setLoading(true);
    setLoadError('');

    try {
      const [trxRes, matRes] = await Promise.allSettled([
        api.get('/inventory-transactions'),
        api.get('/raw-materials'),
      ]);

      if (trxRes.status === 'fulfilled' && trxRes.value.data) {
        setTransactions(trxRes.value.data.transactions || []);
      } else if (trxRes.status === 'rejected') {
        throw trxRes.reason;
      }

      if (matRes.status === 'fulfilled' && matRes.value.data) {
        setMaterials(matRes.value.data.materials || matRes.value.data.rawMaterials || []);
      }
    } catch (err) {
      console.error('Failed to load transaction data:', err);
      setLoadError(
        err.response?.data?.message ||
          err.message ||
          'Failed to load inventory transactions from server.'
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

  // Selected Material in Modal
  const selectedMaterialObj = useMemo(() => {
    return materials.find((m) => m._id === form.materialId) || null;
  }, [materials, form.materialId]);

  // =========================================================
  // 2. STATISTICS
  // =========================================================
  const stats = useMemo(() => {
    let stockIn = 0;
    let stockOut = 0;

    transactions.forEach((item) => {
      const qty = Number(item.quantity) || 0;
      if (item.transactionType === 'RECEIVE') {
        stockIn += qty;
      } else if (item.transactionType === 'ISSUE') {
        stockOut += qty;
      } else if (item.transactionType === 'RETURN') {
        stockIn += qty;
      } else if (item.transactionType === 'ADJUSTMENT') {
        if (item.adjustmentType === 'INCREASE') stockIn += qty;
        else stockOut += qty;
      }
    });

    return {
      total: transactions.length,
      stockIn,
      stockOut,
      netMovement: stockIn - stockOut,
    };
  }, [transactions]);

  // =========================================================
  // 3. SEARCH & FILTERS
  // =========================================================
  const filteredTransactions = useMemo(() => {
    const query = search.toLowerCase().trim();

    return transactions.filter((item) => {
      const matName = item.material?.materialName || '';
      const matCode = item.material?.materialCode || '';
      const heatNum = item.material?.heatNumber || '';
      const refId = item.referenceId || '';
      const refType = item.referenceType || '';
      const user = item.performedBy?.name || '';
      const remarks = item.remarks || '';
      const id = item._id || '';

      const matchesSearch = [id, matName, matCode, heatNum, refId, refType, user, remarks].some(
        (val) => String(val ?? '').toLowerCase().includes(query)
      );

      const matchesType =
        typeFilter === 'All' ||
        (typeFilter === 'IN' && ['RECEIVE', 'RETURN'].includes(item.transactionType)) ||
        (typeFilter === 'OUT' && item.transactionType === 'ISSUE') ||
        (typeFilter === 'ADJUSTMENT' && item.transactionType === 'ADJUSTMENT') ||
        item.transactionType === typeFilter;

      return matchesSearch && matchesType;
    });
  }, [transactions, search, typeFilter]);

  const hasFilters = Boolean(search) || typeFilter !== 'All';

  const clearFilters = () => {
    setSearch('');
    setTypeFilter('All');
  };

  // =========================================================
  // 4. CREATE TRANSACTION
  // =========================================================
  const updateForm = (event) => {
    const { name, value } = event.target;
    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
    setFormError('');
  };

  const closeForm = () => {
    if (submitting) return;
    setShowForm(false);
  };

  const createTransaction = async (event) => {
    event.preventDefault();

    if (!form.materialId) {
      setFormError('Please select a raw material.');
      return;
    }

    const quantity = Number(form.quantity);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      setFormError('Quantity must be greater than zero.');
      return;
    }

    if (
      (form.transactionType === 'ISSUE' ||
        (form.transactionType === 'ADJUSTMENT' && form.adjustmentType === 'DECREASE')) &&
      selectedMaterialObj &&
      quantity > selectedMaterialObj.availableQuantity
    ) {
      setFormError(
        `Quantity (${quantity} KG) exceeds currently available stock (${selectedMaterialObj.availableQuantity} KG).`
      );
      return;
    }

    setSubmitting(true);
    setFormError('');

    try {
      const rawRef = form.referenceId.trim().toUpperCase();
      const isObjectId = /^[a-f0-9]{24}$/i.test(rawRef);
      const baseRemarks = form.remarks.trim();
      const combinedRemarks =
        rawRef && !isObjectId
          ? [baseRemarks, `Ref: ${rawRef}`].filter(Boolean).join(' | ')
          : baseRemarks;

      const payload = {
        material: form.materialId,
        transactionType: form.transactionType,
        quantity,
        referenceType: form.referenceType,
        ...(isObjectId ? { referenceId: rawRef } : {}),
        date: form.date,
        remarks: combinedRemarks,
      };

      if (form.transactionType === 'ADJUSTMENT') {
        payload.adjustmentType = form.adjustmentType;
      }

      const response = await api.post('/inventory-transactions', payload);

      if (response.data?.success) {
        setShowForm(false);
        setForm(emptyForm);
        await fetchData();
      }
    } catch (err) {
      setFormError(
        err.response?.data?.message || err.message || 'Failed to record inventory transaction.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  // =========================================================
  // 5. EXPORT CSV
  // =========================================================
  const exportCsv = () => {
    const headers = [
      'Transaction ID',
      'Date',
      'Material Name',
      'Material Code',
      'Heat Number',
      'Type',
      'Quantity',
      'Balance After',
      'Reference Type',
      'Reference ID',
      'Performed By',
      'Remarks',
    ];

    const rows = filteredTransactions.map((item) => [
      item._id,
      item.date ? new Date(item.date).toISOString().slice(0, 10) : '—',
      item.material?.materialName || '—',
      item.material?.materialCode || '—',
      item.material?.heatNumber || '—',
      item.transactionType,
      item.quantity,
      item.balanceAfter ?? '—',
      item.referenceType,
      item.referenceId || '—',
      item.performedBy?.name || '—',
      item.remarks || '—',
    ]);

    const escapeCsv = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const csv = [headers, ...rows].map((row) => row.map(escapeCsv).join(',')).join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = `forgeflow-inventory-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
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
        title="Inventory Transactions"
        description="Audit every raw material inward, production issue, scrap return, and inventory stock adjustment."
        breadcrumbs={['Inventory', 'Transactions']}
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

            <button type="button" onClick={exportCsv} className="ff-btn-secondary">
              <ArrowDownToLine size={14} />
              Export CSV
            </button>

            {canManageInventory && (
              <button
                type="button"
                onClick={() => {
                  setForm(emptyForm);
                  setFormError('');
                  setShowForm(true);
                }}
                className="ff-btn-primary"
              >
                <Plus size={16} />
                New movement
              </button>
            )}
          </div>
        }
      />

      {/* Load error */}
      {loadError && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-lg bg-[#F9EBE5] px-4 py-3 text-sm text-[#A64C23] sm:flex-row sm:items-center sm:justify-between"
        >
          <span className="flex items-start gap-2">
            <AlertCircle size={16} className="mt-0.5 shrink-0" />
            {loadError}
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
          title="Total Movements"
          value={stats.total}
          subtitle="Audited stock transaction logs"
          icon={ClipboardList}
        />

        <SummaryCard
          title="Total Inward / Receipts"
          value={`${stats.stockIn.toLocaleString()} KG`}
          subtitle="Material received or returned"
          icon={ArrowDownLeft}
          tone="success"
        />

        <SummaryCard
          title="Total Outward / Issues"
          value={`${stats.stockOut.toLocaleString()} KG`}
          subtitle="Issued for forging & adjustments"
          icon={ArrowUpRight}
          tone="warning"
        />

        <SummaryCard
          title="Net Stock Delta"
          value={`${stats.netMovement >= 0 ? '+' : ''}${stats.netMovement.toLocaleString()} KG`}
          subtitle="Inward receipts minus consumption"
          icon={Boxes}
        />
      </section>

      {/* Transactions Table */}
      <section className="ff-card overflow-hidden">
        <div className="flex flex-col justify-between gap-4 border-b border-[var(--ff-border-light)] p-5 lg:flex-row lg:items-center">
          <div className="shrink-0">
            <h2 className="text-base font-bold text-[var(--ff-text)]">
              Real-time stock audit log
            </h2>
            <p className="mt-1 text-sm text-[var(--ff-text-muted)]">
              {filteredTransactions.length}{' '}
              {filteredTransactions.length === 1 ? 'movement' : 'movements'} found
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
                placeholder="Search by heat, code, reference..."
                className="ff-input pl-9"
                aria-label="Search transactions"
              />
            </div>

            <select
              value={typeFilter}
              onChange={(event) => setTypeFilter(event.target.value)}
              className="ff-input"
              aria-label="Filter by movement type"
            >
              <option value="All">All movements</option>
              <option value="IN">Inward (Receive / Return)</option>
              <option value="OUT">Outward (Issue)</option>
              <option value="ADJUSTMENT">Stock adjustments</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className={`${tableClass} min-w-[1350px]`}>
            <colgroup>
              <col style={{ width: '11%' }} />
              <col style={{ width: '15%' }} />
              <col style={{ width: '10%' }} />
              <col style={{ width: '14%' }} />
              <col style={{ width: '10%' }} />
              <col style={{ width: '10%' }} />
              <col style={{ width: '12%' }} />
              <col style={{ width: '10%' }} />
              <col style={{ width: '8%' }} />
            </colgroup>

            <thead>
              <tr>
                <th>Date & Time</th>
                <th>Material & Grade</th>
                <th>Heat Number</th>
                <th>Movement Type</th>
                <th>Quantity</th>
                <th>Balance After</th>
                <th>Reference</th>
                <th>Logged By</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-14 text-center">
                    <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-[#F5763C]/20 border-t-[#F5763C]" />
                    <p className="mt-4 text-sm font-semibold text-[var(--ff-text)]">
                      Loading transaction logs...
                    </p>
                    <p className="mt-1 text-xs text-[var(--ff-text-muted)]">
                      Please wait while we fetch your transaction records.
                    </p>
                  </td>
                </tr>
              ) : filteredTransactions.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-14 text-center">
                    <div className="mx-auto flex max-w-sm flex-col items-center">
                      <div className="rounded-full bg-[#FFF0E7] p-4">
                        <ClipboardList
                          size={28}
                          className="text-[var(--ff-primary)]"
                        />
                      </div>

                      <p className="mt-4 text-sm font-semibold text-[var(--ff-text)]">
                        {transactions.length === 0
                          ? 'No transactions yet'
                          : 'No matching transactions found'}
                      </p>

                      <p className="mt-1 text-xs text-[var(--ff-text-muted)]">
                        {transactions.length === 0
                          ? 'Stock movements will appear here once recorded.'
                          : 'No transactions found matching your criteria.'}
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
                filteredTransactions.map((item) => {
                  const isIn =
                    item.transactionType === 'RECEIVE' ||
                    item.transactionType === 'RETURN' ||
                    (item.transactionType === 'ADJUSTMENT' && item.adjustmentType === 'INCREASE');

                  const dateStr = item.date
                    ? new Date(item.date).toLocaleDateString()
                    : '—';

                  const matName = item.material?.materialName || 'Raw Material';
                  const matCode = item.material?.materialCode || '';
                  const heatNo = item.material?.heatNumber || '—';
                  const unit = item.material?.unit || 'KG';

                  return (
                    <tr
                      key={item._id}
                      className="transition-colors hover:bg-slate-50/70"
                    >
                      <td>
                        <p className="whitespace-nowrap text-sm font-semibold text-[var(--ff-text)]">
                          {dateStr}
                        </p>
                        <div className="mt-1">
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-700">
                            {item._id.slice(-8)}
                          </span>
                        </div>
                      </td>

                      <td>
                        <p
                          className="truncate font-medium text-[var(--ff-text)]"
                          title={matName}
                        >
                          {matName}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-[var(--ff-text-muted)]">
                          {matCode} {item.material?.grade ? `· ${item.material.grade}` : ''}
                        </p>
                      </td>

                      <td>
                        <span className="inline-block break-all rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-700">
                          {heatNo}
                        </span>
                      </td>

                      <td>
                        <div className="flex flex-col items-center gap-1">
                          <span
                            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold ${
                              isIn ? movementStyles.in : movementStyles.out
                            }`}
                          >
                            {isIn ? <ArrowDownLeft size={13} /> : <ArrowUpRight size={13} />}
                            {item.transactionType}
                          </span>
                          {item.adjustmentType && (
                            <span className="text-[11px] text-[var(--ff-text-muted)]">
                              ({item.adjustmentType})
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="whitespace-nowrap">
                        <span
                          className={`text-sm font-semibold ${
                            isIn ? 'text-emerald-700' : 'text-[var(--ff-primary)]'
                          }`}
                        >
                          {isIn ? '+' : '-'}
                          {Number(item.quantity).toLocaleString()} {unit}
                        </span>
                      </td>

                      <td className="whitespace-nowrap font-mono text-xs text-[var(--ff-text-secondary)]">
                        {item.balanceAfter !== undefined && item.balanceAfter !== null
                          ? `${Number(item.balanceAfter).toLocaleString()} ${unit}`
                          : '—'}
                      </td>

                      <td>
                        <span
                          className="block truncate text-sm font-medium text-[var(--ff-text)]"
                          title={item.referenceId}
                        >
                          {item.referenceId || '—'}
                        </span>
                        <p className="mt-0.5 truncate text-xs text-[var(--ff-text-muted)]">
                          {item.referenceType}
                        </p>
                      </td>

                      <td>
                        <span
                          className="block truncate text-sm text-[var(--ff-text)]"
                          title={item.performedBy?.name || 'Operator'}
                        >
                          {item.performedBy?.name || 'Operator'}
                        </span>
                      </td>

                      <td>
                        <div className="flex items-center justify-center">
                          <span className="flex h-8 w-8 items-center justify-center">
                            <button
                              type="button"
                              onClick={() => setSelectedTransaction(item)}
                              className="rounded-md p-2 text-slate-500 transition hover:bg-orange-50 hover:text-[var(--ff-primary)]"
                              title="View Details"
                              aria-label={`View movement ${item._id.slice(-8)}`}
                            >
                              <Eye size={16} />
                            </button>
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
            Showing {filteredTransactions.length} of {transactions.length} transactions
          </span>
          
        </div>
      </section>

      {/* =========================================================
          MODAL 1: CREATE TRANSACTION
          ========================================================= */}
      {showForm && (
        <Modal
          size="max-w-xl"
          title="Record Inventory Stock Movement"
          subtitle="Direct stock receipt, issue to production, or physical audit adjustment."
          onClose={closeForm}
        >
          <form onSubmit={createTransaction} className="space-y-4">
            {formError && <FormError message={formError} />}

            <FormField icon={Boxes} label="Raw Material Lot *">
              <select
                name="materialId"
                value={form.materialId}
                onChange={updateForm}
                className="ff-input w-full"
                required
              >
                <option value="">-- Select Material / Heat Lot --</option>
                {materials.map((m) => (
                  <option key={m._id} value={m._id}>
                    {m.materialName} ({m.materialCode}) · Heat: {m.heatNumber} · Available: {m.availableQuantity} {m.unit || 'KG'}
                  </option>
                ))}
              </select>
            </FormField>

            {selectedMaterialObj && (
              <div className="grid grid-cols-3 gap-2 rounded-lg border border-orange-200/60 bg-orange-50/70 p-2.5 text-xs text-orange-950">
                <div>
                  <span className="text-orange-700">Grade:</span>
                  <p className="font-bold">{selectedMaterialObj.grade || '—'}</p>
                </div>
                <div>
                  <span className="text-orange-700">Heat Chemistry:</span>
                  <p className="font-mono font-bold">{selectedMaterialObj.heatNumber}</p>
                </div>
                <div>
                  <span className="text-orange-700">Available Stock:</span>
                  <p className="font-bold text-emerald-700">
                    {selectedMaterialObj.availableQuantity} {selectedMaterialObj.unit || 'KG'}
                  </p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField icon={ClipboardList} label="Transaction Type *">
                <select
                  name="transactionType"
                  value={form.transactionType}
                  onChange={updateForm}
                  className="ff-input w-full font-semibold"
                  required
                >
                  <option value="ISSUE">ISSUE (Material issued for forging)</option>
                  <option value="RECEIVE">RECEIVE (Supplier Inward / Mill Receipt)</option>
                  <option value="RETURN">RETURN (Unconsumed floor return)</option>
                  <option value="ADJUSTMENT">ADJUSTMENT (Audit count discrepancy)</option>
                </select>
              </FormField>

              {form.transactionType === 'ADJUSTMENT' ? (
                <FormField icon={Sliders} label="Adjustment Direction *">
                  <select
                    name="adjustmentType"
                    value={form.adjustmentType}
                    onChange={updateForm}
                    className="ff-input w-full font-semibold"
                  >
                    <option value="INCREASE">INCREASE Stock (+)</option>
                    <option value="DECREASE">DECREASE Stock (-)</option>
                  </select>
                </FormField>
              ) : (
                <FormField icon={FileText} label="Reference Type *">
                  <select
                    name="referenceType"
                    value={form.referenceType}
                    onChange={updateForm}
                    className="ff-input w-full"
                  >
                    <option value="SUPPLIER_INWARD">SUPPLIER_INWARD (GRN)</option>
                    <option value="PURCHASE">PURCHASE (PO)</option>
                    <option value="PRODUCTION_BATCH">PRODUCTION_BATCH (Batch)</option>
                    <option value="PRODUCTION">PRODUCTION</option>
                    <option value="RETURN">RETURN</option>
                    <option value="MANUAL">MANUAL</option>
                    <option value="OTHER">OTHER (Audit / Scrap)</option>
                  </select>
                </FormField>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField label="Quantity (KG) *">
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  name="quantity"
                  placeholder="e.g. 250"
                  value={form.quantity}
                  onChange={updateForm}
                  className="ff-input w-full font-semibold"
                  required
                />
              </FormField>

              <FormField label="Reference (Optional)">
                <input
                  type="text"
                  name="referenceId"
                  placeholder="Optional (e.g. GRN-8821 or PO-101)"
                  value={form.referenceId}
                  onChange={updateForm}
                  className="ff-input w-full font-mono uppercase"
                />
              </FormField>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField icon={CalendarDays} label="Transaction Date *">
                <input
                  type="date"
                  name="date"
                  value={form.date}
                  onChange={updateForm}
                  className="ff-input w-full"
                  required
                />
              </FormField>

              <FormField label="Remarks / Audit Reason">
                <input
                  type="text"
                  name="remarks"
                  placeholder="e.g. Shift 1 forging allocation"
                  value={form.remarks}
                  onChange={updateForm}
                  className="ff-input w-full"
                />
              </FormField>
            </div>

            <ModalFooter>
              <button
                type="button"
                onClick={closeForm}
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
                  <LoaderCircle size={15} className="animate-spin" />
                ) : (
                  <CheckCircle2 size={15} />
                )}
                Post Transaction
              </button>
            </ModalFooter>
          </form>
        </Modal>
      )}

      {/* =========================================================
          MODAL 2: TRANSACTION DETAILS
          ========================================================= */}
      {selectedTransaction && (
        <Modal
          size="max-w-md"
          title="Movement Details"
          subtitle={selectedTransaction._id}
          onClose={() => setSelectedTransaction(null)}
        >
          <div className="mb-4 flex items-center gap-3">
            <div className="shrink-0 rounded-xl bg-[var(--ff-primary-light)] p-3">
              <ClipboardList size={24} className="text-[var(--ff-primary)]" />
            </div>

            <div className="min-w-0">
              <p className="truncate font-semibold text-[var(--ff-text)]">
                {selectedTransaction.material?.materialName || '—'}
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold ${
                    selectedTransaction.transactionType === 'RECEIVE' ||
                    selectedTransaction.transactionType === 'RETURN' ||
                    (selectedTransaction.transactionType === 'ADJUSTMENT' &&
                      selectedTransaction.adjustmentType === 'INCREASE')
                      ? movementStyles.in
                      : movementStyles.out
                  }`}
                >
                  {selectedTransaction.transactionType}
                  {selectedTransaction.adjustmentType
                    ? ` (${selectedTransaction.adjustmentType})`
                    : ''}
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-2.5 text-sm">
            <DetailRow
              label="Material Name"
              value={selectedTransaction.material?.materialName}
            />
            <DetailRow
              label="Material Code"
              value={selectedTransaction.material?.materialCode}
            />
            <DetailRow
              label="Heat Chemistry"
              value={selectedTransaction.material?.heatNumber}
            />
            <DetailRow
              label="Transferred Qty"
              value={`${selectedTransaction.quantity} ${
                selectedTransaction.material?.unit || 'KG'
              }`}
            />
            <DetailRow
              label="Balance After"
              value={`${selectedTransaction.balanceAfter ?? '—'} ${
                selectedTransaction.material?.unit || 'KG'
              }`}
            />
            <DetailRow
              label="Performed By"
              value={selectedTransaction.performedBy?.name || 'Operator'}
            />
          </div>

          <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
            <p className="mb-1 font-semibold text-[var(--ff-text)]">
              Reference & remarks
            </p>
            <p className="text-slate-800">
              <span className="font-semibold">{selectedTransaction.referenceType}:</span>{' '}
              {selectedTransaction.referenceId || 'N/A'}
            </p>
            {selectedTransaction.remarks && (
              <p className="mt-1 italic text-[var(--ff-text-muted)]">
                "{selectedTransaction.remarks}"
              </p>
            )}
          </div>

          <ModalFooter>
            <button
              type="button"
              onClick={() => setSelectedTransaction(null)}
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

const summaryToneStyles = {
  default: 'bg-[var(--ff-primary-light)] text-[var(--ff-primary-dark)]',
  success: 'bg-emerald-50 text-emerald-700',
  warning: 'bg-orange-50 text-orange-600',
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

export default Transactions;
