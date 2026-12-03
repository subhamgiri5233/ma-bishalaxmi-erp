import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Users,
  Plus,
  Search,
  RefreshCw,
  Phone,
  Calendar,
  Wallet,
  Eye,
  Edit2,
  Lock,
  Power,
  AlertCircle,
  CheckCircle2,
  Receipt,
  Clock,
  Trash2
} from 'lucide-react';
import { fisheryService } from '../../services/fisheryService';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Modal from '../../components/common/Modal';
import Badge from '../../components/common/Badge';

const DESIGNATION_OPTIONS = [
  'General Laborer',
  'Pond Supervisor',
  'Feed Specialist',
  'Netting & Harvesting Expert',
  'Night Guard',
  'Hatchery Assistant',
  'Driver / Delivery Staff'
];

const FisheryEmployeesPage = () => {
  const { t, i18n } = useTranslation();

  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [salaryTypeFilter, setSalaryTypeFilter] = useState('');

  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [editingEmployee, setEditingEmployee] = useState(null);
  const [resettingEmployee, setResettingEmployee] = useState(null);
  const [deletingEmployee, setDeletingEmployee] = useState(null);
  const [forceDeleteEmp, setForceDeleteEmp] = useState(false);
  const [deleteEmpError, setDeleteEmpError] = useState('');
  const [deleteEmpLoading, setDeleteEmpLoading] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState('');

  // Form states
  const [formData, setFormData] = useState({
    fullName: '',
    mobileNumber: '',
    address: '',
    designation: 'General Laborer',
    joiningDate: new Date().toISOString().split('T')[0],
    salaryType: 'DAILY_WAGE',
    baseRate: '',
    password: '',
    notes: ''
  });

  const fetchEmployees = async () => {
    try {
      setLoading(true);
      const params = {};
      if (search) params.search = search;
      if (statusFilter) params.status = statusFilter;
      if (salaryTypeFilter) params.salaryType = salaryTypeFilter;

      const res = await fisheryService.getEmployees(params);
      if (res.success && res.data?.employees) {
        setEmployees(res.data.employees);
      }
    } catch (err) {
      console.error('Failed to fetch fishery employees:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEmployees();
  }, [search, statusFilter, salaryTypeFilter]);

  const handleOpenAddModal = () => {
    setFormData({
      fullName: '',
      mobileNumber: '',
      address: '',
      designation: 'General Laborer',
      joiningDate: new Date().toISOString().split('T')[0],
      salaryType: 'DAILY_WAGE',
      baseRate: '',
      password: '',
      notes: ''
    });
    setFormError('');
    setIsAddModalOpen(true);
  };

  const handleCreateEmployee = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!formData.fullName.trim()) {
      setFormError(i18n.language === 'bn' ? 'কর্মীর পূর্ণ নাম আবশ্যক' : 'Full name is required');
      return;
    }

    if (!formData.mobileNumber.trim() || !/^[6-9]\d{9}$/.test(formData.mobileNumber.trim())) {
      setFormError(i18n.language === 'bn' ? 'সঠিক ১০ সংখ্যার ভারতীয় মোবাইল নম্বর লিখুন' : 'Enter a valid 10-digit mobile number');
      return;
    }

    if (!formData.baseRate || Number(formData.baseRate) <= 0) {
      setFormError(i18n.language === 'bn' ? 'সঠিক বেতন হার লিখুন' : 'Enter valid base salary rate');
      return;
    }

    try {
      setFormLoading(true);
      const res = await fisheryService.createEmployee({
        ...formData,
        baseRate: Number(formData.baseRate)
      });

      if (res.success) {
        setIsAddModalOpen(false);
        fetchEmployees();
      }
    } catch (err) {
      setFormError(err.message || 'Failed to create fishery employee');
    } finally {
      setFormLoading(false);
    }
  };

  const handleOpenEdit = (emp) => {
    setEditingEmployee(emp);
    setFormData({
      fullName: emp.fullName,
      mobileNumber: emp.mobileNumber,
      address: emp.address || '',
      designation: emp.designation,
      joiningDate: new Date(emp.joiningDate).toISOString().split('T')[0],
      salaryType: emp.salaryType,
      baseRate: emp.baseRate,
      notes: emp.notes || ''
    });
    setFormError('');
  };

  const handleUpdateEmployee = async (e) => {
    e.preventDefault();
    if (!editingEmployee) return;
    setFormError('');

    try {
      setFormLoading(true);
      const res = await fisheryService.updateEmployee(editingEmployee._id, {
        fullName: formData.fullName,
        address: formData.address,
        designation: formData.designation,
        joiningDate: formData.joiningDate,
        salaryType: formData.salaryType,
        baseRate: Number(formData.baseRate),
        notes: formData.notes
      });

      if (res.success) {
        setEditingEmployee(null);
        fetchEmployees();
      }
    } catch (err) {
      setFormError(err.message || 'Failed to update employee details');
    } finally {
      setFormLoading(false);
    }
  };

  const handleToggleStatus = async (emp) => {
    try {
      await fisheryService.toggleEmployeeStatus(emp._id);
      fetchEmployees();
    } catch (err) {
      alert(err.message || 'Failed to toggle employee status');
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!resettingEmployee || !newPassword) return;

    try {
      setFormLoading(true);
      await fisheryService.resetEmployeePassword(resettingEmployee._id, newPassword);
      setResettingEmployee(null);
      setNewPassword('');
      alert(i18n.language === 'bn' ? 'পাসওয়ার্ড সফলভাবে পরিবর্তন করা হয়েছে।' : 'Password updated successfully.');
    } catch (err) {
      alert(err.message || 'Failed to reset password');
    } finally {
      setFormLoading(false);
    }
  };

  const handleViewProfile = async (emp) => {
    try {
      const res = await fisheryService.getEmployeeById(emp._id);
      if (res.success && res.data) {
        setSelectedEmployee(res.data);
      }
    } catch (err) {
      console.error('Failed to load employee details:', err);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Users className="w-6 h-6 text-cyan-700" />
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              {i18n.language === 'bn' ? 'মৎস্য খামার কর্মীবৃন্দ' : 'Fishery Employee Management'}
            </h1>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            {i18n.language === 'bn'
              ? 'খামারের কর্মী নিবন্ধন, পদবী, দৈনিক/মাসিক মজুরি ও লগইন অ্যাকাউন্ট পরিচালনা'
              : 'Workforce records, designations, daily/monthly wages, and self-service credentials'}
          </p>
        </div>

        <Button
          variant="primary"
          icon={Plus}
          onClick={handleOpenAddModal}
          className="!bg-cyan-700 hover:!bg-cyan-800 border-none"
        >
          {i18n.language === 'bn' ? 'নতুন কর্মী যুক্ত করুন' : 'Add Employee'}
        </Button>
      </div>

      {/* Filter Toolbar */}
      <Card className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div className="sm:col-span-2">
            <Input
              icon={Search}
              placeholder={i18n.language === 'bn' ? 'নাম, আইডি, পদবী বা মোবাইল দিয়ে খুঁজুন...' : 'Search by name, ID, designation, mobile...'}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full"
            />
          </div>

          <div>
            <select
              value={salaryTypeFilter}
              onChange={(e) => setSalaryTypeFilter(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-cyan-500"
            >
              <option value="">{i18n.language === 'bn' ? 'সকল বেতন ধরণ' : 'All Salary Types'}</option>
              <option value="DAILY_WAGE">{i18n.language === 'bn' ? 'দৈনিক মজুরি (Daily)' : 'Daily Wage'}</option>
              <option value="MONTHLY_FIXED">{i18n.language === 'bn' ? 'মাসিক বেতন (Monthly)' : 'Monthly Fixed'}</option>
            </select>
          </div>

          <div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-cyan-500"
            >
              <option value="">{i18n.language === 'bn' ? 'সকল স্ট্যাটাস' : 'All Status'}</option>
              <option value="ACTIVE">{i18n.language === 'bn' ? 'সক্রিয় (Active)' : 'Active'}</option>
              <option value="INACTIVE">{i18n.language === 'bn' ? 'নিষ্ক্রিয় (Inactive)' : 'Inactive'}</option>
            </select>
          </div>
        </div>
      </Card>

      {/* Employees List & Table */}
      <Card className="overflow-hidden">
        {/* Mobile Card View */}
        <div className="lg:hidden divide-y divide-slate-100">
          {loading ? (
            <div className="py-8 text-center text-slate-400 text-xs">
              <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-cyan-600" />
              Loading employees...
            </div>
          ) : employees.length === 0 ? (
            <div className="py-8 text-center text-slate-400 text-xs">
              No fishery employees found matching criteria.
            </div>
          ) : (
            employees.map((emp) => (
              <div key={emp._id} className="p-3.5 space-y-2.5 bg-white text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-slate-900 text-sm">{emp.fullName}</div>
                    <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-1.5 mt-0.5">
                      <span className="font-mono text-cyan-700 font-semibold">{emp.employeeCode}</span>
                      <span>•</span>
                      <span>{emp.designation}</span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">{emp.mobileNumber}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <Badge variant={emp.status === 'ACTIVE' ? 'success' : 'default'}>
                      {emp.status}
                    </Badge>
                    <div className="text-[11px] font-bold text-slate-800 mt-1">
                      ₹{emp.baseRate?.toLocaleString('en-IN')}{emp.salaryType === 'DAILY_WAGE' ? '/day' : '/mo'}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 bg-slate-50 p-2 rounded-lg text-center">
                  <div>
                    <span className="text-[10px] text-slate-500 block">Earned</span>
                    <strong className="font-mono text-slate-900">₹{(emp.totalEarnedSalary || 0).toLocaleString('en-IN')}</strong>
                  </div>
                  <div>
                    <span className="text-[10px] text-emerald-700 block">Paid</span>
                    <strong className="font-mono text-emerald-800">₹{(emp.totalPaidAmount || 0).toLocaleString('en-IN')}</strong>
                  </div>
                  <div>
                    <span className="text-[10px] text-rose-700 block">Due</span>
                    <strong className="font-mono text-rose-700">₹{(emp.outstandingBalance || 0).toLocaleString('en-IN')}</strong>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() => handleViewProfile(emp)}
                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 inline-flex items-center gap-1"
                  >
                    <Eye className="w-3.5 h-3.5" /> Profile
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(emp)}
                    className="p-1.5 rounded-lg text-slate-600 border border-slate-200 hover:bg-slate-100"
                    title="Edit"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setResettingEmployee(emp);
                      setNewPassword('');
                    }}
                    className="p-1.5 rounded-lg text-slate-600 border border-slate-200 hover:bg-slate-100"
                    title="Reset Password"
                  >
                    <Lock className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleStatus(emp)}
                    className={`p-1.5 rounded-lg border ${
                      emp.status === 'ACTIVE' ? 'text-amber-700 border-amber-200 bg-amber-50' : 'text-emerald-700 border-emerald-200 bg-emerald-50'
                    }`}
                    title={emp.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                  >
                    <Power className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDeletingEmployee(emp);
                      setForceDeleteEmp(false);
                      setDeleteEmpError('');
                    }}
                    className="ml-auto px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 inline-flex items-center gap-1"
                    title="Delete Employee"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="hidden lg:block overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase font-semibold">
              <tr>
                <th className="py-3 px-4">Employee</th>
                <th className="py-3 px-4">Designation</th>
                <th className="py-3 px-4">Salary Type</th>
                <th className="py-3 px-4">Base Rate</th>
                <th className="py-3 px-4">Total Earned</th>
                <th className="py-3 px-4">Total Paid</th>
                <th className="py-3 px-4">Outstanding Due</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-400">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-cyan-600" />
                    {i18n.language === 'bn' ? 'লোড হচ্ছে...' : 'Loading employees...'}
                  </td>
                </tr>
              ) : employees.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-400">
                    {i18n.language === 'bn' ? 'কোনো কর্মী পাওয়া যায়নি' : 'No fishery employees found.'}
                  </td>
                </tr>
              ) : (
                employees.map((emp) => (
                  <tr key={emp._id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">{emp.fullName}</div>
                      <div className="text-[11px] font-mono text-cyan-700 flex items-center gap-1.5 mt-0.5">
                        <span className="bg-cyan-50 px-1.5 py-0.2 rounded border border-cyan-200">{emp.employeeCode}</span>
                        <span className="text-slate-400">{emp.mobileNumber}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-700">
                      {emp.designation}
                    </td>
                    <td className="py-3 px-4">
                      <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-semibold ${
                        emp.salaryType === 'DAILY_WAGE'
                          ? 'bg-amber-50 text-amber-800 border border-amber-200'
                          : 'bg-indigo-50 text-indigo-800 border border-indigo-200'
                      }`}>
                        {emp.salaryType === 'DAILY_WAGE' ? 'Daily Wage' : 'Monthly Fixed'}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-bold text-slate-800">
                      ₹{emp.baseRate?.toLocaleString('en-IN')}
                      <span className="text-[10px] text-slate-400 font-normal">
                        {emp.salaryType === 'DAILY_WAGE' ? '/day' : '/month'}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-900">
                      ₹{(emp.totalEarnedSalary || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-4 font-semibold text-emerald-700">
                      ₹{(emp.totalPaidAmount || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-4">
                      {(emp.outstandingBalance || 0) > 0 ? (
                        <span className="font-bold text-rose-600">
                          ₹{emp.outstandingBalance.toLocaleString('en-IN')}
                        </span>
                      ) : (
                        <span className="text-slate-400 font-medium">₹0</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <Badge variant={emp.status === 'ACTIVE' ? 'success' : 'default'}>
                        {emp.status}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleViewProfile(emp)}
                          className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                          title="View 360 Profile"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(emp)}
                          className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                          title="Edit Details"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setResettingEmployee(emp);
                            setNewPassword('');
                          }}
                          className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                          title="Reset Password"
                        >
                          <Lock className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(emp)}
                          className={`p-1.5 rounded-lg ${
                            emp.status === 'ACTIVE' ? 'text-rose-600 hover:bg-rose-50' : 'text-emerald-600 hover:bg-emerald-50'
                          }`}
                          title={emp.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                        >
                          <Power className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDeletingEmployee(emp);
                            setForceDeleteEmp(false);
                            setDeleteEmpError('');
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                          title="Delete Employee"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Add Employee Modal */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title={i18n.language === 'bn' ? 'নতুন মৎস্য খামার কর্মী নিবন্ধন' : 'Register New Fishery Employee'}
      >
        <form onSubmit={handleCreateEmployee} className="space-y-4 max-h-[80vh] overflow-y-auto pr-1">
          {formError && (
            <div className="p-3 text-xs bg-rose-50 border border-rose-200 text-rose-700 rounded-lg flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label={i18n.language === 'bn' ? 'কর্মীর পূর্ণ নাম *' : 'Full Name *'}
              placeholder="e.g. Bimal Mondal"
              value={formData.fullName}
              onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
              required
              autoFocus
            />
            <Input
              label={i18n.language === 'bn' ? 'মোবাইল নম্বর (লগইন আইডি) *' : 'Mobile Number (Login ID) *'}
              placeholder="e.g. 9830011223"
              value={formData.mobileNumber}
              onChange={(e) => setFormData({ ...formData, mobileNumber: e.target.value })}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {i18n.language === 'bn' ? 'কাজের পদবী *' : 'Designation *'}
              </label>
              <select
                value={formData.designation}
                onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-cyan-500"
              >
                {DESIGNATION_OPTIONS.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
            <Input
              type="date"
              label={i18n.language === 'bn' ? 'যোগদানের তারিখ *' : 'Joining Date *'}
              value={formData.joiningDate}
              onChange={(e) => setFormData({ ...formData, joiningDate: e.target.value })}
              required
            />
          </div>

          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
            <div className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              {i18n.language === 'bn' ? 'বেতন ও পারিশ্রমিক কাঠামো' : 'Wage & Salary Structure'}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {i18n.language === 'bn' ? 'বেতনের ধরণ *' : 'Salary Type *'}
                </label>
                <select
                  value={formData.salaryType}
                  onChange={(e) => setFormData({ ...formData, salaryType: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-cyan-500 font-medium"
                >
                  <option value="DAILY_WAGE">{i18n.language === 'bn' ? 'দৈনিক মজুরি (Daily Wage)' : 'Daily Wage'}</option>
                  <option value="MONTHLY_FIXED">{i18n.language === 'bn' ? 'মাসিক স্থায়ী বেতন (Monthly Fixed)' : 'Monthly Fixed Salary'}</option>
                </select>
              </div>
              <Input
                type="number"
                min="0"
                step="any"
                label={formData.salaryType === 'DAILY_WAGE' ? (i18n.language === 'bn' ? 'দৈনিক হার (₹/দিন) *' : 'Daily Wage Rate (₹/day) *') : (i18n.language === 'bn' ? 'মাসিক বেতন (₹/মাস) *' : 'Monthly Salary (₹/month) *')}
                placeholder="e.g. 500"
                value={formData.baseRate}
                onChange={(e) => setFormData({ ...formData, baseRate: e.target.value })}
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              type="password"
              label={i18n.language === 'bn' ? 'প্রাথমিক লগইন পাসওয়ার্ড' : 'Initial Login Password'}
              placeholder="Default: Fishery@123"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
            />
            <Input
              label={i18n.language === 'bn' ? 'ঠিকানা (ঐচ্ছিক)' : 'Address (Optional)'}
              placeholder="e.g. Village, P.O."
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {i18n.language === 'bn' ? 'নোট / মন্তব্য (ঐচ্ছিক)' : 'Notes (Optional)'}
            </label>
            <textarea
              rows={2}
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-500"
              placeholder="e.g. Pond #3 morning feeding shift"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setIsAddModalOpen(false)}>
              {i18n.language === 'bn' ? 'বাতিল' : 'Cancel'}
            </Button>
            <Button type="submit" variant="primary" loading={formLoading} className="!bg-cyan-700 hover:!bg-cyan-800 border-none">
              {i18n.language === 'bn' ? 'কর্মী সংরক্ষণ করুন' : 'Register Employee'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Employee Modal */}
      {editingEmployee && (
        <Modal
          isOpen={Boolean(editingEmployee)}
          onClose={() => setEditingEmployee(null)}
          title={`${i18n.language === 'bn' ? 'কর্মী তথ্য সম্পাদনা' : 'Edit Employee'} — ${editingEmployee.employeeCode}`}
        >
          <form onSubmit={handleUpdateEmployee} className="space-y-4">
            {formError && (
              <div className="p-3 text-xs bg-rose-50 border border-rose-200 text-rose-700 rounded-lg">
                {formError}
              </div>
            )}
            <Input
              label={i18n.language === 'bn' ? 'পূর্ণ নাম *' : 'Full Name *'}
              value={formData.fullName}
              onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
              required
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {i18n.language === 'bn' ? 'পদবী *' : 'Designation *'}
                </label>
                <select
                  value={formData.designation}
                  onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                >
                  {DESIGNATION_OPTIONS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {i18n.language === 'bn' ? 'বেতনের ধরণ' : 'Salary Type'}
                </label>
                <select
                  value={formData.salaryType}
                  onChange={(e) => setFormData({ ...formData, salaryType: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                >
                  <option value="DAILY_WAGE">Daily Wage</option>
                  <option value="MONTHLY_FIXED">Monthly Fixed</option>
                </select>
              </div>
            </div>
            <Input
              type="number"
              min="0"
              step="any"
              label={i18n.language === 'bn' ? 'বেতন হার (₹) *' : 'Base Rate (₹) *'}
              value={formData.baseRate}
              onChange={(e) => setFormData({ ...formData, baseRate: e.target.value })}
              required
            />
            <Input
              label={i18n.language === 'bn' ? 'ঠিকানা' : 'Address'}
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setEditingEmployee(null)}>
                {i18n.language === 'bn' ? 'বাতিল' : 'Cancel'}
              </Button>
              <Button type="submit" variant="primary" loading={formLoading} className="!bg-cyan-700 hover:!bg-cyan-800 border-none">
                {i18n.language === 'bn' ? 'আপডেট করুন' : 'Update Details'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Reset Password Modal */}
      {resettingEmployee && (
        <Modal
          isOpen={Boolean(resettingEmployee)}
          onClose={() => setResettingEmployee(null)}
          title={`${i18n.language === 'bn' ? 'পাসওয়ার্ড রিসেট' : 'Reset Password'} — ${resettingEmployee.fullName}`}
        >
          <form onSubmit={handleResetPassword} className="space-y-4">
            <p className="text-xs text-slate-500">
              {i18n.language === 'bn'
                ? `কর্মী ${resettingEmployee.fullName} (${resettingEmployee.mobileNumber}) এর জন্য নতুন লগইন পাসওয়ার্ড দিন:`
                : `Enter a new login password for employee ${resettingEmployee.fullName} (${resettingEmployee.mobileNumber}):`}
            </p>
            <Input
              type="password"
              label={i18n.language === 'bn' ? 'নতুন পাসওয়ার্ড *' : 'New Password *'}
              placeholder="Minimum 6 characters"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              autoFocus
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setResettingEmployee(null)}>
                {i18n.language === 'bn' ? 'বাতিল' : 'Cancel'}
              </Button>
              <Button type="submit" variant="primary" loading={formLoading} className="!bg-cyan-700 hover:!bg-cyan-800 border-none">
                {i18n.language === 'bn' ? 'পাসওয়ার্ড পরিবর্তন করুন' : 'Confirm Password Reset'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* 360° Profile Modal */}
      {selectedEmployee && (
        <Modal
          isOpen={Boolean(selectedEmployee)}
          onClose={() => setSelectedEmployee(null)}
          title={`${i18n.language === 'bn' ? 'কর্মী প্রোফাইল' : 'Employee Profile'} — ${selectedEmployee.employee.fullName}`}
        >
          <div className="space-y-4 text-xs">
            <div className="p-3 bg-slate-50 rounded-xl grid grid-cols-2 gap-2 border border-slate-200">
              <div>
                <span className="text-slate-400">Employee ID: </span>
                <span className="font-mono font-bold text-cyan-800">{selectedEmployee.employee.employeeCode}</span>
              </div>
              <div>
                <span className="text-slate-400">Mobile: </span>
                <span className="font-semibold text-slate-800">{selectedEmployee.employee.mobileNumber}</span>
              </div>
              <div>
                <span className="text-slate-400">Designation: </span>
                <span className="font-semibold text-slate-800">{selectedEmployee.employee.designation}</span>
              </div>
              <div>
                <span className="text-slate-400">Salary Type: </span>
                <span className="font-semibold text-slate-800">{selectedEmployee.employee.salaryType} (₹{selectedEmployee.employee.baseRate})</span>
              </div>
            </div>

            {/* Financial Status */}
            <div className="grid grid-cols-3 gap-2">
              <div className="p-2.5 bg-slate-100 rounded-lg text-center">
                <div className="text-[10px] text-slate-500 uppercase font-semibold">Total Earned</div>
                <div className="text-sm font-bold text-slate-900 mt-0.5">₹{selectedEmployee.employee.totalEarnedSalary}</div>
              </div>
              <div className="p-2.5 bg-emerald-50 rounded-lg text-center border border-emerald-200">
                <div className="text-[10px] text-emerald-700 uppercase font-semibold">Total Paid</div>
                <div className="text-sm font-bold text-emerald-800 mt-0.5">₹{selectedEmployee.employee.totalPaidAmount}</div>
              </div>
              <div className="p-2.5 bg-rose-50 rounded-lg text-center border border-rose-200">
                <div className="text-[10px] text-rose-700 uppercase font-semibold">Outstanding Due</div>
                <div className="text-sm font-bold text-rose-800 mt-0.5">₹{selectedEmployee.employee.outstandingBalance}</div>
              </div>
            </div>

            {/* Recent Payments */}
            <div>
              <div className="font-bold text-slate-800 mb-1.5 flex items-center gap-1">
                <Receipt className="w-3.5 h-3.5 text-cyan-700" />
                <span>Recent Payments</span>
              </div>
              {selectedEmployee.payments.length === 0 ? (
                <div className="text-slate-400 py-2">No payment transactions recorded yet.</div>
              ) : (
                <div className="space-y-1 max-h-40 overflow-y-auto">
                  {selectedEmployee.payments.map((p) => (
                    <div key={p._id} className="p-2 bg-slate-50 rounded border border-slate-100 flex justify-between items-center">
                      <div>
                        <span className="font-mono font-medium">{p.receiptNumber}</span>
                        <span className="text-slate-400 text-[10px] ml-2">{new Date(p.paymentDate).toLocaleDateString()}</span>
                      </div>
                      <div className="font-bold text-emerald-700">₹{p.amount.toLocaleString('en-IN')} ({p.paymentMode})</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </Modal>
      )}

      {/* Conditional Delete Employee Modal */}
      {deletingEmployee && (() => {
        const hasHistory =
          (deletingEmployee.totalEarnedSalary || 0) > 0 ||
          (deletingEmployee.totalPaidAmount || 0) > 0 ||
          (deletingEmployee.outstandingBalance || 0) > 0;

        const handleConfirmDeleteEmployee = async () => {
          try {
            setDeleteEmpLoading(true);
            setDeleteEmpError('');
            await fisheryService.deleteEmployee(deletingEmployee._id, forceDeleteEmp);
            setDeletingEmployee(null);
            setForceDeleteEmp(false);
            fetchEmployees();
          } catch (err) {
            setDeleteEmpError(err.message || err.response?.data?.message || 'Failed to delete employee.');
          } finally {
            setDeleteEmpLoading(false);
          }
        };

        return (
          <Modal
            isOpen={Boolean(deletingEmployee)}
            onClose={() => !deleteEmpLoading && setDeletingEmployee(null)}
            title={i18n.language === 'bn' ? 'মৎস্য কর্মী ডিলিট নিশ্চিত করুন' : 'Delete Fishery Employee'}
          >
            <div className="space-y-4 text-xs">
              {deleteEmpError && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{deleteEmpError}</span>
                </div>
              )}

              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-500">Employee:</span>
                  <strong className="text-slate-900">{deletingEmployee.fullName} ({deletingEmployee.employeeCode})</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Total Earned:</span>
                  <strong className="font-mono">₹{Number(deletingEmployee.totalEarnedSalary || 0).toLocaleString('en-IN')}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Total Paid:</span>
                  <strong className="font-mono text-emerald-700">₹{Number(deletingEmployee.totalPaidAmount || 0).toLocaleString('en-IN')}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Outstanding Due:</span>
                  <strong className="font-mono text-rose-700">₹{Number(deletingEmployee.outstandingBalance || 0).toLocaleString('en-IN')}</strong>
                </div>
              </div>

              {hasHistory ? (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 space-y-2">
                  <div className="font-bold">
                    Condition Alert: This employee has recorded earnings/payments.
                  </div>
                  <p className="text-[11px] text-amber-800">
                    Deleting this employee will permanently delete their portal login, attendance logs, payroll slips, and payment receipts.
                  </p>
                  <label className="flex items-center gap-2 font-bold text-rose-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={forceDeleteEmp}
                      onChange={(e) => setForceDeleteEmp(e.target.checked)}
                      className="w-4 h-4 rounded text-rose-600"
                    />
                    <span>Confirm Force Delete Employee &amp; All Linked Records</span>
                  </label>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900">
                  Condition OK: Employee has no earnings or dues. Deleting will cleanly remove their profile and portal login.
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setDeletingEmployee(null)}
                  disabled={deleteEmpLoading}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="danger"
                  loading={deleteEmpLoading}
                  disabled={hasHistory && !forceDeleteEmp}
                  onClick={handleConfirmDeleteEmployee}
                >
                  Delete Employee
                </Button>
              </div>
            </div>
          </Modal>
        );
      })()}
    </div>
  );
};

export default FisheryEmployeesPage;

