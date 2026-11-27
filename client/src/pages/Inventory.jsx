import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowDownToLine as StockInIcon,
  ArrowUpFromLine,
  Boxes,
  Eye,
  Package,
  Plus,
  Search,
  X,
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  ArrowLeftRight,
  CalendarDays,
  Filter,
  History,
  Pencil,
  Trash2,
} from 'lucide-react';

import PageHeader from '../components/layout/PageHeader';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

const statusStyles = {
  Healthy: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Low Stock': 'bg-red-50 text-red-700 border-red-200',
  RECEIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  ISSUE: 'bg-red-50 text-red-700 border-red-200',
  RETURN: 'bg-amber-50 text-amber-700 border-amber-200',
  ADJUSTMENT: 'bg-amber-50 text-amber-700 border-amber-200',
  UNKNOWN: 'bg-amber-50 text-amber-700 border-amber-200',
};

const emptyForm = {
  name: '',
  materialCode: '',
  grade: '',
  heatNumber: '',
  unit: 'KG',
  stock: '',
  minStock: '500',
  supplier: '',
  location: 'Main Warehouse',
};

// Same table styling used on the Production page:
// equal cell padding, first column left, everything else centered.
const tableClass =
  'ff-table w-full table-fixed [&_td]:!px-5 [&_th]:!px-5 [&_td]:align-middle [&_th]:!text-center [&_td]:!text-center [&_th:first-child]:!text-left [&_td:first-child]:!text-left';

function normalizeMaterial(material) {
  return {
    id: material._id,
    name: material.materialName || '',
    materialCode: material.materialCode || '',
    grade: material.grade || '',
    heatNumber: material.heatNumber || '',
    unit: material.unit || 'KG',
    stock: Number(material.availableQuantity || 0),
    minStock: Number(material.minStock ?? 500),
    supplier: material.supplier?.name || '—',
    supplierId: material.supplier?._id || material.supplier || '',
    location: material.location || 'Main Warehouse',
    status: material.status || 'AVAILABLE',
    receivedQuantity: Number(material.receivedQuantity || 0),
    receivedDate: material.receivedDate,
  };
}

function Inventory() {
  const { user } = useAuth();

  // Same rules as the backend: ADMIN and STORE_MANAGER manage materials and stock,
  // only ADMIN can delete a material
  const canManageMaterials = ['ADMIN', 'STORE_MANAGER'].includes(user?.role);
  const canDelete = user?.role === 'ADMIN';

  const [materials, setMaterials] = useState([]);
  const [suppliers, setSuppliers] = useState([]);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [pageError, setPageError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const [search, setSearch] = useState('');
  const [stockFilter, setStockFilter] = useState('All');

  const [showForm, setShowForm] = useState(false);
  const [editingMaterial, setEditingMaterial] = useState(null);
  const [selectedMaterial, setSelectedMaterial] = useState(null);
  const [transactionMaterial, setTransactionMaterial] = useState(null);

  const [transactionType, setTransactionType] = useState('IN');
  const [transactionQty, setTransactionQty] = useState('');
  const [transactionNote, setTransactionNote] = useState('');

  const [error, setError] = useState('');
  const [form, setForm] = useState(emptyForm);

  const [transactions, setTransactions] = useState([]);
  const [transactionsLoading, setTransactionsLoading] = useState(false);
  const [transactionError, setTransactionError] = useState('');

  const [transactionSearch, setTransactionSearch] = useState('');
  const [transactionFilter, setTransactionFilter] = useState('All');

  // Success messages are shown as a toast (same as the Production page)
  const toast = useMemo(
    () => (successMessage ? { message: successMessage, type: 'success' } : null),
    [successMessage]
  );
  const closeToast = useCallback(() => setSuccessMessage(''), []);

  // =========================================================
  // FETCH RAW MATERIALS AND SUPPLIERS
  // =========================================================

  const fetchMaterials = useCallback(async () => {
    const response = await api.get('/raw-materials');

    const records =
      response.data.materials ||
      response.data.rawMaterials ||
      response.data.data ||
      [];

    setMaterials(records.map(normalizeMaterial));
  }, []);

  const fetchSuppliers = useCallback(async () => {
    const response = await api.get('/suppliers');

    const records = response.data.suppliers || response.data.data || [];

    setSuppliers(records);
  }, []);

  const loadInventory = useCallback(async () => {
    setLoading(true);
    setPageError('');

    try {
      const results = await Promise.allSettled([
        fetchMaterials(),
        fetchSuppliers(),
      ]);

      const materialResult = results[0];
      const supplierResult = results[1];

      if (materialResult.status === 'rejected') {
        throw materialResult.reason;
      }

      if (supplierResult.status === 'rejected') {
        console.error('Failed to load suppliers:', supplierResult.reason);
      }
    } catch (err) {
      console.error('Failed to load inventory:', err);

      setPageError(
        err.response?.data?.message ||
          err.message ||
          'Failed to load inventory.'
      );
    } finally {
      setLoading(false);
    }
  }, [fetchMaterials, fetchSuppliers]);

  useEffect(() => {
    loadInventory();
  }, [loadInventory]);

  // =========================================================
  // FETCH INVENTORY TRANSACTION HISTORY
  // =========================================================

  const fetchTransactions = useCallback(async () => {
    setTransactionsLoading(true);
    setTransactionError('');

    try {
      const response = await api.get('/inventory-transactions');

      const records = response.data.transactions || [];

      setTransactions(records);
    } catch (err) {
      console.error(
        'Failed to load transaction history:',
        err.response?.data || err.message
      );

      setTransactionError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          'Failed to load transaction history.'
      );
    } finally {
      setTransactionsLoading(false);
    }
  }, []);

  // =========================================================
  // STATISTICS
  // =========================================================

  const stats = useMemo(() => {
    const totalStock = materials.reduce(
      (sum, material) => sum + material.stock,
      0
    );

    const lowStock = materials.filter(
      (material) => material.stock <= material.minStock
    ).length;

    return {
      materialCount: materials.length,
      totalStock,
      lowStock,
      healthyStock: materials.length - lowStock,
    };
  }, [materials]);

  // =========================================================
  // TRANSACTION HISTORY FILTERS AND STATISTICS
  // =========================================================

  const filteredTransactions = useMemo(() => {
    const query = transactionSearch.trim().toLowerCase();

    return transactions.filter((transaction) => {
      const material = transaction.material || {};
      const performedBy = transaction.performedBy || {};

      const searchableValues = [
        material.materialName,
        material.materialCode,
        material.grade,
        material.heatNumber,
        transaction.transactionType,
        transaction.referenceType,
        transaction.remarks,
        performedBy.name,
        performedBy.email,
      ];

      const matchesSearch = searchableValues.some((value) =>
        String(value || '').toLowerCase().includes(query)
      );

      const matchesType =
        transactionFilter === 'All' ||
        transaction.transactionType === transactionFilter;

      return matchesSearch && matchesType;
    });
  }, [transactions, transactionSearch, transactionFilter]);

  const transactionStats = useMemo(() => {
    const stockIn = transactions
      .filter((item) => item.transactionType === 'RECEIVE')
      .reduce((sum, item) => sum + Number(item.quantity || 0), 0);

    const stockOut = transactions
      .filter((item) => item.transactionType === 'ISSUE')
      .reduce((sum, item) => sum + Number(item.quantity || 0), 0);

    return {
      total: transactions.length,
      stockIn,
      stockOut,
    };
  }, [transactions]);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  // =========================================================
  // SEARCH AND FILTER
  // =========================================================

  const filteredMaterials = useMemo(() => {
    const query = search.toLowerCase().trim();

    return materials.filter((material) => {
      const searchableValues = [
        material.id,
        material.name,
        material.materialCode,
        material.grade,
        material.heatNumber,
        material.supplier,
        material.location,
      ];

      const matchesSearch = searchableValues.some((value) =>
        String(value || '').toLowerCase().includes(query)
      );

      const isLowStock = material.stock <= material.minStock;

      const matchesFilter =
        stockFilter === 'All' ||
        (stockFilter === 'Low Stock' && isLowStock) ||
        (stockFilter === 'Healthy Stock' && !isLowStock);

      return matchesSearch && matchesFilter;
    });
  }, [materials, search, stockFilter]);

  // =========================================================
  // FORM HANDLING
  // =========================================================

  const updateForm = (event) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    setError('');
    setSuccessMessage('');
  };

  const closeAddForm = () => {
    setShowForm(false);
    setEditingMaterial(null);
    setForm(emptyForm);
    setError('');
  };

  // =========================================================
  // CREATE / EDIT / DELETE RAW MATERIAL
  // =========================================================

  // Open the form pre-filled with an existing material
  const openEditForm = (material) => {
    setEditingMaterial(material);
    setForm({
      name: material.name,
      materialCode: material.materialCode,
      grade: material.grade,
      heatNumber: material.heatNumber,
      unit: material.unit,
      stock: '',
      minStock: String(material.minStock),
      supplier: material.supplierId,
      location: material.location,
    });
    setError('');
    setSuccessMessage('');
    setShowForm(true);
  };

  const saveMaterial = async (event) => {
    event.preventDefault();

    setError('');
    setSuccessMessage('');

    const isEdit = Boolean(editingMaterial);

    if (
      !form.name.trim() ||
      !form.materialCode.trim() ||
      !form.grade.trim() ||
      !form.heatNumber.trim() ||
      form.minStock === '' ||
      !form.supplier ||
      !form.location.trim() ||
      (!isEdit && form.stock === '')
    ) {
      setError('Please fill in all required fields.');
      return;
    }

    const minimumStock = Number(form.minStock);

    if (!Number.isFinite(minimumStock) || minimumStock < 0) {
      setError('Minimum stock cannot be negative.');
      return;
    }

    // Stock is only entered when a material is first created.
    // Afterwards it changes through Stock In / Stock Out transactions.
    let openingStock = 0;

    if (!isEdit) {
      openingStock = Number(form.stock);

      if (!Number.isFinite(openingStock) || openingStock <= 0) {
        setError('Opening stock must be greater than zero.');
        return;
      }
    }

    const duplicateHeat = materials.some(
      (material) =>
        material.id !== editingMaterial?.id &&
        material.heatNumber.toLowerCase() ===
          form.heatNumber.trim().toLowerCase()
    );

    if (duplicateHeat) {
      setError('This heat number already exists. Enter a unique heat number.');
      return;
    }

    setSubmitting(true);

    try {
      const payload = {
        materialName: form.name.trim(),
        materialCode: form.materialCode.trim().toUpperCase(),
        grade: form.grade.trim().toUpperCase(),
        heatNumber: form.heatNumber.trim().toUpperCase(),
        supplier: form.supplier,
        unit: form.unit,
        minStock: minimumStock,
        location: form.location.trim(),
      };

      if (isEdit) {
        await api.put(`/raw-materials/${editingMaterial.id}`, payload);
      } else {
        await api.post('/raw-materials', {
          ...payload,
          receivedQuantity: openingStock,
          availableQuantity: openingStock,
        });
      }

      await fetchMaterials();

      setForm(emptyForm);
      setShowForm(false);
      setEditingMaterial(null);
      setError('');
      setSuccessMessage(
        isEdit
          ? 'Raw material updated successfully.'
          : 'Raw material created successfully.'
      );
    } catch (err) {
      console.error('Save material failed:', err);

      setError(
        err.response?.data?.message ||
          (isEdit
            ? 'Failed to update raw material.'
            : 'Failed to create raw material.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  const deleteMaterial = async (material) => {
    const confirmed = window.confirm(
      `Delete "${material.name}" (${material.heatNumber}) permanently? This cannot be undone.`
    );

    if (!confirmed) return;

    setError('');
    setSuccessMessage('');

    try {
      await api.delete(`/raw-materials/${material.id}`);

      setMaterials((previous) =>
        previous.filter((item) => item.id !== material.id)
      );

      if (selectedMaterial?.id === material.id) {
        setSelectedMaterial(null);
      }

      setSuccessMessage('Raw material deleted successfully.');
    } catch (err) {
      const message =
        err.response?.data?.message || 'Failed to delete raw material.';

      // Used materials are kept on purpose so batch and traceability records stay complete
      window.alert(
        /history|used in a production batch/i.test(message)
          ? `${message}\n\nUsed materials are kept so your batch and traceability records stay complete.`
          : message
      );
    }
  };

  // =========================================================
  // STOCK IN / STOCK OUT TRANSACTION
  // =========================================================

  const submitTransaction = async (event) => {
    event.preventDefault();

    setError('');
    setSuccessMessage('');

    const quantity = Number(transactionQty);

    if (transactionQty === '' || !Number.isFinite(quantity) || quantity <= 0) {
      setError('Enter a quantity greater than zero.');
      return;
    }

    const currentMaterial = materials.find(
      (material) => material.id === transactionMaterial?.id
    );

    if (!currentMaterial) {
      setError('Material not found. Refresh and try again.');
      return;
    }

    if (transactionType === 'OUT' && quantity > currentMaterial.stock) {
      setError('Insufficient stock for this transaction.');
      return;
    }

    setSubmitting(true);

    try {
      const payload = {
        material: currentMaterial.id,
        transactionType: transactionType === 'IN' ? 'RECEIVE' : 'ISSUE',
        quantity,
        referenceType: 'OTHER',
        remarks: transactionNote.trim(),
      };

      await api.post('/inventory-transactions', payload);

      await Promise.all([fetchMaterials(), fetchTransactions()]);

      setTransactionMaterial(null);
      setTransactionQty('');
      setTransactionNote('');
      setError('');

      setSuccessMessage(
        transactionType === 'IN'
          ? 'Stock received successfully.'
          : 'Stock issued successfully.'
      );
    } catch (err) {
      console.error(
        'Stock transaction failed:',
        err.response?.data || err.message
      );

      setError(
        err.response?.data?.error ||
          err.response?.data?.message ||
          'Failed to process stock transaction.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  // =========================================================
  // EXPORT CSV
  // =========================================================

  const exportCsv = () => {
    const headers = [
      'Material ID',
      'Material Code',
      'Material Name',
      'Grade',
      'Heat Number',
      'Stock',
      'Unit',
      'Minimum Stock',
      'Supplier',
      'Location',
      'Stock Status',
    ];

    const rows = filteredMaterials.map((material) => [
      material.id,
      material.materialCode,
      material.name,
      material.grade,
      material.heatNumber,
      material.stock,
      material.unit,
      material.minStock,
      material.supplier,
      material.location,
      material.stock <= material.minStock ? 'Low Stock' : 'Healthy',
    ]);

    const escapeCsv = (value) =>
      `"${String(value ?? '').replace(/"/g, '""')}"`;

    const csv = [headers, ...rows]
      .map((row) => row.map(escapeCsv).join(','))
      .join('\n');

    const blob = new Blob(['\uFEFF', csv], {
      type: 'text/csv;charset=utf-8;',
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = 'forgeflow-inventory.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);
  };

  // =========================================================
  // RENDER
  // =========================================================

  return (
    <div className="ff-page space-y-6">
      <PageHeader
        title="Raw Materials"
        description="Monitor raw material stock, heat numbers and warehouse inventory."
        breadcrumbs={['Inventory', 'Raw Materials']}
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={exportCsv}
              className="ff-btn-secondary"
              disabled={loading || filteredMaterials.length === 0}
            >
              <ArrowDownToLine size={14} />
              Export CSV
            </button>

            {canManageMaterials && (
              <button
                type="button"
                onClick={() => {
                  setEditingMaterial(null);
                  setForm(emptyForm);
                  setShowForm(true);
                  setError('');
                  setSuccessMessage('');
                }}
                className="ff-btn-primary"
              >
                <Plus size={16} />
                Add material
              </button>
            )}
          </div>
        }
      />

      {/* PAGE ERROR */}
      {pageError && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-lg bg-[#F9EBE5] px-4 py-3 text-sm text-[#A64C23] sm:flex-row sm:items-center sm:justify-between"
        >
          <span className="flex items-start gap-2">
            <AlertCircle size={16} className="mt-0.5 shrink-0" />
            {pageError}
          </span>

          <button
            type="button"
            onClick={loadInventory}
            className="ff-btn-secondary"
          >
            <RefreshCw size={14} />
            Try again
          </button>
        </div>
      )}

      {/* KPI CARDS */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          title="Material Types"
          value={stats.materialCount}
          subtitle="Registered raw materials"
          icon={Boxes}
        />

        <SummaryCard
          title="Total Stock"
          value={`${stats.totalStock.toLocaleString()} KG`}
          subtitle="Combined inventory quantity"
          icon={Package}
        />

        <SummaryCard
          title="Low Stock Alerts"
          value={stats.lowStock}
          subtitle="Materials at or below minimum"
          icon={AlertTriangle}
          tone={stats.lowStock > 0 ? 'danger' : 'default'}
        />

        <SummaryCard
          title="Healthy Stock"
          value={stats.healthyStock}
          subtitle="Materials above minimum level"
          icon={StockInIcon}
          tone="success"
        />
      </section>

      {/* INVENTORY TABLE */}
      <section className="ff-card overflow-hidden">
        <div className="flex flex-col justify-between gap-4 border-b border-[var(--ff-border-light)] p-5 lg:flex-row lg:items-center">
          <div className="shrink-0">
            <h2 className="text-base font-bold text-[var(--ff-text)]">
              Inventory overview
            </h2>

            <p className="mt-1 text-sm text-[var(--ff-text-muted)]">
              {filteredMaterials.length}{' '}
              {filteredMaterials.length === 1 ? 'material' : 'materials'} found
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
                placeholder="Search by material, heat #..."
                className="ff-input pl-9"
                aria-label="Search materials"
              />
            </div>

            <select
              value={stockFilter}
              onChange={(event) => setStockFilter(event.target.value)}
              className="ff-input"
              aria-label="Filter by stock level"
            >
              <option value="All">All stock levels</option>
              <option value="Low Stock">Low stock</option>
              <option value="Healthy Stock">Healthy stock</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className={`${tableClass} min-w-[1300px]`}>
            <colgroup>
              <col style={{ width: '17%' }} />
              <col style={{ width: '10%' }} />
              <col style={{ width: '12%' }} />
              <col style={{ width: '9%' }} />
              <col style={{ width: '12%' }} />
              <col style={{ width: '10%' }} />
              <col style={{ width: '10%' }} />
              <col style={{ width: '20%' }} />
            </colgroup>

            <thead>
              <tr>
                <th>Material</th>
                <th>Heat Number</th>
                <th>Available Stock</th>
                <th>Minimum Stock</th>
                <th>Supplier</th>
                <th>Location</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-14 text-center">
                    <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-[#F5763C]/20 border-t-[#F5763C]" />
                    <p className="mt-4 text-sm font-semibold text-[var(--ff-text)]">
                      Loading inventory...
                    </p>
                    <p className="mt-1 text-xs text-[var(--ff-text-muted)]">
                      Please wait while we fetch your material records.
                    </p>
                  </td>
                </tr>
              ) : (
                <>
                  {filteredMaterials.map((material) => {
                    const isLowStock = material.stock <= material.minStock;

                    return (
                      <tr
                        key={material.id}
                        className="transition-colors hover:bg-slate-50/70"
                      >
                        <td>
                          <p
                            className="truncate font-semibold text-[var(--ff-text)]"
                            title={material.name}
                          >
                            {material.name}
                          </p>

                          <p className="mt-0.5 truncate text-xs text-[var(--ff-text-muted)]">
                            {material.materialCode || material.id} · Grade{' '}
                            {material.grade}
                          </p>
                        </td>

                        <td>
                          <span className="inline-block break-all rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-700">
                            {material.heatNumber}
                          </span>
                        </td>

                        <td>
                          <p
                            className={`whitespace-nowrap text-sm font-semibold ${
                              isLowStock
                                ? 'text-red-600'
                                : 'text-[var(--ff-text)]'
                            }`}
                          >
                            {material.stock.toLocaleString()} {material.unit}
                          </p>

                          <div className="mx-auto mt-1.5 h-1.5 w-24 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${Math.min(
                                  100,
                                  (material.stock /
                                    Math.max(material.minStock * 2, 1)) *
                                    100
                                )}%`,
                                backgroundColor: isLowStock
                                  ? 'var(--ff-danger)'
                                  : 'var(--ff-success)',
                              }}
                            />
                          </div>
                        </td>

                        <td className="whitespace-nowrap text-sm text-[var(--ff-text)]">
                          {material.minStock.toLocaleString()} {material.unit}
                        </td>

                        <td>
                          <span
                            className="block truncate text-sm text-[var(--ff-text)]"
                            title={material.supplier}
                          >
                            {material.supplier}
                          </span>
                        </td>

                        <td>
                          <span
                            className="block truncate text-sm text-[var(--ff-text)]"
                            title={material.location}
                          >
                            {material.location}
                          </span>
                        </td>

                        <td className="whitespace-nowrap">
                          <StatusPill
                            status={isLowStock ? 'Low Stock' : 'Healthy'}
                          />
                        </td>

                        <td>
                          {/* Every icon has its own fixed slot, so Stock In sits under
                              Stock In, View under View, and so on in every row
                              (empty slot when an action is not available). */}
                          <div className="flex items-center justify-center gap-1">
                            <span className="flex h-8 w-8 items-center justify-center">
                              {canManageMaterials && (
                                <button
                                  type="button"
                                  title="Stock In"
                                  aria-label={`Stock in ${material.name} ${material.heatNumber}`}
                                  onClick={() => {
                                    setTransactionMaterial(material);
                                    setTransactionType('IN');
                                    setTransactionQty('');
                                    setTransactionNote('');
                                    setError('');
                                    setSuccessMessage('');
                                  }}
                                  className="rounded-md p-2 text-emerald-600 transition hover:bg-emerald-50 hover:text-emerald-700"
                                >
                                  <StockInIcon size={16} />
                                </button>
                              )}
                            </span>

                            <span className="flex h-8 w-8 items-center justify-center">
                              {canManageMaterials && (
                                <button
                                  type="button"
                                  title="Stock Out"
                                  aria-label={`Stock out ${material.name} ${material.heatNumber}`}
                                  onClick={() => {
                                    setTransactionMaterial(material);
                                    setTransactionType('OUT');
                                    setTransactionQty('');
                                    setTransactionNote('');
                                    setError('');
                                    setSuccessMessage('');
                                  }}
                                  className="rounded-md p-2 text-[var(--ff-primary)] transition hover:bg-orange-50"
                                >
                                  <ArrowUpFromLine size={16} />
                                </button>
                              )}
                            </span>

                            <span className="flex h-8 w-8 items-center justify-center">
                              <button
                                type="button"
                                title="View material"
                                aria-label={`View ${material.name} ${material.heatNumber}`}
                                onClick={() => setSelectedMaterial(material)}
                                className="rounded-md p-2 text-slate-500 transition hover:bg-orange-50 hover:text-[var(--ff-primary)]"
                              >
                                <Eye size={16} />
                              </button>
                            </span>

                            <span className="flex h-8 w-8 items-center justify-center">
                              {canManageMaterials && (
                                <button
                                  type="button"
                                  title="Edit material"
                                  aria-label={`Edit ${material.name} ${material.heatNumber}`}
                                  onClick={() => openEditForm(material)}
                                  className="rounded-md p-2 text-slate-500 transition hover:bg-emerald-50 hover:text-emerald-700"
                                >
                                  <Pencil size={16} />
                                </button>
                              )}
                            </span>

                            <span className="flex h-8 w-8 items-center justify-center">
                              {canDelete && (
                                <button
                                  type="button"
                                  title="Delete material"
                                  aria-label={`Delete ${material.name} ${material.heatNumber}`}
                                  onClick={() => deleteMaterial(material)}
                                  className="rounded-md p-2 text-red-500 transition hover:bg-red-50 hover:text-red-600"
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

                  {filteredMaterials.length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-14 text-center">
                        <div className="mx-auto flex max-w-sm flex-col items-center">
                          <div className="rounded-full bg-[#FFF0E7] p-4">
                            <Boxes
                              size={28}
                              className="text-[var(--ff-primary)]"
                            />
                          </div>

                          <p className="mt-4 text-sm font-semibold text-[var(--ff-text)]">
                            {materials.length === 0
                              ? 'No materials yet'
                              : 'No matching materials found'}
                          </p>

                          <p className="mt-1 text-xs text-[var(--ff-text-muted)]">
                            {materials.length === 0
                              ? 'Add your first raw material to get started.'
                              : 'Try changing your search or stock filter.'}
                          </p>
                        </div>
                      </td>
                    </tr>
                  )}
                </>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col justify-between gap-2 border-t border-[var(--ff-border-light)] px-5 py-3 text-xs text-[var(--ff-text-muted)] sm:flex-row sm:items-center">
          <span>
            Showing {filteredMaterials.length} of {materials.length} materials
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            Live sync with MongoDB & Inventory Engine
          </span>
        </div>
      </section>

      {/* =========================================================
          INVENTORY TRANSACTION HISTORY
          ========================================================= */}
      <section className="ff-card overflow-hidden">
        {/* HEADER */}
        <div className="flex flex-col justify-between gap-4 border-b border-[var(--ff-border-light)] p-5 lg:flex-row lg:items-center">
          <div>
            <div className="flex items-center gap-2">
              <History size={18} className="text-[var(--ff-primary)]" />

              <h2 className="text-base font-bold text-[var(--ff-text)]">
                Inventory transaction history
              </h2>
            </div>

            <p className="mt-1 text-sm text-[var(--ff-text-muted)]">
              Track stock receipts, issues and inventory movements.
            </p>
          </div>

          <button
            type="button"
            onClick={fetchTransactions}
            disabled={transactionsLoading}
            className="ff-btn-secondary"
          >
            <RefreshCw
              size={14}
              className={transactionsLoading ? 'animate-spin' : ''}
            />
            Refresh history
          </button>
        </div>

        {/* TRANSACTION SUMMARY */}
        <div className="grid grid-cols-1 gap-4 border-b border-[var(--ff-border-light)] p-5 sm:grid-cols-3">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <p className="text-sm font-medium text-[var(--ff-text-muted)]">
              Total Transactions
            </p>

            <p className="mt-2 text-2xl font-bold leading-none text-[var(--ff-text)]">
              {transactionStats.total}
            </p>
          </div>

          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4">
            <p className="text-sm font-medium text-emerald-700">
              Total Stock Received
            </p>

            <p className="mt-2 text-2xl font-bold leading-none text-emerald-800">
              {transactionStats.stockIn.toLocaleString()}
            </p>
          </div>

          <div className="rounded-lg border border-orange-200 bg-orange-50 p-4">
            <p className="text-sm font-medium text-orange-700">
              Total Stock Issued
            </p>

            <p className="mt-2 text-2xl font-bold leading-none text-orange-800">
              {transactionStats.stockOut.toLocaleString()}
            </p>
          </div>
        </div>

        {/* SEARCH AND FILTER */}
        <div className="grid grid-cols-1 gap-3 border-b border-[var(--ff-border-light)] p-5 sm:grid-cols-[1fr_220px]">
          <div className="relative">
            <Search
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ff-text-muted)]"
            />

            <input
              type="text"
              value={transactionSearch}
              onChange={(event) => setTransactionSearch(event.target.value)}
              placeholder="Search material, heat number or user..."
              className="ff-input pl-9"
              aria-label="Search transactions"
            />
          </div>

          <select
            value={transactionFilter}
            onChange={(event) => setTransactionFilter(event.target.value)}
            className="ff-input"
            aria-label="Filter by transaction type"
          >
            <option value="All">All transactions</option>
            <option value="RECEIVE">Stock In</option>
            <option value="ISSUE">Stock Out</option>
            <option value="RETURN">Returns</option>
            <option value="ADJUSTMENT">Adjustments</option>
          </select>
        </div>

        {/* ERROR MESSAGE */}
        {transactionError && (
          <div
            role="alert"
            className="m-5 flex flex-col gap-3 rounded-lg bg-[#F9EBE5] px-4 py-3 text-sm text-[#A64C23] sm:flex-row sm:items-center sm:justify-between"
          >
            <span className="flex items-start gap-2">
              <AlertCircle size={16} className="mt-0.5 shrink-0" />
              {transactionError}
            </span>

            <button
              type="button"
              onClick={fetchTransactions}
              className="ff-btn-secondary"
            >
              <RefreshCw size={14} />
              Try again
            </button>
          </div>
        )}

        {/* TRANSACTION TABLE */}
        <div className="overflow-x-auto">
          <table className={`${tableClass} min-w-[1150px]`}>
            <colgroup>
              <col style={{ width: '16%' }} />
              <col style={{ width: '16%' }} />
              <col style={{ width: '11%' }} />
              <col style={{ width: '11%' }} />
              <col style={{ width: '10%' }} />
              <col style={{ width: '14%' }} />
              <col style={{ width: '10%' }} />
              <col style={{ width: '12%' }} />
            </colgroup>

            <thead>
              <tr>
                <th>Date & Time</th>
                <th>Material</th>
                <th>Heat Number</th>
                <th>Transaction Type</th>
                <th>Quantity</th>
                <th>Performed By</th>
                <th>Reference</th>
                <th>Remarks</th>
              </tr>
            </thead>

            <tbody>
              {transactionsLoading ? (
                <tr>
                  <td colSpan={8} className="py-14 text-center">
                    <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-[#F5763C]/20 border-t-[#F5763C]" />
                    <p className="mt-4 text-sm font-semibold text-[var(--ff-text)]">
                      Loading transaction history...
                    </p>
                    <p className="mt-1 text-xs text-[var(--ff-text-muted)]">
                      Please wait while we fetch your transaction records.
                    </p>
                  </td>
                </tr>
              ) : (
                <>
                  {filteredTransactions.map((transaction) => {
                    const material = transaction.material || {};
                    const performedBy = transaction.performedBy || {};

                    const type = transaction.transactionType;

                    const isStockIn = type === 'RECEIVE';
                    const isStockOut = type === 'ISSUE';

                    const formattedDate = transaction.date
                      ? new Date(transaction.date).toLocaleString()
                      : '—';

                    return (
                      <tr
                        key={transaction._id}
                        className="transition-colors hover:bg-slate-50/70"
                      >
                        <td>
                          <div className="flex items-start gap-2">
                            <CalendarDays
                              size={14}
                              className="mt-0.5 shrink-0 text-[var(--ff-text-muted)]"
                            />

                            <span className="text-xs text-[var(--ff-text-secondary)]">
                              {formattedDate}
                            </span>
                          </div>
                        </td>

                        <td>
                          <p
                            className="truncate font-medium text-[var(--ff-text)]"
                            title={material.materialName || 'Unknown Material'}
                          >
                            {material.materialName || 'Unknown Material'}
                          </p>

                          <p className="mt-0.5 truncate text-xs text-[var(--ff-text-muted)]">
                            {material.materialCode || '—'}
                            {material.grade ? ` · ${material.grade}` : ''}
                          </p>
                        </td>

                        <td>
                          <span className="inline-block break-all rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-700">
                            {material.heatNumber || '—'}
                          </span>
                        </td>

                        <td className="whitespace-nowrap">
                          <StatusPill status={type || 'UNKNOWN'} />
                        </td>

                        <td className="whitespace-nowrap">
                          <span
                            className={`text-sm font-semibold ${
                              isStockIn
                                ? 'text-emerald-700'
                                : isStockOut
                                  ? 'text-red-600'
                                  : 'text-[var(--ff-text)]'
                            }`}
                          >
                            {isStockIn ? '+' : isStockOut ? '−' : ''}
                            {Number(transaction.quantity || 0).toLocaleString()}{' '}
                            {material.unit || ''}
                          </span>
                        </td>

                        <td>
                          <p
                            className="truncate text-sm font-medium text-[var(--ff-text)]"
                            title={performedBy.name}
                          >
                            {performedBy.name || '—'}
                          </p>

                          <p className="mt-0.5 truncate text-xs text-[var(--ff-text-muted)]">
                            {performedBy.role || ''}
                          </p>
                        </td>

                        <td>
                          <span className="block truncate text-sm text-[var(--ff-text)]">
                            {transaction.referenceType || '—'}
                          </span>
                        </td>

                        <td>
                          <span
                            className="block truncate text-sm text-[var(--ff-text-secondary)]"
                            title={transaction.remarks}
                          >
                            {transaction.remarks || '—'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}

                  {filteredTransactions.length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-14 text-center">
                        <div className="mx-auto flex max-w-sm flex-col items-center">
                          <div className="rounded-full bg-[#FFF0E7] p-4">
                            <ArrowLeftRight
                              size={28}
                              className="text-[var(--ff-primary)]"
                            />
                          </div>

                          <p className="mt-4 text-sm font-semibold text-[var(--ff-text)]">
                            No transactions found
                          </p>

                          <p className="mt-1 text-xs text-[var(--ff-text-muted)]">
                            Try changing your search or transaction filter.
                          </p>
                        </div>
                      </td>
                    </tr>
                  )}
                </>
              )}
            </tbody>
          </table>
        </div>

        {/* FOOTER */}
        <div className="flex flex-col justify-between gap-2 border-t border-[var(--ff-border-light)] px-5 py-3 text-xs text-[var(--ff-text-muted)] sm:flex-row sm:items-center">
          <span>
            Showing {filteredTransactions.length} of {transactions.length}{' '}
            transactions
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            Live sync with MongoDB & Inventory Engine
          </span>
        </div>
      </section>

      {/* =========================================================
          MODAL 1: ADD / EDIT MATERIAL
          ========================================================= */}
      {showForm && (
        <Modal
          size="max-w-2xl"
          title={editingMaterial ? 'Edit Raw Material' : 'Add Raw Material'}
          subtitle={
            editingMaterial
              ? 'Correct the details of this material. Stock changes through Stock In / Stock Out.'
              : 'Register a material and its heat number.'
          }
          onClose={closeAddForm}
        >
          <form onSubmit={saveMaterial} className="space-y-4">
            {error && <FormError message={error} />}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField label="Material Name *">
                <input
                  name="name"
                  value={form.name}
                  onChange={updateForm}
                  placeholder="e.g. EN8 Steel"
                  className="ff-input w-full"
                  required
                />
              </FormField>

              <FormField label="Material Code *">
                <input
                  name="materialCode"
                  value={form.materialCode}
                  onChange={updateForm}
                  placeholder="e.g. EN8-001"
                  className="ff-input w-full font-mono"
                  required
                />
              </FormField>

              <FormField label="Material Grade *">
                <input
                  name="grade"
                  value={form.grade}
                  onChange={updateForm}
                  placeholder="e.g. EN8"
                  className="ff-input w-full"
                  required
                />
              </FormField>

              <FormField label="Heat Number *">
                <input
                  name="heatNumber"
                  value={form.heatNumber}
                  onChange={updateForm}
                  placeholder="e.g. HEAT-006"
                  className="ff-input w-full font-mono"
                  required
                />
                {editingMaterial && (
                  <p className="text-xs text-[var(--ff-text-muted)]">
                    Can only be changed while the material has not been used in
                    a production batch.
                  </p>
                )}
              </FormField>

              <FormField label="Unit">
                <select
                  name="unit"
                  value={form.unit}
                  onChange={updateForm}
                  className="ff-input w-full"
                >
                  <option value="KG">Kilograms (KG)</option>
                  <option value="PCS">Pieces (PCS)</option>
                  <option value="TON">Tonnes (TON)</option>
                </select>
                {editingMaterial && (
                  <p className="text-xs text-[var(--ff-text-muted)]">
                    Can only be changed before any stock has moved.
                  </p>
                )}
              </FormField>

              {editingMaterial ? (
                <FormField label="Current Stock">
                  <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold text-[var(--ff-text)]">
                    {editingMaterial.stock.toLocaleString()}{' '}
                    {editingMaterial.unit}
                  </div>
                  <p className="text-xs text-[var(--ff-text-muted)]">
                    To correct stock, record a Stock In or Stock Out.
                  </p>
                </FormField>
              ) : (
                <FormField label="Opening Stock *">
                  <input
                    type="number"
                    min="0.01"
                    step="any"
                    name="stock"
                    value={form.stock}
                    onChange={updateForm}
                    placeholder="Enter opening stock"
                    className="ff-input w-full"
                    required
                  />
                </FormField>
              )}

              <FormField label="Minimum Stock *">
                <input
                  type="number"
                  min="0"
                  step="any"
                  name="minStock"
                  value={form.minStock}
                  onChange={updateForm}
                  placeholder="Enter minimum stock"
                  className="ff-input w-full"
                  required
                />
              </FormField>

              <FormField label="Supplier *">
                <select
                  name="supplier"
                  value={form.supplier}
                  onChange={updateForm}
                  className="ff-input w-full"
                  required
                >
                  <option value="">Select supplier</option>

                  {editingMaterial &&
                    form.supplier &&
                    !suppliers.some(
                      (supplier) =>
                        supplier._id === form.supplier &&
                        supplier.isActive !== false
                    ) && (
                      <option value={form.supplier}>
                        {editingMaterial.supplier} (inactive)
                      </option>
                    )}
                  {suppliers
                    .filter((supplier) => supplier.isActive !== false)
                    .map((supplier) => (
                      <option key={supplier._id} value={supplier._id}>
                        {supplier.name}
                        {supplier.code ? ` (${supplier.code})` : ''}
                      </option>
                    ))}
                </select>

                {suppliers.length === 0 && (
                  <p className="text-xs text-amber-600">
                    No suppliers loaded. Check that suppliers exist and the
                    supplier API is working.
                  </p>
                )}
              </FormField>

              <FormField label="Warehouse Location *">
                <input
                  name="location"
                  value={form.location}
                  onChange={updateForm}
                  placeholder="e.g. Warehouse A"
                  className="ff-input w-full"
                  required
                />
              </FormField>
            </div>

            <ModalFooter>
              <button
                type="button"
                onClick={closeAddForm}
                className="ff-btn-secondary"
                disabled={submitting}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="ff-btn-primary"
                disabled={submitting}
              >
                {editingMaterial ? <Pencil size={15} /> : <Plus size={15} />}
                {submitting
                  ? 'Saving...'
                  : editingMaterial
                    ? 'Save Changes'
                    : 'Add Material'}
              </button>
            </ModalFooter>
          </form>
        </Modal>
      )}

      {/* =========================================================
          MODAL 2: STOCK IN / STOCK OUT
          ========================================================= */}
      {transactionMaterial && (
        <Modal
          size="max-w-md"
          title={transactionType === 'IN' ? 'Stock In' : 'Stock Out'}
          subtitle={`${transactionMaterial.name} · ${transactionMaterial.heatNumber}`}
          onClose={() => {
            if (submitting) return;

            setTransactionMaterial(null);
            setError('');
          }}
        >
          <form onSubmit={submitTransaction} className="space-y-4">
            {error && <FormError message={error} />}

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <p className="text-sm text-[var(--ff-text-muted)]">
                Current Available Stock
              </p>

              <p className="mt-1 text-2xl font-bold text-[var(--ff-text)]">
                {(
                  materials.find((item) => item.id === transactionMaterial.id)
                    ?.stock ?? 0
                ).toLocaleString()}{' '}
                {transactionMaterial.unit}
              </p>
            </div>

            <FormField label={`Quantity (${transactionMaterial.unit}) *`}>
              <input
                type="number"
                min="0.01"
                step="any"
                value={transactionQty}
                onChange={(event) => {
                  setTransactionQty(event.target.value);
                  setError('');
                }}
                placeholder="Enter transaction quantity"
                className="ff-input w-full"
                required
              />
            </FormField>

            <FormField label="Transaction Note">
              <textarea
                value={transactionNote}
                onChange={(event) => setTransactionNote(event.target.value)}
                placeholder="e.g. Supplier inward or production consumption"
                rows={3}
                className="ff-input w-full resize-y"
              />
            </FormField>

            <ModalFooter>
              <button
                type="button"
                onClick={() => {
                  setTransactionMaterial(null);
                  setError('');
                }}
                className="ff-btn-secondary"
                disabled={submitting}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="ff-btn-primary"
                disabled={submitting}
              >
                {transactionType === 'IN' ? (
                  <StockInIcon size={15} />
                ) : (
                  <ArrowUpFromLine size={15} />
                )}

                {submitting
                  ? 'Processing...'
                  : `Confirm Stock ${transactionType === 'IN' ? 'In' : 'Out'}`}
              </button>
            </ModalFooter>
          </form>
        </Modal>
      )}

      {/* =========================================================
          MODAL 3: MATERIAL DETAILS
          ========================================================= */}
      {selectedMaterial && (
        <Modal
          size="max-w-md"
          title="Material Details"
          subtitle={selectedMaterial.id}
          onClose={() => setSelectedMaterial(null)}
        >
          <div className="mb-4 flex items-center gap-3">
            <div className="shrink-0 rounded-xl bg-[var(--ff-primary-light)] p-3">
              <Boxes size={24} className="text-[var(--ff-primary)]" />
            </div>

            <div className="min-w-0">
              <p className="truncate font-semibold text-[var(--ff-text)]">
                {selectedMaterial.name}
              </p>
              <div className="mt-1.5">
                <StatusPill
                  status={
                    selectedMaterial.stock <= selectedMaterial.minStock
                      ? 'Low Stock'
                      : 'Healthy'
                  }
                />
              </div>
            </div>
          </div>

          <div className="space-y-2.5 text-sm">
            <DetailRow label="Material Name" value={selectedMaterial.name} />
            <DetailRow
              label="Material Code"
              value={selectedMaterial.materialCode}
            />
            <DetailRow label="Grade" value={selectedMaterial.grade} />
            <DetailRow
              label="Heat Number"
              value={selectedMaterial.heatNumber}
            />
            <DetailRow
              label="Available Stock"
              value={`${selectedMaterial.stock} ${selectedMaterial.unit}`}
            />
            <DetailRow
              label="Received Quantity"
              value={`${selectedMaterial.receivedQuantity} ${selectedMaterial.unit}`}
            />
            <DetailRow
              label="Minimum Stock"
              value={`${selectedMaterial.minStock} ${selectedMaterial.unit}`}
            />
            <DetailRow label="Supplier" value={selectedMaterial.supplier} />
            <DetailRow label="Warehouse" value={selectedMaterial.location} />
            <DetailRow
              label="Material Status"
              value={selectedMaterial.status}
            />
            <DetailRow
              label="Stock Status"
              value={
                selectedMaterial.stock <= selectedMaterial.minStock
                  ? 'Low Stock'
                  : 'Healthy'
              }
            />
          </div>

          <ModalFooter>
            <button
              type="button"
              onClick={() => setSelectedMaterial(null)}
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
  danger: 'bg-red-50 text-red-600',
  success: 'bg-emerald-50 text-emerald-700',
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

export default Inventory;
