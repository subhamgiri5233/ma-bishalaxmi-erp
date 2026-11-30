import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import {
  TrendingUp,
  ShoppingBag,
  CircleDollarSign,
  Package,
  Boxes,
  AlertTriangle,
  Calendar,
  Layers,
  ArrowUpRight,
  Plus
} from 'lucide-react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from 'recharts';
import { analyticsService } from '../../services/analyticsService';
import { useAuth } from '../../context/AuthContext';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import LoadingSpinner from '../../components/feedback/LoadingSpinner';

const COLORS = ['#16a34a', '#0284c7', '#8b5cf6', '#f59e0b', '#ec4899', '#14b8a6', '#64748b'];

const DashboardPage = () => {
  const { t, i18n } = useTranslation();
  const { user, hasPermission } = useAuth();
  const isBengali = i18n.language === 'bn';

  // Filters
  const [dateRange, setDateRange] = useState('thismonth');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [topBy, setTopBy] = useState('revenue'); // 'revenue' | 'quantity'

  // Data states
  const [loading, setLoading] = useState(true);
  const [kpis, setKpis] = useState(null);
  const [salesTrend, setSalesTrend] = useState([]);
  const [purchaseTrend, setPurchaseTrend] = useState([]);
  const [topProducts, setTopProducts] = useState([]);
  const [categoryData, setCategoryData] = useState({ salesByCategory: [], inventoryByCategory: [] });
  const [lowStockAlerts, setLowStockAlerts] = useState([]);

  const filterOptions = [
    { id: 'today', label: t('dashboard.filters.today') },
    { id: 'yesterday', label: t('dashboard.filters.yesterday') },
    { id: 'last7days', label: t('dashboard.filters.last7Days') },
    { id: 'thismonth', label: t('dashboard.filters.thisMonth') },
    { id: 'lastmonth', label: t('dashboard.filters.lastMonth') },
    { id: 'thisyear', label: t('dashboard.filters.thisYear') },
    { id: 'custom', label: t('dashboard.filters.custom') }
  ];

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const params = {
        range: dateRange,
        startDate: dateRange === 'custom' ? customStart : undefined,
        endDate: dateRange === 'custom' ? customEnd : undefined,
        by: topBy,
        limit: 5
      };

      const [kpisRes, salesRes, purchaseRes, topRes, catRes, alertsRes] = await Promise.all([
        analyticsService.getKPIs(params),
        analyticsService.getSalesTrend(params),
        analyticsService.getPurchaseTrend(params),
        analyticsService.getTopProducts(params),
        analyticsService.getCategoryDistribution(params),
        analyticsService.getLowStockAlerts()
      ]);

      if (kpisRes.success) setKpis(kpisRes.data.kpis);
      if (salesRes.success) setSalesTrend(salesRes.data.trend || []);
      if (purchaseRes.success) setPurchaseTrend(purchaseRes.data.trend || []);
      if (topRes.success) setTopProducts(topRes.data.topProducts || []);
      if (catRes.success) setCategoryData(catRes.data);
      if (alertsRes.success) setLowStockAlerts(alertsRes.data.alerts || []);
    } catch (err) {
      console.error('Failed to load dashboard metrics:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, [dateRange, customStart, customEnd, topBy]);

  return (
    <div className="space-y-6">
      {/* Welcome & Actions Banner */}
      <div className="bg-gradient-to-r from-brand-700 to-brand-800 rounded-2xl p-6 sm:p-7 text-white shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Badge variant="success" className="bg-white/15 text-white border-white/20 mb-2">
            {user?.role === 'ADMIN' ? t('header.roleAdmin') : t('header.roleMember')}
          </Badge>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
            {isBengali ? `স্বাগতম, ${user?.name || 'ব্যবহারকারী'}` : `Welcome, ${user?.name || 'User'}`}
          </h1>
          <p className="text-brand-100 text-xs sm:text-sm mt-1 max-w-xl">
            {t('dashboard.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          {(user?.role === 'ADMIN' || hasPermission('canRecordSales')) && (
            <Link
              to="/sales"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white text-brand-800 text-xs font-semibold hover:bg-brand-50 transition-colors shadow-xs"
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>{t('sales.newSale')}</span>
            </Link>
          )}
          {(user?.role === 'ADMIN' || hasPermission('canRecordPurchases')) && (
            <Link
              to="/purchases"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-brand-600/60 hover:bg-brand-600 border border-brand-500/40 text-white text-xs font-semibold transition-colors"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>{t('purchases.newPurchase')}</span>
            </Link>
          )}
        </div>
      </div>

      {/* Date Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-2.5 rounded-xl border border-slate-200/80 shadow-2xs">
        <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
          {filterOptions.map((opt) => (
            <button
              key={opt.id}
              onClick={() => setDateRange(opt.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap transition-all shrink-0 ${
                dateRange === opt.id
                  ? 'bg-brand-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {dateRange === 'custom' && (
          <div className="flex flex-wrap items-center gap-2 text-xs pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-700 w-full sm:w-auto"
            />
            <span className="text-slate-400 hidden sm:inline">to</span>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-700 w-full sm:w-auto"
            />
          </div>
        )}
      </div>

      {/* TOP 6 KPI CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 sm:gap-4">
        {/* KPI 1: Sales Revenue */}
        <div className="bg-white rounded-xl border border-slate-200 border-l-4 border-l-emerald-600 p-4 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-slate-500 mb-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                {isBengali ? 'মোট বিক্রয়' : 'Sales Revenue'}
              </span>
              <TrendingUp className="w-4 h-4 text-emerald-600 shrink-0" />
            </div>
            <div className="text-xl font-bold font-mono text-slate-900 tracking-tight whitespace-nowrap">
              ₹{kpis?.totalSalesRevenue?.toLocaleString('en-IN', { minimumFractionDigits: 2 }) || '0.00'}
            </div>
          </div>
          <div className="text-[11px] text-slate-500 mt-3 pt-2 border-t border-slate-100 flex items-center justify-between">
            <span>{isBengali ? 'মোট বিক্রয় রশিদ' : 'Sales Bills'}</span>
            <span className="font-semibold text-slate-700">{kpis?.salesCount || 0} {isBengali ? 'টি' : ''}</span>
          </div>
        </div>

        {/* KPI 2: Total Purchases */}
        <div className="bg-white rounded-xl border border-slate-200 border-l-4 border-l-purple-600 p-4 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-slate-500 mb-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                {isBengali ? 'মোট ক্রয়' : 'Total Purchases'}
              </span>
              <ShoppingBag className="w-4 h-4 text-purple-600 shrink-0" />
            </div>
            <div className="text-xl font-bold font-mono text-slate-900 tracking-tight whitespace-nowrap">
              ₹{kpis?.totalPurchaseAmount?.toLocaleString('en-IN', { minimumFractionDigits: 2 }) || '0.00'}
            </div>
          </div>
          <div className="text-[11px] text-slate-500 mt-3 pt-2 border-t border-slate-100 flex items-center justify-between">
            <span>{isBengali ? 'মোট চালান' : 'Inward Shipments'}</span>
            <span className="font-semibold text-slate-700">{kpis?.purchasesCount || 0} {isBengali ? 'টি' : ''}</span>
          </div>
        </div>

        {/* KPI 3: Estimated Gross Profit */}
        <div className="bg-white rounded-xl border border-slate-200 border-l-4 border-l-teal-600 bg-teal-50/15 p-4 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-teal-800 mb-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-teal-900">
                {isBengali ? 'আনুমানিক লাভ' : 'Gross Profit'}
              </span>
              <CircleDollarSign className="w-4 h-4 text-teal-600 shrink-0" />
            </div>
            <div className="text-xl font-bold font-mono text-emerald-700 tracking-tight whitespace-nowrap flex items-baseline">
              <span>{Number(kpis?.estimatedGrossProfit || 0) >= 0 ? '+' : ''}₹{kpis?.estimatedGrossProfit?.toLocaleString('en-IN', { minimumFractionDigits: 2 }) || '0.00'}</span>
            </div>
          </div>
          <div className="text-[11px] text-teal-700 mt-3 pt-2 border-t border-teal-100/60 flex items-center justify-between">
            <span>COGS:</span>
            <span className="font-semibold">₹{kpis?.costOfGoodsSold?.toLocaleString('en-IN', { minimumFractionDigits: 2 }) || '0.00'}</span>
          </div>
        </div>

        {/* KPI 4: Total Categories */}
        <Link
          to="/categories"
          className="bg-white rounded-xl border border-slate-200 border-l-4 border-l-blue-600 p-4 shadow-xs flex flex-col justify-between block hover:border-blue-400 transition-colors"
        >
          <div>
            <div className="flex items-center justify-between text-slate-500 mb-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                {isBengali ? 'ক্যাটাগরি সমূহ' : 'Categories'}
              </span>
              <Layers className="w-4 h-4 text-blue-600 shrink-0" />
            </div>
            <div className="text-xl font-bold font-mono text-slate-900 tracking-tight whitespace-nowrap">
              {kpis?.totalCategories || kpis?.totalProducts || 0}
            </div>
          </div>
          <div className="text-[11px] text-slate-500 mt-3 pt-2 border-t border-slate-100 flex items-center justify-between">
            <span>{isBengali ? 'সক্রিয় পণ্য বিভাগ' : 'Active Units'}</span>
            <span className="text-blue-600 font-bold">→</span>
          </div>
        </Link>

        {/* KPI 5: Customer Outstanding Dues (বাকি) */}
        <Link
          to="/customer-dues"
          className="bg-white rounded-xl border border-slate-200 border-l-4 border-l-rose-600 bg-rose-50/15 p-4 shadow-xs flex flex-col justify-between block hover:border-rose-400 transition-colors"
        >
          <div>
            <div className="flex items-center justify-between text-rose-800 mb-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-rose-800">
                {isBengali ? 'গ্রাহক বকেয়া (বাকি)' : 'Customer Dues'}
              </span>
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            </div>
            <div className="text-xl font-bold font-mono text-rose-700 tracking-tight whitespace-nowrap">
              ₹{(kpis?.totalOutstandingDue || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </div>
          </div>
          <div className="text-[11px] text-rose-600 mt-3 pt-2 border-t border-rose-100 flex items-center justify-between">
            <span>{kpis?.customersWithDueCount || 0} {isBengali ? 'জন দেনাদার' : 'debtors'}</span>
            <span className="text-rose-600 font-bold">→</span>
          </div>
        </Link>

        {/* KPI 6: Available Stock */}
        <Link
          to="/inventory"
          className="bg-white rounded-xl border border-slate-200 border-l-4 border-l-slate-600 p-4 shadow-xs flex flex-col justify-between block hover:border-slate-400 transition-colors"
        >
          <div>
            <div className="flex items-center justify-between text-slate-500 mb-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                {isBengali ? 'মোট মজুত স্টক' : 'Total Stock Items'}
              </span>
              <Boxes className="w-4 h-4 text-slate-600 shrink-0" />
            </div>
            <div className="text-xl font-bold font-mono text-slate-900 tracking-tight whitespace-nowrap">
              {(kpis?.totalStockQuantity || 0).toLocaleString('en-IN')}
            </div>
          </div>
          <div className="text-[11px] text-slate-500 mt-3 pt-2 border-t border-slate-100 flex items-center justify-between">
            <span className="truncate">Valuation: ₹{kpis?.totalStockValuation?.toLocaleString('en-IN', { minimumFractionDigits: 2 }) || '0.00'}</span>
            <span className="text-slate-600 font-bold">→</span>
          </div>
        </Link>
      </div>

      {/* CHARTS ROW 1: SALES & PROFIT TREND vs PURCHASES */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Chart A: Sales & Profit Trend */}
        <Card
          title={t('dashboard.charts.salesVsProfit')}
          subtitle="Chronological sales billing vs weighted average cost of goods sold"
        >
          <div className="h-72 w-full pt-2">
            {loading ? (
              <LoadingSpinner />
            ) : salesTrend.length === 0 ? (
              <div className="h-full flex items-center justify-center text-slate-400 text-xs">
                No sales records in selected date range.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={salesTrend}>
                  <defs>
                    <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#16a34a" stopOpacity={0.8} />
                      <stop offset="95%" stopColor="#16a34a" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="colorProfit" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0284c7" stopOpacity={0.8} />
                      <stop offset="95%" stopColor="#0284c7" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip
                    formatter={(val) => `₹${Number(val).toFixed(2)}`}
                    contentStyle={{ fontSize: '12px', borderRadius: '8px' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    name={t('dashboard.charts.revenue')}
                    stroke="#16a34a"
                    fillOpacity={1}
                    fill="url(#colorRevenue)"
                  />
                  <Area
                    type="monotone"
                    dataKey="profit"
                    name={t('dashboard.charts.profit')}
                    stroke="#0284c7"
                    fillOpacity={1}
                    fill="url(#colorProfit)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        {/* Chart B: Inward Purchase Expenditures */}
        <Card
          title={t('dashboard.charts.purchasesTrend')}
          subtitle="Inventory inward replenishment capital allocation"
        >
          <div className="h-72 w-full pt-2">
            {loading ? (
              <LoadingSpinner />
            ) : purchaseTrend.length === 0 ? (
              <div className="h-full flex items-center justify-center text-slate-400 text-xs">
                No purchase transactions recorded in selected range.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={purchaseTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip
                    formatter={(val) => `₹${Number(val).toFixed(2)}`}
                    contentStyle={{ fontSize: '12px', borderRadius: '8px' }}
                  />
                  <Bar
                    dataKey="amount"
                    name="Purchase Expenditure"
                    fill="#8b5cf6"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>
      </div>

      {/* CHARTS ROW 2: TOP SELLING PRODUCTS vs CATEGORY SHARE */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Chart C: Top Selling Products (2 columns) */}
        <Card
          className="lg:col-span-2"
          title={t('dashboard.charts.topSellingProducts')}
          subtitle="Performance ranked by volume or financial turnover"
          action={
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg text-[11px]">
              <button
                onClick={() => setTopBy('revenue')}
                className={`px-2.5 py-1 rounded font-medium transition-all ${
                  topBy === 'revenue' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500'
                }`}
              >
                Revenue
              </button>
              <button
                onClick={() => setTopBy('quantity')}
                className={`px-2.5 py-1 rounded font-medium transition-all ${
                  topBy === 'quantity' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500'
                }`}
              >
                Quantity
              </button>
            </div>
          }
        >
          <div className="h-64 w-full">
            {loading ? (
              <LoadingSpinner />
            ) : topProducts.length === 0 ? (
              <div className="h-full flex items-center justify-center text-slate-400 text-xs">
                No sales data available to rank top products.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={topProducts}
                  layout="vertical"
                  margin={{ top: 5, right: 15, left: 0, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                  <XAxis type="number" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis
                    dataKey="name"
                    type="category"
                    width={105}
                    tick={{ fontSize: 10, fill: '#334155' }}
                    tickFormatter={(val) => (val && val.length > 14 ? `${val.substring(0, 13)}…` : val)}
                  />
                  <Tooltip
                    formatter={(val) => (topBy === 'revenue' ? `₹${Number(val).toFixed(2)}` : `${val} units`)}
                    contentStyle={{ fontSize: '12px', borderRadius: '8px' }}
                  />
                  <Bar
                    dataKey={topBy === 'revenue' ? 'totalRevenue' : 'quantitySold'}
                    name={topBy === 'revenue' ? 'Revenue (₹)' : 'Units Sold'}
                    fill="#16a34a"
                    radius={[0, 4, 4, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        {/* Chart D: Category Share (Donut Chart) */}
        <Card
          title={t('dashboard.charts.categoryShare')}
          subtitle="Product distribution by commercial category"
        >
          <div className="h-64 w-full flex flex-col items-center justify-center">
            {loading ? (
              <LoadingSpinner />
            ) : categoryData.inventoryByCategory.length === 0 ? (
              <div className="text-slate-400 text-xs">No category data.</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryData.inventoryByCategory}
                    dataKey="totalValuation"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={3}
                  >
                    {categoryData.inventoryByCategory.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val) => `₹${Number(val).toFixed(2)}`}
                    contentStyle={{ fontSize: '12px', borderRadius: '8px' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
};

export default DashboardPage;
