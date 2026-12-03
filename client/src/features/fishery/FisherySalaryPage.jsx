import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Wallet,
  Calculator,
  Receipt,
  CheckCircle2,
  Lock,
  Plus,
  RefreshCw,
  AlertCircle,
  CreditCard,
  Banknote,
  Calendar,
  Trash2
} from 'lucide-react';
import { fisheryService } from '../../services/fisheryService';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Modal from '../../components/common/Modal';
import Badge from '../../components/common/Badge';

const FisherySalaryPage = () => {
  const { t, i18n } = useTranslation();

  const [activeTab, setActiveTab] = useState('PAYROLL'); // 'PAYROLL' or 'PAYMENTS'
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [year, setYear] = useState(new Date().getFullYear());
  const [payrollList, setPayrollList] = useState([]);
  const [paymentList, setPaymentList] = useState([]);
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [seedingLoading, setSeedingLoading] = useState(false);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState({ totalNetPayable: 0, totalAmountPaid: 0, totalDueBalance: 0 });

  // Payment Modal
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [paymentForm, setPaymentForm] = useState({
    employeeId: '',
    payrollId: '',
    amount: '',
    paymentMode: 'CASH',
    utrNumber: '',
    notes: '',
    paymentDate: new Date().toISOString().split('T')[0]
  });
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState('');

  // Conditional Delete Modals (Payroll & Payment)
  const [deletingPayroll, setDeletingPayroll] = useState(null);
  const [forceDeletePayroll, setForceDeletePayroll] = useState(false);
  const [deletePayrollError, setDeletePayrollError] = useState('');
  const [deletePayrollLoading, setDeletePayrollLoading] = useState(false);

  const [deletingPayment, setDeletingPayment] = useState(null);
  const [deletePaymentError, setDeletePaymentError] = useState('');
  const [deletePaymentLoading, setDeletePaymentLoading] = useState(false);

  const fetchEmployees = async () => {
    try {
      const res = await fisheryService.getEmployees({ status: 'ACTIVE' });
      if (res.success && res.data?.employees) {
        setEmployees(res.data.employees);
      }
    } catch (err) {
      console.error('Failed to load employees:', err);
    }
  };

  const fetchPayroll = async () => {
    try {
      setLoading(true);
      const res = await fisheryService.getPayroll({ month, year });
      if (res.success && res.data) {
        setPayrollList(res.data.payrollList || []);
        if (res.data.summary) {
          setSummary(res.data.summary);
        }
      }
    } catch (err) {
      console.error('Failed to load payroll list:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchPayments = async () => {
    try {
      setPaymentLoading(true);
      const res = await fisheryService.getPayments();
      if (res.success && res.data?.payments) {
        setPaymentList(res.data.payments);
      }
    } catch (err) {
      console.error('Failed to load payment history:', err);
    } finally {
      setPaymentLoading(false);
    }
  };

  const handleSeedRealData = async () => {
    try {
      setSeedingLoading(true);
      await fisheryService.seedRealData();
      await fetchPayroll();
      await fetchEmployees();
      await fetchPayments();
      alert(i18n.language === 'bn' ? 'রিয়েল পেরোল ও বেতন প্রদানের ডেটা সফলভাবে লোড হয়েছে।' : 'Real payroll statements and payment records loaded successfully.');
    } catch (err) {
      alert(err.message || 'Failed to seed real data');
    } finally {
      setSeedingLoading(false);
    }
  };

  useEffect(() => {
    fetchEmployees();
    fetchPayments();
  }, []);

  useEffect(() => {
    fetchPayroll();
  }, [month, year]);

  const handleGeneratePayroll = async () => {
    try {
      setLoading(true);
      const res = await fisheryService.calculatePayroll({ month, year });
      if (res.success) {
        fetchPayroll();
      }
    } catch (err) {
      alert(err.message || 'Failed to calculate payroll');
    } finally {
      setLoading(false);
    }
  };

  const handleFinalizePayroll = async (id) => {
    if (!window.confirm('Are you sure you want to finalize and lock this payroll statement? Attendance changes will no longer alter this historical record.')) {
      return;
    }

    try {
      await fisheryService.finalizePayroll(id);
      fetchPayroll();
    } catch (err) {
      alert(err.message || 'Failed to finalize payroll statement');
    }
  };

  const handleOpenPaymentModal = (payrollItem = null) => {
    setPaymentForm({
      employeeId: payrollItem ? payrollItem.employeeId : (employees[0]?._id || ''),
      payrollId: payrollItem ? payrollItem._id : '',
      amount: payrollItem ? (payrollItem.dueBalance > 0 ? payrollItem.dueBalance : '') : '',
      paymentMode: 'CASH',
      utrNumber: '',
      notes: payrollItem ? `Salary disbursement for ${new Date(2026, month - 1, 1).toLocaleString('default', { month: 'short' })} ${year}` : '',
      paymentDate: new Date().toISOString().split('T')[0]
    });
    setFormError('');
    setIsPaymentModalOpen(true);
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!paymentForm.employeeId) {
      setFormError('Please select an employee');
      return;
    }

    if (!paymentForm.amount || Number(paymentForm.amount) <= 0) {
      setFormError('Please enter a valid payment amount');
      return;
    }

    if (paymentForm.paymentMode === 'ONLINE' && !paymentForm.utrNumber.trim()) {
      setFormError('UTR / Transaction reference number is required for online payments');
      return;
    }

    try {
      setFormLoading(true);
      await fisheryService.recordPayment({
        ...paymentForm,
        amount: Number(paymentForm.amount)
      });

      setIsPaymentModalOpen(false);
      fetchPayroll();
      fetchEmployees();
      fetchPayments();
    } catch (err) {
      setFormError(err.message || 'Failed to record payment');
    } finally {
      setFormLoading(false);
    }
  };

  const activePayEmployee = employees.find((e) => e._id === paymentForm.employeeId);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Wallet className="w-6 h-6 text-cyan-700" />
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              {i18n.language === 'bn' ? 'বেতন ও পেরোল হিসাব' : 'Fishery Salary & Payroll Management'}
            </h1>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            {i18n.language === 'bn'
              ? 'উপস্থিতি অনুযায়ী স্বয়ংক্রিয় মজুরি গণনা, ঐতিহাসিক পেরোল বিবৃতি ও বেতন প্রদান'
              : 'Attendance-based wage calculation, historical payroll locks, and salary payment records'}
          </p>
        </div>

        <div className="flex items-center flex-wrap gap-2">
          <Button
            variant="outline"
            icon={RefreshCw}
            onClick={handleSeedRealData}
            loading={seedingLoading}
            className="text-cyan-800 border-cyan-300 hover:bg-cyan-50"
            title="Load realistic payroll and disbursement records"
          >
            {i18n.language === 'bn' ? 'রিয়েল ডেটা লোড' : 'Load Real Data'}
          </Button>

          <Button
            variant="outline"
            icon={Calculator}
            onClick={handleGeneratePayroll}
            loading={loading}
          >
            {i18n.language === 'bn' ? 'হিসাব রিফ্রেশ / ক্যালকুলেট' : 'Calculate / Refresh'}
          </Button>

          <Button
            variant="primary"
            icon={Receipt}
            onClick={() => handleOpenPaymentModal(null)}
            className="!bg-cyan-700 hover:!bg-cyan-800 border-none"
          >
            {i18n.language === 'bn' ? 'বেতন প্রদান করুন (Pay)' : 'Record Payment'}
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-4 border-l-4 border-l-cyan-600">
          <div className="text-xs font-semibold text-slate-500 uppercase">
            {i18n.language === 'bn' ? 'মোট প্রদেয় বেতন (Net Payable)' : 'Total Net Payable'}
          </div>
          <div className="text-2xl font-black text-slate-900 mt-1">
            ₹{summary.totalNetPayable.toLocaleString('en-IN')}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">For {new Date(2026, month - 1, 1).toLocaleString('default', { month: 'long' })} {year}</div>
        </Card>

        <Card className="p-4 border-l-4 border-l-emerald-500">
          <div className="text-xs font-semibold text-slate-500 uppercase">
            {i18n.language === 'bn' ? 'মোট পরিশোধিত বেতন' : 'Total Disbursed'}
          </div>
          <div className="text-2xl font-black text-emerald-700 mt-1">
            ₹{summary.totalAmountPaid.toLocaleString('en-IN')}
          </div>
          <div className="text-[11px] text-emerald-600 font-medium mt-0.5">Paid to employees</div>
        </Card>

        <Card className="p-4 border-l-4 border-l-rose-500">
          <div className="text-xs font-semibold text-slate-500 uppercase">
            {i18n.language === 'bn' ? 'মোট বকেয়া বেতন (Dues)' : 'Total Remaining Dues'}
          </div>
          <div className="text-2xl font-black text-rose-700 mt-1">
            ₹{summary.totalDueBalance.toLocaleString('en-IN')}
          </div>
          <div className="text-[11px] text-rose-600 font-medium mt-0.5">Pending disbursement</div>
        </Card>
      </div>

      {/* View Tabs */}
      <div className="flex border-b border-slate-200 overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab('PAYROLL')}
          className={`flex items-center gap-2 py-2.5 px-4 text-xs font-semibold border-b-2 whitespace-nowrap transition-all ${
            activeTab === 'PAYROLL'
              ? 'border-cyan-700 text-cyan-800 bg-cyan-50/50 rounded-t-lg'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Calculator className="w-4 h-4" />
          <span>{i18n.language === 'bn' ? 'মাসিক পেরোল বিবৃতি' : 'Monthly Payroll Statements'}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('PAYMENTS')}
          className={`flex items-center gap-2 py-2.5 px-4 text-xs font-semibold border-b-2 whitespace-nowrap transition-all ${
            activeTab === 'PAYMENTS'
              ? 'border-cyan-700 text-cyan-800 bg-cyan-50/50 rounded-t-lg'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Receipt className="w-4 h-4" />
          <span>{i18n.language === 'bn' ? 'বেতন প্রদানের ইতিহাস ও রসিদ' : 'Disbursement & Receipt History'}</span>
          {paymentList.length > 0 && (
            <span className="text-[10px] font-bold px-1.5 py-0.2 bg-cyan-100 text-cyan-800 rounded-full">
              {paymentList.length}
            </span>
          )}
        </button>
      </div>

      {/* TAB 1: PAYROLL STATEMENTS */}
      {activeTab === 'PAYROLL' && (
        <>
          {/* Month Filter Selector */}
          <Card className="p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <label className="text-xs font-bold text-slate-700 uppercase">
                {i18n.language === 'bn' ? 'পেরোল মাস নির্বাচন:' : 'Select Payroll Period:'}
              </label>
              <select
                value={month}
                onChange={(e) => setMonth(Number(e.target.value))}
                className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-cyan-500 font-bold"
              >
                {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                  <option key={m} value={m}>
                    {new Date(2026, m - 1, 1).toLocaleString('default', { month: 'long' })}
                  </option>
                ))}
              </select>
              <select
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-cyan-500 font-bold"
              >
                {[2025, 2026, 2027].map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-600 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200">
              <Calendar className="w-3.5 h-3.5 text-cyan-700" />
              <span className="font-semibold">
                {i18n.language === 'bn' ? 'সময়সীমা:' : 'Date Span:'}
              </span>
              <span className="font-mono font-bold text-slate-900">
                01 {new Date(2026, month - 1, 1).toLocaleString('default', { month: 'short' })} {year} — {new Date(year, month, 0).getDate()} {new Date(2026, month - 1, 1).toLocaleString('default', { month: 'short' })} {year}
              </span>
            </div>
          </Card>

          {/* Payroll List & Table */}
          <Card className="overflow-hidden">
            {/* Mobile Card View */}
            <div className="lg:hidden divide-y divide-slate-100">
              {loading ? (
                <div className="py-8 text-center text-slate-400 text-xs">
                  <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-cyan-600" />
                  Loading payroll statements...
                </div>
              ) : payrollList.length === 0 ? (
                <div className="py-8 text-center text-slate-400 text-xs">
                  No payroll statements generated for this month yet.
                </div>
              ) : (
                payrollList.map((p) => {
                  const periodSpan = `${new Date(p.year, p.month - 1, 1).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })} — ${new Date(p.year, p.month, 0).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}`;
                  return (
                    <div key={p._id} className="p-3.5 space-y-2.5 bg-white text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-mono font-bold text-cyan-800">{p.payrollNumber}</div>
                          <div className="font-bold text-slate-900 text-sm">{p.employeeName}</div>
                          <div className="text-[11px] text-slate-500">{p.employeeCode} • {periodSpan}</div>
                        </div>
                        <div className="text-right shrink-0">
                          <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold ${
                            p.paymentStatus === 'PAID'
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : p.paymentStatus === 'PARTIALLY_PAID'
                              ? 'bg-amber-50 text-amber-800 border border-amber-200'
                              : 'bg-rose-50 text-rose-700 border border-rose-200'
                          }`}>
                            {p.paymentStatus}
                          </span>
                          <div className="text-[10px] text-slate-500 mt-1">
                            P: {p.presentDays} • HD: {p.halfDays} • A: {p.absentDays}
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2 bg-slate-50 p-2 rounded-lg text-center">
                        <div>
                          <span className="text-[10px] text-slate-500 block">Earned</span>
                          <strong className="font-mono text-slate-900">₹{p.grossEarned?.toLocaleString('en-IN')}</strong>
                        </div>
                        <div>
                          <span className="text-[10px] text-emerald-700 block">Paid</span>
                          <strong className="font-mono text-emerald-800">₹{p.amountPaid?.toLocaleString('en-IN')}</strong>
                        </div>
                        <div>
                          <span className="text-[10px] text-rose-700 block">Due</span>
                          <strong className="font-mono text-rose-700">₹{p.dueBalance?.toLocaleString('en-IN')}</strong>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 pt-0.5">
                        <Button size="xs" variant="outline" onClick={() => handleOpenPaymentModal(p)}>
                          Pay
                        </Button>
                        {!p.isFinalized ? (
                          <button
                            type="button"
                            onClick={() => handleFinalizePayroll(p._id)}
                            className="px-2.5 py-1 rounded-lg border border-slate-200 text-slate-700 text-[11px] font-semibold inline-flex items-center gap-1"
                          >
                            <Lock className="w-3 h-3" /> Finalize
                          </button>
                        ) : (
                          <span className="px-2 py-1 rounded bg-slate-100 text-slate-500 text-[10px] font-semibold">
                            Locked
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setDeletingPayroll(p);
                            setForceDeletePayroll(false);
                            setDeletePayrollError('');
                          }}
                          className="ml-auto px-2.5 py-1 rounded-lg text-[11px] font-bold text-rose-700 bg-rose-50 border border-rose-200 inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Delete
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase font-semibold">
                  <tr>
                    <th className="py-3 px-4">Voucher #</th>
                    <th className="py-3 px-4">Employee</th>
                    <th className="py-3 px-4">Salary Period (Date)</th>
                    <th className="py-3 px-4">Attendance</th>
                    <th className="py-3 px-4">Base Rate</th>
                    <th className="py-3 px-4">Gross Earned</th>
                    <th className="py-3 px-4">Paid</th>
                    <th className="py-3 px-4 text-rose-700">
                      {i18n.language === 'bn' ? 'বাকি টাকা (Due)' : 'Remaining Due'}
                    </th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr>
                      <td colSpan={10} className="py-8 text-center text-slate-400">
                        <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-cyan-600" />
                        Loading payroll statements...
                      </td>
                    </tr>
                  ) : payrollList.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-8 text-center text-slate-400">
                        <p className="mb-2">No payroll statements generated yet for this period.</p>
                        <div className="flex items-center justify-center gap-2">
                          <Button
                            size="sm"
                            variant="primary"
                            icon={Calculator}
                            onClick={handleGeneratePayroll}
                            className="!bg-cyan-700"
                          >
                            {i18n.language === 'bn' ? 'পেরোল হিসাব করুন' : 'Calculate Payroll'}
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            icon={RefreshCw}
                            onClick={handleSeedRealData}
                            loading={seedingLoading}
                            className="text-cyan-700 border-cyan-300"
                          >
                            {i18n.language === 'bn' ? 'রিয়েল ডেটা লোড করুন' : 'Load Real Payroll Data'}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    payrollList.map((p) => {
                      const daysInM = new Date(year, month, 0).getDate();
                      const periodStr = `01 ${new Date(2026, month - 1, 1).toLocaleString('default', { month: 'short' })} – ${daysInM} ${new Date(2026, month - 1, 1).toLocaleString('default', { month: 'short' })}`;

                      return (
                        <tr key={p._id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4 font-mono font-medium text-slate-700">
                            {p.payrollNumber}
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-bold text-slate-900">{p.employeeName}</div>
                            <div className="text-[10px] text-cyan-700 font-mono">{p.employeeCode}</div>
                          </td>
                          <td className="py-3 px-4 text-slate-700">
                            <div className="flex items-center gap-1.5">
                              <Calendar className="w-3.5 h-3.5 text-cyan-600" />
                              <span className="font-medium font-mono text-[11px]">{periodStr} {year}</span>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-[11px] text-slate-600">
                            <span className="text-emerald-700 font-bold">{p.presentDays}P</span> /{' '}
                            <span className="text-amber-700 font-semibold">{p.halfDays}HD</span> /{' '}
                            <span className="text-rose-600 font-semibold">{p.absentDays}A</span>
                          </td>
                          <td className="py-3 px-4 text-slate-700 font-medium">
                            ₹{p.baseRate} <span className="text-[10px] text-slate-400">{p.salaryType === 'DAILY_WAGE' ? '/d' : '/m'}</span>
                          </td>
                          <td className="py-3 px-4 font-bold text-slate-900">
                            ₹{p.grossEarned?.toLocaleString('en-IN')}
                          </td>
                          <td className="py-3 px-4 font-semibold text-emerald-700">
                            ₹{p.amountPaid?.toLocaleString('en-IN')}
                          </td>
                          <td className="py-3 px-4 font-bold text-rose-600">
                            ₹{p.dueBalance?.toLocaleString('en-IN')}
                          </td>
                          <td className="py-3 px-4">
                            <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold ${
                              p.paymentStatus === 'PAID'
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                : p.paymentStatus === 'PARTIALLY_PAID'
                                ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                : 'bg-rose-50 text-rose-700 border border-rose-200'
                            }`}>
                              {p.paymentStatus}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <Button
                                size="xs"
                                variant="outline"
                                onClick={() => handleOpenPaymentModal(p)}
                              >
                                Pay
                              </Button>
                              {!p.isFinalized ? (
                                <button
                                  type="button"
                                  onClick={() => handleFinalizePayroll(p._id)}
                                  className="p-1 rounded text-slate-400 hover:text-slate-700"
                                  title="Lock Historical Payroll"
                                >
                                  <Lock className="w-3.5 h-3.5" />
                                </button>
                              ) : (
                                <span className="text-slate-400 text-[10px] font-semibold" title="Locked">
                                  Locked
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setDeletingPayroll(p);
                                  setForceDeletePayroll(false);
                                  setDeletePayrollError('');
                                }}
                                className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                                title="Delete Payroll Slip"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}

      {/* TAB 2: DISBURSEMENT & PAYMENT HISTORY */}
      {activeTab === 'PAYMENTS' && (
        <Card className="overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Receipt className="w-4 h-4 text-cyan-700" />
              <h3 className="font-bold text-slate-800 text-xs">
                {i18n.language === 'bn' ? 'বেতন প্রদানের ঐতিহাসিক বিবরণ ও রসিদ তালিকা' : 'Salary Disbursement Transaction Ledger'}
              </h3>
            </div>
            <Button
              size="xs"
              variant="outline"
              icon={RefreshCw}
              onClick={fetchPayments}
              loading={paymentLoading}
            >
              Refresh
            </Button>
          </div>

          {/* Mobile Card View (Payments) */}
          <div className="lg:hidden divide-y divide-slate-100">
            {paymentLoading ? (
              <div className="py-8 text-center text-slate-400 text-xs">Loading disbursement records...</div>
            ) : paymentList.length === 0 ? (
              <div className="py-8 text-center text-slate-400 text-xs">No payment disbursements recorded yet.</div>
            ) : (
              paymentList.map((pay) => {
                const pDate = new Date(pay.paymentDate);
                return (
                  <div key={pay._id} className="p-3.5 space-y-2 bg-white text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-mono font-bold text-cyan-800">{pay.receiptNumber}</div>
                        <div className="font-bold text-slate-900 text-sm">{pay.employeeName}</div>
                        <div className="text-[11px] text-slate-500">
                          {pDate.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })} • {pay.paymentMode}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-black text-emerald-700 text-sm font-mono">
                          ₹{pay.amount?.toLocaleString('en-IN')}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setDeletingPayment(pay);
                            setDeletePaymentError('');
                          }}
                          className="mt-1 px-2 py-1 rounded text-[11px] font-bold text-rose-700 bg-rose-50 border border-rose-200 inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3 h-3" /> Delete
                        </button>
                      </div>
                    </div>
                    {(pay.utrNumber || pay.notes) && (
                      <div className="text-[11px] text-slate-500 bg-slate-50 px-2.5 py-1.5 rounded-lg">
                        {pay.utrNumber ? `Ref: ${pay.utrNumber}` : ''} {pay.notes || ''}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <div className="hidden lg:block overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase font-semibold">
                <tr>
                  <th className="py-3 px-4">Receipt #</th>
                  <th className="py-3 px-4">Payment Date & Time</th>
                  <th className="py-3 px-4">Employee</th>
                  <th className="py-3 px-4">Amount Paid</th>
                  <th className="py-3 px-4">Payment Mode</th>
                  <th className="py-3 px-4">Reference / UTR</th>
                  <th className="py-3 px-4">Notes / Purpose</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paymentLoading ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-400">
                      <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-cyan-600" />
                      Loading disbursement records...
                    </td>
                  </tr>
                ) : paymentList.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-400">
                      <p className="mb-2">No payment disbursements recorded yet.</p>
                      <Button
                        size="sm"
                        variant="outline"
                        icon={RefreshCw}
                        onClick={handleSeedRealData}
                        loading={seedingLoading}
                        className="text-cyan-700 border-cyan-300"
                      >
                        {i18n.language === 'bn' ? 'রিয়েল ডেটা লোড করুন' : 'Load Real Payment Records'}
                      </Button>
                    </td>
                  </tr>
                ) : (
                  paymentList.map((pay) => {
                    const pDate = new Date(pay.paymentDate);
                    const isSun = pDate.getDay() === 0;

                    return (
                      <tr key={pay._id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-mono font-bold text-cyan-800">
                          {pay.receiptNumber}
                        </td>
                        <td className="py-3 px-4 text-slate-700">
                          <div className="flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-emerald-600" />
                            <span className="font-bold text-slate-900">
                              {pDate.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                            </span>
                            <span className="text-[11px] text-slate-500 font-mono">
                              {pDate.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                            </span>
                            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                              isSun ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600'
                            }`}>
                              {pDate.toLocaleDateString('en-US', { weekday: 'short' })}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900">{pay.employeeName}</div>
                          <div className="text-[10px] text-cyan-700 font-mono">{pay.employeeCode}</div>
                        </td>
                        <td className="py-3 px-4 font-black text-emerald-700 text-sm">
                          ₹{pay.amount?.toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold ${
                            pay.paymentMode === 'CASH'
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : 'bg-blue-50 text-blue-800 border border-blue-200'
                          }`}>
                            {pay.paymentMode === 'CASH' ? <Banknote className="w-3 h-3" /> : <CreditCard className="w-3 h-3" />}
                            {pay.paymentMode}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono text-[11px] text-slate-600">
                          {pay.utrNumber || '-'}
                        </td>
                        <td className="py-3 px-4 text-slate-500 max-w-[200px] truncate">
                          {pay.notes || '-'}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setDeletingPayment(pay);
                              setDeletePaymentError('');
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                            title="Delete Payment Receipt"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* RECORD PAYMENT MODAL */}
      <Modal
        isOpen={isPaymentModalOpen}
        onClose={() => setIsPaymentModalOpen(false)}
        title={i18n.language === 'bn' ? 'বেতন প্রদান ভাউচার' : 'Record Salary Payment'}
      >
        <form onSubmit={handleRecordPayment} className="space-y-4">
          {formError && (
            <div className="p-3 text-xs bg-rose-50 border border-rose-200 text-rose-700 rounded-lg flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {i18n.language === 'bn' ? 'কর্মী নির্বাচন করুন *' : 'Select Employee *'}
            </label>
            <select
              value={paymentForm.employeeId}
              onChange={(e) => setPaymentForm({ ...paymentForm, employeeId: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-cyan-500 font-medium"
              required
            >
              {employees.map((e) => (
                <option key={e._id} value={e._id}>
                  {e.fullName} ({e.employeeCode}) — Due: ₹{e.outstandingBalance || 0}
                </option>
              ))}
            </select>
            {activePayEmployee && (
              <div className="mt-1 text-xs text-rose-600 font-semibold">
                Current Outstanding Balance: ₹{activePayEmployee.outstandingBalance || 0}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              type="number"
              min="1"
              step="any"
              label={i18n.language === 'bn' ? 'প্রদানের পরিমাণ (₹) *' : 'Payment Amount (₹) *'}
              placeholder="e.g. 5000"
              value={paymentForm.amount}
              onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })}
              required
            />
            <Input
              type="date"
              label={i18n.language === 'bn' ? 'প্রদানের তারিখ *' : 'Payment Date *'}
              value={paymentForm.paymentDate}
              onChange={(e) => setPaymentForm({ ...paymentForm, paymentDate: e.target.value })}
              required
            />
          </div>

          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5">
            <label className="block text-xs font-bold text-slate-700 uppercase">
              {i18n.language === 'bn' ? 'পেমেন্ট মাধ্যম *' : 'Payment Mode *'}
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPaymentForm({ ...paymentForm, paymentMode: 'CASH' })}
                className={`flex-1 py-1.5 px-3 rounded-lg border text-xs font-bold flex items-center justify-center gap-1.5 ${
                  paymentForm.paymentMode === 'CASH'
                    ? 'bg-white border-cyan-600 text-cyan-800 shadow-2xs'
                    : 'bg-slate-100 border-slate-200 text-slate-600'
                }`}
              >
                <Banknote className="w-4 h-4" />
                <span>Cash Payment</span>
              </button>
              <button
                type="button"
                onClick={() => setPaymentForm({ ...paymentForm, paymentMode: 'ONLINE' })}
                className={`flex-1 py-1.5 px-3 rounded-lg border text-xs font-bold flex items-center justify-center gap-1.5 ${
                  paymentForm.paymentMode === 'ONLINE'
                    ? 'bg-white border-cyan-600 text-cyan-800 shadow-2xs'
                    : 'bg-slate-100 border-slate-200 text-slate-600'
                }`}
              >
                <CreditCard className="w-4 h-4" />
                <span>Online (UPI / NEFT)</span>
              </button>
            </div>

            {paymentForm.paymentMode === 'ONLINE' && (
              <Input
                label={i18n.language === 'bn' ? 'সম্পূর্ণ UTR / লেনদেন নম্বর *' : 'Full UTR / Reference Number *'}
                placeholder="e.g. UTR-SBI-88221199"
                value={paymentForm.utrNumber}
                onChange={(e) => setPaymentForm({ ...paymentForm, utrNumber: e.target.value })}
                required
              />
            )}
          </div>

          <Input
            label={i18n.language === 'bn' ? 'মন্তব্য / নোট (ঐচ্ছিক)' : 'Notes / Remarks (Optional)'}
            placeholder="e.g. Advance adjustment or bonus included"
            value={paymentForm.notes}
            onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })}
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setIsPaymentModalOpen(false)}>
              {i18n.language === 'bn' ? 'বাতিল' : 'Cancel'}
            </Button>
            <Button type="submit" variant="primary" loading={formLoading} className="!bg-cyan-700 hover:!bg-cyan-800 border-none">
              {i18n.language === 'bn' ? 'পেমেন্ট নিশ্চিত করুন' : 'Confirm & Disburse Payment'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Conditional Delete Payroll Modal */}
      {deletingPayroll && (() => {
        const isProtected = deletingPayroll.isFinalized || (deletingPayroll.amountPaid || 0) > 0;
        return (
          <Modal
            isOpen={Boolean(deletingPayroll)}
            onClose={() => !deletePayrollLoading && setDeletingPayroll(null)}
            title={i18n.language === 'bn' ? 'পেরোল স্লিপ ডিলিট করুন' : 'Delete Payroll Statement'}
          >
            <div className="space-y-4 text-xs">
              {deletePayrollError && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{deletePayrollError}</span>
                </div>
              )}

              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-500">Payroll No:</span>
                  <strong className="font-mono text-cyan-800">{deletingPayroll.payrollNumber}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Employee:</span>
                  <strong className="text-slate-900">{deletingPayroll.employeeName}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Net Payable / Paid:</span>
                  <strong className="font-mono">
                    ₹{Number(deletingPayroll.netPayable || 0).toLocaleString('en-IN')} / ₹{Number(deletingPayroll.amountPaid || 0).toLocaleString('en-IN')}
                  </strong>
                </div>
              </div>

              {isProtected ? (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 space-y-2">
                  <div className="font-bold">
                    Condition Alert: This payroll slip is {deletingPayroll.isFinalized ? 'finalized (locked)' : 'open'} with ₹{Number(deletingPayroll.amountPaid || 0).toLocaleString('en-IN')} recorded paid.
                  </div>
                  <label className="flex items-center gap-2 font-bold text-rose-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={forceDeletePayroll}
                      onChange={(e) => setForceDeletePayroll(e.target.checked)}
                      className="w-4 h-4 rounded text-rose-600"
                    />
                    <span>Force delete payroll slip anyway (payment receipts stay in ledger)</span>
                  </label>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900">
                  Condition OK: Draft payroll has ₹0 paid and is unlocked. Safe to delete.
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setDeletingPayroll(null)}
                  disabled={deletePayrollLoading}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="danger"
                  loading={deletePayrollLoading}
                  disabled={isProtected && !forceDeletePayroll}
                  onClick={async () => {
                    try {
                      setDeletePayrollLoading(true);
                      setDeletePayrollError('');
                      await fisheryService.deletePayroll(deletingPayroll._id, forceDeletePayroll);
                      setDeletingPayroll(null);
                      setForceDeletePayroll(false);
                      fetchPayroll();
                    } catch (err) {
                      setDeletePayrollError(err.message || err.response?.data?.message || 'Failed to delete payroll slip.');
                    } finally {
                      setDeletePayrollLoading(false);
                    }
                  }}
                >
                  Delete Payroll
                </Button>
              </div>
            </div>
          </Modal>
        );
      })()}

      {/* Delete Salary Payment Modal */}
      {deletingPayment && (
        <Modal
          isOpen={Boolean(deletingPayment)}
          onClose={() => !deletePaymentLoading && setDeletingPayment(null)}
          title={i18n.language === 'bn' ? 'বেতন রসিদ ডিলিট করুন' : 'Delete Salary Payment Receipt'}
        >
          <div className="space-y-4 text-xs">
            {deletePaymentError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{deletePaymentError}</span>
              </div>
            )}

            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-500">Receipt No:</span>
                <strong className="font-mono text-cyan-800">{deletingPayment.receiptNumber}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Employee:</span>
                <strong className="text-slate-900">{deletingPayment.employeeName}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Amount Paid:</span>
                <strong className="font-mono text-emerald-700">₹{Number(deletingPayment.amount || 0).toLocaleString('en-IN')}</strong>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-950">
              Deleting this disbursement deducts ₹{Number(deletingPayment.amount || 0).toLocaleString('en-IN')} from the employee&apos;s paid total and updates any linked payroll slip.
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDeletingPayment(null)}
                disabled={deletePaymentLoading}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="danger"
                loading={deletePaymentLoading}
                onClick={async () => {
                  try {
                    setDeletePaymentLoading(true);
                    setDeletePaymentError('');
                    await fisheryService.deletePayment(deletingPayment._id);
                    setDeletingPayment(null);
                    fetchPayments();
                    fetchPayroll();
                    fetchEmployees();
                  } catch (err) {
                    setDeletePaymentError(err.message || err.response?.data?.message || 'Failed to delete payment.');
                  } finally {
                    setDeletePaymentLoading(false);
                  }
                }}
              >
                Delete Payment
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default FisherySalaryPage;

