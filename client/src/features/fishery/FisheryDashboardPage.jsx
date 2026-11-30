import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import {
  Fish,
  Users,
  UserCheck,
  UserX,
  Clock,
  Wallet,
  TrendingUp,
  Receipt,
  CalendarDays,
  Plus,
  RefreshCw,
  ArrowRight
} from 'lucide-react';
import { fisheryService } from '../../services/fisheryService';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Badge from '../../components/common/Badge';

const FisheryDashboardPage = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState({
    summary: {
      totalEmployees: 0,
      presentToday: 0,
      absentToday: 0,
      leaveToday: 0,
      halfDayToday: 0,
      currentMonthSpend: 0,
      totalEarned: 0,
      totalPaid: 0,
      totalOutstanding: 0
    },
    recentPayments: []
  });

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const res = await fisheryService.getDashboardSummary();
      if (res.success && res.data) {
        setData(res.data);
      }
    } catch (err) {
      console.error('Failed to load fishery dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const { summary, recentPayments } = data;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Fish className="w-6 h-6 text-cyan-600" />
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              {i18n.language === 'bn' ? 'মৎস্য খামার ড্যাশবোর্ড' : 'Fishery Management Dashboard'}
            </h1>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            {i18n.language === 'bn'
              ? 'খামার কর্মীবৃন্দ, আজকের উপস্থিতি, পেরোল ও বকেয়া বেতনের সামগ্রিক চিত্র'
              : 'Workforce attendance, daily wage tracking, monthly payroll expenditure, and outstanding dues'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            icon={RefreshCw}
            onClick={fetchDashboardData}
            loading={loading}
          >
            {i18n.language === 'bn' ? 'রিফ্রেশ' : 'Refresh'}
          </Button>
          <Button
            variant="primary"
            icon={CalendarDays}
            onClick={() => navigate('/fishery/attendance')}
            className="!bg-cyan-700 hover:!bg-cyan-800 border-none"
          >
            {i18n.language === 'bn' ? 'উপস্থিতি খাতা' : 'Attendance Sheet'}
          </Button>
        </div>
      </div>

      {/* Primary Workforce KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Staff */}
        <Card className="p-4 border-l-4 border-l-cyan-600">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              {i18n.language === 'bn' ? 'মোট সক্রিয় কর্মী' : 'Active Employees'}
            </span>
            <Users className="w-4 h-4 text-cyan-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 mt-1">
            {summary.totalEmployees}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {i18n.language === 'bn' ? 'খামারে নথিভুক্ত কর্মী' : 'Registered workforce'}
          </div>
        </Card>

        {/* Present Today */}
        <Card className="p-4 border-l-4 border-l-emerald-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              {i18n.language === 'bn' ? 'আজকের উপস্থিতি' : 'Present Today'}
            </span>
            <UserCheck className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-black text-emerald-700 mt-1">
            {summary.presentToday}
          </div>
          <div className="text-[11px] text-emerald-600 font-medium mt-1">
            {summary.halfDayToday > 0 ? `+ ${summary.halfDayToday} Half-day` : 'Full day on duty'}
          </div>
        </Card>

        {/* Absent Today */}
        <Card className="p-4 border-l-4 border-l-rose-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              {i18n.language === 'bn' ? 'আজ অনুপস্থিত' : 'Absent Today'}
            </span>
            <UserX className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-2xl font-black text-rose-700 mt-1">
            {summary.absentToday}
          </div>
          <div className="text-[11px] text-rose-500 mt-1">
            {i18n.language === 'bn' ? 'ছুটি ছাড়া অনুপস্থিত' : 'Unscheduled absence'}
          </div>
        </Card>

        {/* On Leave Today */}
        <Card className="p-4 border-l-4 border-l-amber-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              {i18n.language === 'bn' ? 'ছুটিতে আছেন' : 'On Leave'}
            </span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-black text-amber-700 mt-1">
            {summary.leaveToday}
          </div>
          <div className="text-[11px] text-amber-600 mt-1">
            {i18n.language === 'bn' ? 'অনুমোদিত ছুটি' : 'Approved leave'}
          </div>
        </Card>
      </div>

      {/* Financial Payroll KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Month Expenditure */}
        <Card className="p-4 bg-gradient-to-br from-cyan-50/50 to-white border border-cyan-100">
          <div className="text-xs font-semibold text-cyan-800 uppercase tracking-wider">
            {i18n.language === 'bn' ? 'চলতি মাসের বেতন ব্যয়' : 'Current Month Earned Wage'}
          </div>
          <div className="text-2xl font-black text-cyan-900 mt-1">
            ₹{summary.currentMonthSpend.toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {i18n.language === 'bn' ? 'উপস্থিতির ভিত্তিতে অর্জিত মজুরি' : 'Calculated from recorded daily attendance'}
          </p>
        </Card>

        {/* Total Salary Paid */}
        <Card className="p-4 bg-gradient-to-br from-emerald-50/50 to-white border border-emerald-100">
          <div className="text-xs font-semibold text-emerald-800 uppercase tracking-wider">
            {i18n.language === 'bn' ? 'মোট প্রদানকৃত বেতন' : 'Total Salary Disbursed'}
          </div>
          <div className="text-2xl font-black text-emerald-900 mt-1">
            ₹{summary.totalPaid.toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {i18n.language === 'bn' ? 'নগদ ও অনলাইন পেমেন্টের মোট পরিমাণ' : 'Lifetime payments to fishery employees'}
          </p>
        </Card>

        {/* Total Outstanding Dues */}
        <Card className="p-4 bg-gradient-to-br from-rose-50/50 to-white border border-rose-100">
          <div className="text-xs font-semibold text-rose-800 uppercase tracking-wider">
            {i18n.language === 'bn' ? 'মোট বকেয়া বেতন (Dues)' : 'Total Outstanding Salary'}
          </div>
          <div className="text-2xl font-black text-rose-900 mt-1">
            ₹{summary.totalOutstanding.toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-rose-600 mt-1 font-medium">
            {i18n.language === 'bn' ? 'কর্মীদের প্রাপ্য বকেয়া অর্থ' : 'Remaining balance payable to staff'}
          </p>
        </Card>
      </div>
    </div>
  );
};

export default FisheryDashboardPage;

