import { useCallback, useEffect, useMemo, useState } from 'react';

import {
  Plus,
  Search,
  Package,
  Pencil,
  Trash2,
  Eye,
  X,
  Download,
  Boxes,
  Factory,
  AlertCircle,
  CheckCircle2,
  Tag,
  Gauge,
  IndianRupee,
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

/* ---------- Mapping helpers ---------- */

const mapBackendProduct = (product) => ({
  id: product._id,
  name: product.name || '',
  code: product.productCode || '',
  category: product.category || 'Forged Components',
  material: product.materialGrade || '',
  weight: product.weight ?? 0,
  unit: product.unit || 'KG',
  minStock: product.minimumStock ?? 0,
  price: Number(product.price ?? 0),
  status: product.isActive === false ? 'Inactive' : 'Active',
  description: product.description || '',
});

const toBackendProduct = (form) => ({
  name: form.name.trim(),
  productCode: form.code.trim().toUpperCase(),
  description: form.description || '',
  category: form.category || 'Forged Components',
  materialGrade: (form.material || '').trim().toUpperCase(),
  weight: Number(form.weight),
  unit: (form.unit || 'KG').toUpperCase(),
  minimumStock: Number(form.minStock),
  price: Number(form.price),
  isActive: form.status === 'Active',
});

const emptyForm = {
  name: '',
  code: '',
  category: 'Forged Components',
  material: '',
  weight: '',
  unit: 'KG',
  minStock: '',
  price: '',
  status: 'Active',
  description: '',
};

const currency = (value) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(value);

const getErrorMessage = (err, fallback) =>
  err.response?.data?.message || err.response?.data?.error || fallback;

/* ===========================================================
   MODAL 1: PRODUCT CREATE / EDIT
   =========================================================== */

function ProductModal({ open, onClose, onSave, product, mode, saving }) {
  const [form, setForm] = useState(product || emptyForm);
  const [error, setError] = useState('');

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

  const handleSubmit = (event) => {
    event.preventDefault();

    if (
      !form.name.trim() ||
      !form.code.trim() ||
      !form.material.trim() ||
      form.weight === '' ||
      form.minStock === '' ||
      form.price === ''
    ) {
      setError('Please fill in all required fields.');
      return;
    }

    const weight = Number(form.weight);
    const minStock = Number(form.minStock);
    const price = Number(form.price);

    if (
      !Number.isFinite(weight) ||
      !Number.isFinite(minStock) ||
      !Number.isFinite(price) ||
      weight <= 0 ||
      minStock < 0 ||
      price < 0
    ) {
      setError(
        'Enter valid values. Weight must be greater than 0; stock and price cannot be negative.'
      );
      return;
    }

    onSave({
      ...form,
      name: form.name.trim(),
      code: form.code.trim(),
      material: form.material.trim(),
      weight,
      minStock,
      price,
    });
  };

  return (
    <Modal
      size="max-w-2xl"
      title={mode === 'edit' ? 'Edit Product' : 'Add New Product'}
      subtitle="Maintain product master information."
      onClose={handleClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <FormError message={error} />}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField icon={Package} label="Product Name *">
            <input
              name="name"
              value={form.name}
              onChange={updateField}
              placeholder="e.g. Forged Shaft"
              className="ff-input w-full"
              required
            />
          </FormField>

          <FormField icon={Tag} label="Product Code *">
            <input
              name="code"
              value={form.code}
              onChange={updateField}
              placeholder="e.g. FS-001"
              className="ff-input w-full font-mono"
              required
            />
          </FormField>

          <FormField icon={Boxes} label="Category *">
            <select
              name="category"
              value={form.category}
              onChange={updateField}
              className="ff-input w-full"
            >
              <option>Forged Components</option>
              <option>Flanges</option>
              <option>Gear Components</option>
              <option>Automotive Parts</option>
              <option>Industrial Parts</option>
              <option>Other</option>
            </select>
          </FormField>

          <FormField icon={Factory} label="Raw Material *">
            <input
              name="material"
              value={form.material}
              onChange={updateField}
              placeholder="e.g. EN8 Steel"
              className="ff-input w-full"
              required
            />
          </FormField>

          <FormField icon={Gauge} label="Unit Weight *">
            <input
              type="number"
              name="weight"
              min="0.01"
              step="any"
              value={form.weight}
              onChange={updateField}
              placeholder="25"
              className="ff-input w-full"
              required
            />
          </FormField>

          <FormField label="Unit">
            <select
              name="unit"
              value={form.unit}
              onChange={updateField}
              className="ff-input w-full"
            >
              <option value="KG">KG</option>
              <option value="PCS">PCS</option>
              <option value="TON">TON</option>
            </select>
          </FormField>

          <FormField label="Minimum Stock *">
            <input
              type="number"
              name="minStock"
              min="0"
              step="any"
              value={form.minStock}
              onChange={updateField}
              placeholder="100"
              className="ff-input w-full"
              required
            />
          </FormField>

          <FormField icon={IndianRupee} label="Unit Price (₹) *">
            <input
              type="number"
              name="price"
              min="0"
              step="any"
              value={form.price}
              onChange={updateField}
              placeholder="450"
              className="ff-input w-full"
              required
            />
          </FormField>

          <FormField label="Status" className="sm:col-span-2">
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

        <FormField label="Description">
          <textarea
            name="description"
            value={form.description}
            onChange={updateField}
            rows={3}
            placeholder="Enter product details..."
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
                {mode === 'edit' ? 'Save Changes' : 'Create Product'}
              </>
            )}
          </button>
        </ModalFooter>
      </form>
    </Modal>
  );
}

/* ===========================================================
   MODAL 2: PRODUCT DETAILS
   =========================================================== */

function ProductDetails({ product, onClose, onEdit }) {
  if (!product) return null;

  const items = [
    ['Category', product.category],
    ['Raw Material', product.material],
    ['Unit Weight', `${product.weight} ${product.unit}`],
    ['Minimum Stock', `${product.minStock} ${product.unit}`],
    ['Unit Price', currency(product.price)],
    ['Product ID', product.id],
  ];

  return (
    <Modal
      size="max-w-md"
      title="Product Details"
      subtitle={product.code}
      onClose={onClose}
    >
      <div className="mb-4 flex items-center gap-3">
        <div className="shrink-0 rounded-xl bg-[var(--ff-primary-light)] p-3">
          <Package size={24} className="text-[var(--ff-primary)]" />
        </div>

        <div className="min-w-0">
          <p className="break-words font-semibold text-[var(--ff-text)]">
            {product.name}
          </p>
          <div className="mt-1.5">
            <StatusPill status={product.status} />
          </div>
        </div>
      </div>

      <div className="space-y-2.5 text-sm">
        {items.map(([label, value]) => (
          <DetailRow key={label} label={label} value={value} />
        ))}
      </div>

      <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3">
        <p className="text-xs font-medium text-[var(--ff-text-muted)]">
          Description
        </p>

        <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-6 text-[var(--ff-text-secondary)]">
          {product.description || 'No description provided.'}
        </p>
      </div>

      <ModalFooter>
        <button type="button" onClick={onClose} className="ff-btn-secondary">
          Close
        </button>

        {onEdit && (
          <button
            type="button"
            onClick={() => onEdit(product)}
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
   MAIN PRODUCTS PAGE
   =========================================================== */

function Products() {
  const { user } = useAuth();

  // ADMIN and PRODUCTION_MANAGER can create and edit products.
  // Only ADMIN can delete products.
  const canManageProducts = ['ADMIN', 'PRODUCTION_MANAGER'].includes(
    user?.role
  );

  const canDelete = user?.role === 'ADMIN';

  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [detailsProduct, setDetailsProduct] = useState(null);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);

  const closeToast = useCallback(() => {
    setToast(null);
  }, []);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
  };

  // =========================================================
  // 1. FETCH PRODUCTS
  // =========================================================
  const fetchProducts = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError('');

      const response = await api.get('/products');

      const backendProducts = response.data.products || [];

      setProducts(backendProducts.map(mapBackendProduct));
    } catch (err) {
      console.error('Failed to fetch products:', err);

      setLoadError(
        getErrorMessage(err, 'Failed to load products. Please try again.')
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  // =========================================================
  // 2. CATEGORIES, SEARCH, FILTERS & METRICS
  // =========================================================
  const categories = useMemo(
    () => [
      ...new Set(
        products.map((product) => product.category).filter(Boolean)
      ),
    ],
    [products]
  );

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();

    return products.filter((product) => {
      const matchesSearch =
        !query ||
        [product.name, product.code, product.material, product.category].some(
          (value) => String(value ?? '').toLowerCase().includes(query)
        );

      const matchesCategory =
        categoryFilter === 'All' || product.category === categoryFilter;

      const matchesStatus =
        statusFilter === 'All' || product.status === statusFilter;

      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [products, search, categoryFilter, statusFilter]);

  const activeCount = products.filter(
    (product) => product.status === 'Active'
  ).length;

  const inactiveCount = products.filter(
    (product) => product.status === 'Inactive'
  ).length;

  const hasFilters =
    Boolean(search) || categoryFilter !== 'All' || statusFilter !== 'All';

  const clearFilters = () => {
    setSearch('');
    setCategoryFilter('All');
    setStatusFilter('All');
  };

  // =========================================================
  // 3. MODAL CONTROLS
  // =========================================================
  const closeModal = () => {
    setModalOpen(false);
    setEditingProduct(null);
  };

  const openCreateModal = () => {
    setEditingProduct(null);
    setModalOpen(true);
  };

  const openEditModal = (product) => {
    setDetailsProduct(null);
    setEditingProduct(product);
    setModalOpen(true);
  };

  // =========================================================
  // 4. SAVE PRODUCT
  // =========================================================
  const saveProduct = async (form) => {
    const duplicateCode = products.some(
      (product) =>
        product.code.toLowerCase() === form.code.trim().toLowerCase() &&
        product.id !== editingProduct?.id
    );

    if (duplicateCode) {
      showToast('A product with this code already exists.', 'error');
      return;
    }

    try {
      setSaving(true);

      const payload = toBackendProduct(form);

      const response = editingProduct
        ? await api.put(`/products/${editingProduct.id}`, payload)
        : await api.post('/products', payload);

      const savedProduct = response.data.product;

      if (savedProduct) {
        const mapped = mapBackendProduct(savedProduct);

        setProducts((previous) =>
          editingProduct
            ? previous.map((product) =>
                product.id === editingProduct.id ? mapped : product
              )
            : [mapped, ...previous]
        );
      } else {
        await fetchProducts();
      }

      closeModal();

      showToast(response.data.message || 'Product saved successfully.');
    } catch (err) {
      console.error('Failed to save product:', err);

      showToast(
        getErrorMessage(err, 'Failed to save product. Please try again.'),
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  // =========================================================
  // 5. DELETE PRODUCT
  // =========================================================
  const deleteProduct = async (product) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${product.name}"?`
    );

    if (!confirmed) return;

    try {
      await api.delete(`/products/${product.id}`);

      setProducts((previous) =>
        previous.filter((item) => item.id !== product.id)
      );

      if (detailsProduct?.id === product.id) {
        setDetailsProduct(null);
      }

      showToast('Product deleted successfully.');
    } catch (err) {
      console.error('Failed to delete product:', err);

      showToast(
        getErrorMessage(err, 'Failed to delete product. Please try again.'),
        'error'
      );
    }
  };

  // =========================================================
  // 6. EXPORT CSV
  // =========================================================
  const exportCSV = () => {
    if (filteredProducts.length === 0) {
      showToast('There are no products to export.', 'error');
      return;
    }

    const headers = [
      'Product ID',
      'Product Name',
      'Product Code',
      'Category',
      'Material',
      'Unit Weight',
      'Unit',
      'Minimum Stock',
      'Unit Price',
      'Status',
    ];

    const escapeCSV = (value) =>
      `"${String(value ?? '').replace(/"/g, '""')}"`;

    const rows = filteredProducts.map((product) => [
      product.id,
      product.name,
      product.code,
      product.category,
      product.material,
      product.weight,
      product.unit,
      product.minStock,
      product.price,
      product.status,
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
    link.download = 'forgeflow-products.csv';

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
        title="Products"
        description="Manage manufactured products, product codes, materials and stock requirements."
        breadcrumbs={['Master Data', 'Products']}
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={exportCSV}
              className="ff-btn-secondary"
              disabled={loading || filteredProducts.length === 0}
            >
              <Download size={14} />
              Export
            </button>

            {canManageProducts && (
              <button
                type="button"
                onClick={openCreateModal}
                className="ff-btn-primary"
              >
                <Plus size={16} />
                Add product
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
            Loading products...
          </p>
          <p className="mt-1 text-xs text-[var(--ff-text-muted)]">
            Please wait while we fetch your product records.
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
            Unable to load products
          </h3>
          <p className="mt-2 max-w-md text-sm text-[var(--ff-text-muted)]">
            {loadError}
          </p>
          <button
            type="button"
            onClick={fetchProducts}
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
              title="Total Products"
              value={products.length}
              subtitle="Registered products"
              icon={Package}
            />

            <SummaryCard
              title="Categories"
              value={categories.length}
              subtitle="Product categories"
              icon={Boxes}
            />

            <SummaryCard
              title="Active Products"
              value={activeCount}
              subtitle="Available for production"
              icon={Factory}
              tone="success"
            />

            <SummaryCard
              title="Inactive Products"
              value={inactiveCount}
              subtitle="Currently unavailable for production"
              icon={Package}
              tone="muted"
            />
          </section>

          {/* Products Table */}
          <section className="ff-card overflow-hidden">
            <div className="flex flex-col justify-between gap-4 border-b border-[var(--ff-border-light)] p-5 lg:flex-row lg:items-center">
              <div className="shrink-0">
                <h2 className="text-base font-bold text-[var(--ff-text)]">
                  Product catalogue
                </h2>
                <p className="mt-1 text-sm text-[var(--ff-text-muted)]">
                  {filteredProducts.length}{' '}
                  {filteredProducts.length === 1 ? 'product' : 'products'} found
                </p>
              </div>

              <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-3 lg:max-w-2xl">
                <div className="relative">
                  <Search
                    size={16}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ff-text-muted)]"
                  />

                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search by name, code..."
                    className="ff-input pl-9"
                    aria-label="Search products"
                  />
                </div>

                <select
                  value={categoryFilter}
                  onChange={(event) => setCategoryFilter(event.target.value)}
                  className="ff-input"
                  aria-label="Filter by category"
                >
                  <option value="All">All categories</option>

                  {categories.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>

                <select
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value)}
                  className="ff-input"
                  aria-label="Filter by status"
                >
                  <option value="All">All statuses</option>
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className={`${tableClass} min-w-[1250px]`}>
                <colgroup>
                  <col style={{ width: '22%' }} />
                  <col style={{ width: '13%' }} />
                  <col style={{ width: '12%' }} />
                  <col style={{ width: '9%' }} />
                  <col style={{ width: '10%' }} />
                  <col style={{ width: '11%' }} />
                  <col style={{ width: '10%' }} />
                  <col style={{ width: '13%' }} />
                </colgroup>

                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Category</th>
                    <th>Raw Material</th>
                    <th>Unit Weight</th>
                    <th>Min. Stock</th>
                    <th>Unit Price</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredProducts.map((product) => (
                    <tr
                      key={product.id}
                      className="transition-colors hover:bg-slate-50/70"
                    >
                      <td>
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="shrink-0 rounded-lg bg-[var(--ff-primary-light)] p-2">
                            <Package
                              size={17}
                              className="text-[var(--ff-primary)]"
                            />
                          </div>

                          <div className="min-w-0">
                            <p
                              className="truncate font-semibold text-[var(--ff-primary-dark)]"
                              title={product.name}
                            >
                              {product.name}
                            </p>

                            <div className="mt-1">
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-700">
                                {product.code}
                              </span>
                            </div>
                          </div>
                        </div>
                      </td>

                      <td>
                        <span
                          className="block truncate text-sm text-[var(--ff-text)]"
                          title={product.category}
                        >
                          {product.category}
                        </span>
                      </td>

                      <td>
                        <span
                          className="inline-block max-w-full truncate rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-700"
                          title={product.material}
                        >
                          {product.material}
                        </span>
                      </td>

                      <td className="whitespace-nowrap text-sm text-[var(--ff-text)]">
                        {product.weight} {product.unit}
                      </td>

                      <td className="whitespace-nowrap text-sm text-[var(--ff-text)]">
                        {product.minStock} {product.unit}
                      </td>

                      <td className="whitespace-nowrap text-sm font-semibold text-[var(--ff-text)]">
                        {currency(product.price)}
                      </td>

                      <td className="whitespace-nowrap">
                        <StatusPill status={product.status} />
                      </td>

                      <td>
                        {/* Every icon has its own fixed slot, so View sits under View,
                            Edit under Edit, Delete under Delete in every row
                            (empty slot when an action is not available). */}
                        <div className="flex items-center justify-center gap-1">
                          <span className="flex h-8 w-8 items-center justify-center">
                            <button
                              type="button"
                              onClick={() => setDetailsProduct(product)}
                              className="rounded-md p-2 text-slate-500 transition hover:bg-orange-50 hover:text-[var(--ff-primary)]"
                              title="View details"
                              aria-label={`View ${product.name}`}
                            >
                              <Eye size={16} />
                            </button>
                          </span>

                          <span className="flex h-8 w-8 items-center justify-center">
                            {canManageProducts && (
                              <button
                                type="button"
                                onClick={() => openEditModal(product)}
                                className="rounded-md p-2 text-slate-500 transition hover:bg-emerald-50 hover:text-emerald-700"
                                title="Edit product"
                                aria-label={`Edit ${product.name}`}
                              >
                                <Pencil size={16} />
                              </button>
                            )}
                          </span>

                          <span className="flex h-8 w-8 items-center justify-center">
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => deleteProduct(product)}
                                className="rounded-md p-2 text-red-500 transition hover:bg-red-50 hover:text-red-600"
                                title="Delete product"
                                aria-label={`Delete ${product.name}`}
                              >
                                <Trash2 size={16} />
                              </button>
                            )}
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))}

                  {filteredProducts.length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-14 text-center">
                        <div className="mx-auto flex max-w-sm flex-col items-center">
                          <div className="rounded-full bg-[#FFF0E7] p-4">
                            <Package
                              size={28}
                              className="text-[var(--ff-primary)]"
                            />
                          </div>

                          <p className="mt-4 text-sm font-semibold text-[var(--ff-text)]">
                            {products.length === 0
                              ? 'No products yet'
                              : 'No matching products found'}
                          </p>

                          <p className="mt-1 text-xs text-[var(--ff-text-muted)]">
                            {products.length === 0
                              ? 'Add your first product to get started.'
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
                Showing {filteredProducts.length} of {products.length} products
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                Live sync with Product Master database
              </span>
            </div>
          </section>
        </>
      )}

      {/* Product Modal */}
      <ProductModal
        key={editingProduct?.id || 'new-product'}
        open={modalOpen}
        onClose={closeModal}
        onSave={saveProduct}
        product={editingProduct}
        mode={editingProduct ? 'edit' : 'create'}
        saving={saving}
      />

      {/* Product Details */}
      {detailsProduct && (
        <ProductDetails
          product={detailsProduct}
          onClose={() => setDetailsProduct(null)}
          onEdit={canManageProducts ? openEditModal : undefined}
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

export default Products;
