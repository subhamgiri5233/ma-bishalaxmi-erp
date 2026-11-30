import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  FileSpreadsheet,
  TrendingUp,
  CalendarDays,
  RefreshCw,
  Wallet,
  Users
} from 'lucide-react';
import { fisheryService } from '../../services/fisheryService';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';

const FisheryReportsPage = () => {
  const { t, i18n } = useTranslation();

  const [year, setYear] = useState(new Date().getFullYear());
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [loading, setLoading] = useState(true);
  const [salaryReports, setSalaryReports] = useState([]);
  const [attendanceReport, setAttendanceReport] = useState([]);

  const fetchReports = async () => {
    try {
      setLoading(true);
      const [salRes, attRes] = await Promise.all([
        fisheryService.getSalaryReport({ year }),
        fisheryService.getAttendanceReport({ month, year })
      ]);

      if (salRes.success && salRes.data?.report) {
        setSalaryReports(salRes.data.report);
      }
      if (attRes.success && attRes.data?.report) {
        setAttendanceReport(attRes.data.report);
      }
    } catch (err) {
      console.error('Failed to fetch fishery reports:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, [year, month]);

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-6 h-6 text-cyan-700" />
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              {i18n.language === 'bn' ? 'মৎস্য খামার রিপোর্ট ও বিশ্লেষণ' : 'Fishery Reports & Analytics'}
            </h1>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            {i18n.language === 'bn'
              ? 'মাসিক হাজিরা পরিসংখ্যান, বার্ষিক বেতন ব্যয় ও বকেয়া অর্থ বিশ্লেষণ'
              : 'Monthly attendance statistics, yearly payroll expenditures, and workforce balance reports'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-cyan-500 font-bold"
          >
            {[2025, 2026, 2027].map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
          <Button
            variant="outline"
            icon={RefreshCw}
            onClick={fetchReports}
            loading={loading}
          >
            Refresh
          </Button>
        </div>
      </div>

      {/* Annual Salary Expenditure Breakdown */}
      <Card className="overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Wallet className="w-4 h-4 text-cyan-700" />
            <h2 className="font-bold text-slate-900 text-sm">
              Annual Payroll Expenditure Summary — {year}
            </h2>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase font-semibold">
              <tr>
                <th className="py-3 px-4">Month</th>
                <th className="py-3 px-4">Total Gross Earned</th>
                <th className="py-3 px-4">Total Disbursed Paid</th>
                <th className="py-3 px-4">Remaining Due Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {salaryReports.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-slate-400">
                    No payroll data recorded for year {year}.
                  </td>
                </tr>
              ) : (
                salaryReports.map((r) => (
                  <tr key={r._id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-bold text-slate-800">
                      {monthNames[r._id - 1] || `Month ${r._id}`}
                    </td>
                    <td className="py-3 px-4 font-bold text-slate-900">
                      ₹{r.totalGross?.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-4 font-semibold text-emerald-700">
                      ₹{r.totalPaid?.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-4 font-bold text-rose-600">
                      ₹{r.totalDue?.toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};

export default FisheryReportsPage;

