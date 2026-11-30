import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  FileSpreadsheet,
  Download,
  Printer,
  Calendar,
  Filter,
  DollarSign,
  TrendingUp,
  Boxes,
  ShoppingBag
} from 'lucide-react';
import { reportService } from '../../services/reportService';
import { categoryService } from '../../services/categoryService';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Badge from '../../components/common/Badge';
import LoadingSpinner from '../../components/feedback/LoadingSpinner';

const ReportsPage = () => {
  const { t, i18n } = useTranslation();
  const isBengali = i18n.language === 'bn';

  // Active report tab
  const [activeReport, setActiveReport] = useState('daily-sales');

  // Filter states
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('');

  // Report Data
  const [reportData, setReportData] = useState(null);
  const [loading, setLoading] = useState(true);

  // Fetch Categories for filters
  useEffect(() => {
    categoryService.getCategories().then((res) => {
      if (res.success && res.data?.categories) {
        setCategories(res.data.categories);
      }
    });
  }, []);

  // Fetch Report Data
  const fetchReport = async () => {
    try {
      setLoading(true);
      let res;

      switch (activeReport) {
        case 'daily-sales':
          res = await reportService.getDailySales({ date: selectedDate });
          break;
        case 'monthly-sales':
          res = await reportService.getMonthlySales({ year: selectedYear, month: selectedMonth });
          break;
        case 'product-sales':
          res = await reportService.getProductSales({
            startDate: startDate || undefined,
            endDate: endDate || undefined,
            categoryId: selectedCategory || undefined
          });
          break;
        case 'purchases':
          res = await reportService.getPurchaseSummary({
            startDate: startDate || undefined,
            endDate: endDate || undefined
          });
          break;
        case 'stock-audit':
          res = await reportService.getStockValuation({
            categoryId: selectedCategory || undefined
          });
          break;
        case 'profit-loss':
          res = await reportService.getProfitLoss({
            startDate: startDate || undefined,
            endDate: endDate || undefined
          });
          break;
        default:
          break;
      }

      if (res && res.success) {
        setReportData(res.data);
      }
    } catch (err) {
      console.error('Failed to load report:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
  }, [activeReport, selectedDate, selectedYear, selectedMonth, startDate, endDate, selectedCategory]);

  const handlePrint = () => {
    window.print();
  };

  const handleExportCSV = () => {
    if (activeReport === 'daily-sales') {
      reportService.downloadCSV('daily-sales', { date: selectedDate });
    } else if (activeReport === 'stock-audit') {
      reportService.downloadCSV('inventory-valuation', {});
    } else {
      alert('CSV export for this report format will download shortly.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Title & Actions (Hidden during print) */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 no-print">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            {t('reports.title')}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {t('reports.subtitle')}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            icon={Download}
            onClick={handleExportCSV}
          >
            {t('reports.exportCsv')}
          </Button>

          <Button
            variant="primary"
            icon={Printer}
            onClick={handlePrint}
          >
            {t('reports.printReport')}
          </Button>
        </div>
      </div>

      {/* Report Selection Tabs (Hidden during print) */}
      <div className="flex border-b border-slate-200 overflow-x-auto no-print">
        <button
          onClick={() => setActiveReport('daily-sales')}
          className={`py-2.5 px-4 text-xs font-semibold border-b-2 whitespace-nowrap transition-all ${
            activeReport === 'daily-sales'
              ? 'border-brand-600 text-brand-700 bg-brand-50/40 rounded-t-lg'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          {t('reports.dailySales')}
        </button>

        <button
          onClick={() => setActiveReport('monthly-sales')}
          className={`py-2.5 px-4 text-xs font-semibold border-b-2 whitespace-nowrap transition-all ${
            activeReport === 'monthly-sales'
              ? 'border-brand-600 text-brand-700 bg-brand-50/40 rounded-t-lg'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          {t('reports.monthlySales')}
        </button>

        <button
          onClick={() => setActiveReport('product-sales')}
          className={`py-2.5 px-4 text-xs font-semibold border-b-2 whitespace-nowrap transition-all ${
            activeReport === 'product-sales'
              ? 'border-brand-600 text-brand-700 bg-brand-50/40 rounded-t-lg'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Product Sales Margins
        </button>

        <button
          onClick={() => setActiveReport('purchases')}
          className={`py-2.5 px-4 text-xs font-semibold border-b-2 whitespace-nowrap transition-all ${
            activeReport === 'purchases'
              ? 'border-brand-600 text-brand-700 bg-brand-50/40 rounded-t-lg'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          {t('reports.purchaseSummary')}
        </button>

        <button
          onClick={() => setActiveReport('stock-audit')}
          className={`py-2.5 px-4 text-xs font-semibold border-b-2 whitespace-nowrap transition-all ${
            activeReport === 'stock-audit'
              ? 'border-brand-600 text-brand-700 bg-brand-50/40 rounded-t-lg'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          {t('reports.stockAudit')}
        </button>

        <button
          onClick={() => setActiveReport('profit-loss')}
          className={`py-2.5 px-4 text-xs font-semibold border-b-2 whitespace-nowrap transition-all ${
            activeReport === 'profit-loss'
              ? 'border-brand-600 text-brand-700 bg-brand-50/40 rounded-t-lg'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          {t('reports.profitLoss')}
        </button>
      </div>

      {/* Filter Toolbar (Hidden during print) */}
      <Card className="p-4 no-print">
        <div className="flex flex-wrap items-center gap-3">
          {activeReport === 'daily-sales' && (
            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-slate-700">Select Date:</span>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-800 focus:outline-none focus:ring-1 focus:ring-brand-500"
              />
            </div>
          )}

          {activeReport === 'monthly-sales' && (
            <div className="flex items-center gap-3 text-xs">
              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-slate-700">Year:</span>
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(Number(e.target.value))}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-800"
                >
                  {[2024, 2025, 2026, 2027, 2028].map((yr) => (
                    <option key={yr} value={yr}>{yr}</option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-slate-700">Month:</span>
                <select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(Number(e.target.value))}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-800"
                >
                  {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                    <option key={m} value={m}>
                      {new Date(2026, m - 1).toLocaleString('en-IN', { month: 'long' })}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {(activeReport === 'product-sales' || activeReport === 'purchases' || activeReport === 'profit-loss') && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-slate-700">Date Range:</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-800"
              />
              <span className="text-slate-400">to</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-800"
              />
            </div>
          )}

          {(activeReport === 'product-sales' || activeReport === 'stock-audit') && (
            <div className="flex items-center gap-1.5 text-xs">
              <span className="font-semibold text-slate-700">Category:</span>
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-800"
              >
                <option value="">All Categories</option>
                {categories.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </Card>

      {/* PRINT HEADER (Visible only during printing) */}
      <div className="hidden print:block mb-6 border-b pb-4">
        <h1 className="text-xl font-bold text-slate-900">{t('brand.fullName')}</h1>
        <p className="text-xs text-slate-500">Business Management System Report</p>
        <p className="text-xs text-slate-600 mt-1">Generated: {new Date().toLocaleString('en-IN')}</p>
      </div>

      {/* REPORT CONTENT AREA */}
      {loading ? (
        <LoadingSpinner />
      ) : !reportData ? (
        <div className="text-center py-12 text-slate-400 text-xs">
          {t('common.noRecords')}
        </div>
      ) : (
        <div className="space-y-6">
          {/* TAB 1: DAILY SALES REPORT */}
          {activeReport === 'daily-sales' && (
            <>
              {/* Totals Banner */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <Card className="p-3.5 border-l-4 border-l-brand-600">
                  <span className="text-[10px] font-semibold text-slate-400 uppercase">Day's Revenue</span>
                  <p className="text-lg font-bold font-mono text-slate-900 mt-1">₹{reportData.totals?.totalRevenue?.toFixed(2)}</p>
                </Card>
                <Card className="p-3.5 border-l-4 border-l-slate-400">
                  <span className="text-[10px] font-semibold text-slate-400 uppercase">Cost of Goods (COGS)</span>
                  <p className="text-lg font-bold font-mono text-slate-700 mt-1">₹{reportData.totals?.totalCogs?.toFixed(2)}</p>
                </Card>
                <Card className="p-3.5 border-l-4 border-l-emerald-600 bg-emerald-50/20">
                  <span className="text-[10px] font-semibold text-emerald-800 uppercase">Estimated Profit</span>
                  <p className="text-lg font-bold font-mono text-emerald-700 mt-1">+₹{reportData.totals?.totalProfit?.toFixed(2)}</p>
                </Card>
                <Card className="p-3.5 border-l-4 border-l-blue-600">
                  <span className="text-[10px] font-semibold text-slate-400 uppercase">Invoices Billed</span>
                  <p className="text-lg font-bold text-slate-900 mt-1">{reportData.totals?.invoicesCount}</p>
                </Card>
              </div>

              {/* Items Table */}
              <Card>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 text-slate-500 bg-slate-50/50">
                        <th className="py-2.5 px-3 font-semibold">Invoice #</th>
                        <th className="py-2.5 px-3 font-semibold">Customer</th>
                        <th className="py-2.5 px-3 font-semibold">Product</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Quantity</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Selling Rate</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Total Revenue</th>
                        <th className="py-2.5 px-3 font-semibold text-right">COGS</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Gross Profit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                      {reportData.items?.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="text-center py-8 text-slate-400">
                            No sales recorded on this day.
                          </td>
                        </tr>
                      ) : (
                        reportData.items?.map((item, idx) => (
                          <tr key={idx} className="hover:bg-slate-50/60">
                            <td className="py-2.5 px-3 font-mono font-semibold text-brand-700">{item.invoiceNumber}</td>
                            <td className="py-2.5 px-3">{item.customer}</td>
                            <td className="py-2.5 px-3 font-medium text-slate-900">{item.productName}</td>
                            <td className="py-2.5 px-3 text-right">{item.quantity}</td>
                            <td className="py-2.5 px-3 text-right font-mono">₹{item.sellingRate?.toFixed(2)}</td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">₹{item.totalAmount?.toFixed(2)}</td>
                            <td className="py-2.5 px-3 text-right font-mono text-slate-500">₹{item.cogs?.toFixed(2)}</td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-700">+₹{item.grossProfit?.toFixed(2)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </Card>
            </>
          )}

          {/* TAB 2: MONTHLY SALES SUMMARY */}
          {activeReport === 'monthly-sales' && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <Card className="p-3.5 border-l-4 border-l-brand-600">
                  <span className="text-[10px] font-semibold text-slate-400 uppercase">Monthly Turnover</span>
                  <p className="text-lg font-bold font-mono text-slate-900 mt-1">₹{reportData.totals?.totalRevenue?.toFixed(2)}</p>
                </Card>
                <Card className="p-3.5 border-l-4 border-l-emerald-600 bg-emerald-50/20">
                  <span className="text-[10px] font-semibold text-emerald-800 uppercase">Monthly Gross Profit</span>
                  <p className="text-lg font-bold font-mono text-emerald-700 mt-1">+₹{reportData.totals?.totalProfit?.toFixed(2)}</p>
                </Card>
                <Card className="p-3.5 border-l-4 border-l-blue-600">
                  <span className="text-[10px] font-semibold text-slate-400 uppercase">Average Margin %</span>
                  <p className="text-lg font-bold font-mono text-blue-700 mt-1">{reportData.totals?.overallMargin}%</p>
                </Card>
                <Card className="p-3.5 border-l-4 border-l-purple-600">
                  <span className="text-[10px] font-semibold text-slate-400 uppercase">Total Billed Invoices</span>
                  <p className="text-lg font-bold text-slate-900 mt-1">{reportData.totals?.invoicesCount}</p>
                </Card>
              </div>

              <Card className="overflow-hidden">
                <div className="p-4 border-b border-slate-100 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-brand-600" />
                    <h3 className="font-bold text-slate-800 text-xs">
                      Daily Sales Breakdown — {new Date(selectedYear, selectedMonth - 1).toLocaleString('en-IN', { month: 'long', year: 'numeric' })}
                    </h3>
                  </div>
                  <span className="text-[11px] font-medium text-slate-500">
                    {reportData.totals?.activeSalesDays || 0} active sales days of {reportData.days?.length || 30} calendar days
                  </span>
                </div>

                <div className="overflow-x-auto max-h-[560px] overflow-y-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="sticky top-0 bg-slate-50 text-slate-600 uppercase font-semibold border-b border-slate-200 z-10">
                      <tr>
                        <th className="py-2.5 px-3">Date</th>
                        <th className="py-2.5 px-3">Day</th>
                        <th className="py-2.5 px-3 text-right">Invoices</th>
                        <th className="py-2.5 px-3 text-right">Units Sold</th>
                        <th className="py-2.5 px-3 text-right">Daily Revenue</th>
                        <th className="py-2.5 px-3 text-right">Cost (COGS)</th>
                        <th className="py-2.5 px-3 text-right">Gross Profit</th>
                        <th className="py-2.5 px-3 text-right">Profit Margin %</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                      {(!reportData.days || reportData.days.length === 0) ? (
                        <tr>
                          <td colSpan={8} className="text-center py-10 text-slate-400">
                            No date records available for this month.
                          </td>
                        </tr>
                      ) : (
                        reportData.days.map((d, idx) => {
                          const isSunday = d.dayOfWeek === 'Sun';
                          return (
                            <tr
                              key={idx}
                              className={`transition-colors ${
                                d.hasSales
                                  ? 'bg-emerald-50/50 hover:bg-emerald-50 font-medium'
                                  : isSunday
                                  ? 'bg-slate-50/50 hover:bg-slate-100/60'
                                  : 'hover:bg-slate-50/60'
                              }`}
                            >
                              <td className="py-2 px-3 font-medium text-slate-900">
                                <span className="font-mono">{d.formattedDate || d.date}</span>
                              </td>
                              <td className="py-2 px-3">
                                <span
                                  className={`inline-flex px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                    isSunday ? 'bg-rose-50 text-rose-700' : 'bg-slate-100 text-slate-600'
                                  }`}
                                >
                                  {d.dayOfWeek}
                                </span>
                              </td>
                              <td className="py-2 px-3 text-right">
                                {d.invoices > 0 ? (
                                  <span className="inline-flex px-1.5 py-0.2 rounded text-[10px] font-bold bg-brand-100 text-brand-800">
                                    {d.invoices}
                                  </span>
                                ) : (
                                  <span className="text-slate-400">0</span>
                                )}
                              </td>
                              <td className="py-2 px-3 text-right">
                                {d.quantity > 0 ? (
                                  <span className="font-bold text-slate-900">{d.quantity}</span>
                                ) : (
                                  <span className="text-slate-400">0</span>
                                )}
                              </td>
                              <td className="py-2 px-3 text-right font-mono font-bold">
                                {d.revenue > 0 ? (
                                  <span className="text-slate-900">₹{d.revenue.toFixed(2)}</span>
                                ) : (
                                  <span className="text-slate-400">₹0.00</span>
                                )}
                              </td>
                              <td className="py-2 px-3 text-right font-mono text-slate-500">
                                {d.cogs > 0 ? `₹${d.cogs.toFixed(2)}` : '₹0.00'}
                              </td>
                              <td className="py-2 px-3 text-right font-mono font-bold">
                                {d.profit > 0 ? (
                                  <span className="text-emerald-700">+₹{d.profit.toFixed(2)}</span>
                                ) : (
                                  <span className="text-slate-400">₹0.00</span>
                                )}
                              </td>
                              <td className="py-2 px-3 text-right font-mono font-semibold">
                                {d.marginPercent > 0 ? (
                                  <span className="text-blue-700">{d.marginPercent}%</span>
                                ) : (
                                  <span className="text-slate-400">0%</span>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                    <tfoot className="sticky bottom-0 bg-slate-100 font-bold border-t-2 border-slate-300">
                      <tr>
                        <td colSpan={2} className="py-2.5 px-3 uppercase text-slate-800">
                          Total Month Summary
                        </td>
                        <td className="py-2.5 px-3 text-right text-brand-700">
                          {reportData.totals?.invoicesCount || 0}
                        </td>
                        <td className="py-2.5 px-3 text-right text-slate-900">
                          {reportData.totals?.totalQuantity || 0}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-slate-900">
                          ₹{reportData.totals?.totalRevenue?.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-slate-600">
                          ₹{reportData.totals?.totalCogs?.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-emerald-700">
                          +₹{reportData.totals?.totalProfit?.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-blue-700">
                          {reportData.totals?.overallMargin}%
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </Card>
            </>
          )}

          {/* TAB 3: PRODUCT SALES & MARGINS */}
          {activeReport === 'product-sales' && (
            <Card>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-slate-500 bg-slate-50/50">
                      <th className="py-2.5 px-3 font-semibold">Product Name</th>
                      <th className="py-2.5 px-3 font-semibold">Category</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Total Units Sold</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Average Selling Rate</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Total Revenue</th>
                      <th className="py-2.5 px-3 font-semibold text-right">COGS</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Gross Profit</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Margin %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {(!reportData.products || reportData.products.length === 0) ? (
                      <tr>
                        <td colSpan={8} className="text-center py-10 text-slate-400">
                          No category/product sales recorded in this period.
                        </td>
                      </tr>
                    ) : (
                      reportData.products.map((p) => (
                        <tr key={p._id} className="hover:bg-slate-50/60">
                          <td className="py-2.5 px-3 font-medium text-slate-900">{p.name}</td>
                          <td className="py-2.5 px-3 text-slate-500">{p.category}</td>
                          <td className="py-2.5 px-3 text-right font-semibold">{p.quantitySold} {p.unit}</td>
                          <td className="py-2.5 px-3 text-right font-mono">₹{p.avgRate?.toFixed(2)}</td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">₹{p.revenue?.toFixed(2)}</td>
                          <td className="py-2.5 px-3 text-right font-mono text-slate-500">₹{p.cogs?.toFixed(2)}</td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-700">+₹{p.profit?.toFixed(2)}</td>
                          <td className="py-2.5 px-3 text-right font-mono font-semibold text-blue-700">{p.marginPercent}%</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {/* TAB 4: PURCHASES REPORT */}
          {activeReport === 'purchases' && (
            <Card>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-slate-500 bg-slate-50/50">
                      <th className="py-2.5 px-3 font-semibold">Voucher #</th>
                      <th className="py-2.5 px-3 font-semibold">Date</th>
                      <th className="py-2.5 px-3 font-semibold">Supplier</th>
                      <th className="py-2.5 px-3 font-semibold">Product</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Quantity Inward</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Purchase Rate</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Total Amount</th>
                      <th className="py-2.5 px-3 font-semibold">Recorded By</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {(!reportData.items || reportData.items.length === 0) ? (
                      <tr>
                        <td colSpan={8} className="text-center py-10 text-slate-400">
                          No purchase inward entries recorded in this date range.
                        </td>
                      </tr>
                    ) : (
                      reportData.items.map((item, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/60">
                          <td className="py-2.5 px-3 font-mono font-semibold text-brand-700">{item.voucherNumber}</td>
                          <td className="py-2.5 px-3 text-slate-600">{item.date}</td>
                          <td className="py-2.5 px-3">{item.supplier}</td>
                          <td className="py-2.5 px-3 font-medium text-slate-900">{item.productName}</td>
                          <td className="py-2.5 px-3 text-right font-semibold">{item.quantity}</td>
                          <td className="py-2.5 px-3 text-right font-mono">{item.rate}</td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">₹{item.totalAmount?.toFixed(2)}</td>
                          <td className="py-2.5 px-3 text-slate-600">{item.recordedBy}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {/* TAB 5: STOCK AUDIT REPORT */}
          {activeReport === 'stock-audit' && (
            <Card>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-slate-500 bg-slate-50/50">
                      <th className="py-2.5 px-3 font-semibold">Product Name</th>
                      <th className="py-2.5 px-3 font-semibold">SKU / Code</th>
                      <th className="py-2.5 px-3 font-semibold">Category</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Current Available Stock</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Min Stock Limit</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Avg Cost Rate (WAC)</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Total Stock Value</th>
                      <th className="py-2.5 px-3 font-semibold text-center">Stock Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {(!reportData.items || reportData.items.length === 0) ? (
                      <tr>
                        <td colSpan={8} className="text-center py-10 text-slate-400">
                          No active inventory commodities found.
                        </td>
                      </tr>
                    ) : (
                      reportData.items.map((item) => (
                        <tr key={item._id} className="hover:bg-slate-50/60">
                          <td className="py-2.5 px-3 font-medium text-slate-900">{item.name}</td>
                          <td className="py-2.5 px-3 font-mono text-slate-500">{item.code}</td>
                          <td className="py-2.5 px-3">{item.category}</td>
                          <td className="py-2.5 px-3 text-right font-bold text-slate-900">{item.currentStock} {item.unit}</td>
                          <td className="py-2.5 px-3 text-right text-slate-500">{item.minimumStockLevel}</td>
                          <td className="py-2.5 px-3 text-right font-mono">₹{item.averageCost?.toFixed(2)}</td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">₹{item.stockValue?.toFixed(2)}</td>
                          <td className="py-2.5 px-3 text-center">
                            <Badge variant={item.status === 'IN_STOCK' ? 'success' : item.status === 'LOW_STOCK' ? 'warning' : 'danger'}>
                              {item.status}
                            </Badge>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {/* TAB 6: PROFIT & LOSS STATEMENT */}
          {activeReport === 'profit-loss' && (
            <div className="max-w-2xl mx-auto">
              <Card
                title="Commercial Profit & Loss Statement"
                subtitle="Calculated on Moving Weighted Average Cost of Goods Sold"
              >
                <div className="space-y-4 text-xs">
                  <div className="flex items-center justify-between py-2 border-b border-slate-100">
                    <span className="font-semibold text-slate-700">Gross Sales Revenue:</span>
                    <span className="font-mono font-bold text-sm text-slate-900">
                      ₹{reportData.statement?.totalSalesRevenue?.toFixed(2)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between py-2 border-b border-slate-100 text-slate-500">
                    <span>Less: Cost of Goods Sold (COGS):</span>
                    <span className="font-mono text-red-600">
                      -₹{reportData.statement?.costOfGoodsSold?.toFixed(2)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between py-3 border-b-2 border-slate-200 bg-emerald-50/40 px-3 rounded-lg">
                    <span className="font-bold text-emerald-900 text-sm">Estimated Gross Profit:</span>
                    <span className="font-mono font-bold text-base text-emerald-700">
                      +₹{reportData.statement?.estimatedGrossProfit?.toFixed(2)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between py-2 text-slate-600">
                    <span>Gross Profit Margin %:</span>
                    <span className="font-mono font-bold text-blue-700">
                      {reportData.statement?.grossMarginPercent}%
                    </span>
                  </div>

                  <div className="pt-4 border-t border-slate-100 text-[11px] text-slate-400">
                    <p>Inward Purchase Capital Spent: ₹{reportData.statement?.purchaseExpenditure?.toFixed(2)} across {reportData.statement?.purchaseVouchersCount} vouchers.</p>
                    <p>Total Completed Sales Orders: {reportData.statement?.salesInvoicesCount} invoices.</p>
                  </div>
                </div>
              </Card>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default ReportsPage;
