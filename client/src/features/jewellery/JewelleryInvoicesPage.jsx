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
import JewelleryAdvancePrintModal from './JewelleryAdvancePrintModal';
import { formatBillDateTime } from '../../utils/dateFormat';

const JewelleryInvoicesPage = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const isBengali = i18n.language === 'bn';

  const [activeTab, setActiveTab] = useState('ORNAMENTS'); // 'ORNAMENTS' | 'ADVANCES'
  const [bills, setBills] = useState([]);
  const [advances, setAdvances] = useState([]);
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

  // Selected Bill / Advance for Print / View
  const [selectedBillForPrint, setSelectedBillForPrint] = useState(null);
  const [selectedAdvanceForPrint, setSelectedAdvanceForPrint] = useState(null);
  const [deletingAdvance, setDeletingAdvance] = useState(null);
  const [forceDeleteAdv, setForceDeleteAdv] = useState(false);
  const [deleteAdvError, setDeleteAdvError] = useState('');
  const [deleteAdvLoading, setDeleteAdvLoading] = useState(false);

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

      const [billsRes, advRes] = await Promise.all([
        jewelleryService.getBills(params),
        jewelleryService.getAdvances({ search, limit: 200 })
      ]);
      if (billsRes.success && billsRes.data) {
        setBills(billsRes.data.bills || []);
        if (billsRes.data.summary) {
          setSummary(billsRes.data.summary);
        }
      }
      if (advRes.success && advRes.data) {
        setAdvances(advRes.data.advances || []);
      }
    } catch (err) {
      console.error('Failed to load jewellery bills:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmDeleteAdvance = async () => {
    if (!deletingAdvance) return;
    try {
      setDeleteAdvLoading(true);
      setDeleteAdvError('');
      const res = await jewelleryService.deleteAdvance(deletingAdvance._id, forceDeleteAdv);
      if (res.success) {
        setDeletingAdvance(null);
        setForceDeleteAdv(false);
        fetchBills();
      }
    } catch (err) {
      setDeleteAdvError(err.message || err.response?.data?.message || 'Could not delete advance bill.');
    } finally {
      setDeleteAdvLoading(false);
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

      {/* Tab Switcher: Ornament Bills vs Individual Advance Bills */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex bg-slate-200/80 p-1 rounded-xl w-fit">
          <button
            type="button"
            onClick={() => setActiveTab('ORNAMENTS')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
              activeTab === 'ORNAMENTS' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {isBengali ? `গহনার বিল (${bills.length})` : `Ornament Bills (${bills.length})`}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('ADVANCES')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
              activeTab === 'ADVANCES' ? 'bg-white text-amber-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {isBengali ? `ব্যক্তিগত অগ্রিম বিল (${advances.length})` : `Individual Advance Bills (${advances.length})`}
          </button>
        </div>
        {activeTab === 'ADVANCES' && (
          <Button
            size="sm"
            onClick={() => navigate('/jewellery/customers')}
            className="bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold"
          >
            <Wallet className="w-3.5 h-3.5 mr-1.5" />
            {isBengali ? '+ নতুন অগ্রিম বিল তৈরি' : '+ New Advance Bill'}
          </Button>
        )}
      </div>

      {/* Filter and Search Bar */}
      <Card>
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              className="w-full h-10 pl-9 pr-3 border border-slate-200 rounded-xl text-xs bg-white text-slate-800 placeholder-slate-400 focus:ring-2 focus:ring-amber-500"
              placeholder={
                activeTab === 'ADVANCES'
                  ? (isBengali ? 'অগ্রিম বিল নং, গ্রাহকের নাম বা মোবাইল দিয়ে খুঁজুন...' : 'Search advance bill #, customer name, mobile...')
                  : (isBengali ? 'বিল নং, গ্রাহকের নাম, মোবাইল বা অলঙ্কারের নাম দিয়ে খুঁজুন...' : 'Search bill #, customer name, mobile, ornament...')
              }
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          {activeTab === 'ORNAMENTS' && (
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
          )}
        </div>

        {/* INDIVIDUAL ADVANCE BILLS TABLE & MOBILE CARDS */}
        {activeTab === 'ADVANCES' ? (
          <div className="mt-4">
            {/* Mobile Card View */}
            <div className="lg:hidden divide-y divide-slate-100">
              {loading ? (
                <div className="text-center py-10 text-slate-400 text-xs">Loading advance bills...</div>
              ) : advances.length === 0 ? (
                <div className="text-center py-10 text-slate-400 text-xs">
                  {isBengali ? 'কোনো অগ্রিম বিল পাওয়া যায়নি।' : 'No individual advance bills found.'}
                </div>
              ) : (
                advances.map((adv) => {
                  const { formattedDate, formattedTime } = formatBillDateTime(adv.advanceDate, adv.createdAt);
                  return (
                    <div key={adv._id} className="p-3.5 space-y-2 bg-white text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-mono font-bold text-amber-800">{adv.receiptNumber}</div>
                          <div className="font-bold text-slate-900 text-sm">{adv.customerName}</div>
                          <div className="text-[11px] text-slate-500">
                            {adv.address || adv.customerId?.address || '—'} {adv.customerMobile ? `• ${adv.customerMobile}` : ''}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-mono font-black text-emerald-700 text-sm">
                            ₹{Number(adv.amount || 0).toLocaleString('en-IN')}
                          </div>
                          <span className="inline-block px-1.5 py-0.5 rounded bg-slate-100 text-[10px] font-bold uppercase text-slate-700 mt-0.5">
                            {adv.paymentMethod}
                          </span>
                        </div>
                      </div>
                      <div className="flex flex-wrap justify-between gap-1 text-[11px] text-slate-500 bg-slate-50 px-2.5 py-1.5 rounded-lg">
                        <span>{adv.purpose || 'Jewellery Order Advance'}</span>
                        <span>{formattedDate} • {formattedTime}</span>
                      </div>
                      <div className="flex items-center justify-end gap-1.5 pt-0.5">
                        <button
                          type="button"
                          onClick={() => setSelectedAdvanceForPrint(adv)}
                          className="px-2.5 py-1.5 text-[11px] font-bold bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 rounded-lg inline-flex items-center gap-1"
                        >
                          <Printer className="w-3.5 h-3.5 text-amber-700" />
                          {isBengali ? 'বিল প্রিন্ট' : 'Advance Bill'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDeletingAdvance(adv);
                            setForceDeleteAdv(false);
                            setDeleteAdvError('');
                          }}
                          className="px-2.5 py-1.5 text-[11px] font-bold text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 rounded-lg inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Delete
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="hidden lg:block overflow-x-auto -mx-3.5 sm:mx-0 px-3.5 sm:px-0">
            {loading ? (
              <div className="text-center py-12 text-slate-400 text-xs">Loading advance bills...</div>
            ) : advances.length === 0 ? (
              <div className="text-center py-12 text-slate-400 text-xs">
                {isBengali ? 'কোনো অগ্রিম বিল পাওয়া যায়নি।' : 'No individual advance bills found.'}
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-xs min-w-[760px]">
                <thead>
                  <tr className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                    <th className="py-3 px-4">{isBengali ? 'তারিখ ও সময়' : 'Date & Time'}</th>
                    <th className="py-3 px-4">{isBengali ? 'অগ্রিম বিল নং' : 'Advance Bill No'}</th>
                    <th className="py-3 px-4">{isBengali ? 'গ্রাহক ও ঠিকানা' : 'Customer & Address'}</th>
                    <th className="py-3 px-4">{isBengali ? 'অর্ডার / উদ্দেশ্য' : 'Order / Purpose'}</th>
                    <th className="py-3 px-4">{isBengali ? 'পেমেন্ট ও স্টাফ' : 'Mode & Staff'}</th>
                    <th className="py-3 px-4 text-right text-emerald-800">{isBengali ? 'অগ্রিম টাকা' : 'Advance Amount'}</th>
                    <th className="py-3 px-4 text-right">{isBengali ? 'অ্যাকশন' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {advances.map((adv) => {
                    const { formattedDate, formattedTime } = formatBillDateTime(adv.advanceDate, adv.createdAt);
                    return (
                      <tr key={adv._id} className="hover:bg-amber-50/20 transition-colors">
                        <td className="py-3.5 px-4 whitespace-nowrap text-slate-600">
                          <div>{formattedDate}</div>
                          <div className="text-[10px] text-slate-400">{formattedTime}</div>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap font-mono font-bold text-amber-800">
                          {adv.receiptNumber}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-slate-900">{adv.customerName}</div>
                          <div className="text-[11px] text-slate-500">
                            {adv.address || adv.customerId?.address || '—'} {adv.customerMobile ? `• ${adv.customerMobile}` : ''}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-slate-700">
                          {adv.purpose || 'Jewellery Order Advance'}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-[10px] font-bold uppercase text-slate-700">
                            {adv.paymentMethod}
                          </span>
                          {adv.recordedBy?.name && (
                            <div className="text-[10px] text-slate-500 mt-0.5">By: {adv.recordedBy.name}</div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono font-black text-emerald-700">
                          ₹{Number(adv.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedAdvanceForPrint(adv)}
                              className="px-2.5 py-1 text-[11px] font-bold bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 rounded-md inline-flex items-center gap-1"
                              title="View & Print Individual Advance Bill"
                            >
                              <Printer className="w-3.5 h-3.5 text-amber-700" />
                              {isBengali ? 'বিল প্রিন্ট' : 'Advance Bill'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setDeletingAdvance(adv);
                                setForceDeleteAdv(false);
                                setDeleteAdvError('');
                              }}
                              className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                              title={isBengali ? 'অগ্রিম বিল ডিলিট করুন' : 'Delete Advance Bill'}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
            </div>
          </div>
        ) : (
        /* Ornament Bills Mobile Cards + Desktop Table */
        <div className="mt-4">
          <div className="lg:hidden divide-y divide-slate-100">
            {loading ? (
              <div className="text-center py-10 text-slate-400 text-xs">Loading bills...</div>
            ) : bills.length === 0 ? (
              <div className="text-center py-10 text-slate-400 text-xs">
                {isBengali ? 'কোনো জুয়েলারি বিল পাওয়া যায়নি।' : 'No jewellery bills found.'}
              </div>
            ) : (
              bills.map((b) => (
                <div key={b._id} className="p-3.5 space-y-2.5 bg-white text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-mono font-bold text-amber-950">{b.billNumber}</div>
                      <div className="font-bold text-slate-900 text-sm">{b.customerName}</div>
                      <div className="text-[11px] text-slate-500">
                        {b.address || b.village || '—'} {b.customerMobile ? `• ${b.customerMobile}` : ''}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        b.paymentStatus === 'PAID'
                          ? 'bg-emerald-100 text-emerald-800'
                          : b.paymentStatus === 'PARTIAL'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}>
                        {b.paymentStatus}
                      </span>
                      <div className="text-[10px] text-slate-500 mt-1">
                        {new Date(b.billDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                      </div>
                    </div>
                  </div>

                  <div className="text-[11px] text-slate-700 truncate bg-slate-50 px-2.5 py-1.5 rounded-lg">
                    {b.items?.map((it) => it.ornamentType).join(', ') || '—'} ({Number(b.totalNetGoldWeight || 0).toFixed(3)}g)
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center bg-amber-50/40 p-2 rounded-lg">
                    <div>
                      <span className="text-[10px] text-slate-500 block">Total</span>
                      <strong className="font-mono text-slate-900">₹{Number(b.finalBillAmount || 0).toLocaleString('en-IN')}</strong>
                    </div>
                    <div>
                      <span className="text-[10px] text-emerald-700 block">Paid</span>
                      <strong className="font-mono text-emerald-800">₹{Number(b.instantPaidAmount || 0).toLocaleString('en-IN')}</strong>
                      {Number(b.advanceAdjusted || 0) > 0 && (
                        <div className="text-[9px] text-teal-700 font-bold">+Adv ₹{Number(b.advanceAdjusted).toLocaleString('en-IN')}</div>
                      )}
                    </div>
                    <div>
                      <span className="text-[10px] text-rose-700 block">Due</span>
                      <strong className="font-mono text-rose-700">₹{Number(b.remainingDueAmount || 0).toLocaleString('en-IN')}</strong>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    {b.remainingDueAmount > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setBillForPayDue(b);
                          setPayAmount(String(b.remainingDueAmount));
                          setPayDueModalOpen(true);
                        }}
                        className="px-2.5 py-1.5 text-[11px] font-bold text-rose-700 bg-rose-50 rounded-lg border border-rose-200"
                      >
                        {isBengali ? 'বাকি নিন' : 'Pay Due'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setSelectedBillForPrint(b)}
                      className="px-2.5 py-1.5 text-[11px] font-bold text-amber-900 bg-amber-50 border border-amber-200 rounded-lg inline-flex items-center gap-1"
                    >
                      <Printer className="w-3.5 h-3.5 text-amber-700" /> Print
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate(`/jewellery/billing?edit=${b._id}`, { state: { editBill: b } })}
                      className="p-1.5 text-blue-700 bg-blue-50 border border-blue-200 rounded-lg"
                      title={isBengali ? 'ইনভয়েস এডিট করুন' : 'Edit Invoice'}
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteError('');
                        setDeletingBill(b);
                      }}
                      className="ml-auto p-1.5 text-rose-600 bg-rose-50 border border-rose-200 rounded-lg"
                      title={isBengali ? 'ইনভয়েস ডিলিট করুন' : 'Delete Invoice'}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="hidden lg:block overflow-x-auto -mx-3.5 sm:mx-0 px-3.5 sm:px-0">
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
        </div>
        )}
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

      {/* Conditional Delete Advance Modal */}
      <Modal
        isOpen={!!deletingAdvance}
        onClose={() => !deleteAdvLoading && setDeletingAdvance(null)}
        title={isBengali ? 'অগ্রিম বিল ডিলিট নিশ্চিত করুন' : 'Delete Individual Advance Bill'}
      >
        {deletingAdvance && (() => {
          const custAvail = Number(deletingAdvance.customerId?.advanceBalance ?? 0);
          const hasUsed = typeof deletingAdvance.customerId === 'object' && deletingAdvance.customerId !== null && custAvail + 0.01 < Number(deletingAdvance.amount || 0);
          return (
            <div className="space-y-4 text-xs">
              {deleteAdvError && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{deleteAdvError}</span>
                </div>
              )}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-500">Advance Bill No:</span>
                  <strong className="font-mono text-amber-800">{deletingAdvance.receiptNumber}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Customer:</span>
                  <strong className="text-slate-900">{deletingAdvance.customerName}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Amount:</span>
                  <strong className="font-mono text-emerald-700">₹{Number(deletingAdvance.amount || 0).toLocaleString('en-IN')}</strong>
                </div>
              </div>
              {hasUsed ? (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 space-y-2">
                  <div className="font-bold">
                    Part of this advance has already been used in billing (Remaining unredeemed: ₹{custAvail.toLocaleString('en-IN')}).
                  </div>
                  <label className="flex items-center gap-2 font-bold text-rose-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={forceDeleteAdv}
                      onChange={(e) => setForceDeleteAdv(e.target.checked)}
                      className="w-4 h-4 rounded text-rose-600"
                    />
                    <span>Force delete anyway (reset remaining advance balance to ₹0)</span>
                  </label>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900">
                  Condition OK: Deleting will safely remove ₹{Number(deletingAdvance.amount || 0).toLocaleString('en-IN')} from the customer's unredeemed advance balance.
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <Button type="button" variant="outline" onClick={() => setDeletingAdvance(null)} disabled={deleteAdvLoading}>
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="danger"
                  onClick={handleConfirmDeleteAdvance}
                  loading={deleteAdvLoading}
                  disabled={hasUsed && !forceDeleteAdv}
                >
                  Delete Advance Bill
                </Button>
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* Bill Print Modal */}
      {selectedBillForPrint && (
        <JewelleryBillPrintModal
          isOpen={!!selectedBillForPrint}
          onClose={() => setSelectedBillForPrint(null)}
          bill={selectedBillForPrint}
        />
      )}

      {/* Individual Advance Bill Print Modal */}
      {selectedAdvanceForPrint && (
        <JewelleryAdvancePrintModal
          isOpen={!!selectedAdvanceForPrint}
          onClose={() => setSelectedAdvanceForPrint(null)}
          advance={selectedAdvanceForPrint}
        />
      )}
    </div>
  );
};

export default JewelleryInvoicesPage;
