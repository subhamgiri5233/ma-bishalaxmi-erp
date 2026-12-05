import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  User,
  Phone,
  MapPin,
  ArrowLeft,
  Printer,
  PlusCircle,
  TrendingUp,
  Receipt,
  FileText,
  CreditCard,
  Banknote,
  PenTool,
  Clock,
  RefreshCw,
  AlertCircle
} from 'lucide-react';
import { customerService } from '../../services/customerService';
import { paymentService } from '../../services/paymentService';
import { useAuth } from '../../context/AuthContext';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Modal from '../../components/common/Modal';
import Badge from '../../components/common/Badge';
import SignaturePad from '../../components/common/SignaturePad';
import CustomerBillingPrintModal from './CustomerBillingPrintModal';

const CustomerProfilePage = () => {
  const { customerId } = useParams();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const { user } = useAuth();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('LEDGER'); // 'LEDGER', 'SALES', 'PAYMENTS'
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);

  // Collect Payment Modal
  const [isPayModalOpen, setIsPayModalOpen] = useState(false);
  const [payAmount, setPayAmount] = useState('');
  const [paymentMode, setPaymentMode] = useState('CASH');
  const [utrNumber, setUtrNumber] = useState('');
  const [receivedBy, setReceivedBy] = useState(user?.name || '');
  const [signatureData, setSignatureData] = useState('');
  const [payNotes, setPayNotes] = useState('');
  const [payLoading, setPayLoading] = useState(false);
  const [payError, setPayError] = useState('');

  const fetchProfile = async () => {
    try {
      setLoading(true);
      const res = await customerService.getCustomerProfile360(customerId);
      if (res.success && res.data) {
        setData(res.data);
      }
    } catch (err) {
      console.error('Failed to fetch customer profile:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (customerId) fetchProfile();
  }, [customerId]);

  const handleOpenPayModal = () => {
    if (!data?.customer) return;
    setPayAmount(String(data.customer.outstandingBalance || ''));
    setPaymentMode('CASH');
    setUtrNumber('');
    setReceivedBy(user?.name || '');
    setSignatureData('');
    setPayNotes('');
    setPayError('');
    setIsPayModalOpen(true);
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    if (!data?.customer) return;
    setPayError('');

    const numAmount = Number(payAmount);
    if (!numAmount || numAmount <= 0) {
      setPayError(i18n.language === 'bn' ? 'সঠিক পেমেন্টের পরিমাণ লিখুন' : 'Please enter a valid amount');
      return;
    }

    if (numAmount > data.customer.outstandingBalance) {
      setPayError(
        i18n.language === 'bn'
          ? `পেমেন্টের পরিমাণ বর্তমান বাকি (₹${data.customer.outstandingBalance}) এর বেশি হতে পারে না`
          : `Amount cannot exceed current balance of ₹${data.customer.outstandingBalance}`
      );
      return;
    }

    if (paymentMode === 'ONLINE' && !utrNumber.trim()) {
      setPayError(i18n.language === 'bn' ? 'অনলাইন পেমেন্টের UTR নম্বর আবশ্যক' : 'UTR Reference is required');
      return;
    }

    try {
      setPayLoading(true);
      const res = await paymentService.recordPayment({
        customerId: data.customer._id,
        amount: numAmount,
        paymentMode,
        utrNumber: utrNumber.trim(),
        receivedBy: receivedBy.trim(),
        signatureData,
        notes: payNotes.trim()
      });

      if (res.success) {
        setIsPayModalOpen(false);
        fetchProfile();
      }
    } catch (err) {
      setPayError(err.message || 'Failed to record payment');
    } finally {
      setPayLoading(false);
    }
  };

  const handlePrintStatement = () => {
    setIsPrintModalOpen(true);
  };

  if (loading) {
    return (
      <div className="py-20 text-center text-slate-500">
        <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-3 text-brand-600" />
        <div>{i18n.language === 'bn' ? 'গ্রাহক খাতা লোড হচ্ছে...' : 'Loading customer profile & ledger...'}</div>
      </div>
    );
  }

  if (!data?.customer) {
    return (
      <div className="py-20 text-center text-slate-500 space-y-4">
        <div>{i18n.language === 'bn' ? 'গ্রাহকের তথ্য পাওয়া যায়নি।' : 'Customer not found.'}</div>
        <Button onClick={() => navigate('/customers')} variant="outline" icon={ArrowLeft}>
          {i18n.language === 'bn' ? 'গ্রাহক তালিকায় ফিরে যান' : 'Back to Customers'}
        </Button>
      </div>
    );
  }

  const { customer, kpis, sales, payments, ledger, ledgerChronological } = data;

  return (
    <div className="space-y-6">
      {/* Top Navigation & Action Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 print:hidden">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/customers')}
            className="p-2 rounded-xl bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight">{customer.name}</h1>
              <span className="font-mono text-xs bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-semibold border border-slate-200">
                {customer.customerId}
              </span>
              {Number(kpis.advanceBalance ?? customer.advanceBalance ?? 0) > 0 && (
                <span className="text-xs bg-amber-50 text-amber-800 px-2.5 py-0.5 rounded-full font-bold border border-amber-200">
                  Advance Available: ₹{Number(kpis.advanceBalance ?? customer.advanceBalance ?? 0).toLocaleString('en-IN')}
                </span>
              )}
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-500 mt-1">
              {customer.mobileNumber && (
                <span className="flex items-center gap-1">
                  <Phone className="w-3 h-3 text-brand-600" />
                  {customer.mobileNumber}
                </span>
              )}
              {customer.address && (
                <span className="flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-slate-400" />
                  {customer.address}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <Button onClick={handlePrintStatement} variant="outline" icon={Printer}>
            {i18n.language === 'bn' ? 'স্টেটমেন্ট প্রিন্ট' : 'Print Statement'}
          </Button>
          {customer.outstandingBalance > 0 && (
            <Button onClick={handleOpenPayModal} variant="primary" icon={PlusCircle}>
              {i18n.language === 'bn' ? 'পেমেন্ট গ্রহণ' : 'Collect Payment'}
            </Button>
          )}
        </div>
      </div>

      {/* Printable Header (Visible only when printing) */}
      <div className="hidden print:block border-b-2 border-slate-900 pb-4 mb-4">
        <div className="text-2xl font-black text-slate-900 leading-tight">মা বিশালাক্ষী এন্টারপ্রাইজ</div>
        <div className="text-xs font-bold text-slate-700 uppercase tracking-wide">MA BISHALAXMI ENTERPRISE</div>
        <div className="text-xs font-semibold text-slate-700">বিল্ডিং মেটেরিয়ালস, ধান ও জেনারেল সাপ্লায়ার্স</div>
        <div className="text-[11px] font-bold text-slate-800">প্রোঃ- বিপ্লব মাইতি, / পরিঃ- পঙ্কজ মাইতি</div>
        <div className="text-[11px] text-slate-600">স্থান ঃ- রাক্ষসখালী হাইস্কুল বাজার, দঃ ২৪ পরগণা - ৭৪৩৩৭১ • M - 8348451793 / 9735647486 (পঙ্কজ) / 8927797623</div>
        <div className="text-sm text-slate-800 font-bold mt-2 pt-1 border-t border-slate-300">Customer Account Statement / গ্রাহক খতিয়ান বিবরণী</div>
        <div className="mt-2 grid grid-cols-2 text-xs">
          <div>
            <strong>Customer:</strong> {customer.name} ({customer.customerId})<br />
            <strong>Mobile:</strong> {customer.mobileNumber || '-'} | <strong>Address:</strong> {customer.address || '-'}
          </div>
          <div className="text-right">
            <strong>Statement Date:</strong> {new Date().toLocaleDateString()}<br />
            <strong>Outstanding Due Balance:</strong> ₹{(customer.outstandingBalance || 0).toLocaleString('en-IN')}
          </div>
        </div>
      </div>

      {/* 4 Financial KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <Card className="p-4 border-l-4 border-l-brand-500">
          <div className="text-xs font-semibold text-slate-500 uppercase">
            {i18n.language === 'bn' ? 'মোট ক্রয় (বিক্রয়)' : 'Lifetime Purchases'}
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1">₹{(kpis.totalPurchasesAmount || 0).toLocaleString('en-IN')}</div>
        </Card>
        <Card className="p-4 border-l-4 border-l-emerald-500">
          <div className="text-xs font-semibold text-slate-500 uppercase">
            {i18n.language === 'bn' ? 'মোট পরিশোধ' : 'Total Amount Paid'}
          </div>
          <div className="text-2xl font-bold text-emerald-700 mt-1">₹{(kpis.totalAmountPaid || 0).toLocaleString('en-IN')}</div>
        </Card>
        <Card className="p-4 border-l-4 border-l-rose-500 bg-rose-50/20">
          <div className="text-xs font-semibold text-rose-800 uppercase">
            {i18n.language === 'bn' ? 'বর্তমান বাকি' : 'Outstanding Due Balance'}
          </div>
          <div className="text-2xl font-black text-rose-700 mt-1">₹{(kpis.outstandingBalance || 0).toLocaleString('en-IN')}</div>
        </Card>
        <Card className="p-4 border-l-4 border-l-blue-500">
          <div className="text-xs font-semibold text-slate-500 uppercase">
            {i18n.language === 'bn' ? 'মোট লেনদেন সংখ্যা' : 'Total Transactions'}
          </div>
          <div className="text-2xl font-bold text-slate-800 mt-1">
            {kpis.totalSalesCount} {i18n.language === 'bn' ? 'বিক্রয়' : 'Sales'} / {kpis.totalPaymentsCount} {i18n.language === 'bn' ? 'পেমেন্ট' : 'Pays'}
          </div>
        </Card>
      </div>

      {/* Tabs Switcher */}
      <div className="border-b border-slate-200 flex gap-4 print:hidden">
        <button
          type="button"
          onClick={() => setActiveTab('LEDGER')}
          className={`pb-3 text-sm font-bold border-b-2 flex items-center gap-1.5 transition-colors ${
            activeTab === 'LEDGER'
              ? 'border-brand-600 text-brand-700'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>{i18n.language === 'bn' ? 'চলমান খতিয়ান (Running Ledger)' : 'Running Ledger'}</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('SALES')}
          className={`pb-3 text-sm font-bold border-b-2 flex items-center gap-1.5 transition-colors ${
            activeTab === 'SALES'
              ? 'border-brand-600 text-brand-700'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          <TrendingUp className="w-4 h-4" />
          <span>{i18n.language === 'bn' ? 'বিক্রয় ইনভয়েস ইতিহাস' : 'Sales History'} ({sales.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('PAYMENTS')}
          className={`pb-3 text-sm font-bold border-b-2 flex items-center gap-1.5 transition-colors ${
            activeTab === 'PAYMENTS'
              ? 'border-brand-600 text-brand-700'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          <Receipt className="w-4 h-4" />
          <span>{i18n.language === 'bn' ? 'পেমেন্ট রসিদ খতিয়ান' : 'Payment Receipts'} ({payments.length})</span>
        </button>
      </div>

      {/* TAB 1: RUNNING LEDGER TABLE */}
      {activeTab === 'LEDGER' && (
        <Card className="overflow-hidden">
          <div className="p-4 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
            <div className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
              {i18n.language === 'bn' ? 'সময়ভিত্তিক চলমান খতিয়ান ও ব্যালেন্স হিসাব' : 'Chronological Debit / Credit Ledger'}
            </div>
            <div className="text-xs text-slate-500">
              {i18n.language === 'bn' ? 'ডেবিট = বিক্রয় (+বাকি) | ক্রেডিট = পেমেন্ট (-বাকি)' : 'Debit = Sale (+Due) | Credit = Payment (-Due)'}
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase tracking-wider">
                  <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'তারিখ' : 'Date'}</th>
                  <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'ধরন' : 'Type'}</th>
                  <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'রেফারেন্স #' : 'Ref Voucher #'}</th>
                  <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'লেনদেনের বিবরণ' : 'Description'}</th>
                  <th className="py-3.5 px-4 text-rose-700">{i18n.language === 'bn' ? 'ডেবিট (বিক্রয়)' : 'Debit (Sale)'}</th>
                  <th className="py-3.5 px-4 text-emerald-700">{i18n.language === 'bn' ? 'ক্রেডিট (পরিশোধ)' : 'Credit (Pay)'}</th>
                  <th className="py-3.5 px-4 text-right font-bold text-slate-900">{i18n.language === 'bn' ? 'চলমান বাকি (Balance)' : 'Running Balance'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {ledger.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      {i18n.language === 'bn' ? 'কোনো লেনদেন রেকর্ড নেই।' : 'No transactions recorded yet.'}
                    </td>
                  </tr>
                ) : (
                  ledger.map((item) => (
                    <tr key={item._id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 text-slate-600 text-xs">
                        {new Date(item.date).toLocaleDateString(i18n.language === 'bn' ? 'bn-IN' : 'en-IN')}
                      </td>
                      <td className="py-3 px-4">
                        {item.type === 'SALE' ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                            SALE
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                            PAYMENT
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900">
                        {item.referenceNumber}
                      </td>
                      <td className="py-3 px-4 text-slate-700 text-xs font-medium">
                        {item.description}
                      </td>
                      <td className="py-3 px-4 font-bold text-rose-600">
                        {item.debit > 0 ? `₹${item.debit.toLocaleString('en-IN')}` : '-'}
                      </td>
                      <td className="py-3 px-4 font-bold text-emerald-700">
                        {item.credit > 0 ? `₹${item.credit.toLocaleString('en-IN')}` : '-'}
                      </td>
                      <td className="py-3 px-4 text-right font-black text-slate-900">
                        ₹{item.runningBalance?.toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* TAB 2: SALES HISTORY */}
      {activeTab === 'SALES' && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase tracking-wider">
                  <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'ইনভয়েস #' : 'Invoice #'}</th>
                  <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'তারিখ' : 'Date'}</th>
                  <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'ক্যাটাগরি' : 'Category'}</th>
                  <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'পরিমাণ' : 'Quantity'}</th>
                  <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'বিক্রয় দর' : 'Rate'}</th>
                  <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'মোট মূল্য' : 'Total Amount'}</th>
                  <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'জমা' : 'Paid'}</th>
                  <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'বাকি' : 'Due'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {sales.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-400">
                      {i18n.language === 'bn' ? 'কোনো বিক্রয় ইনভয়েস নেই।' : 'No sales invoices recorded.'}
                    </td>
                  </tr>
                ) : (
                  sales.map((s) => (
                    <tr key={s._id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 font-mono font-medium text-slate-900">{s.invoiceNumber}</td>
                      <td className="py-3 px-4 text-slate-600 text-xs">{new Date(s.salesDate).toLocaleDateString()}</td>
                      <td className="py-3 px-4 font-semibold text-slate-800">{s.categoryName}</td>
                      <td className="py-3 px-4 font-medium text-slate-800">{Number(s.quantity || 0).toLocaleString('en-IN')} {s.unit}</td>
                      <td className="py-3 px-4 text-slate-600">₹{Number(s.sellingRate || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                      <td className="py-3 px-4 font-bold text-slate-900">₹{s.totalAmount?.toLocaleString('en-IN')}</td>
                      <td className="py-3 px-4 text-emerald-700 font-semibold">₹{s.amountPaid?.toLocaleString('en-IN')}</td>
                      <td className="py-3 px-4 text-rose-600 font-bold">
                        {s.dueAmount > 0 ? `₹${s.dueAmount?.toLocaleString('en-IN')}` : '-'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* TAB 3: PAYMENT RECEIPTS */}
      {activeTab === 'PAYMENTS' && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase tracking-wider">
                  <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'রসিদ #' : 'Receipt #'}</th>
                  <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'তারিখ' : 'Date'}</th>
                  <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'পরিমাণ' : 'Amount'}</th>
                  <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'মাধ্যম' : 'Mode'}</th>
                  <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'উৎস' : 'Source'}</th>
                  <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'রেফারেন্স / UTR' : 'Ref / UTR'}</th>
                  <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'ডিজিটাল স্বাক্ষর' : 'Signature'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {payments.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      {i18n.language === 'bn' ? 'কোনো পেমেন্ট রসিদ নেই।' : 'No payment receipts found.'}
                    </td>
                  </tr>
                ) : (
                  payments.map((p) => (
                    <tr key={p._id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 font-mono font-medium text-slate-900">{p.receiptNumber}</td>
                      <td className="py-3 px-4 text-slate-600 text-xs">{new Date(p.paymentDate).toLocaleDateString()}</td>
                      <td className="py-3 px-4 font-bold text-emerald-700">₹{p.amount?.toLocaleString('en-IN')}</td>
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-700">
                          {p.paymentMode === 'ONLINE' ? <CreditCard className="w-3.5 h-3.5 text-blue-600" /> : <Banknote className="w-3.5 h-3.5 text-emerald-600" />}
                          <span>{p.paymentMode}</span>
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-500">
                        {p.paymentSource === 'SALE_INSTANT' ? (i18n.language === 'bn' ? 'বিক্রয়ের সময়' : 'At Sale') : (i18n.language === 'bn' ? 'বকেয়া আদায়' : 'Due Collection')}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-600">{p.utrNumber || '-'}</td>
                      <td className="py-3 px-4">
                        {p.signatureData ? (
                          <img src={p.signatureData} alt="Signature" className="h-8 max-w-24 object-contain border rounded bg-slate-50 p-0.5" />
                        ) : (
                          <span className="text-slate-400 text-xs">-</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Collect Payment Modal */}
      <Modal
        isOpen={isPayModalOpen}
        onClose={() => setIsPayModalOpen(false)}
        title={`${i18n.language === 'bn' ? 'বকেয়া পেমেন্ট গ্রহণ' : 'Collect Due Payment'} — ${customer.name}`}
      >
        <form onSubmit={handleRecordPayment} className="space-y-4 max-h-[80vh] overflow-y-auto pr-1">
          {payError && (
            <div className="p-3 text-xs bg-rose-50 border border-rose-200 text-rose-700 rounded-lg flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
              <span>{payError}</span>
            </div>
          )}

          <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 flex justify-between items-center">
            <div>
              <div className="text-xs font-medium text-rose-800">
                {i18n.language === 'bn' ? 'বর্তমান বকেয়া বাকি (Current Due):' : 'Current Due:'}
              </div>
              <div className="text-2xl font-black text-rose-700 mt-0.5">
                ₹{customer.outstandingBalance?.toLocaleString('en-IN')}
              </div>
            </div>
            <div className="font-mono text-xs text-rose-600 font-bold">{customer.customerId}</div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {i18n.language === 'bn' ? 'জমা নেওয়ার পরিমাণ (₹) *' : 'Amount to Collect (₹) *'}
            </label>
            <input
              type="number"
              step="any"
              min="0.01"
              max={customer.outstandingBalance}
              placeholder="e.g. 3000"
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
              className="w-full px-3 py-2 text-base font-bold text-slate-900 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
              required
              autoFocus
            />
          </div>

          <div className="border border-slate-200 rounded-xl p-3 bg-slate-50 space-y-3">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPaymentMode('CASH')}
                className={`flex-1 py-1.5 px-3 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 ${
                  paymentMode === 'CASH'
                    ? 'bg-white border-brand-500 text-brand-700 shadow-2xs'
                    : 'bg-slate-100 border-slate-200 text-slate-600'
                }`}
              >
                <Banknote className="w-3.5 h-3.5" />
                <span>{i18n.language === 'bn' ? 'নগদ ক্যাশ (স্বাক্ষর সহ)' : 'Offline Cash'}</span>
              </button>
              <button
                type="button"
                onClick={() => setPaymentMode('ONLINE')}
                className={`flex-1 py-1.5 px-3 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 ${
                  paymentMode === 'ONLINE'
                    ? 'bg-white border-brand-500 text-brand-700 shadow-2xs'
                    : 'bg-slate-100 border-slate-200 text-slate-600'
                }`}
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>{i18n.language === 'bn' ? 'অনলাইন (UPI / UTR)' : 'Online (UPI / UTR)'}</span>
              </button>
            </div>

            {paymentMode === 'ONLINE' ? (
              <Input
                label={i18n.language === 'bn' ? 'UTR রেফারেন্স নম্বর *' : 'Transaction UTR Number *'}
                placeholder="e.g. UTR-HDFC-998877"
                value={utrNumber}
                onChange={(e) => setUtrNumber(e.target.value)}
                required
              />
            ) : (
              <div className="space-y-3 bg-white p-3 rounded-lg border border-slate-200">
                <Input
                  label={i18n.language === 'bn' ? 'অর্থ গ্রহণকারী কর্মী' : 'Cash Received By'}
                  value={receivedBy}
                  onChange={(e) => setReceivedBy(e.target.value)}
                />
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {i18n.language === 'bn' ? 'গ্রাহকের ডিজিটাল স্বাক্ষর (টাচ বা মাউস)' : 'Customer Digital Signature'}
                  </label>
                  <SignaturePad height={140} onSave={(base64) => setSignatureData(base64)} />
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {i18n.language === 'bn' ? 'নোট / মন্তব্য (ঐচ্ছিক)' : 'Notes (Optional)'}
            </label>
            <textarea
              rows={2}
              value={payNotes}
              onChange={(e) => setPayNotes(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setIsPayModalOpen(false)}>
              {i18n.language === 'bn' ? 'বাতিল' : 'Cancel'}
            </Button>
            <Button type="submit" variant="primary" loading={payLoading}>
              {i18n.language === 'bn' ? 'পেমেন্ট জমা ও খাতা আপডেট' : 'Record Payment & Update Khata'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Complete Customer Billing Details Print Modal */}
      <CustomerBillingPrintModal
        isOpen={isPrintModalOpen}
        onClose={() => setIsPrintModalOpen(false)}
        customerId={customer._id}
        initialCustomer={customer}
      />
    </div>
  );
};

export default CustomerProfilePage;

