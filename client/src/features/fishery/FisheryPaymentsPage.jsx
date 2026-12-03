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
  Printer,
  Trash2,
  AlertCircle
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

  // View & Delete Receipt Modals
  const [selectedPayment, setSelectedPayment] = useState(null);
  const [deletingPayment, setDeletingPayment] = useState(null);
  const [deletePayError, setDeletePayError] = useState('');
  const [deletePayLoading, setDeletePayLoading] = useState(false);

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

      {/* Payments List & Table */}
      <Card className="overflow-hidden">
        {/* Mobile Card View */}
        <div className="lg:hidden divide-y divide-slate-100">
          {loading ? (
            <div className="py-8 text-center text-slate-400 text-xs">
              <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-cyan-600" />
              Loading payment records...
            </div>
          ) : payments.length === 0 ? (
            <div className="py-8 text-center text-slate-400 text-xs">No payment records found.</div>
          ) : (
            payments.map((p) => (
              <div key={p._id} className="p-3.5 space-y-2 bg-white text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono font-bold text-cyan-800">{p.receiptNumber}</div>
                    <div className="font-bold text-slate-900 text-sm">{p.employeeName}</div>
                    <div className="text-[11px] text-slate-500">
                      {new Date(p.paymentDate).toLocaleDateString(i18n.language === 'bn' ? 'bn-IN' : 'en-IN')} • {p.paymentMode}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-bold text-emerald-700 text-sm font-mono">₹{p.amount.toLocaleString('en-IN')}</div>
                    {p.utrNumber && <div className="text-[10px] font-mono text-slate-500 mt-0.5">{p.utrNumber}</div>}
                  </div>
                </div>
                {p.notes && (
                  <div className="text-[11px] text-slate-500 bg-slate-50 px-2.5 py-1.5 rounded-lg">{p.notes}</div>
                )}
                <div className="flex items-center justify-end gap-1.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() => setSelectedPayment(p)}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 inline-flex items-center gap-1"
                  >
                    <Eye className="w-3.5 h-3.5" /> View
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDeletingPayment(p);
                      setDeletePayError('');
                    }}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-bold text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 inline-flex items-center gap-1"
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
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedPayment(p)}
                          className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                          title="View Receipt"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDeletingPayment(p);
                            setDeletePayError('');
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                          title="Delete Payment Receipt"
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

      {/* Delete Payment Confirmation Modal */}
      {deletingPayment && (
        <Modal
          isOpen={Boolean(deletingPayment)}
          onClose={() => !deletePayLoading && setDeletingPayment(null)}
          title={i18n.language === 'bn' ? 'পেমেন্ট রসিদ ডিলিট করুন' : 'Delete Salary Payment Receipt'}
        >
          <div className="space-y-4 text-xs">
            {deletePayError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{deletePayError}</span>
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
                <span className="text-slate-500">Amount:</span>
                <strong className="font-mono text-emerald-700">₹{Number(deletingPayment.amount || 0).toLocaleString('en-IN')}</strong>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-950">
              Deleting this receipt will deduct ₹{Number(deletingPayment.amount || 0).toLocaleString('en-IN')} from the employee&apos;s paid total, restore their outstanding due balance, and update any linked payroll statement.
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDeletingPayment(null)}
                disabled={deletePayLoading}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="danger"
                loading={deletePayLoading}
                onClick={async () => {
                  try {
                    setDeletePayLoading(true);
                    setDeletePayError('');
                    await fisheryService.deletePayment(deletingPayment._id);
                    setDeletingPayment(null);
                    fetchPayments();
                  } catch (err) {
                    setDeletePayError(err.message || err.response?.data?.message || 'Failed to delete payment.');
                  } finally {
                    setDeletePayLoading(false);
                  }
                }}
              >
                Delete Receipt
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default FisheryPaymentsPage;

