import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import {
  Sparkles,
  Plus,
  Printer,
  Search,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Phone,
  Calendar,
  CreditCard,
  Building2,
  X,
  Wallet,
  Eye,
  ShieldCheck,
  Scale,
  Edit2,
  Trash2
} from 'lucide-react';
import { jewelleryService } from '../../services/jewelleryService';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Modal from '../../components/common/Modal';
import Badge from '../../components/common/Badge';
import JewelleryBillPrintModal from './JewelleryBillPrintModal';

const JewelleryInvoicesPage = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const isBengali = i18n.language === 'bn';

  const [bills, setBills] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [summary, setSummary] = useState({
    totalSalesRevenue: 0,
    totalPaidAmount: 0,
    totalDueReceivable: 0,
    totalGoldWeightGrams: 0,
    totalSilverWeightGrams: 0,
    totalMakingCharges: 0,
    totalOldGoldExchanged: 0
  });

  // Selected Bill for Print / View
  const [selectedBillForPrint, setSelectedBillForPrint] = useState(null);

  // Pay Due Modal
  const [payDueModalOpen, setPayDueModalOpen] = useState(false);
  const [billForPayDue, setBillForPayDue] = useState(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('CASH');
  const [payRef, setPayRef] = useState('');
  const [payLoading, setPayLoading] = useState(false);
  const [payError, setPayError] = useState('');

  // Delete Bill Modal
  const [deletingBill, setDeletingBill] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const fetchBills = async () => {
    try {
      setLoading(true);
      const params = {};
      if (search) params.search = search;
      if (statusFilter) params.paymentStatus = statusFilter;

      const res = await jewelleryService.getBills(params);
      if (res.success && res.data) {
        setBills(res.data.bills || []);
        if (res.data.summary) {
          setSummary(res.data.summary);
        }
      }
    } catch (err) {
      console.error('Failed to load jewellery bills:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBills();
  }, [search, statusFilter]);

  const handlePayDueSubmit = async (e) => {
    e.preventDefault();
    setPayError('');

    const val = Number(payAmount);
    if (!val || val <= 0) {
      setPayError(isBengali ? 'টাকার পরিমাণ আবশ্যক' : 'Payment amount is required');
      return;
    }

    if (val > billForPayDue.remainingDueAmount) {
      setPayError(isBengali ? 'টাকার পরিমাণ অবশিষ্ট বকেয়ার চেয়ে বেশি হতে পারে না' : 'Amount cannot exceed remaining due');
      return;
    }

    try {
      setPayLoading(true);
      const res = await jewelleryService.payBillDue(billForPayDue._id, {
        amount: val,
        paymentMethod: payMethod,
        transactionRef: payRef
      });

      if (res.success) {
        setPayDueModalOpen(false);
        setBillForPayDue(null);
        setPayAmount('');
        setPayRef('');
        fetchBills();
      } else {
        setPayError(res.message || 'Failed to record payment');
      }
    } catch (err) {
      setPayError(err.response?.data?.message || 'Server error while recording payment');
    } finally {
      setPayLoading(false);
    }
  };

  const handleDeleteBill = async () => {
    if (!deletingBill) return;
    try {
      setDeleteLoading(true);
      setDeleteError('');
      const res = await jewelleryService.deleteBill(deletingBill._id);
      if (res.success) {
        setDeletingBill(null);
        fetchBills();
      } else {
        setDeleteError(res.message || 'Failed to delete invoice');
      }
    } catch (err) {
      setDeleteError(err.message || err.response?.data?.message || 'Failed to delete jewellery bill');
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-amber-700 uppercase tracking-wider bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
              {isBengali ? 'মা বিশালাক্ষী জুয়েলারি' : 'Jewellery Works'}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 mt-1 flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-amber-600 shrink-0" />
            <span>{isBengali ? 'কম্পিউটারাইজড জুয়েলারি ইনভয়েস ও মেমো' : 'Computerized Bills & Tax Invoices'}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {isBengali
              ? 'বিক্রিত হলমার্কযুক্ত সোনার ও রূপার অলঙ্কারের মেমো তালিকা, বকেয়া দেনা ও প্রিন্ট রেকর্ড'
              : 'Archive of computerized jewellery bills, payment history, and reprint'}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="primary"
            icon={Plus}
            onClick={() => navigate('/jewellery/billing')}
            className="bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs"
          >
            {isBengali ? '+ নতুন কম্পিউটারাইজড বিল' : '+ New Jewellery Bill'}
          </Button>

          <button
            type="button"
            onClick={fetchBills}
            className="p-2 border border-slate-200 rounded-xl hover:bg-slate-50 text-slate-600"
            title="Refresh"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* KPI 4 Cards Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Turnover */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs border-l-4 border-l-amber-600">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
            {isBengali ? 'মোট বিক্রয় রাজস্ব (Turnover)' : 'Total Sales Turnover'}
          </span>
          <div className="text-xl font-black font-mono text-slate-900 mt-1">
            ₹{Number(summary.totalSalesRevenue || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </div>
          <div className="text-[11px] text-slate-500 mt-2 pt-1 border-t border-slate-100 flex justify-between">
            <span>আদায়: ₹{Number(summary.totalPaidAmount || 0).toLocaleString('en-IN')}</span>
            <span className="font-semibold text-amber-700">{bills.length} টি বিল</span>
          </div>
        </div>

        {/* Total Gold Sold */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs border-l-4 border-l-yellow-500">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
            {isBengali ? 'বিক্রিত সোনার ওজন' : 'Gold Weight Sold'}
          </span>
          <div className="text-xl font-black font-mono text-amber-900 mt-1">
            {Number(summary.totalGoldWeightGrams || 0).toFixed(3)} <span className="text-sm font-semibold text-slate-600">g</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-2 pt-1 border-t border-slate-100 flex justify-between">
            <span>রূপা: {Number(summary.totalSilverWeightGrams || 0).toFixed(3)}g</span>
            <span className="text-yellow-700 font-bold">916 BIS Hallmark</span>
          </div>
        </div>

        {/* Total Making Revenue */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs border-l-4 border-l-purple-600">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
            {isBengali ? 'মজুরি আয় (Making Charges)' : 'Making Charge Revenue'}
          </span>
          <div className="text-xl font-black font-mono text-purple-900 mt-1">
            ₹{Number(summary.totalMakingCharges || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </div>
          <div className="text-[11px] text-slate-500 mt-2 pt-1 border-t border-slate-100 flex justify-between">
            <span>পুরানো সোনা বাদ:</span>
            <span className="font-semibold">₹{Number(summary.totalOldGoldExchanged || 0).toLocaleString('en-IN')}</span>
          </div>
        </div>

        {/* Due Receivables */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs border-l-4 border-l-rose-500">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
            {isBengali ? 'গ্রাহক বাকি পাওনা (Due)' : 'Outstanding Receivables'}
          </span>
          <div className="text-xl font-black font-mono text-rose-700 mt-1">
            ₹{Number(summary.totalDueReceivable || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </div>
          <div className="text-[11px] text-slate-500 mt-2 pt-1 border-t border-slate-100 flex justify-between">
            <span>বকেয়া দেনা খাতা</span>
            <span className="text-rose-600 font-bold">খাতা ট্র্যাকিং</span>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <Card>
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              className="w-full h-10 pl-9 pr-3 border border-slate-200 rounded-xl text-xs bg-white text-slate-800 placeholder-slate-400 focus:ring-2 focus:ring-amber-500"
              placeholder={isBengali ? 'বিল নং, গ্রাহকের নাম, মোবাইল বা অলঙ্কারের নাম দিয়ে খুঁজুন...' : 'Search bill #, customer name, mobile, ornament...'}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="w-full sm:w-48">
            <select
              className="w-full h-10 px-3 border border-slate-200 rounded-xl text-xs bg-white text-slate-800 font-medium"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">{isBengali ? 'সকল পেমেন্ট স্ট্যাটাস' : 'All Payment Statuses'}</option>
              <option value="PAID">PAID (পরিশোধিত)</option>
              <option value="PARTIAL">PARTIAL (আংশিক পরিশোধ)</option>
              <option value="DUE">DUE (বাকি)</option>
            </select>
          </div>
        </div>

        {/* Bills Table */}
        <div className="mt-4 overflow-x-auto -mx-3.5 sm:mx-0 px-3.5 sm:px-0">
          {loading ? (
            <div className="text-center py-12 text-slate-400 text-xs">Loading bills...</div>
          ) : bills.length === 0 ? (
            <div className="text-center py-12 text-slate-400 text-xs">
              {isBengali ? 'কোনো জুয়েলারি বিল পাওয়া যায়নি।' : 'No jewellery bills found.'}
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs min-w-[780px]">
              <thead>
                <tr className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                  <th className="py-3 px-4">{isBengali ? 'তারিখ' : 'Date'}</th>
                  <th className="py-3 px-4">{isBengali ? 'বিল নং' : 'Bill No'}</th>
                  <th className="py-3 px-4">{isBengali ? 'গ্রাহক ও ঠিকানা' : 'Customer & Address'}</th>
                  <th className="py-3 px-4">{isBengali ? 'অলঙ্কার সামগ্রী' : 'Ornaments'}</th>
                  <th className="py-3 px-4 text-right">{isBengali ? 'নেট সোনা' : 'Net Gold'}</th>
                  <th className="py-3 px-4 text-right">{isBengali ? 'বিল মূল্য' : 'Total Amount'}</th>
                  <th className="py-3 px-4 text-right text-emerald-800">{isBengali ? 'পরিশোধিত' : 'Paid'}</th>
                  <th className="py-3 px-4 text-right text-rose-700">{isBengali ? 'বাকি দেনা' : 'Due'}</th>
                  <th className="py-3 px-4 text-center">{isBengali ? 'স্ট্যাটাস' : 'Status'}</th>
                  <th className="py-3 px-4 text-right">{isBengali ? 'অ্যাকশন' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bills.map((b) => (
                  <tr key={b._id} className="hover:bg-amber-50/20 transition-colors">
                    <td className="py-3.5 px-4 whitespace-nowrap text-slate-600 font-medium">
                      {new Date(b.billDate).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric'
                      })}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap font-mono font-bold text-amber-950">
                      {b.billNumber}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900">{b.customerName}</div>
                      <div className="text-[11px] text-slate-500">
                        {b.address || b.village || '—'} {b.customerMobile ? `• ${b.customerMobile}` : ''}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-800 truncate max-w-[180px]">
                        {b.items?.map((it) => it.ornamentType).join(', ') || '—'}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {b.items?.length || 1} {isBengali ? 'টি গহনা' : 'items'}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap font-mono font-bold text-amber-900">
                      {Number(b.totalNetGoldWeight || 0).toFixed(3)}g
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap font-bold text-slate-900 font-mono">
                      ₹{Number(b.finalBillAmount || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap font-semibold text-emerald-800 font-mono">
                      <div>₹{Number(b.instantPaidAmount || 0).toLocaleString('en-IN')}</div>
                      {Number(b.advanceAdjusted || 0) > 0 && (
                        <div className="text-[10px] text-teal-700 font-bold">
                          +Adv: ₹{Number(b.advanceAdjusted).toLocaleString('en-IN')}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap font-bold text-rose-700 font-mono">
                      {b.remainingDueAmount > 0 ? `₹${Number(b.remainingDueAmount).toLocaleString('en-IN')}` : '₹0'}
                    </td>
                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        b.paymentStatus === 'PAID'
                          ? 'bg-emerald-100 text-emerald-800'
                          : b.paymentStatus === 'PARTIAL'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}>
                        {b.paymentStatus}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        {b.remainingDueAmount > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setBillForPayDue(b);
                              setPayAmount(String(b.remainingDueAmount));
                              setPayDueModalOpen(true);
                            }}
                            className="px-2 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-50 rounded border border-rose-200"
                            title="Pay Due"
                          >
                            {isBengali ? 'বাকি নিন' : 'Pay Due'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setSelectedBillForPrint(b)}
                          className="p-1.5 text-slate-600 hover:text-amber-800 hover:bg-amber-50 rounded-lg transition-colors"
                          title={isBengali ? 'প্রিন্ট ইনভয়েস' : 'Print Computerized Bill'}
                        >
                          <Printer className="w-4 h-4 text-amber-700" />
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate(`/jewellery/billing?edit=${b._id}`, { state: { editBill: b } })}
                          className="p-1.5 text-slate-600 hover:text-blue-700 hover:bg-blue-50 rounded-lg transition-colors"
                          title={isBengali ? 'ইনভয়েস এডিট করুন' : 'Edit Invoice'}
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteError('');
                            setDeletingBill(b);
                          }}
                          className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                          title={isBengali ? 'ইনভয়েস ডিলিট করুন' : 'Delete Invoice'}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>

      {/* Pay Due Modal */}
      <Modal
        isOpen={payDueModalOpen}
        onClose={() => setPayDueModalOpen(false)}
        title={isBengali ? 'জুয়েলারি বাকি দেনা আদায় রেকর্ড' : 'Record Due Payment Collection'}
      >
        {billForPayDue && (
          <form onSubmit={handlePayDueSubmit} className="space-y-4">
            {payError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{payError}</span>
              </div>
            )}

            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs space-y-1">
              <div>বিল নং: <strong className="font-mono">{billForPayDue.billNumber}</strong></div>
              <div>গ্রাহক: <strong>{billForPayDue.customerName}</strong></div>
              <div>মোট বিল: ₹{Number(billForPayDue.finalBillAmount || 0).toLocaleString('en-IN')}</div>
              <div className="text-rose-700 font-bold">
                অবশিষ্ট বাকি দেনা: ₹{Number(billForPayDue.remainingDueAmount || 0).toLocaleString('en-IN')}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                পরিশোধের পরিমাণ (₹) *
              </label>
              <Input
                type="number"
                min="1"
                max={billForPayDue.remainingDueAmount}
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                required
                className="font-bold text-base font-mono"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  পেমেন্ট মাধ্যম *
                </label>
                <select
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg text-xs bg-white text-slate-800 font-medium"
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value)}
                >
                  <option value="CASH">Cash (নগদ)</option>
                  <option value="UPI">UPI / GPay / PhonePe</option>
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                  <option value="CARD">Card</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  রেফারেন্স / UTR
                </label>
                <Input
                  placeholder="e.g. UTR / Receipt No"
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  className="font-mono text-xs"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <Button type="button" variant="outline" onClick={() => setPayDueModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" loading={payLoading} className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold">
                Confirm Payment
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={!!deletingBill}
        onClose={() => !deleteLoading && setDeletingBill(null)}
        title={isBengali ? 'জুয়েলারি ইনভয়েস ডিলিট নিশ্চিত করুন' : 'Delete Jewellery Invoice'}
      >
        {deletingBill && (
          <div className="space-y-4">
            {deleteError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{deleteError}</span>
              </div>
            )}
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-900 space-y-1">
              <div>
                {isBengali
                  ? `আপনি কি নিশ্চিতভাবে ইনভয়েস "${deletingBill.billNumber}" ডিলিট করতে চান?`
                  : `Are you sure you want to permanently delete invoice "${deletingBill.billNumber}"?`}
              </div>
              <div className="font-semibold">
                {deletingBill.customerName} • ₹{Number(deletingBill.finalBillAmount || 0).toLocaleString('en-IN')}
              </div>
              {deletingBill.customerId && (
                <div className="text-[11px] text-rose-700">
                  {isBengali
                    ? 'সংশ্লিষ্ট গ্রাহকের মোট হিসাব ও বাকি ব্যালেন্স স্বয়ংক্রিয়ভাবে সমন্বয় হবে।'
                    : 'Linked customer purchase and due ledger balances will be adjusted automatically.'}
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <Button type="button" variant="outline" onClick={() => setDeletingBill(null)} disabled={deleteLoading}>
                {isBengali ? 'বাতিল' : 'Cancel'}
              </Button>
              <Button type="button" variant="danger" onClick={handleDeleteBill} loading={deleteLoading}>
                {isBengali ? 'হ্যাঁ, ডিলিট করুন' : 'Delete Invoice'}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Bill Print Modal */}
      {selectedBillForPrint && (
        <JewelleryBillPrintModal
          isOpen={!!selectedBillForPrint}
          onClose={() => setSelectedBillForPrint(null)}
          bill={selectedBillForPrint}
        />
      )}
    </div>
  );
};

export default JewelleryInvoicesPage;
