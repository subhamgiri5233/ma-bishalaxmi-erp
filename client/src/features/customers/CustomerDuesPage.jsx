import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Wallet,
  Search,
  ArrowRight,
  RefreshCw,
  PlusCircle,
  CreditCard,
  Banknote,
  AlertCircle,
  CheckCircle2,
  Clock,
  Printer
} from 'lucide-react';
import { customerService } from '../../services/customerService';
import { paymentService } from '../../services/paymentService';
import { useAuth } from '../../context/AuthContext';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Modal from '../../components/common/Modal';
import SignaturePad from '../../components/common/SignaturePad';
import CustomerBillingPrintModal from './CustomerBillingPrintModal';

const CustomerDuesPage = () => {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [debtors, setDebtors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [totalDueSum, setTotalDueSum] = useState(0);

  // Print Statement Modal states
  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [selectedCustomerForPrint, setSelectedCustomerForPrint] = useState(null);

  // Collect Payment Modal states
  const [isPayModalOpen, setIsPayModalOpen] = useState(false);
  const [activeCustomer, setActiveCustomer] = useState(null);
  const [payAmount, setPayAmount] = useState('');
  const [paymentMode, setPaymentMode] = useState('CASH'); // 'CASH' or 'ONLINE'
  const [utrNumber, setUtrNumber] = useState('');
  const [receivedBy, setReceivedBy] = useState(user?.name || '');
  const [signatureData, setSignatureData] = useState('');
  const [payNotes, setPayNotes] = useState('');
  const [payLoading, setPayLoading] = useState(false);
  const [payError, setPayError] = useState('');

  const fetchDebtors = async () => {
    try {
      setLoading(true);
      const params = { businessModule: 'BUSINESS', hasDue: true, sort: 'balance_desc' };
      if (search) params.search = search;

      const res = await customerService.getCustomers(params);
      if (res.success && res.data) {
        setDebtors(res.data.customers || []);
        if (res.data.summary?.totalDueSum !== undefined) {
          setTotalDueSum(res.data.summary.totalDueSum);
        }
      }
    } catch (err) {
      console.error('Failed to fetch debtors:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDebtors();
  }, [search]);

  const handleOpenPayModal = (customer, e) => {
    if (e) e.stopPropagation();
    setActiveCustomer(customer);
    setPayAmount(String(customer.outstandingBalance || ''));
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
    if (!activeCustomer) return;
    setPayError('');

    const numAmount = Number(payAmount);
    if (!numAmount || numAmount <= 0) {
      setPayError(i18n.language === 'bn' ? 'সঠিক পেমেন্টের পরিমাণ লিখুন' : 'Please enter a valid payment amount');
      return;
    }

    if (numAmount > activeCustomer.outstandingBalance) {
      setPayError(
        i18n.language === 'bn'
          ? `পেমেন্টের পরিমাণ বর্তমান বাকি (₹${activeCustomer.outstandingBalance}) এর বেশি হতে পারে না`
          : `Amount cannot exceed current balance of ₹${activeCustomer.outstandingBalance}`
      );
      return;
    }

    if (paymentMode === 'ONLINE' && !utrNumber.trim()) {
      setPayError(i18n.language === 'bn' ? 'অনলাইন পেমেন্টের UTR নম্বর আবশ্যক' : 'UTR / Transaction Reference is required');
      return;
    }

    try {
      setPayLoading(true);
      const res = await paymentService.recordPayment({
        customerId: activeCustomer._id,
        amount: numAmount,
        paymentMode,
        utrNumber: utrNumber.trim(),
        receivedBy: receivedBy.trim(),
        signatureData,
        notes: payNotes.trim()
      });

      if (res.success) {
        setIsPayModalOpen(false);
        fetchDebtors();
      }
    } catch (err) {
      setPayError(err.message || 'Failed to record payment');
    } finally {
      setPayLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Wallet className="w-6 h-6 text-rose-600" />
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              {i18n.language === 'bn' ? 'গ্রাহক বকেয়া ও বাকি খাতা (Customer Dues)' : 'Customer Dues & Khata'}
            </h1>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            {i18n.language === 'bn'
              ? 'সকল বাকিদার গ্রাহকের তালিকা এবং নগদ/অনলাইন পেমেন্ট সংগ্রহের খতিয়ান'
              : 'Active outstanding customer dues overview and direct debt collection recording'}
          </p>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-4 border-l-4 border-l-rose-500 bg-rose-50/20">
          <div className="text-xs font-semibold text-rose-800 uppercase">
            {i18n.language === 'bn' ? 'মোট ব্যবসায়িক বাকি' : 'Total Outstanding Receivables'}
          </div>
          <div className="text-3xl font-black text-rose-700 mt-1">₹{totalDueSum.toLocaleString('en-IN')}</div>
        </Card>
        <Card className="p-4 border-l-4 border-l-amber-500">
          <div className="text-xs font-semibold text-slate-500 uppercase">
            {i18n.language === 'bn' ? 'মোট বাকিদার গ্রাহক সংখ্যা' : 'Customers with Due'}
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1">{debtors.length}</div>
        </Card>
        <Card className="p-4 border-l-4 border-l-blue-500">
          <div className="text-xs font-semibold text-slate-500 uppercase">
            {i18n.language === 'bn' ? 'গড় বকেয়া / গ্রাহক' : 'Average Debt / Customer'}
          </div>
          <div className="text-2xl font-bold text-slate-800 mt-1">
            ₹{debtors.length > 0 ? Math.round(totalDueSum / debtors.length).toLocaleString('en-IN') : 0}
          </div>
        </Card>
      </div>

      {/* Filter and Search Bar */}
      <Card className="p-4">
        <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
          <div className="w-full sm:w-96">
            <Input
              icon={Search}
              placeholder={i18n.language === 'bn' ? 'বাকিদার গ্রাহক খুঁজুন...' : 'Search debtor name, mobile, ID...'}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full"
            />
          </div>
          <Button variant="outline" size="sm" onClick={fetchDebtors} icon={RefreshCw}>
            {i18n.language === 'bn' ? 'রিফ্রেশ' : 'Refresh'}
          </Button>
        </div>
      </Card>

      {/* Debtors List Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto -mx-3.5 sm:mx-0 px-3.5 sm:px-0">
          <table className="w-full text-left border-collapse min-w-[700px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase tracking-wider">
                <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'গ্রাহক আইডি' : 'Customer ID'}</th>
                <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'গ্রাহকের নাম' : 'Customer Name'}</th>
                <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'মোবাইল' : 'Mobile'}</th>
                <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'মোট ক্রয়' : 'Lifetime Sales'}</th>
                <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'মোট পরিশোধ' : 'Total Paid'}</th>
                <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'বর্তমান বাকি' : 'Outstanding Due'}</th>
                <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'সর্বশেষ লেনদেন' : 'Last Transaction'}</th>
                <th className="py-3.5 px-4 text-right">{i18n.language === 'bn' ? 'পদক্ষেপ / বিল' : 'Action / Bill'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-brand-600" />
                    {i18n.language === 'bn' ? 'লোড হচ্ছে...' : 'Loading due khata...'}
                  </td>
                </tr>
              ) : debtors.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    <CheckCircle2 className="w-10 h-10 mx-auto mb-2 text-emerald-500" />
                    <div className="font-semibold text-slate-700">
                      {i18n.language === 'bn' ? 'কোনো গ্রাহকের বাকি নেই!' : 'No outstanding customer dues!'}
                    </div>
                    <div className="text-xs text-slate-400 mt-1">
                      {i18n.language === 'bn' ? 'সকল গ্রাহকের হিসাব সম্পূর্ণ পরিশোধিত।' : 'All customer accounts are clear.'}
                    </div>
                  </td>
                </tr>
              ) : (
                debtors.map((c) => (
                  <tr
                    key={c._id}
                    onClick={() => navigate(`/customers/${c._id}`)}
                    className="hover:bg-slate-50 cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-4 font-mono font-medium text-slate-700 text-xs">{c.customerId}</td>
                    <td className="py-3 px-4 font-semibold text-slate-900">{c.name}</td>
                    <td className="py-3 px-4 text-slate-600 text-xs">{c.mobileNumber || '-'}</td>
                    <td className="py-3 px-4 text-slate-700 font-medium">₹{(c.totalPurchasesAmount || 0).toLocaleString('en-IN')}</td>
                    <td className="py-3 px-4 text-emerald-700 font-medium">₹{(c.totalAmountPaid || 0).toLocaleString('en-IN')}</td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
                        ₹{(c.outstandingBalance || 0).toLocaleString('en-IN')}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-500 text-xs">
                      {c.lastTransactionDate
                        ? new Date(c.lastTransactionDate).toLocaleDateString(i18n.language === 'bn' ? 'bn-IN' : 'en-IN')
                        : '-'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          icon={Printer}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedCustomerForPrint(c);
                            setPrintModalOpen(true);
                          }}
                          title={i18n.language === 'bn' ? 'গ্রাহকের বিলিং ও খাতা প্রিন্ট করুন' : 'Print Customer Billing Statement'}
                        >
                          {i18n.language === 'bn' ? 'প্রিন্ট বিল' : 'Print Bill'}
                        </Button>
                        <Button
                          size="sm"
                          variant="primary"
                          icon={PlusCircle}
                          onClick={(e) => handleOpenPayModal(c, e)}
                        >
                          {i18n.language === 'bn' ? 'পেমেন্ট গ্রহণ' : 'Collect Payment'}
                        </Button>
                        <span className="text-slate-400 hover:text-brand-600">
                          <ArrowRight className="w-4 h-4" />
                        </span>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Collect Payment Modal */}
      {activeCustomer && (
        <Modal
          isOpen={isPayModalOpen}
          onClose={() => setIsPayModalOpen(false)}
          title={`${i18n.language === 'bn' ? 'বকেয়া পেমেন্ট গ্রহণ' : 'Collect Due Payment'} — ${activeCustomer.name}`}
        >
          <form onSubmit={handleRecordPayment} className="space-y-4 max-h-[80vh] overflow-y-auto pr-1">
            {payError && (
              <div className="p-3 text-xs bg-rose-50 border border-rose-200 text-rose-700 rounded-lg flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
                <span>{payError}</span>
              </div>
            )}

            {/* Current Due Highlight */}
            <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 flex justify-between items-center">
              <div>
                <div className="text-xs font-medium text-rose-800">
                  {i18n.language === 'bn' ? 'বর্তমান বকেয়া বাকি (Outstanding Due):' : 'Current Due Balance:'}
                </div>
                <div className="text-2xl font-black text-rose-700 mt-0.5">
                  ₹{activeCustomer.outstandingBalance?.toLocaleString('en-IN')}
                </div>
              </div>
              <div className="text-right text-xs text-rose-600 font-mono">
                {activeCustomer.customerId}
              </div>
            </div>

            {/* Payment Amount */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {i18n.language === 'bn' ? 'জমা নেওয়ার পরিমাণ (₹) *' : 'Amount to Collect (₹) *'}
              </label>
              <input
                type="number"
                step="any"
                min="0.01"
                max={activeCustomer.outstandingBalance}
                placeholder="e.g. 3000"
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="w-full px-3 py-2 text-base font-bold text-slate-900 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
                required
                autoFocus
              />
              <div className="text-[11px] text-slate-500 mt-1 flex justify-between">
                <span>
                  {i18n.language === 'bn' ? 'অবশিষ্ট বাকি থাকবে:' : 'Remaining Balance will be:'}{' '}
                  <strong>
                    ₹{Math.max(0, Number(((activeCustomer.outstandingBalance || 0) - Number(payAmount || 0)).toFixed(2))).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </strong>
                </span>
                <button
                  type="button"
                  onClick={() => setPayAmount(String(activeCustomer.outstandingBalance))}
                  className="text-brand-600 font-semibold hover:underline"
                >
                  {i18n.language === 'bn' ? 'সম্পূর্ণ পরিশোধ' : 'Full Payment'}
                </button>
              </div>
            </div>

            {/* Payment Mode Selector */}
            <div className="border border-slate-200 rounded-xl p-3 bg-slate-50 space-y-3">
              <label className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
                {i18n.language === 'bn' ? 'পেমেন্ট মাধ্যম নির্বাচন' : 'Payment Mode'}
              </label>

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
                  <span>{i18n.language === 'bn' ? 'নগদ ক্যাশ (স্বাক্ষর সহ)' : 'Offline Cash (Signature)'}</span>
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
                <div className="bg-white p-3 rounded-lg border border-slate-200 space-y-2">
                  <Input
                    label={i18n.language === 'bn' ? 'অনলাইন লেনদেন UTR রেফারেন্স নম্বর *' : 'Transaction UTR Number *'}
                    placeholder="e.g. UTR-HDFC-998877"
                    value={utrNumber}
                    onChange={(e) => setUtrNumber(e.target.value)}
                    required
                  />
                </div>
              ) : (
                <div className="bg-white p-3 rounded-lg border border-slate-200 space-y-3">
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
                {i18n.language === 'bn' ? 'নোট / মন্তব্য (ঐচ্ছিক)' : 'Notes / Remarks (Optional)'}
              </label>
              <textarea
                rows={2}
                value={payNotes}
                onChange={(e) => setPayNotes(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
                placeholder="e.g. Cash collected by Pritam"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setIsPayModalOpen(false)}>
                {i18n.language === 'bn' ? 'বাতিল' : 'Cancel'}
              </Button>
              <Button type="submit" variant="primary" loading={payLoading}>
                {i18n.language === 'bn' ? 'পেমেন্ট জমা ও খাতা আপডেট করুন' : 'Record Payment & Update Khata'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Customer Billing & Statement Print Modal */}
      <CustomerBillingPrintModal
        isOpen={printModalOpen}
        onClose={() => {
          setPrintModalOpen(false);
          setSelectedCustomerForPrint(null);
        }}
        customerId={selectedCustomerForPrint?._id}
        initialCustomer={selectedCustomerForPrint}
      />
    </div>
  );
};

export default CustomerDuesPage;

