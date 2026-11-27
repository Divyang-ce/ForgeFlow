import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Boxes,
  Factory,
  Plus,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';

import {
  CartesianGrid,
  Line,
  LineChart,
  Pie,
  PieChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import PageHeader from '../components/layout/PageHeader';
import api from '../services/api';

const statusStyles = {
  COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  IN_PROGRESS: 'bg-orange-50 text-orange-700 border-orange-200',
  PLANNED: 'bg-slate-100 text-slate-600 border-slate-200',
  ON_HOLD: 'bg-amber-50 text-amber-700 border-amber-200',
  CANCELLED: 'bg-red-50 text-red-700 border-red-200',
};

const statusLabels = {
  COMPLETED: 'Completed',
  IN_PROGRESS: 'In Progress',
  PLANNED: 'Planned',
  ON_HOLD: 'On Hold',
  CANCELLED: 'Cancelled',
};

// Same table styling used on the Production page:
// equal cell padding, first column left, everything else centered.
const tableClass =
  'ff-table w-full table-fixed [&_td]:!px-5 [&_th]:!px-5 [&_td]:align-middle [&_th]:!text-center [&_td]:!text-center [&_th:first-child]:!text-left [&_td:first-child]:!text-left';

const chartTooltipStyle = {
  border: '1px solid #D7DDDF',
  borderRadius: '8px',
  fontSize: '12px',
};

/* ===========================================================
   MAIN DASHBOARD PAGE
   =========================================================== */

function Dashboard() {
  const navigate = useNavigate();

  const [kpis, setKpis] = useState(null);
  const [charts, setCharts] = useState(null);
  const [recentBatches, setRecentBatches] = useState([]);
  const [inventoryAlerts, setInventoryAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // =========================================================
  // 1. FETCH DASHBOARD DATA
  // =========================================================
  const fetchDashboardData = useCallback(async () => {
    try {
      setLoading(true);
      setError('');

      const [kpiRes, chartRes, batchRes, matRes] = await Promise.allSettled([
        api.get('/dashboard/kpis'),
        api.get('/dashboard/charts'),
        api.get('/production-batches'),
        api.get('/raw-materials'),
      ]);

      if (kpiRes.status === 'fulfilled') {
        setKpis(kpiRes.value.data?.data || null);
      }

      if (chartRes.status === 'fulfilled') {
        setCharts(chartRes.value.data?.data || null);
      }

      if (batchRes.status === 'fulfilled') {
        const batchList = batchRes.value.data?.batches || [];
        setRecentBatches(batchList.slice(0, 5));
      }

      if (matRes.status === 'fulfilled') {
        const matList = matRes.value.data?.materials || [];
        // Show low stock materials (<= 500 KG or lowest stock)
        const lowStock = matList
          .filter((m) => m.status !== 'CONSUMED')
          .sort(
            (a, b) =>
              Number(a.availableQuantity || 0) -
              Number(b.availableQuantity || 0)
          )
          .slice(0, 5);
        setInventoryAlerts(lowStock);
      }
    } catch (err) {
      setError('Failed to refresh dashboard data.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  // =========================================================
  // 2. CHART DATASETS
  // =========================================================

  // Production Chart dataset
  const productionTrendData = charts?.productionTrend?.length
    ? charts.productionTrend.map((pt) => ({
        label: pt.monthLabel,
        planned: pt.totalInput || 0,
        actual: pt.totalGood || 0,
        rejected: pt.totalRejected || 0,
      }))
    : [
        { label: 'Run 1', planned: 1000, actual: 920, rejected: 80 },
        { label: 'Run 2', planned: 1200, actual: 1110, rejected: 90 },
        { label: 'Run 3', planned: 800, actual: 750, rejected: 50 },
      ];

  // Quality Pie Chart dataset
  const qualityPassed = kpis?.quality?.passCount ?? 1;
  const qualityFailed = kpis?.quality?.failCount ?? 0;
  const qualityHold = kpis?.quality?.holdCount ?? 0;
  const qualityTotal = qualityPassed + qualityFailed + qualityHold;

  const qualityChartData = [
    {
      name: 'Passed',
      value:
        qualityTotal > 0 ? Math.round((qualityPassed / qualityTotal) * 100) : 100,
      color: '#337a63',
    },
    {
      name: 'On Hold',
      value:
        qualityTotal > 0 ? Math.round((qualityHold / qualityTotal) * 100) : 0,
      color: '#f5763c',
    },
    {
      name: 'Rejected',
      value:
        qualityTotal > 0 ? Math.round((qualityFailed / qualityTotal) * 100) : 0,
      color: '#a64c23',
    },
  ];

  // =========================================================
  // UI
  // =========================================================
  return (
    <div className="ff-page space-y-6">
      <PageHeader
        title="Manufacturing Overview"
        description="Live operational intelligence across forging production, inventory levels, and quality assurance."
        breadcrumbs={['Overview']}
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              className="ff-btn-secondary"
              onClick={fetchDashboardData}
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              Refresh
            </button>

            <button
              type="button"
              className="ff-btn-primary"
              onClick={() => navigate('/production')}
            >
              <Plus size={16} />
              New batch
            </button>
          </div>
        }
      />

      {error && <FormError message={error} />}

      {/* KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Total Good Production"
          value={
            kpis?.production?.totalGoodQuantity !== undefined
              ? Number(kpis.production.totalGoodQuantity).toLocaleString()
              : '0'
          }
          unit="KG"
          icon={Factory}
          subtitle={`Yield Rate: ${kpis?.production?.yieldPercentage || 0}%`}
          badge="Live KPI"
          badgeStyle="border-emerald-200 bg-emerald-50 text-emerald-700"
        />

        <KpiCard
          title="In-Progress Batches"
          value={
            kpis?.production?.inProgressBatches !== undefined
              ? String(kpis.production.inProgressBatches).padStart(2, '0')
              : '00'
          }
          icon={Activity}
          subtitle="Active on shop floor"
          badge={`${kpis?.production?.totalBatches || 0} Total Batches`}
          badgeStyle="border-orange-200 bg-orange-50 text-orange-700"
        />

        <KpiCard
          title="Quality Pass Rate"
          value={
            kpis?.quality?.passPercentage !== undefined
              ? String(kpis.quality.passPercentage)
              : '100'
          }
          unit="%"
          icon={ShieldCheck}
          subtitle={`${kpis?.quality?.totalInspections || 0} inspections performed`}
          badge="QA Verified"
          badgeStyle="border-emerald-200 bg-emerald-50 text-emerald-700"
        />

        <KpiCard
          title="Available Stock"
          value={
            kpis?.inventory?.totalAvailableStock !== undefined
              ? Number(kpis.inventory.totalAvailableStock).toLocaleString()
              : '0'
          }
          unit="KG"
          icon={Boxes}
          subtitle={`${kpis?.inventory?.lowStockAlerts || 0} low stock items`}
          badge="Warehouse"
          badgeStyle="border-slate-200 bg-slate-100 text-slate-600"
        />
      </section>

      {/* Production Performance and Quality Overview */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        {/* Production Performance Chart */}
        <div className="ff-card p-5 xl:col-span-2">
          <SectionHeader
            title="Production performance"
            subtitle="Input planned (KG) vs good output (KG)"
            action={
              <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                Aggregated runs
              </span>
            }
          />

          <div className="mb-4 flex flex-wrap items-center gap-5">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-sm bg-[var(--ff-primary)]" />
              <span className="text-xs font-medium text-[var(--ff-text-muted)]">
                Good Output (KG)
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#AAB8BF]" />
              <span className="text-xs font-medium text-[var(--ff-text-muted)]">
                Input Quantity (KG)
              </span>
            </div>
          </div>

          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={productionTrendData}
                margin={{ top: 10, right: 15, left: -10, bottom: 0 }}
              >
                <CartesianGrid
                  stroke="#E9EDEF"
                  strokeDasharray="3 3"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#617078', fontSize: 11 }}
                  dy={10}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#617078', fontSize: 11 }}
                />
                <Tooltip contentStyle={chartTooltipStyle} />
                <Line
                  type="monotone"
                  dataKey="planned"
                  name="Input Qty (KG)"
                  stroke="#AAB8BF"
                  strokeWidth={2}
                  strokeDasharray="4 4"
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="actual"
                  name="Good Output (KG)"
                  stroke="#F5763C"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#F5763C', strokeWidth: 0 }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Quality Distribution Pie */}
        <div className="ff-card p-5">
          <SectionHeader
            title="Quality overview"
            subtitle="Inspection result breakdown"
          />

          <div className="relative h-[200px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={qualityChartData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={76}
                  paddingAngle={3}
                  stroke="none"
                >
                  {qualityChartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value) => [`${value}%`, 'Percentage']}
                  contentStyle={chartTooltipStyle}
                />
              </PieChart>
            </ResponsiveContainer>

            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-[26px] font-bold text-[var(--ff-text)]">
                {kpis?.quality?.passPercentage || 100}%
              </span>
              <span className="text-[11px] font-medium text-[var(--ff-text-muted)]">
                Pass Rate
              </span>
            </div>
          </div>

          <div className="mt-3 space-y-2.5 rounded-lg border border-slate-100 bg-slate-50 p-3">
            {qualityChartData.map((item) => (
              <div
                key={item.name}
                className="flex items-center justify-between text-xs"
              >
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="font-medium text-[var(--ff-text-secondary)]">
                    {item.name}
                  </span>
                </div>
                <span className="font-bold text-[var(--ff-text)]">
                  {item.value}%
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Recent Batches & Inventory Alerts */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        {/* Recent Batches Table */}
        <div className="ff-card min-w-0 overflow-hidden xl:col-span-2">
          <div className="flex items-center justify-between gap-3 border-b border-[var(--ff-border-light)] p-5">
            <div>
              <h2 className="text-base font-bold text-[var(--ff-text)]">
                Recent production batches
              </h2>
              <p className="mt-1 text-sm text-[var(--ff-text-muted)]">
                Latest runs recorded in the database
              </p>
            </div>

            <button
              type="button"
              onClick={() => navigate('/production')}
              className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-[var(--ff-primary)] hover:underline"
            >
              View all batches
              <ArrowRight size={14} />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className={`${tableClass} min-w-[800px]`}>
              <colgroup>
                <col style={{ width: '20%' }} />
                <col style={{ width: '22%' }} />
                <col style={{ width: '18%' }} />
                <col style={{ width: '14%' }} />
                <col style={{ width: '12%' }} />
                <col style={{ width: '14%' }} />
              </colgroup>

              <thead>
                <tr>
                  <th>Batch & Heat #</th>
                  <th>Product</th>
                  <th>Machine</th>
                  <th>Good Qty</th>
                  <th>Yield Rate</th>
                  <th>Status</th>
                </tr>
              </thead>

              <tbody>
                {recentBatches.map((b) => (
                  <tr
                    key={b._id}
                    className="transition-colors hover:bg-slate-50/70"
                  >
                    <td>
                      <span className="font-semibold text-[var(--ff-primary-dark)]">
                        {b.batchNumber}
                      </span>
                      <div className="mt-1">
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-700">
                          {b.heatNumber || 'N/A'}
                        </span>
                      </div>
                    </td>

                    <td>
                      <p
                        className="truncate font-medium text-[var(--ff-text)]"
                        title={b.product?.name || 'Forged Product'}
                      >
                        {b.product?.name || 'Forged Product'}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-[var(--ff-text-muted)]">
                        {b.product?.productCode}
                      </p>
                    </td>

                    <td>
                      <span
                        className="block truncate text-sm text-[var(--ff-text)]"
                        title={b.machine?.machineName || 'Machine'}
                      >
                        {b.machine?.machineName || 'Machine'}
                      </span>
                    </td>

                    <td className="whitespace-nowrap font-medium text-emerald-700">
                      {Number(b.goodQuantity || 0).toLocaleString()} pcs
                    </td>

                    <td className="whitespace-nowrap">
                      <span className="text-sm font-semibold text-[var(--ff-text)]">
                        {b.yieldPercentage !== undefined
                          ? `${b.yieldPercentage}%`
                          : 'N/A'}
                      </span>
                    </td>

                    <td className="whitespace-nowrap">
                      <StatusPill status={b.status} />
                    </td>
                  </tr>
                ))}

                {recentBatches.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-14 text-center">
                      <div className="mx-auto flex max-w-sm flex-col items-center">
                        <div className="rounded-full bg-[#FFF0E7] p-4">
                          <Factory
                            size={28}
                            className="text-[var(--ff-primary)]"
                          />
                        </div>

                        <p className="mt-4 text-sm font-semibold text-[var(--ff-text)]">
                          No production batches yet
                        </p>

                        <p className="mt-1 text-xs text-[var(--ff-text-muted)]">
                          Create your first batch to get started.
                        </p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col justify-between gap-2 border-t border-[var(--ff-border-light)] px-5 py-3 text-xs text-[var(--ff-text-muted)] sm:flex-row sm:items-center">
            <span>Showing the {recentBatches.length} most recent batches</span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Live sync with MongoDB & Inventory Engine
            </span>
          </div>
        </div>

        {/* Live Inventory Alerts */}
        <div className="ff-card flex min-w-0 flex-col justify-between p-5">
          <div>
            <SectionHeader
              title="Inventory stock status"
              subtitle="Material stock requiring inward"
              action={
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--ff-primary-light)] text-[var(--ff-primary-dark)]">
                  <AlertTriangle size={20} strokeWidth={1.8} />
                </div>
              }
            />

            <div className="space-y-3">
              {inventoryAlerts.length === 0 ? (
                <p className="py-6 text-center text-xs text-[var(--ff-text-muted)]">
                  All material inventory levels are healthy.
                </p>
              ) : (
                inventoryAlerts.map((mat) => {
                  const isLow = Number(mat.availableQuantity || 0) <= 500;

                  return (
                    <div
                      key={mat._id}
                      className="space-y-1.5 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="min-w-0 truncate font-semibold text-[var(--ff-text)]">
                          {mat.materialName} ({mat.grade})
                        </span>
                        <span
                          className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[11px] font-semibold ${
                            isLow
                              ? 'border-amber-200 bg-amber-50 text-amber-700'
                              : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          {Number(mat.availableQuantity || 0).toLocaleString()}{' '}
                          {mat.unit || 'KG'}
                        </span>
                      </div>

                      <div className="flex justify-between gap-2 text-[11px] text-[var(--ff-text-muted)]">
                        <span>Heat: {mat.heatNumber}</span>
                        <span className="truncate">
                          Supplier: {mat.supplier?.name || 'Approved Mill'}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate('/inventory/materials')}
            className="ff-btn-secondary mt-4 w-full justify-center text-xs"
          >
            Manage inventory stock
            <ArrowRight size={14} />
          </button>
        </div>
      </section>
    </div>
  );
}

/* ===========================================================
   REUSABLE COMPONENTS (same as Production page)
   =========================================================== */

function SectionHeader({ title, subtitle, action }) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="text-base font-bold text-[var(--ff-text)]">{title}</h2>
        {subtitle && (
          <p className="mt-1 text-sm text-[var(--ff-text-muted)]">{subtitle}</p>
        )}
      </div>
      {action}
    </div>
  );
}

function StatusPill({ status }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold ${
        statusStyles[status] || 'border-slate-200 bg-slate-100 text-slate-600'
      }`}
    >
      {statusLabels[status] || status}
    </span>
  );
}

function KpiCard({
  title,
  value,
  unit,
  subtitle,
  icon: Icon,
  badge,
  badgeStyle = 'border-slate-200 bg-slate-100 text-slate-600',
}) {
  return (
    <div className="ff-card flex min-w-0 items-start justify-between gap-3 p-5">
      <div className="flex min-w-0 flex-col gap-1.5">
        <p className="text-sm font-medium text-[var(--ff-text-muted)]">
          {title}
        </p>

        <p className="flex items-baseline gap-1.5 truncate">
          <span className="text-3xl font-bold leading-none tracking-tight text-[var(--ff-text)]">
            {value}
          </span>
          {unit && (
            <span className="text-xs font-semibold text-[var(--ff-text-muted)]">
              {unit}
            </span>
          )}
        </p>

        <p className="mt-1 text-xs text-[var(--ff-text-muted)]">{subtitle}</p>

        {badge && (
          <span
            className={`mt-1 inline-flex w-fit items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badgeStyle}`}
          >
            {badge}
          </span>
        )}
      </div>

      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--ff-primary-light)] text-[var(--ff-primary-dark)]">
        <Icon size={20} strokeWidth={1.8} />
      </div>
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

export default Dashboard;
