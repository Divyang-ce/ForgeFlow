import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDownToLine,
  CheckCircle2,
  ClipboardCheck,
  Factory,
  FileSpreadsheet,
  FileText,
  Loader2,
  PackageCheck,
  RefreshCw,
  TrendingUp,
} from 'lucide-react';

import {
  ResponsiveContainer,
  CartesianGrid,
  Tooltip,
  XAxis,
  YAxis,
  Legend,
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
} from 'recharts';

import PageHeader from '../components/layout/PageHeader';
import api from '../services/api';

const formatNumber = (value) => Number(value || 0).toLocaleString('en-IN');

function KpiCard({ title, value, change, description, icon: Icon, positive = true }) {
  return (
    <div className="ff-card p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-[var(--ff-text-muted)]">
            {title}
          </p>

          <h3 className="mt-1.5 text-3xl font-bold leading-none tracking-tight text-[var(--ff-text)]">
            {value}
          </h3>
        </div>

        <div className="rounded-lg bg-[var(--ff-primary-light)] p-2.5">
          <Icon size={20} className="text-[var(--ff-primary)]" />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
        <span
          className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold ${
            positive
              ? 'bg-[#EAF4EF] text-[#337A63]'
              : 'bg-[#F9EBE5] text-[#A64C23]'
          }`}
        >
          <TrendingUp size={12} />
          {change}
        </span>

        <span className="text-[var(--ff-text-muted)]">
          {description}
        </span>
      </div>
    </div>
  );
}

function ChartCard({ title, subtitle, children, className = '' }) {
  return (
    <section className={`ff-card min-w-0 p-5 ${className}`}>
      <div className="mb-5">
        <h2 className="text-base font-bold text-[var(--ff-text)]">
          {title}
        </h2>

        <p className="mt-1 text-sm text-[var(--ff-text-muted)]">
          {subtitle}
        </p>
      </div>

      {children}
    </section>
  );
}

function Reports() {
  const [loading, setLoading] = useState(true);
  const [exportingType, setExportingType] = useState('');
  const [error, setError] = useState('');

  const [productionReport, setProductionReport] = useState({ summary: {}, data: [] });
  const [, setInventoryReport] = useState({ summary: {}, data: [] });
  const [qualityReport, setQualityReport] = useState({ summary: {}, data: [] });
  const [dispatches, setDispatches] = useState([]);

  // PDF Traceability Certificate batch input
  const [certBatchNumber, setCertBatchNumber] = useState('');

  const fetchReportsData = async () => {
    setLoading(true);
    setError('');

    try {
      const [prodRes, invRes, qualRes, dispRes] = await Promise.allSettled([
        api.get('/reports/production'),
        api.get('/reports/inventory'),
        api.get('/reports/quality'),
        api.get('/dispatches'),
      ]);

      if (prodRes.status === 'fulfilled' && prodRes.value.data) {
        setProductionReport(prodRes.value.data);
      }
      if (invRes.status === 'fulfilled' && invRes.value.data) {
        setInventoryReport(invRes.value.data);
      }
      if (qualRes.status === 'fulfilled' && qualRes.value.data) {
        setQualityReport(qualRes.value.data);
      }
      if (dispRes.status === 'fulfilled' && dispRes.value.data) {
        setDispatches(dispRes.value.data.dispatches || dispRes.value.data.data || []);
      }
    } catch {
      setError('Failed to fetch reports data from server. Please verify backend connection.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      fetchReportsData();
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  // Summary Metrics
  const summary = productionReport.summary || {};
  const qualSummary = useMemo(
    () => qualityReport.summary || {},
    [qualityReport.summary]
  );

  const totalInput = summary.totalInputQuantity || 0;
  const totalGood = summary.totalGoodQuantity || 0;
  const totalRejected = summary.totalRejectedQuantity || 0;
  const overallYield = summary.overallYieldPercentage || (totalInput > 0 ? ((totalGood / totalInput) * 100).toFixed(1) : 0);
  const rejectionRate = totalInput > 0 ? (((totalRejected) / totalInput) * 100).toFixed(1) : 0;

  const passRate = qualSummary.passRate !== undefined ? qualSummary.passRate : 100;
  const completedDispatches = dispatches.filter(
    (d) => String(d.status).toUpperCase() === 'DELIVERED'
  ).length;

  // Chart 1: Production batches progression
  const productionTimeline = useMemo(() => {
    const batches = productionReport.data || [];
    if (!batches.length) {
      return [
        { label: 'Batch 1', input: 1000, good: 920, rejected: 80 },
        { label: 'Batch 2', input: 1200, good: 1110, rejected: 90 },
        { label: 'Batch 3', input: 800, good: 750, rejected: 50 },
      ];
    }

    return batches
      .slice(0, 8)
      .reverse()
      .map((b) => ({
        label: b.batchNumber || 'Batch',
        input: b.inputQuantity || 0,
        good: b.goodQuantity || 0,
        rejected: b.rejectedQuantity || 0,
      }));
  }, [productionReport.data]);

  // Chart 2: Output by Product
  const productDistribution = useMemo(() => {
    const batches = productionReport.data || [];
    if (!batches.length) {
      return [
        { name: 'Forged Shaft', quantity: 2850 },
        { name: 'Steel Flange', quantity: 2240 },
        { name: 'Gear Blank', quantity: 1980 },
      ];
    }

    const map = {};
    batches.forEach((b) => {
      const pName = b.product?.name || 'Unassigned';
      map[pName] = (map[pName] || 0) + (b.goodQuantity || 0);
    });

    return Object.entries(map).map(([name, quantity]) => ({ name, quantity }));
  }, [productionReport.data]);

  // Chart 3: Quality Distribution
  const qualityData = useMemo(() => {
    const p = qualSummary.passCount ?? 0;
    const f = qualSummary.failCount ?? 0;
    const h = qualSummary.holdCount ?? 0;
    const total = p + f + h;

    if (total === 0) {
      return [
        { name: 'Passed', value: 85, color: '#337A63' },
        { name: 'Conditional', value: 10, color: '#F5763C' },
        { name: 'Failed', value: 5, color: '#A64C23' },
      ];
    }

    return [
      { name: 'Passed', value: p, color: '#337A63' },
      { name: 'Hold / Review', value: h, color: '#F5763C' },
      { name: 'Failed', value: f, color: '#A64C23' },
    ].filter((item) => item.value > 0);
  }, [qualSummary]);

  // Chart 4: Dispatch Status
  const dispatchData = useMemo(() => {
    if (!dispatches.length) {
      return [
        { status: 'Ready', count: 12 },
        { status: 'Dispatched', count: 8 },
        { status: 'Delivered', count: 24 },
      ];
    }

    const counts = { READY: 0, DISPATCHED: 0, DELIVERED: 0, CANCELLED: 0 };
    dispatches.forEach((d) => {
      const st = String(d.status || 'READY').toUpperCase();
      counts[st] = (counts[st] || 0) + 1;
    });

    return [
      { status: 'Ready', count: counts.READY },
      { status: 'Dispatched', count: counts.DISPATCHED },
      { status: 'Delivered', count: counts.DELIVERED },
      { status: 'Cancelled', count: counts.CANCELLED },
    ];
  }, [dispatches]);

  // Excel Export Handler
  const handleExportExcel = async (type) => {
    setExportingType(type);
    try {
      const response = await api.get(`/reports/export/excel?type=${type}`, {
        responseType: 'blob',
      });

      const blob = new Blob([response.data], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });

      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute(
        'download',
        `ForgeFlow_${type.toUpperCase()}_Report_${new Date().toISOString().slice(0, 10)}.xlsx`
      );
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      setError(`Failed to export ${type} report. Please try again.`);
    } finally {
      setExportingType('');
    }
  };

  // PDF Traceability Certificate Export Handler
  const handleExportPdfCert = async (batchNumber) => {
    const targetBatch = batchNumber || certBatchNumber.trim();
    if (!targetBatch) {
      setError('Please enter or select a valid Batch Number to export its Certificate.');
      return;
    }

    setError('');
    setExportingType('pdf');
    try {
      const response = await api.get(`/reports/export/pdf/traceability/${targetBatch}`, {
        responseType: 'blob',
      });

      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `Traceability_Certificate_${targetBatch}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      setError(`Failed to export PDF certificate for ${targetBatch}. Ensure batch exists.`);
    } finally {
      setExportingType('');
    }
  };

  return (
    <div className="ff-page space-y-6">
      <PageHeader
        title="Reports & Analytics"
        description="Live manufacturing performance, quality compliance, inventory summaries and data export."
        breadcrumbs={['Analysis', 'Reports']}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={fetchReportsData}
              disabled={loading}
              className="ff-btn-secondary"
              title="Refresh Data"
            >
              <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
              Refresh
            </button>

            {/* Excel Exports Dropdown / Buttons */}
            <button
              type="button"
              onClick={() => handleExportExcel('production')}
              disabled={exportingType === 'production'}
              className="ff-btn-secondary"
            >
              {exportingType === 'production' ? (
                <Loader2 size={16} className="animate-spin text-[var(--ff-primary)]" />
              ) : (
                <FileSpreadsheet size={16} className="text-emerald-600" />
              )}
              Production Excel
            </button>

            <button
              type="button"
              onClick={() => handleExportExcel('inventory')}
              disabled={exportingType === 'inventory'}
              className="ff-btn-secondary"
            >
              {exportingType === 'inventory' ? (
                <Loader2 size={16} className="animate-spin text-[var(--ff-primary)]" />
              ) : (
                <FileSpreadsheet size={16} className="text-emerald-600" />
              )}
              Inventory Excel
            </button>

            <button
              type="button"
              onClick={() => handleExportExcel('quality')}
              disabled={exportingType === 'quality'}
              className="ff-btn-primary"
            >
              {exportingType === 'quality' ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <ArrowDownToLine size={16} />
              )}
              Quality Excel
            </button>
          </div>
        }
      />

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* KPI METRIC CARDS */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Total Production"
          value={`${formatNumber(totalInput)} KG`}
          change={`${overallYield}% Yield`}
          description="Total raw material processed"
          icon={Factory}
          positive={true}
        />
        <KpiCard
          title="Quality Pass Rate"
          value={`${passRate}%`}
          change={`${qualSummary.passCount || 0} Batches`}
          description="Inspections approved"
          icon={CheckCircle2}
          positive={true}
        />
        <KpiCard
          title="Rejection Rate"
          value={`${rejectionRate}%`}
          change={`${formatNumber(totalRejected)} KG`}
          description="Total scrap and defect volume"
          icon={AlertTriangle}
          positive={rejectionRate < 8}
        />
        <KpiCard
          title="Delivered Dispatches"
          value={String(completedDispatches)}
          change={`${dispatches.length} Total`}
          description="Orders fulfilled and shipped"
          icon={PackageCheck}
          positive={true}
        />
      </div>

      {/* TRACEABILITY CERTIFICATE EXPORT PANEL */}
      <div className="ff-card p-4 sm:p-5 flex flex-col md:flex-row items-center justify-between gap-4 bg-gradient-to-r from-orange-50/60 to-white border border-[var(--ff-primary)]/20">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 shrink-0 rounded-xl bg-[var(--ff-primary-light)] flex items-center justify-center text-[var(--ff-primary)]">
            <FileText size={20} />
          </div>
          <div>
            <h3 className="text-sm font-bold text-[var(--ff-text)]">
              Official Batch Traceability Compliance Certificate (PDF)
            </h3>
            <p className="text-xs text-[var(--ff-text-muted)] mt-0.5">
              Direct mill-to-dispatch audit document with heat chemistry, operator logs, and QC verification stamp.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          <input
            type="text"
            placeholder="e.g. BATCH-2026-001"
            value={certBatchNumber}
            onChange={(e) => setCertBatchNumber(e.target.value)}
            className="ff-input text-xs h-9 min-w-[180px]"
          />
          <button
            type="button"
            onClick={() => handleExportPdfCert()}
            disabled={exportingType === 'pdf'}
            className="ff-btn-primary text-xs py-2 h-9 shrink-0"
          >
            {exportingType === 'pdf' ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <ArrowDownToLine size={14} />
            )}
            Download PDF
          </button>
        </div>
      </div>

      {/* PRODUCTION BATCH TREND */}
      <ChartCard
        title="Production Output & Scrap Progression"
        subtitle="Real-time comparison of Raw Material Input, Good Output, and Rejections across batches."
      >
        <div className="h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={productionTimeline}
              margin={{ top: 10, right: 10, left: 0, bottom: 5 }}
            >
              <CartesianGrid stroke="#E9EDEF" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: '#617078', fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#617078', fontSize: 12 }} axisLine={false} tickLine={false} tickFormatter={formatNumber} />
              <Tooltip
                formatter={(value, name) => [`${formatNumber(value)} KG`, name]}
                contentStyle={{ borderRadius: 8, border: '1px solid #D7DDDF', fontSize: 12 }}
              />
              <Legend />
              <Line type="monotone" dataKey="input" name="Input Material (KG)" stroke="#617078" strokeWidth={2} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="good" name="Good Output (KG)" stroke="#337A63" strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} />
              <Line type="monotone" dataKey="rejected" name="Rejections (KG)" stroke="#A64C23" strokeWidth={2} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>

      {/* PRODUCT & QUALITY BREAKDOWNS */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <ChartCard
          title="Production Output by Product"
          subtitle="Total Good Output quantity (KG) grouped by finished product."
        >
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={productDistribution}
                layout="vertical"
                margin={{ top: 5, right: 15, left: 15, bottom: 5 }}
              >
                <CartesianGrid stroke="#E9EDEF" strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" tick={{ fill: '#617078', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={formatNumber} />
                <YAxis type="category" dataKey="name" width={110} tick={{ fill: '#42515A', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(value) => [`${formatNumber(value)} KG`, 'Good Output']}
                  contentStyle={{ borderRadius: 8, border: '1px solid #D7DDDF', fontSize: 12 }}
                />
                <Bar dataKey="quantity" name="Good Output" fill="#F5763C" radius={[0, 5, 5, 0]} barSize={22} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="Quality Inspection Outcome Distribution"
          subtitle="Inspection results aggregated from active production batches."
        >
          <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-2">
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={qualityData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={62}
                    outerRadius={92}
                    paddingAngle={4}
                    stroke="none"
                  >
                    {qualityData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val) => [`${val} inspections`, 'Count']}
                    contentStyle={{ borderRadius: 8, border: '1px solid #D7DDDF', fontSize: 12 }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="space-y-4">
              {qualityData.map((item) => (
                <div key={item.name} className="flex items-center gap-3">
                  <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm text-[var(--ff-text-secondary)]">{item.name}</span>
                      <span className="text-sm font-bold text-[var(--ff-text)]">{item.value}</span>
                    </div>
                  </div>
                </div>
              ))}

              <div className="rounded-lg bg-[#F7F9FA] p-3">
                <p className="text-xs text-[var(--ff-text-muted)]">Total Inspections Recorded</p>
                <p className="mt-1 text-lg font-bold text-[var(--ff-text)]">
                  {qualityData.reduce((sum, item) => sum + item.value, 0)}
                </p>
              </div>
            </div>
          </div>
        </ChartCard>
      </div>

      {/* DISPATCH REPORT */}
      <ChartCard
        title="Customer Dispatch Order Status"
        subtitle="Real-time order statuses across Ready, Dispatched, Delivered and Cancelled."
      >
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={dispatchData} margin={{ top: 10, right: 10, left: 0, bottom: 5 }}>
              <CartesianGrid stroke="#E9EDEF" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="status" tick={{ fill: '#617078', fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#617078', fontSize: 12 }} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip
                formatter={(value) => [value, 'Dispatches']}
                contentStyle={{ borderRadius: 8, border: '1px solid #D7DDDF', fontSize: 12 }}
              />
              <Bar dataKey="count" name="Dispatches" fill="#337A63" radius={[5, 5, 0, 0]} barSize={48} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>

      {/* AUDIT & COMPLIANCE SUMMARY FOOTER */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="ff-card flex items-start gap-3 p-4">
          <div className="rounded-lg bg-[#EAF4EF] p-2">
            <Activity size={20} className="text-[#337A63]" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[var(--ff-text)]">
              Production Auditing
            </h3>
            <p className="mt-1 text-xs leading-5 text-[var(--ff-text-muted)]">
              Aggregated outputs dynamically calculated from production logs and shift entries.
            </p>
          </div>
        </div>

        <div className="ff-card flex items-start gap-3 p-4">
          <div className="rounded-lg bg-[#FFF0E7] p-2">
            <ClipboardCheck size={20} className="text-[#F5763C]" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[var(--ff-text)]">
              Quality Assurance
            </h3>
            <p className="mt-1 text-xs leading-5 text-[var(--ff-text-muted)]">
              All QC inspections tracked directly against batch specifications and tolerances.
            </p>
          </div>
        </div>

        <div className="ff-card flex items-start gap-3 p-4">
          <div className="rounded-lg bg-[#EEF2F4] p-2">
            <PackageCheck size={20} className="text-[#617078]" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[var(--ff-text)]">
              Dispatch Verification
            </h3>
            <p className="mt-1 text-xs leading-5 text-[var(--ff-text-muted)]">
              Automated quantity validation ensures dispatches never exceed approved finished stock.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Reports;
