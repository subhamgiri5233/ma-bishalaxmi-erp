import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Fish,
  CalendarDays,
  Wallet,
  Receipt,
  User,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  RefreshCw,
  ArrowRight,
  ShieldCheck,
  Calendar,
  Banknote,
  FileSpreadsheet
} from 'lucide-react';
import { fisheryService } from '../../services/fisheryService';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';

const FisheryEmployeePortalPage = () => {
  const { t, i18n } = useTranslation();
  const isBengali = i18n.language === 'bn';
  const location = useLocation();
  const navigate = useNavigate();

  // Derive active tab from route pathname
  const getTabFromPath = (pathname) => {
    if (pathname.includes('/fishery/my/attendance')) return 'ATTENDANCE';
    if (pathname.includes('/fishery/my/salary')) return 'SALARY';
    if (pathname.includes('/fishery/my/payments')) return 'PAYMENTS';
    if (pathname.includes('/fishery/my/profile')) return 'PROFILE';
    return 'DASHBOARD';
  };

  const activeTab = getTabFromPath(location.pathname);

  const tabToPath = {
    DASHBOARD: '/fishery/my/dashboard',
    ATTENDANCE: '/fishery/my/attendance',
    SALARY: '/fishery/my/salary',
    PAYMENTS: '/fishery/my/payments',
    PROFILE: '/fishery/my/profile'
  };

  const handleTabChange = (key) => {
    navigate(tabToPath[key] || '/fishery/my/dashboard');
  };

  const [loading, setLoading] = useState(true);
  const [tabLoading, setTabLoading] = useState(false);
  const [data, setData] = useState({
    profile: null,
    currentMonth: { presentDays: 0, halfDays: 0, absentDays: 0, leaveDays: 0, monthEarned: 0 },
    recentPayments: []
  });

  // Tab Data States
  const [myAttendance, setMyAttendance] = useState([]);
  const [attendanceMonth, setAttendanceMonth] = useState(new Date().getMonth() + 1);
  const [attendanceYear, setAttendanceYear] = useState(new Date().getFullYear());
  const [mySalary, setMySalary] = useState([]);
  const [myPayments, setMyPayments] = useState([]);

  // Fetch Dashboard Summary
  const fetchDashboard = async () => {
    try {
      setLoading(true);
      const res = await fisheryService.getMyDashboard();
      if (res.success && res.data) {
        setData(res.data);
      }
    } catch (err) {
      console.error('Failed to load employee portal data:', err);
    } finally {
      setLoading(false);
    }
  };

  // Fetch Tab Specific Details
  const fetchTabDetails = async (tab, m = attendanceMonth, y = attendanceYear) => {
    try {
      setTabLoading(true);
      if (tab === 'ATTENDANCE') {
        const params = {};
        if (m) params.month = m;
        if (y) params.year = y;
        const res = await fisheryService.getMyAttendance(params);
        if (res.success && res.data) {
          setMyAttendance(res.data.attendanceRecords || []);
        }
      } else if (tab === 'SALARY') {
        const res = await fisheryService.getMySalary();
        if (res.success && res.data) {
          setMySalary(res.data.payrollStatements || []);
        }
      } else if (tab === 'PAYMENTS') {
        const res = await fisheryService.getMyPayments();
        if (res.success && res.data) {
          setMyPayments(res.data.payments || []);
        }
      }
    } catch (err) {
      console.error(`Failed to load ${tab}:`, err);
    } finally {
      setTabLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  // Fetch tab details when activeTab or route changes
  useEffect(() => {
    if (activeTab !== 'DASHBOARD') {
      fetchTabDetails(activeTab);
    }
  }, [activeTab]);

  const { profile, currentMonth, recentPayments } = data;

  if (loading && !profile) {
    return (
      <div className="py-20 text-center text-slate-500">
        <RefreshCw className="w-9 h-9 animate-spin mx-auto mb-3 text-cyan-700" />
        <p className="text-sm font-medium">
          {isBengali ? 'আপনার তথ্য লোড করা হচ্ছে...' : 'Loading your employee portal...'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Employee Greeting Header */}
      <div className="bg-gradient-to-r from-cyan-800 to-cyan-950 rounded-2xl p-6 text-white shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-cyan-700/60 text-cyan-200 text-xs font-semibold mb-2">
            <Fish className="w-3.5 h-3.5" />
            <span>{isBengali ? 'মৎস্য খামার কর্মী পোর্টাল' : 'Fishery Employee Self-Service'}</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight">
            {isBengali ? `স্বাগতম, ${profile?.fullName || 'কর্মী'}` : `Welcome, ${profile?.fullName || 'Employee'}`}
          </h1>
          <p className="text-xs text-cyan-200/90 mt-1">
            {profile?.designation || 'Staff'} • {isBengali ? 'আইডি' : 'ID'}: <span className="font-mono font-bold text-white bg-cyan-900/80 px-1.5 py-0.5 rounded">{profile?.employeeCode}</span> • {isBengali ? 'মোবাইল' : 'Mobile'}: {profile?.mobileNumber}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="bg-white/10 backdrop-blur-xs p-3.5 rounded-xl border border-white/20 text-right min-w-[160px]">
            <div className="text-[11px] text-cyan-200 uppercase font-semibold">
              {isBengali ? 'বর্তমান বাকি বেতন (Due)' : 'Outstanding Due Balance'}
            </div>
            <div className="text-2xl font-black text-amber-300 mt-0.5">
              ₹{(profile?.outstandingBalance || 0).toLocaleString('en-IN')}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              fetchDashboard();
              if (activeTab !== 'DASHBOARD') fetchTabDetails(activeTab);
            }}
            title={isBengali ? 'রিফ্রেশ করুন' : 'Refresh Data'}
            className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${tabLoading || loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex border-b border-slate-200 gap-2 overflow-x-auto text-xs font-bold scrollbar-none">
        {[
          { key: 'DASHBOARD', label: isBengali ? 'আমার ড্যাশবোর্ড' : 'My Dashboard', icon: Fish },
          { key: 'ATTENDANCE', label: isBengali ? 'আমার উপস্থিতি' : 'My Attendance', icon: CalendarDays },
          { key: 'SALARY', label: isBengali ? 'আমার বেতন বিবরণী' : 'My Salary', icon: Wallet },
          { key: 'PAYMENTS', label: isBengali ? 'পেমেন্ট ইতিহাস' : 'Payment History', icon: Receipt },
          { key: 'PROFILE', label: isBengali ? 'আমার প্রোফাইল' : 'My Profile', icon: User }
        ].map((t) => {
          const Icon = t.icon;
          const isActive = activeTab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => handleTabChange(t.key)}
              className={`flex items-center gap-2 py-3 px-4 border-b-2 transition-all whitespace-nowrap ${
                isActive
                  ? 'border-cyan-700 text-cyan-900 bg-cyan-50/70 shadow-2xs font-bold'
                  : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50'
              }`}
            >
              <Icon className={`w-4 h-4 ${isActive ? 'text-cyan-700' : 'text-slate-400'}`} />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: DASHBOARD OVERVIEW */}
      {activeTab === 'DASHBOARD' && (
        <div className="space-y-6">
          {/* Current Month Attendance Summary */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {isBengali ? 'চলতি মাসের উপস্থিতি সারসংক্ষেপ' : 'Current Month Attendance Summary'}
              </h2>
              <button
                type="button"
                onClick={() => handleTabChange('ATTENDANCE')}
                className="text-xs font-semibold text-cyan-700 hover:text-cyan-900 inline-flex items-center gap-1"
              >
                <span>{isBengali ? 'পূর্ণ উপস্থিতি লগ দেখুন' : 'View Full Attendance'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <Card className="p-4 border-l-4 border-l-emerald-500">
                <div className="text-xs font-semibold text-slate-500 uppercase">
                  {isBengali ? 'উপস্থিত দিন' : 'Present Days'}
                </div>
                <div className="text-2xl font-black text-emerald-700 mt-1">{currentMonth.presentDays}</div>
                <div className="text-[11px] text-slate-400 mt-0.5">{isBengali ? 'চলতি মাসে' : 'This month'}</div>
              </Card>

              <Card className="p-4 border-l-4 border-l-amber-500">
                <div className="text-xs font-semibold text-slate-500 uppercase">
                  {isBengali ? 'অর্ধ দিবস' : 'Half Days'}
                </div>
                <div className="text-2xl font-black text-amber-700 mt-1">{currentMonth.halfDays}</div>
                <div className="text-[11px] text-slate-400 mt-0.5">{isBengali ? '০.৫ মজুরি' : '0.5 day wage each'}</div>
              </Card>

              <Card className="p-4 border-l-4 border-l-rose-500">
                <div className="text-xs font-semibold text-slate-500 uppercase">
                  {isBengali ? 'অনুপস্থিত' : 'Absent Days'}
                </div>
                <div className="text-2xl font-black text-rose-700 mt-1">{currentMonth.absentDays}</div>
                <div className="text-[11px] text-slate-400 mt-0.5">{isBengali ? 'অবৈতনিক' : 'Unpaid absence'}</div>
              </Card>

              <Card className="p-4 border-l-4 border-l-blue-500">
                <div className="text-xs font-semibold text-slate-500 uppercase">
                  {isBengali ? 'অনুমোদিত ছুটি' : 'Approved Leaves'}
                </div>
                <div className="text-2xl font-black text-blue-700 mt-1">{currentMonth.leaveDays}</div>
                <div className="text-[11px] text-slate-400 mt-0.5">{isBengali ? 'অনুমোদিত' : 'Authorized leave'}</div>
              </Card>
            </div>
          </div>

          {/* Cumulative Financial Summary */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {isBengali ? 'আর্থিক হিসাব ও পাওনা বিবরণী' : 'Earnings & Financial Ledger'}
              </h2>
              <button
                type="button"
                onClick={() => handleTabChange('SALARY')}
                className="text-xs font-semibold text-cyan-700 hover:text-cyan-900 inline-flex items-center gap-1"
              >
                <span>{isBengali ? 'বেতন বিবরণী দেখুন' : 'View Salary Statements'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Card className="p-4">
                <div className="text-xs font-semibold text-slate-500 uppercase">
                  {isBengali ? 'মোট অর্জিত মজুরি' : 'Total Earned Salary'}
                </div>
                <div className="text-2xl font-black text-slate-900 mt-1">
                  ₹{(profile?.totalEarnedSalary || 0).toLocaleString('en-IN')}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  {isBengali ? 'সকল উপস্থিতি রেকর্ড অনুযায়ী' : 'Across all approved records'}
                </div>
              </Card>

              <Card className="p-4">
                <div className="text-xs font-semibold text-slate-500 uppercase">
                  {isBengali ? 'মোট প্রাপ্ত পেমেন্ট' : 'Total Received Amount'}
                </div>
                <div className="text-2xl font-black text-emerald-700 mt-1">
                  ₹{(profile?.totalPaidAmount || 0).toLocaleString('en-IN')}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  {isBengali ? 'নগদ ও অনলাইন পেমেন্ট মিলিয়ে' : 'Total cash and online disbursements'}
                </div>
              </Card>

              <Card className="p-4">
                <div className="text-xs font-semibold text-slate-500 uppercase">
                  {isBengali ? 'সর্বশেষ পেমেন্ট তারিখ' : 'Latest Payment Date'}
                </div>
                <div className="text-lg font-bold text-slate-800 mt-2">
                  {profile?.lastPaymentDate ? new Date(profile.lastPaymentDate).toLocaleDateString() : (isBengali ? 'কোন পেমেন্ট নেই' : 'No payments yet')}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  {isBengali ? 'সর্বশেষ প্রাপ্ত অর্থ' : 'Most recent salary payout'}
                </div>
              </Card>
            </div>
          </div>

          {/* Recent Salary Payments */}
          <Card className="overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-800 text-sm">
                  {isBengali ? 'সাম্প্রতিক বেতন প্রাপ্তির তালিকা' : 'Recent Salary Disbursements'}
                </h3>
                <p className="text-xs text-slate-500">
                  {isBengali ? 'অফিস থেকে প্রদত্ত সর্বশেষ পেমেন্টসমূহ' : 'Latest salary payments issued by admin'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleTabChange('PAYMENTS')}
                className="text-xs font-semibold text-cyan-700 hover:text-cyan-900 inline-flex items-center gap-1"
              >
                <span>{isBengali ? 'সকল পেমেন্ট দেখুন' : 'View All Payments'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 text-slate-600 uppercase font-semibold">
                  <tr>
                    <th className="py-2.5 px-4">{isBengali ? 'রসিদ নং' : 'Receipt #'}</th>
                    <th className="py-2.5 px-4">{isBengali ? 'তারিখ' : 'Date'}</th>
                    <th className="py-2.5 px-4">{isBengali ? 'পরিমাণ' : 'Amount'}</th>
                    <th className="py-2.5 px-4">{isBengali ? 'পদ্ধতি' : 'Mode'}</th>
                    <th className="py-2.5 px-4">{isBengali ? 'ইউটিআর / রেফারেন্স' : 'UTR / Ref'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(!recentPayments || recentPayments.length === 0) ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-400">
                        {isBengali ? 'এখনও কোন পেমেন্ট রেকর্ড নেই।' : 'No payment records found yet.'}
                      </td>
                    </tr>
                  ) : (
                    recentPayments.map((p) => (
                      <tr key={p._id} className="hover:bg-slate-50/60">
                        <td className="py-2.5 px-4 font-mono font-medium text-slate-800">{p.receiptNumber}</td>
                        <td className="py-2.5 px-4 text-slate-600">{new Date(p.paymentDate).toLocaleDateString()}</td>
                        <td className="py-2.5 px-4 font-bold text-emerald-700">₹{(p.amount || 0).toLocaleString('en-IN')}</td>
                        <td className="py-2.5 px-4">
                          <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold ${
                            p.paymentMode === 'CASH'
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : 'bg-blue-50 text-blue-800 border border-blue-200'
                          }`}>
                            {p.paymentMode}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 font-mono text-slate-500">{p.utrNumber || '-'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* TAB 2: MY ATTENDANCE */}
      {activeTab === 'ATTENDANCE' && (
        <div className="space-y-4">
          <Card className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="font-bold text-slate-800 text-sm">
                {isBengali ? 'আমার দৈনিক উপস্থিতি রেকর্ড' : 'My Daily Attendance Log'}
              </h2>
              <p className="text-xs text-slate-500">
                {isBengali ? 'মালিক/এডমিন কর্তৃক সংরক্ষিত দৈনিক উপস্থিতির বিবরণ' : 'Verified attendance records registered by Fishery Admin'}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={attendanceMonth}
                onChange={(e) => {
                  const m = Number(e.target.value);
                  setAttendanceMonth(m);
                  fetchTabDetails('ATTENDANCE', m, attendanceYear);
                }}
                className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-medium bg-white text-slate-700"
              >
                {[
                  { value: 1, label: 'January' },
                  { value: 2, label: 'February' },
                  { value: 3, label: 'March' },
                  { value: 4, label: 'April' },
                  { value: 5, label: 'May' },
                  { value: 6, label: 'June' },
                  { value: 7, label: 'July' },
                  { value: 8, label: 'August' },
                  { value: 9, label: 'September' },
                  { value: 10, label: 'October' },
                  { value: 11, label: 'November' },
                  { value: 12, label: 'December' }
                ].map((m) => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </select>

              <select
                value={attendanceYear}
                onChange={(e) => {
                  const y = Number(e.target.value);
                  setAttendanceYear(y);
                  fetchTabDetails('ATTENDANCE', attendanceMonth, y);
                }}
                className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-medium bg-white text-slate-700"
              >
                {[2024, 2025, 2026, 2027].map((yr) => (
                  <option key={yr} value={yr}>{yr}</option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => fetchTabDetails('ATTENDANCE')}
                className="p-2 border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-600"
                title="Refresh Attendance"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${tabLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </Card>

          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              {tabLoading ? (
                <div className="py-12 text-center text-slate-500">
                  <RefreshCw className="w-7 h-7 animate-spin mx-auto mb-2 text-cyan-700" />
                  <p className="text-xs">{isBengali ? 'উপস্থিতি লোড করা হচ্ছে...' : 'Loading attendance...'}</p>
                </div>
              ) : (
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-50 text-slate-600 uppercase font-semibold">
                    <tr>
                      <th className="py-2.5 px-4">{isBengali ? 'তারিখ' : 'Date'}</th>
                      <th className="py-2.5 px-4">{isBengali ? 'স্ট্যাটাস' : 'Status'}</th>
                      <th className="py-2.5 px-4">{isBengali ? 'মজুরি গুণক' : 'Wage Multiplier'}</th>
                      <th className="py-2.5 px-4">{isBengali ? 'অর্জিত মজুরি' : 'Wage Earned'}</th>
                      <th className="py-2.5 px-4">{isBengali ? 'মন্তব্য' : 'Notes'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {myAttendance.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-10 text-center text-slate-400">
                          {isBengali ? 'এই মাসে কোন উপস্থিতি রেকর্ড পাওয়া যায়নি।' : 'No attendance records found for this period.'}
                        </td>
                      </tr>
                    ) : (
                      myAttendance.map((a) => (
                        <tr key={a._id} className="hover:bg-slate-50/60">
                          <td className="py-2.5 px-4 font-medium text-slate-800">
                            {new Date(a.attendanceDate).toLocaleDateString('en-IN', {
                              weekday: 'short',
                              year: 'numeric',
                              month: 'short',
                              day: 'numeric'
                            })}
                          </td>
                          <td className="py-2.5 px-4">
                            <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold ${
                              a.status === 'PRESENT'
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                : a.status === 'HALF_DAY'
                                ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                : a.status === 'LEAVE'
                                ? 'bg-blue-50 text-blue-800 border border-blue-200'
                                : 'bg-rose-50 text-rose-700 border border-rose-200'
                            }`}>
                              {a.status}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 font-mono">{a.wageMultiplier}x</td>
                          <td className="py-2.5 px-4 font-bold text-slate-900">₹{a.wageEarned}</td>
                          <td className="py-2.5 px-4 text-slate-500">{a.notes || '-'}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}
            </div>
          </Card>
        </div>
      )}

      {/* TAB 3: MY SALARY STATEMENTS */}
      {activeTab === 'SALARY' && (
        <div className="space-y-4">
          <Card className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="font-bold text-slate-800 text-sm">
                {isBengali ? 'আমার মাসিক পেরোল ও বেতন বিবরণী' : 'My Monthly Payroll Breakdown'}
              </h2>
              <p className="text-xs text-slate-500">
                {isBengali ? 'এডমিন দ্বারা অনুমোদিত মাসিক বেতন ভাউচারসমূহ' : 'Monthly salary vouchers finalized and approved by management'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => fetchTabDetails('SALARY')}
              className="p-2 border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-600 self-start sm:self-auto"
              title="Refresh Salary Statements"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${tabLoading ? 'animate-spin' : ''}`} />
            </button>
          </Card>

          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              {tabLoading ? (
                <div className="py-12 text-center text-slate-500">
                  <RefreshCw className="w-7 h-7 animate-spin mx-auto mb-2 text-cyan-700" />
                  <p className="text-xs">{isBengali ? 'বেতন বিবরণী লোড হচ্ছে...' : 'Loading salary statements...'}</p>
                </div>
              ) : (
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-50 text-slate-600 uppercase font-semibold">
                    <tr>
                      <th className="py-2.5 px-4">{isBengali ? 'সময়কাল' : 'Period'}</th>
                      <th className="py-2.5 px-4">{isBengali ? 'ভাউচার নং' : 'Voucher #'}</th>
                      <th className="py-2.5 px-4">{isBengali ? 'উপস্থিতি (P / HD / A)' : 'Days (P / HD / A)'}</th>
                      <th className="py-2.5 px-4">{isBengali ? 'মোট মজুরি' : 'Gross Earned'}</th>
                      <th className="py-2.5 px-4">{isBengali ? 'প্রদত্ত অর্থ' : 'Amount Paid'}</th>
                      <th className="py-2.5 px-4">{isBengali ? 'বকেয়া' : 'Due Balance'}</th>
                      <th className="py-2.5 px-4">{isBengali ? 'স্ট্যাটাস' : 'Status'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {mySalary.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-10 text-center text-slate-400">
                          {isBengali
                            ? 'এখনও কোন মাসিক ভাউচার প্রস্তুত করা হয়নি।'
                            : 'No finalized monthly salary statements yet.'}
                        </td>
                      </tr>
                    ) : (
                      mySalary.map((s) => (
                        <tr key={s._id} className="hover:bg-slate-50/60">
                          <td className="py-2.5 px-4 font-bold text-slate-900">
                            {new Date(s.year, s.month - 1, 1).toLocaleString('default', { month: 'short' })} {s.year}
                          </td>
                          <td className="py-2.5 px-4 font-mono text-slate-600">{s.payrollNumber}</td>
                          <td className="py-2.5 px-4 text-slate-600">
                            {s.presentDays}P / {s.halfDays}HD / {s.absentDays}A
                          </td>
                          <td className="py-2.5 px-4 font-bold text-slate-900">₹{(s.grossEarned || 0).toLocaleString('en-IN')}</td>
                          <td className="py-2.5 px-4 font-semibold text-emerald-700">₹{(s.amountPaid || 0).toLocaleString('en-IN')}</td>
                          <td className="py-2.5 px-4 font-bold text-rose-600">₹{(s.dueBalance || 0).toLocaleString('en-IN')}</td>
                          <td className="py-2.5 px-4">
                            <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold ${
                              s.paymentStatus === 'PAID'
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                : 'bg-rose-50 text-rose-700 border border-rose-200'
                            }`}>
                              {s.paymentStatus}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}
            </div>
          </Card>
        </div>
      )}

      {/* TAB 4: MY PAYMENT HISTORY */}
      {activeTab === 'PAYMENTS' && (
        <div className="space-y-4">
          <Card className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="font-bold text-slate-800 text-sm">
                {isBengali ? 'আমার বেতন প্রাপ্তির রসিদসমূহ' : 'My Salary Payment Receipts'}
              </h2>
              <p className="text-xs text-slate-500">
                {isBengali ? 'নগদ ও ব্যাংক ইউটিআর সহ সকল পেমেন্টের আনুষ্ঠানিক রেকর্ড' : 'Complete ledger of all cash and online salary disbursements'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => fetchTabDetails('PAYMENTS')}
              className="p-2 border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-600 self-start sm:self-auto"
              title="Refresh Payments"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${tabLoading ? 'animate-spin' : ''}`} />
            </button>
          </Card>

          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              {tabLoading ? (
                <div className="py-12 text-center text-slate-500">
                  <RefreshCw className="w-7 h-7 animate-spin mx-auto mb-2 text-cyan-700" />
                  <p className="text-xs">{isBengali ? 'পেমেন্ট রেকর্ড লোড হচ্ছে...' : 'Loading payments...'}</p>
                </div>
              ) : (
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-50 text-slate-600 uppercase font-semibold">
                    <tr>
                      <th className="py-2.5 px-4">{isBengali ? 'রসিদ নং' : 'Receipt #'}</th>
                      <th className="py-2.5 px-4">{isBengali ? 'পেমেন্ট তারিখ' : 'Payment Date'}</th>
                      <th className="py-2.5 px-4">{isBengali ? 'পরিমাণ' : 'Amount'}</th>
                      <th className="py-2.5 px-4">{isBengali ? 'পদ্ধতি' : 'Mode'}</th>
                      <th className="py-2.5 px-4">{isBengali ? 'ইউটিআর / ট্রানজেকশন' : 'UTR / Ref'}</th>
                      <th className="py-2.5 px-4">{isBengali ? 'মন্তব্য' : 'Notes'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {myPayments.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-10 text-center text-slate-400">
                          {isBengali ? 'কোন পেমেন্ট রসিদ পাওয়া যায়নি।' : 'No payment receipts found.'}
                        </td>
                      </tr>
                    ) : (
                      myPayments.map((p) => (
                        <tr key={p._id} className="hover:bg-slate-50/60">
                          <td className="py-2.5 px-4 font-mono font-medium text-slate-800">{p.receiptNumber}</td>
                          <td className="py-2.5 px-4 text-slate-600">{new Date(p.paymentDate).toLocaleDateString()}</td>
                          <td className="py-2.5 px-4 font-bold text-emerald-700 text-sm">₹{(p.amount || 0).toLocaleString('en-IN')}</td>
                          <td className="py-2.5 px-4">
                            <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold ${
                              p.paymentMode === 'CASH'
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                : 'bg-blue-50 text-blue-800 border border-blue-200'
                            }`}>
                              {p.paymentMode}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 font-mono text-slate-600">{p.utrNumber || '-'}</td>
                          <td className="py-2.5 px-4 text-slate-400">{p.notes || '-'}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}
            </div>
          </Card>
        </div>
      )}

      {/* TAB 5: MY PROFILE */}
      {activeTab === 'PROFILE' && (
        <Card className="p-6 max-w-xl mx-auto space-y-5">
          <div className="flex items-center gap-4 pb-4 border-b border-slate-100">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-cyan-700 to-cyan-900 text-white flex items-center justify-center font-bold text-xl shadow-xs">
              {profile?.fullName?.charAt(0) || 'E'}
            </div>
            <div>
              <h2 className="font-bold text-slate-900 text-lg leading-tight">{profile?.fullName}</h2>
              <p className="text-xs text-cyan-800 font-mono mt-0.5">
                {profile?.employeeCode} • {profile?.designation || 'Staff'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100">
              <span className="text-slate-400 block mb-0.5 uppercase tracking-wider text-[10px] font-semibold">
                {isBengali ? 'নিবন্ধিত মোবাইল' : 'Registered Mobile'}
              </span>
              <span className="font-semibold text-slate-800">{profile?.mobileNumber}</span>
            </div>

            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100">
              <span className="text-slate-400 block mb-0.5 uppercase tracking-wider text-[10px] font-semibold">
                {isBengali ? 'বেতন কাঠামো' : 'Salary Structure'}
              </span>
              <span className="font-semibold text-slate-800">
                {profile?.salaryType === 'DAILY_WAGE' ? (isBengali ? 'দৈনিক হাজিরা' : 'Daily Wage') : (isBengali ? 'মাসিক বেতন' : 'Monthly Fixed')}
              </span>
            </div>

            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100">
              <span className="text-slate-400 block mb-0.5 uppercase tracking-wider text-[10px] font-semibold">
                {isBengali ? 'মূল মজুরি হার' : 'Base Salary Rate'}
              </span>
              <span className="font-bold text-emerald-700">
                ₹{profile?.baseRate} {profile?.salaryType === 'DAILY_WAGE' ? (isBengali ? '/দিন' : '/day') : (isBengali ? '/মাস' : '/month')}
              </span>
            </div>

            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100">
              <span className="text-slate-400 block mb-0.5 uppercase tracking-wider text-[10px] font-semibold">
                {isBengali ? 'যোগদানের তারিখ' : 'Joining Date'}
              </span>
              <span className="font-semibold text-slate-800">
                {profile?.joiningDate ? new Date(profile.joiningDate).toLocaleDateString() : '-'}
              </span>
            </div>
          </div>

          {profile?.address && (
            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100 text-xs">
              <span className="text-slate-400 block mb-0.5 uppercase tracking-wider text-[10px] font-semibold">
                {isBengali ? 'স্থায়ী ঠিকানা' : 'Permanent Address'}
              </span>
              <span className="text-slate-700">{profile.address}</span>
            </div>
          )}

          <div className="p-3.5 bg-cyan-50/70 border border-cyan-100 rounded-xl text-xs text-cyan-900 flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-cyan-700 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold block">
                {isBengali ? 'কর্মীর গোপনীয়তা ও প্রবেশাধিকার সুরক্ষা' : 'Access Control & Security'}
              </span>
              <span className="text-[11px] text-cyan-800">
                {isBengali
                  ? 'আপনার অ্যাকাউন্টটি কেবলমাত্র আপনার ব্যক্তিগত হাজিরা, বেতন ও পেমেন্ট রসিদ দেখার জন্য সীমাবদ্ধ। ব্যবসার বিক্রয় বা পণ্য তথ্যে প্রবেশাধিকার নেই।'
                  : 'Your account is restricted strictly to your personal attendance, salary calculations and payment receipts.'}
              </span>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
};

export default FisheryEmployeePortalPage;
