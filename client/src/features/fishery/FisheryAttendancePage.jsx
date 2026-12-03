import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  CalendarDays,
  Plus,
  Search,
  CheckCircle2,
  Clock,
  XCircle,
  HelpCircle,
  RefreshCw,
  Check,
  Calendar,
  Grid,
  List,
  AlertCircle,
  Trash2
} from 'lucide-react';
import { fisheryService } from '../../services/fisheryService';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Modal from '../../components/common/Modal';

const FisheryAttendancePage = () => {
  const { t, i18n } = useTranslation();

  const [viewMode, setViewMode] = useState('MATRIX'); // 'MATRIX' or 'LIST'
  const [employees, setEmployees] = useState([]);
  const [attendanceRecords, setAttendanceRecords] = useState([]);
  const [matrixData, setMatrixData] = useState({ daysInMonth: 30, employees: [], matrix: {} });
  const [loading, setLoading] = useState(true);

  // Filters
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [listScope, setListScope] = useState('ALL_MONTH'); // 'ALL_MONTH' or 'SINGLE_DATE'
  const [filterDate, setFilterDate] = useState(new Date().toISOString().split('T')[0]);
  const [filterEmployeeId, setFilterEmployeeId] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [seedingLoading, setSeedingLoading] = useState(false);

  // Modals
  const [isSingleModalOpen, setIsSingleModalOpen] = useState(false);
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [deletingAttendance, setDeletingAttendance] = useState(null);
  const [forceDeleteAtt, setForceDeleteAtt] = useState(false);
  const [deleteAttError, setDeleteAttError] = useState('');
  const [deleteAttLoading, setDeleteAttLoading] = useState(false);
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState('');

  // Single Entry Form
  const [singleForm, setSingleForm] = useState({
    employeeId: '',
    attendanceDate: new Date().toISOString().split('T')[0],
    status: 'PRESENT',
    notes: ''
  });

  // Bulk Entry Form: { [employeeId]: { status: 'PRESENT', notes: '' } }
  const [bulkDate, setBulkDate] = useState(new Date().toISOString().split('T')[0]);
  const [bulkRows, setBulkRows] = useState({});

  const fetchEmployees = async () => {
    try {
      const res = await fisheryService.getEmployees({ status: 'ACTIVE' });
      if (res.success && res.data?.employees) {
        setEmployees(res.data.employees);

        // Pre-populate bulk rows with PRESENT
        const initial = {};
        for (const emp of res.data.employees) {
          initial[emp._id] = { status: 'PRESENT', notes: '' };
        }
        setBulkRows(initial);
      }
    } catch (err) {
      console.error('Failed to load employees for attendance:', err);
    }
  };

  const fetchMatrix = async () => {
    try {
      setLoading(true);
      const res = await fisheryService.getAttendanceMatrix({
        month: selectedMonth,
        year: selectedYear
      });
      if (res.success && res.data) {
        setMatrixData(res.data);
      }
    } catch (err) {
      console.error('Failed to load attendance matrix:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchListRecords = async () => {
    try {
      setLoading(true);
      const params = {};
      if (listScope === 'SINGLE_DATE' && filterDate) {
        params.date = filterDate;
      } else if (listScope === 'ALL_MONTH') {
        const lastDay = new Date(selectedYear, selectedMonth, 0).getDate();
        params.startDate = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-01`;
        params.endDate = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
      }
      if (filterEmployeeId) params.employeeId = filterEmployeeId;
      if (filterStatus) params.status = filterStatus;

      const res = await fisheryService.getAttendance(params);
      if (res.success && res.data?.attendanceRecords) {
        setAttendanceRecords(res.data.attendanceRecords);
      }
    } catch (err) {
      console.error('Failed to load list attendance:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSeedRealData = async () => {
    try {
      setSeedingLoading(true);
      await fisheryService.seedRealData();
      await fetchEmployees();
      if (viewMode === 'MATRIX') {
        await fetchMatrix();
      } else {
        await fetchListRecords();
      }
      alert(i18n.language === 'bn' ? 'রিয়েল হাজিরা ও কর্মচারী তথ্য সফলভাবে লোড হয়েছে।' : 'Real attendance & roster records loaded successfully.');
    } catch (err) {
      alert(err.message || 'Failed to seed real data');
    } finally {
      setSeedingLoading(false);
    }
  };

  useEffect(() => {
    fetchEmployees();
  }, []);

  useEffect(() => {
    if (viewMode === 'MATRIX') {
      fetchMatrix();
    } else {
      fetchListRecords();
    }
  }, [viewMode, selectedMonth, selectedYear, listScope, filterDate, filterEmployeeId, filterStatus]);

  const handleOpenSingleModal = () => {
    setSingleForm({
      employeeId: employees[0]?._id || '',
      attendanceDate: new Date().toISOString().split('T')[0],
      status: 'PRESENT',
      notes: ''
    });
    setFormError('');
    setIsSingleModalOpen(true);
  };

  const handleSaveSingle = async (e) => {
    e.preventDefault();
    if (!singleForm.employeeId) {
      setFormError('Please select an employee.');
      return;
    }

    try {
      setFormLoading(true);
      await fisheryService.recordAttendance(singleForm);
      setIsSingleModalOpen(false);
      if (viewMode === 'MATRIX') fetchMatrix();
      else fetchListRecords();
    } catch (err) {
      setFormError(err.message || 'Failed to record attendance');
    } finally {
      setFormLoading(false);
    }
  };

  const handleMarkAllBulk = (status) => {
    const updated = { ...bulkRows };
    for (const emp of employees) {
      updated[emp._id] = { ...(updated[emp._id] || {}), status };
    }
    setBulkRows(updated);
  };

  const handleSaveBulk = async (e) => {
    e.preventDefault();
    try {
      setFormLoading(true);
      const records = employees.map((emp) => ({
        employeeId: emp._id,
        status: bulkRows[emp._id]?.status || 'PRESENT',
        notes: bulkRows[emp._id]?.notes || ''
      }));

      await fisheryService.recordBulkAttendance({
        attendanceDate: bulkDate,
        records
      });

      setIsBulkModalOpen(false);
      if (viewMode === 'MATRIX') fetchMatrix();
      else fetchListRecords();
    } catch (err) {
      setFormError(err.message || 'Failed to save bulk attendance');
    } finally {
      setFormLoading(false);
    }
  };

  const BN_WEEKDAYS = ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহঃ', 'শুক্র', 'শনি'];
  const EN_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const getDayDetails = (day) => {
    const dateObj = new Date(selectedYear, selectedMonth - 1, day);
    const dayOfWeek = dateObj.getDay();
    const isSunday = dayOfWeek === 0;
    const weekdayLabel = i18n.language === 'bn' ? BN_WEEKDAYS[dayOfWeek] : EN_WEEKDAYS[dayOfWeek];
    const dateIso = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return { dateObj, dayOfWeek, isSunday, weekdayLabel, dateIso };
  };

  const daysArray = Array.from({ length: matrixData.daysInMonth || 31 }, (_, i) => i + 1);

  // Calculate daily present counts for footer summary
  const dailyPresentCounts = {};
  daysArray.forEach((day) => {
    let count = 0;
    (matrixData.employees || []).forEach((emp) => {
      const status = matrixData.matrix[emp._id]?.[day];
      if (status === 'PRESENT') count += 1;
      else if (status === 'HALF_DAY') count += 0.5;
    });
    dailyPresentCounts[day] = count;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <CalendarDays className="w-6 h-6 text-cyan-700" />
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              {i18n.language === 'bn' ? 'উপস্থিতি খাতা ও হাজিরা ব্যবস্থাপনা' : 'Attendance Sheet Management'}
            </h1>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            {i18n.language === 'bn'
              ? 'মৎস্য খামারের কর্মীদের দৈনিক হাজিরা, অর্ধদিবস, ছুটি ও মাসিক উপস্থিতি ক্যালেন্ডার'
              : 'Daily employee presence, half-days, leave tracking, and monthly attendance matrix'}
          </p>
        </div>

        <div className="flex items-center flex-wrap gap-2">
          {/* View toggle */}
          <div className="flex bg-slate-100 p-0.5 rounded-lg border border-slate-200 text-xs">
            <button
              type="button"
              onClick={() => setViewMode('MATRIX')}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-md font-semibold transition-colors ${
                viewMode === 'MATRIX' ? 'bg-white text-cyan-800 shadow-2xs' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <Grid className="w-3.5 h-3.5" />
              <span>{i18n.language === 'bn' ? 'মাসিক গ্রিড' : 'Monthly Grid'}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('LIST')}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-md font-semibold transition-colors ${
                viewMode === 'LIST' ? 'bg-white text-cyan-800 shadow-2xs' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>{i18n.language === 'bn' ? 'দৈনিক তালিকা' : 'Daily List'}</span>
            </button>
          </div>

          <Button
            variant="outline"
            icon={RefreshCw}
            onClick={handleSeedRealData}
            loading={seedingLoading}
            className="text-cyan-800 border-cyan-300 hover:bg-cyan-50"
            title="Load realistic attendance data for the month"
          >
            {i18n.language === 'bn' ? 'রিয়েল ডেটা লোড' : 'Load Real Data'}
          </Button>

          <Button
            variant="outline"
            icon={Plus}
            onClick={handleOpenSingleModal}
          >
            {i18n.language === 'bn' ? 'একক হাজিরা' : 'Single Entry'}
          </Button>

          <Button
            variant="primary"
            icon={Check}
            onClick={() => {
              setBulkDate(new Date().toISOString().split('T')[0]);
              setFormError('');
              setIsBulkModalOpen(true);
            }}
            className="!bg-cyan-700 hover:!bg-cyan-800 border-none"
          >
            {i18n.language === 'bn' ? 'এক ক্লিকে সবার হাজিরা (Bulk)' : 'Bulk Entry'}
          </Button>
        </div>
      </div>

      {/* MATRIX VIEW */}
      {viewMode === 'MATRIX' && (
        <Card className="overflow-hidden">
          {/* Month/Year selector & legend */}
          <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <label className="text-xs font-bold text-slate-700 uppercase">
                {i18n.language === 'bn' ? 'মাস নির্বাচন:' : 'Select Month:'}
              </label>
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(Number(e.target.value))}
                className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-cyan-500 font-bold"
              >
                {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                  <option key={m} value={m}>
                    {new Date(2026, m - 1, 1).toLocaleString('default', { month: 'long' })}
                  </option>
                ))}
              </select>

              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-cyan-500 font-bold"
              >
                {[2025, 2026, 2027].map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>

            {/* Legend */}
            <div className="flex items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                P = Present
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded font-bold bg-amber-50 text-amber-800 border border-amber-200">
                HD = Half Day
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded font-bold bg-rose-50 text-rose-700 border border-rose-200">
                A = Absent
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded font-bold bg-blue-50 text-blue-700 border border-blue-200">
                L = Leave
              </span>
            </div>
          </div>

          {/* Mobile Card View (List Mode) */}
          <div className="lg:hidden divide-y divide-slate-100">
            {attendanceRecords.length === 0 ? (
              <div className="py-8 px-4 text-center text-slate-400 text-xs">
                <p className="mb-2">No attendance records found for this filter.</p>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleSeedRealData}
                  loading={seedingLoading}
                  icon={RefreshCw}
                  className="text-cyan-700 border-cyan-300 hover:bg-cyan-50"
                >
                  {i18n.language === 'bn' ? 'রিয়েল হাজিরা ডেটা লোড করুন' : 'Load Real Attendance Records'}
                </Button>
              </div>
            ) : (
              attendanceRecords.map((r) => {
                const rDate = new Date(r.attendanceDate);
                return (
                  <div key={r._id} className="p-3.5 space-y-2 bg-white text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-slate-900 text-sm">{r.employeeName}</div>
                        <div className="text-[11px] text-slate-500">
                          {rDate.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })} ({rDate.toLocaleDateString('en-US', { weekday: 'short' })}) • {r.employeeCode}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold ${
                          r.status === 'PRESENT'
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : r.status === 'HALF_DAY'
                            ? 'bg-amber-50 text-amber-800 border border-amber-200'
                            : r.status === 'LEAVE'
                            ? 'bg-blue-50 text-blue-700 border border-blue-200'
                            : 'bg-rose-50 text-rose-700 border border-rose-200'
                        }`}>
                          {r.status}
                        </span>
                        <div className="font-mono font-bold text-slate-900 mt-1">₹{r.wageEarned} ({r.wageMultiplier}x)</div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between pt-0.5">
                      <span className="text-[11px] text-slate-500 truncate pr-2">{r.notes || '—'}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setDeletingAttendance(r);
                          setForceDeleteAtt(false);
                          setDeleteAttError('');
                        }}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-bold text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 inline-flex items-center gap-1 shrink-0"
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
            <table className="w-full text-center text-[11px] border-collapse">
              <thead className="bg-slate-50 text-slate-500 border-b border-slate-200 uppercase font-bold">
                <tr>
                  <th className="py-2.5 px-3 text-left sticky left-0 bg-slate-50 z-10 w-44">Employee</th>
                  {daysArray.map((d) => {
                    const { isSunday, weekdayLabel } = getDayDetails(d);
                    return (
                      <th
                        key={d}
                        className={`p-1 min-w-[32px] text-center border-l border-slate-100 ${
                          isSunday ? 'bg-amber-50/80 text-amber-900' : 'text-slate-700'
                        }`}
                      >
                        <div className="text-[11px] font-bold">{d}</div>
                        <div className={`text-[9px] uppercase tracking-tighter ${isSunday ? 'text-amber-700 font-extrabold' : 'text-slate-400 font-semibold'}`}>
                          {weekdayLabel}
                        </div>
                      </th>
                    );
                  })}
                  <th className="py-2.5 px-3 bg-emerald-50 text-emerald-900 w-16">P</th>
                  <th className="py-2.5 px-3 bg-rose-50 text-rose-900 w-16">A</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={daysArray.length + 3} className="py-8 text-center text-slate-400">
                      <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-cyan-600" />
                      Loading attendance sheet...
                    </td>
                  </tr>
                ) : matrixData.employees.length === 0 ? (
                  <tr>
                    <td colSpan={daysArray.length + 3} className="py-8 text-center text-slate-400">
                      <p className="mb-2">No active fishery employees found.</p>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={handleSeedRealData}
                        loading={seedingLoading}
                        icon={RefreshCw}
                        className="text-cyan-700 border-cyan-300 hover:bg-cyan-50"
                      >
                        {i18n.language === 'bn' ? 'রিয়েল কর্মী ও হাজিরা ডেটা লোড করুন' : 'Load Real Staff & Attendance Data'}
                      </Button>
                    </td>
                  </tr>
                ) : (
                  matrixData.employees.map((emp) => {
                    const empMatrix = matrixData.matrix[emp._id] || {};
                    let pCount = 0;
                    let aCount = 0;

                    return (
                      <tr key={emp._id} className="hover:bg-slate-50/60">
                        <td className="py-2.5 px-3 text-left sticky left-0 bg-white z-10 border-r border-slate-100">
                          <div className="font-bold text-slate-900 truncate max-w-[140px]">{emp.fullName}</div>
                          <div className="text-[10px] text-cyan-700 font-mono">{emp.employeeCode}</div>
                        </td>

                        {daysArray.map((day) => {
                          const status = empMatrix[day];
                          const { isSunday, weekdayLabel, dateIso } = getDayDetails(day);
                          if (status === 'PRESENT') pCount += 1;
                          else if (status === 'HALF_DAY') pCount += 0.5;
                          else if (status === 'ABSENT') aCount += 1;

                          let badgeClass = 'text-slate-300';
                          let text = '·';

                          if (status === 'PRESENT') {
                            badgeClass = 'bg-emerald-600 text-white font-bold rounded';
                            text = 'P';
                          } else if (status === 'HALF_DAY') {
                            badgeClass = 'bg-amber-500 text-white font-bold rounded';
                            text = 'HD';
                          } else if (status === 'ABSENT') {
                            badgeClass = 'bg-rose-500 text-white font-bold rounded';
                            text = 'A';
                          } else if (status === 'LEAVE') {
                            badgeClass = 'bg-blue-500 text-white font-bold rounded';
                            text = 'L';
                          }

                          return (
                            <td key={day} className={`p-0.5 border-l border-slate-50 ${isSunday ? 'bg-amber-50/20' : ''}`}>
                              <span
                                title={`${dateIso} (${weekdayLabel}) — ${emp.fullName}: ${status || 'Not Recorded'}`}
                                className={`inline-block w-6 h-6 leading-6 text-[10px] transition-transform hover:scale-110 cursor-pointer ${badgeClass}`}
                              >
                                {text}
                              </span>
                            </td>
                          );
                        })}

                        <td className="py-2 px-2 font-bold text-emerald-700 bg-emerald-50/40">{pCount}</td>
                        <td className="py-2 px-2 font-bold text-rose-600 bg-rose-50/40">{aCount}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              {matrixData.employees.length > 0 && (
                <tfoot className="bg-slate-50 text-slate-700 font-bold border-t border-slate-200">
                  <tr>
                    <td className="py-2.5 px-3 text-left sticky left-0 bg-slate-50 z-10 border-r border-slate-200 font-bold text-slate-800">
                      {i18n.language === 'bn' ? 'মোট উপস্থিত' : 'Total Present'}
                    </td>
                    {daysArray.map((day) => {
                      const { isSunday } = getDayDetails(day);
                      const count = dailyPresentCounts[day] || 0;
                      return (
                        <td
                          key={day}
                          className={`p-1 text-center font-mono text-[10px] border-l border-slate-100 ${
                            isSunday ? 'bg-amber-50/40 text-amber-900' : 'text-cyan-800'
                          } ${count > 0 ? 'font-black' : 'text-slate-300'}`}
                        >
                          {count > 0 ? count : '-'}
                        </td>
                      );
                    })}
                    <td className="py-2 px-2 text-center font-black text-emerald-800 bg-emerald-100/60 font-mono">
                      {Object.values(dailyPresentCounts).reduce((a, b) => a + b, 0)}
                    </td>
                    <td className="py-2 px-2 text-center font-bold text-rose-700 bg-rose-50/40 font-mono">
                      -
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </Card>
      )}

      {/* LIST VIEW */}
      {viewMode === 'LIST' && (
        <Card className="overflow-hidden">
          <div className="p-4 border-b border-slate-100 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {i18n.language === 'bn' ? 'ভিউ পরিসর (View Scope)' : 'View Scope'}
              </label>
              <div className="flex bg-slate-100 p-0.5 rounded-lg border border-slate-200 text-xs">
                <button
                  type="button"
                  onClick={() => setListScope('ALL_MONTH')}
                  className={`flex-1 py-1.5 px-2 rounded-md font-semibold text-center transition-colors ${
                    listScope === 'ALL_MONTH' ? 'bg-white text-cyan-800 shadow-2xs' : 'text-slate-500'
                  }`}
                >
                  {i18n.language === 'bn' ? 'চলতি মাস (পুরো)' : 'Full Month'}
                </button>
                <button
                  type="button"
                  onClick={() => setListScope('SINGLE_DATE')}
                  className={`flex-1 py-1.5 px-2 rounded-md font-semibold text-center transition-colors ${
                    listScope === 'SINGLE_DATE' ? 'bg-white text-cyan-800 shadow-2xs' : 'text-slate-500'
                  }`}
                >
                  {i18n.language === 'bn' ? 'নির্দিষ্ট দিন' : 'Specific Date'}
                </button>
              </div>
            </div>

            {listScope === 'SINGLE_DATE' && (
              <Input
                type="date"
                label={i18n.language === 'bn' ? 'তারিখ' : 'Date'}
                value={filterDate}
                onChange={(e) => setFilterDate(e.target.value)}
              />
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {i18n.language === 'bn' ? 'কর্মী' : 'Employee'}
              </label>
              <select
                value={filterEmployeeId}
                onChange={(e) => setFilterEmployeeId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-cyan-500"
              >
                <option value="">{i18n.language === 'bn' ? 'সকল কর্মী' : 'All Employees'}</option>
                {employees.map((e) => (
                  <option key={e._id} value={e._id}>{e.fullName} ({e.employeeCode})</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {i18n.language === 'bn' ? 'স্ট্যাটাস' : 'Status'}
              </label>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-cyan-500"
              >
                <option value="">All Statuses</option>
                <option value="PRESENT">Present</option>
                <option value="HALF_DAY">Half Day</option>
                <option value="ABSENT">Absent</option>
                <option value="LEAVE">Leave</option>
              </select>
            </div>
          </div>

          {/* Mobile Card View (List Mode) */}
          <div className="lg:hidden divide-y divide-slate-100">
            {attendanceRecords.length === 0 ? (
              <div className="py-8 px-4 text-center text-slate-400 text-xs">
                <p className="mb-2">No attendance records found for this filter.</p>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleSeedRealData}
                  loading={seedingLoading}
                  icon={RefreshCw}
                  className="text-cyan-700 border-cyan-300 hover:bg-cyan-50"
                >
                  {i18n.language === 'bn' ? 'রিয়েল হাজিরা ডেটা লোড করুন' : 'Load Real Attendance Records'}
                </Button>
              </div>
            ) : (
              attendanceRecords.map((r) => {
                const rDate = new Date(r.attendanceDate);
                return (
                  <div key={r._id} className="p-3.5 space-y-2 bg-white text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-slate-900 text-sm">{r.employeeName}</div>
                        <div className="text-[11px] text-slate-500">
                          {rDate.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })} ({rDate.toLocaleDateString('en-US', { weekday: 'short' })}) • {r.employeeCode}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold ${
                          r.status === 'PRESENT'
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : r.status === 'HALF_DAY'
                            ? 'bg-amber-50 text-amber-800 border border-amber-200'
                            : r.status === 'LEAVE'
                            ? 'bg-blue-50 text-blue-700 border border-blue-200'
                            : 'bg-rose-50 text-rose-700 border border-rose-200'
                        }`}>
                          {r.status}
                        </span>
                        <div className="font-mono font-bold text-slate-900 mt-1">₹{r.wageEarned} ({r.wageMultiplier}x)</div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between pt-0.5">
                      <span className="text-[11px] text-slate-500 truncate pr-2">{r.notes || '—'}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setDeletingAttendance(r);
                          setForceDeleteAtt(false);
                          setDeleteAttError('');
                        }}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-bold text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 inline-flex items-center gap-1 shrink-0"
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
                  <th className="py-2.5 px-4">Date</th>
                  <th className="py-2.5 px-4">Employee</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4">Multiplier</th>
                  <th className="py-2.5 px-4">Earned (₹)</th>
                  <th className="py-2.5 px-4">Notes</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {attendanceRecords.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      <p className="mb-2">No attendance records found for this filter.</p>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={handleSeedRealData}
                        loading={seedingLoading}
                        icon={RefreshCw}
                        className="text-cyan-700 border-cyan-300 hover:bg-cyan-50"
                      >
                        {i18n.language === 'bn' ? 'রিয়েল হাজিরা ডেটা লোড করুন' : 'Load Real Attendance Records'}
                      </Button>
                    </td>
                  </tr>
                ) : (
                  attendanceRecords.map((r) => {
                    const rDate = new Date(r.attendanceDate);
                    const isSun = rDate.getDay() === 0;
                    return (
                      <tr key={r._id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-4 text-slate-700">
                          <div className="flex items-center gap-1.5 font-medium">
                            <Calendar className="w-3.5 h-3.5 text-cyan-600" />
                            <span className="font-bold text-slate-900">
                              {rDate.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                            </span>
                            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                              isSun ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600'
                            }`}>
                              {rDate.toLocaleDateString('en-US', { weekday: 'short' })}
                            </span>
                          </div>
                        </td>
                        <td className="py-2.5 px-4">
                          <span className="font-bold text-slate-900">{r.employeeName}</span>
                          <span className="text-slate-400 text-[10px] ml-1.5 font-mono">({r.employeeCode})</span>
                        </td>
                        <td className="py-2.5 px-4">
                          <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold ${
                            r.status === 'PRESENT'
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : r.status === 'HALF_DAY'
                              ? 'bg-amber-50 text-amber-800 border border-amber-200'
                              : r.status === 'LEAVE'
                              ? 'bg-blue-50 text-blue-700 border border-blue-200'
                              : 'bg-rose-50 text-rose-700 border border-rose-200'
                          }`}>
                            {r.status}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 font-mono">{r.wageMultiplier}x</td>
                        <td className="py-2.5 px-4 font-bold text-slate-900">₹{r.wageEarned}</td>
                        <td className="py-2.5 px-4 text-slate-400">{r.notes || '-'}</td>
                        <td className="py-2.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setDeletingAttendance(r);
                              setForceDeleteAtt(false);
                              setDeleteAttError('');
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                            title="Delete Attendance Record"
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

      {/* SINGLE ENTRY MODAL */}
      <Modal
        isOpen={isSingleModalOpen}
        onClose={() => setIsSingleModalOpen(false)}
        title={i18n.language === 'bn' ? 'একক হাজিরা এন্ট্রি' : 'Record Single Attendance'}
      >
        <form onSubmit={handleSaveSingle} className="space-y-4">
          {formError && (
            <div className="p-3 text-xs bg-rose-50 border border-rose-200 text-rose-700 rounded-lg">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {i18n.language === 'bn' ? 'কর্মী নির্বাচন করুন *' : 'Select Employee *'}
            </label>
            <select
              value={singleForm.employeeId}
              onChange={(e) => setSingleForm({ ...singleForm, employeeId: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-cyan-500 font-medium"
              required
            >
              {employees.map((e) => (
                <option key={e._id} value={e._id}>
                  {e.fullName} ({e.employeeCode}) — {e.salaryType === 'DAILY_WAGE' ? `₹${e.baseRate}/day` : `₹${e.baseRate}/month`}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              type="date"
              label={i18n.language === 'bn' ? 'তারিখ *' : 'Date *'}
              value={singleForm.attendanceDate}
              onChange={(e) => setSingleForm({ ...singleForm, attendanceDate: e.target.value })}
              required
            />
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {i18n.language === 'bn' ? 'উপস্থিতি স্ট্যাটাস *' : 'Attendance Status *'}
              </label>
              <select
                value={singleForm.status}
                onChange={(e) => setSingleForm({ ...singleForm, status: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-cyan-500 font-bold"
              >
                <option value="PRESENT">Present (উপস্থিত - Full Day)</option>
                <option value="HALF_DAY">Half Day (অর্ধদিবস - 0.5 Day)</option>
                <option value="ABSENT">Absent (অনুপস্থিত)</option>
                <option value="LEAVE">Leave (অনুমোদিত ছুটি)</option>
              </select>
            </div>
          </div>

          <Input
            label={i18n.language === 'bn' ? 'মন্তব্য (ঐচ্ছিক)' : 'Notes / Remarks'}
            placeholder="e.g. Morning pond shift"
            value={singleForm.notes}
            onChange={(e) => setSingleForm({ ...singleForm, notes: e.target.value })}
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setIsSingleModalOpen(false)}>
              {i18n.language === 'bn' ? 'বাতিল' : 'Cancel'}
            </Button>
            <Button type="submit" variant="primary" loading={formLoading} className="!bg-cyan-700 hover:!bg-cyan-800 border-none">
              {i18n.language === 'bn' ? 'সংরক্ষণ করুন' : 'Save Attendance'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* BULK ENTRY MODAL */}
      <Modal
        isOpen={isBulkModalOpen}
        onClose={() => setIsBulkModalOpen(false)}
        title={i18n.language === 'bn' ? 'এক ক্লিকে সবার হাজিরা এন্ট্রি' : 'Bulk Attendance Entry'}
      >
        <form onSubmit={handleSaveBulk} className="space-y-4 max-h-[80vh] overflow-y-auto pr-1">
          {formError && (
            <div className="p-3 text-xs bg-rose-50 border border-rose-200 text-rose-700 rounded-lg">
              {formError}
            </div>
          )}

          <div className="flex items-center justify-between pb-2 border-b border-slate-200">
            <div className="w-48">
              <Input
                type="date"
                label={i18n.language === 'bn' ? 'হাজিরার তারিখ *' : 'Attendance Date *'}
                value={bulkDate}
                onChange={(e) => setBulkDate(e.target.value)}
                required
              />
            </div>

            <div className="flex items-center gap-1.5 pt-4">
              <span className="text-xs text-slate-500 font-semibold mr-1">Quick:</span>
              <button
                type="button"
                onClick={() => handleMarkAllBulk('PRESENT')}
                className="px-2.5 py-1 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100"
              >
                All Present
              </button>
              <button
                type="button"
                onClick={() => handleMarkAllBulk('ABSENT')}
                className="px-2.5 py-1 text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg hover:bg-rose-100"
              >
                All Absent
              </button>
            </div>
          </div>

          {/* List of Employees with Radio Selectors */}
          <div className="space-y-2">
            {employees.map((emp) => {
              const currentStatus = bulkRows[emp._id]?.status || 'PRESENT';

              return (
                <div
                  key={emp._id}
                  className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <div className="font-bold text-slate-900">{emp.fullName}</div>
                    <div className="text-[11px] text-cyan-700 font-mono">
                      {emp.employeeCode} • {emp.designation} (₹{emp.baseRate})
                    </div>
                  </div>

                  <div className="flex items-center gap-1 bg-white p-1 rounded-lg border border-slate-200">
                    <button
                      type="button"
                      onClick={() => setBulkRows({ ...bulkRows, [emp._id]: { ...(bulkRows[emp._id] || {}), status: 'PRESENT' } })}
                      className={`px-2.5 py-1 rounded text-xs font-bold transition-colors ${
                        currentStatus === 'PRESENT' ? 'bg-emerald-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      P
                    </button>
                    <button
                      type="button"
                      onClick={() => setBulkRows({ ...bulkRows, [emp._id]: { ...(bulkRows[emp._id] || {}), status: 'HALF_DAY' } })}
                      className={`px-2 py-1 rounded text-xs font-bold transition-colors ${
                        currentStatus === 'HALF_DAY' ? 'bg-amber-500 text-white' : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      HD
                    </button>
                    <button
                      type="button"
                      onClick={() => setBulkRows({ ...bulkRows, [emp._id]: { ...(bulkRows[emp._id] || {}), status: 'ABSENT' } })}
                      className={`px-2.5 py-1 rounded text-xs font-bold transition-colors ${
                        currentStatus === 'ABSENT' ? 'bg-rose-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      A
                    </button>
                    <button
                      type="button"
                      onClick={() => setBulkRows({ ...bulkRows, [emp._id]: { ...(bulkRows[emp._id] || {}), status: 'LEAVE' } })}
                      className={`px-2.5 py-1 rounded text-xs font-bold transition-colors ${
                        currentStatus === 'LEAVE' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      L
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setIsBulkModalOpen(false)}>
              {i18n.language === 'bn' ? 'বাতিল' : 'Cancel'}
            </Button>
            <Button type="submit" variant="primary" loading={formLoading} className="!bg-cyan-700 hover:!bg-cyan-800 border-none">
              {i18n.language === 'bn' ? 'সকল হাজিরা সংরক্ষণ করুন' : 'Confirm & Save All Attendance'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Conditional Delete Attendance Modal */}
      {deletingAttendance && (
        <Modal
          isOpen={Boolean(deletingAttendance)}
          onClose={() => !deleteAttLoading && setDeletingAttendance(null)}
          title={i18n.language === 'bn' ? 'হাজিরা রেকর্ড ডিলিট করুন' : 'Delete Attendance Record'}
        >
          <div className="space-y-4 text-xs">
            {deleteAttError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 space-y-2">
                <div className="flex items-center gap-2 font-semibold">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{deleteAttError}</span>
                </div>
                <label className="flex items-center gap-2 font-bold text-rose-800 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={forceDeleteAtt}
                    onChange={(e) => setForceDeleteAtt(e.target.checked)}
                    className="w-4 h-4 rounded text-rose-600"
                  />
                  <span>Force delete anyway (recalculate employee salary)</span>
                </label>
              </div>
            )}

            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-500">Employee:</span>
                <strong className="text-slate-900">{deletingAttendance.employeeName} ({deletingAttendance.employeeCode})</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Date:</span>
                <strong className="text-slate-900">
                  {new Date(deletingAttendance.attendanceDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Status &amp; Wage Earned:</span>
                <strong className="font-mono text-emerald-700">{deletingAttendance.status} (₹{deletingAttendance.wageEarned})</strong>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-950">
              Deleting this attendance log automatically deducts ₹{deletingAttendance.wageEarned} from the employee&apos;s earned salary and updates their balance. If that month&apos;s payroll is already finalized, a confirmation check is required.
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDeletingAttendance(null)}
                disabled={deleteAttLoading}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="danger"
                loading={deleteAttLoading}
                onClick={async () => {
                  try {
                    setDeleteAttLoading(true);
                    setDeleteAttError('');
                    await fisheryService.deleteAttendance(deletingAttendance._id, forceDeleteAtt);
                    setDeletingAttendance(null);
                    setForceDeleteAtt(false);
                    fetchListRecords();
                    fetchMatrix();
                  } catch (err) {
                    setDeleteAttError(err.message || err.response?.data?.message || 'Could not delete attendance record.');
                  } finally {
                    setDeleteAttLoading(false);
                  }
                }}
              >
                Delete Record
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default FisheryAttendancePage;

