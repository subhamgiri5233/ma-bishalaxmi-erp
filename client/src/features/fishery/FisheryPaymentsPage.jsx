import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Receipt,
  Search,
  Calendar,
  CreditCard,
  Banknote,
  RefreshCw,
  Eye,
  Printer
} from 'lucide-react';
import { fisheryService } from '../../services/fisheryService';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Modal from '../../components/common/Modal';

const FisheryPaymentsPage = () => {
  const { t, i18n } = useTranslation();

  const [payments, setPayments] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState({ totalDisbursed: 0, count: 0 });

  // Filters
  const [filterEmployeeId, setFilterEmployeeId] = useState('');
  const [filterMode, setFilterMode] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // View Receipt Modal
  const [selectedPayment, setSelectedPayment] = useState(null);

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

  const fetchPayments = async () => {
    try {
      setLoading(true);
      const params = {};
      if (filterEmployeeId) params.employeeId = filterEmployeeId;
      if (filterMode) params.paymentMode = filterMode;
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;

      const res = await fisheryService.getPayments(params);
      if (res.success && res.data) {
        setPayments(res.data.payments || []);
        if (res.data.summary) {
          setSummary(res.data.summary);
        }
      }
    } catch (err) {
      console.error('Failed to load payments:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEmployees();
  }, []);

  useEffect(() => {
    fetchPayments();
  }, [filterEmployeeId, filterMode, startDate, endDate]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Receipt className="w-6 h-6 text-cyan-700" />
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              {i18n.language === 'bn' ? 'মৎস্য খামার পেমেন্ট রেকর্ড' : 'Fishery Payment Records'}
            </h1>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            {i18n.language === 'bn'
              ? 'কর্মীদের প্রদানকৃত সকল নগদ ও অনলাইন বেতনের রসিদ ও লেনদেন ইতিহাস'
              : 'Chronological salary disbursements, cash receipts, and bank UTR records'}
          </p>
        </div>

        <Button
          variant="outline"
          icon={RefreshCw}
          onClick={fetchPayments}
          loading={loading}
        >
          {i18n.language === 'bn' ? 'রিফ্রেশ' : 'Refresh'}
        </Button>
      </div>

      {/* KPI Card */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card className="p-4 border-l-4 border-l-cyan-600">
          <div className="text-xs font-semibold text-slate-500 uppercase">
            {i18n.language === 'bn' ? 'মোট প্রদানকৃত অর্থ' : 'Total Disbursed Amount'}
          </div>
          <div className="text-2xl font-black text-slate-900 mt-1">
            ₹{summary.totalDisbursed.toLocaleString('en-IN')}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Across filtered records</div>
        </Card>

        <Card className="p-4 border-l-4 border-l-emerald-500">
          <div className="text-xs font-semibold text-slate-500 uppercase">
            {i18n.language === 'bn' ? 'মোট লেনদেন সংখ্যা' : 'Total Payment Vouchers'}
          </div>
          <div className="text-2xl font-black text-emerald-700 mt-1">
            {summary.count}
          </div>
          <div className="text-[11px] text-emerald-600 font-medium mt-0.5">Disbursement vouchers issued</div>
        </Card>
      </div>

      {/* Filter Toolbar */}
      <Card className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {i18n.language === 'bn' ? 'কর্মী ফিল্টার' : 'Filter by Employee'}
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
              {i18n.language === 'bn' ? 'পেমেন্ট মাধ্যম' : 'Payment Mode'}
            </label>
            <select
              value={filterMode}
              onChange={(e) => setFilterMode(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-cyan-500"
            >
              <option value="">All Modes</option>
              <option value="CASH">Cash</option>
              <option value="ONLINE">Online (UPI / Bank)</option>
            </select>
          </div>

          <Input
            type="date"
            label={i18n.language === 'bn' ? 'শুরুর তারিখ' : 'From Date'}
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />

          <Input
            type="date"
            label={i18n.language === 'bn' ? 'শেষ তারিখ' : 'To Date'}
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </div>
      </Card>

      {/* Payments Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase font-semibold">
              <tr>
                <th className="py-3 px-4">Receipt #</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Employee</th>
                <th className="py-3 px-4">Amount</th>
                <th className="py-3 px-4">Mode</th>
                <th className="py-3 px-4">Reference / UTR</th>
                <th className="py-3 px-4">Notes</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-cyan-600" />
                    Loading payment records...
                  </td>
                </tr>
              ) : payments.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    No payment records found.
                  </td>
                </tr>
              ) : (
                payments.map((p) => (
                  <tr key={p._id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono font-medium text-slate-800">
                      {p.receiptNumber}
                    </td>
                    <td className="py-3 px-4 text-slate-600 font-medium">
                      {new Date(p.paymentDate).toLocaleDateString(i18n.language === 'bn' ? 'bn-IN' : 'en-IN')}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">{p.employeeName}</div>
                      <div className="text-[10px] text-cyan-700 font-mono">{p.employeeCode}</div>
                    </td>
                    <td className="py-3 px-4 font-bold text-emerald-700 text-sm">
                      ₹{p.amount.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-4">
                      <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold ${
                        p.paymentMode === 'ONLINE'
                          ? 'bg-blue-50 text-blue-700 border border-blue-200'
                          : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      }`}>
                        {p.paymentMode}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-600">
                      {p.utrNumber || '-'}
                    </td>
                    <td className="py-3 px-4 text-slate-400 max-w-xs truncate">
                      {p.notes || '-'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedPayment(p)}
                        className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                        title="View Receipt"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* View Receipt Modal */}
      {selectedPayment && (
        <Modal
          isOpen={Boolean(selectedPayment)}
          onClose={() => setSelectedPayment(null)}
          title={`Payment Receipt — ${selectedPayment.receiptNumber}`}
        >
          <div className="space-y-4 text-xs">
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
              <div className="flex justify-between items-center pb-2 border-b border-slate-200">
                <span className="font-bold text-slate-700">Receipt No:</span>
                <span className="font-mono font-bold text-cyan-800">{selectedPayment.receiptNumber}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Payment Date:</span>
                <span className="font-medium text-slate-800">{new Date(selectedPayment.paymentDate).toLocaleDateString()}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Employee Name:</span>
                <span className="font-bold text-slate-900">{selectedPayment.employeeName} ({selectedPayment.employeeCode})</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Payment Mode:</span>
                <span className="font-bold text-slate-800">{selectedPayment.paymentMode}</span>
              </div>
              {selectedPayment.utrNumber && (
                <div className="flex justify-between items-center">
                  <span className="text-slate-500">Transaction Reference / UTR:</span>
                  <span className="font-mono font-bold text-blue-900">{selectedPayment.utrNumber}</span>
                </div>
              )}
              {selectedPayment.notes && (
                <div className="pt-2 border-t border-slate-200">
                  <span className="text-slate-500 block">Remarks:</span>
                  <span className="text-slate-800 mt-0.5 block">{selectedPayment.notes}</span>
                </div>
              )}
            </div>

            <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 flex justify-between items-center">
              <span className="font-bold text-emerald-900 text-sm">Disbursed Amount:</span>
              <span className="font-black text-emerald-800 text-xl">₹{selectedPayment.amount.toLocaleString('en-IN')}</span>
            </div>

            <div className="flex justify-end pt-2">
              <Button type="button" variant="outline" onClick={() => setSelectedPayment(null)}>
                Close
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default FisheryPaymentsPage;

