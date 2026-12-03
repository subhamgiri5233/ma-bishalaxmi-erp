import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Users,
  Search,
  Wallet,
  Plus,
  Printer,
  Edit2,
  Trash2,
  Sparkles,
  FileText,
  X,
  Phone,
  MapPin,
  CheckCircle2,
  RefreshCw,
  IndianRupee
} from 'lucide-react';
import { jewelleryService } from '../../services/jewelleryService';
import { customerService } from '../../services/customerService';
import { useAuth } from '../../context/AuthContext';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import JewelleryAdvancePrintModal from './JewelleryAdvancePrintModal';
import { formatBillDateTime } from '../../utils/dateFormat';

const JewelleryCustomersPage = () => {
  const { i18n } = useTranslation();
  const navigate = useNavigate();
  const { user, hasPermission } = useAuth();
  const isBengali = i18n.language === 'bn';

  const canCreate = hasPermission('canCreateJewelleryBill') || user?.role === 'OWNER';
  const canManage = hasPermission('canManageJewellery') || user?.role === 'OWNER';

  const [activeTab, setActiveTab] = useState('CUSTOMERS'); // 'CUSTOMERS' | 'ADVANCES'
  const [customers, setCustomers] = useState([]);
  const [advances, setAdvances] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Print receipt modal
  const [printAdvance, setPrintAdvance] = useState(null);

  // Collect Advance Modal
  const [showAdvanceModal, setShowAdvanceModal] = useState(false);
  const [editingAdvanceId, setEditingAdvanceId] = useState(null);
  const [advCustMode, setAdvCustMode] = useState('EXISTING'); // 'EXISTING' | 'NEW'
  const [advForm, setAdvForm] = useState({
    customerId: '',
    customerName: '',
    customerMobile: '',
    address: '',
    advanceDate: new Date().toISOString().split('T')[0],
    amount: '',
    paymentMethod: 'CASH',
    transactionRef: '',
    purpose: '',
    notes: ''
  });
  const [submittingAdv, setSubmittingAdv] = useState(false);

  // Add / Edit Customer Modal
  const [showCustomerModal, setShowCustomerModal] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [custForm, setCustForm] = useState({
    name: '',
    mobileNumber: '',
    address: '',
    notes: ''
  });
  const [submittingCust, setSubmittingCust] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const [custRes, advRes] = await Promise.all([
        jewelleryService.getCustomers({ search: searchQuery, limit: 500 }),
        jewelleryService.getAdvances({ search: searchQuery, limit: 200 })
      ]);
      if (custRes.success) {
        setCustomers(custRes.data?.customers || []);
      }
      if (advRes.success) {
        setAdvances(advRes.data?.advances || []);
      }
    } catch (err) {
      console.error('Failed to load jewellery customers & advances:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(() => {
      loadData();
    }, 250);
    return () => clearTimeout(t);
  }, [searchQuery]);

  const totalActiveAdvance = customers.reduce((sum, c) => sum + (Number(c.advanceBalance) || 0), 0);
  const totalDeposited = customers.reduce((sum, c) => sum + (Number(c.totalAdvanceDeposited) || 0), 0);
  const totalDue = customers.reduce((sum, c) => sum + (Number(c.outstandingBalance) || 0), 0);
  const customersWithAdvanceCount = customers.filter((c) => (Number(c.advanceBalance) || 0) > 0).length;

  const openCollectAdvanceModal = (preselectedCustomer = null) => {
    setEditingAdvanceId(null);
    if (preselectedCustomer) {
      setAdvCustMode('EXISTING');
      setAdvForm({
        customerId: preselectedCustomer._id,
        customerName: preselectedCustomer.name || '',
        customerMobile: preselectedCustomer.mobileNumber || '',
        address: preselectedCustomer.address || '',
        advanceDate: new Date().toISOString().split('T')[0],
        amount: '',
        paymentMethod: 'CASH',
        transactionRef: '',
        purpose: '',
        notes: ''
      });
    } else {
      setAdvCustMode(customers.length > 0 ? 'EXISTING' : 'NEW');
      setAdvForm({
        customerId: '',
        customerName: '',
        customerMobile: '',
        address: '',
        advanceDate: new Date().toISOString().split('T')[0],
        amount: '',
        paymentMethod: 'CASH',
        transactionRef: '',
        purpose: '',
        notes: ''
      });
    }
    setShowAdvanceModal(true);
  };

  const openEditAdvanceModal = (adv) => {
    setEditingAdvanceId(adv._id);
    setAdvCustMode('EXISTING');
    setAdvForm({
      customerId: adv.customerId?._id || adv.customerId || '',
      customerName: adv.customerName || '',
      customerMobile: adv.customerMobile || '',
      address: adv.address || '',
      advanceDate: adv.advanceDate ? new Date(adv.advanceDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
      amount: String(adv.amount || ''),
      paymentMethod: adv.paymentMethod || 'CASH',
      transactionRef: adv.transactionRef || '',
      purpose: adv.purpose || '',
      notes: adv.notes || ''
    });
    setShowAdvanceModal(true);
  };

  const handleSaveAdvance = async (e) => {
    e.preventDefault();
    const numAmount = Number(advForm.amount);
    if (!numAmount || numAmount <= 0) {
      alert(isBengali ? 'সঠিক অগ্রিম টাকার পরিমাণ লিখুন।' : 'Please enter a valid advance amount.');
      return;
    }

    try {
      setSubmittingAdv(true);
      if (editingAdvanceId) {
        const res = await jewelleryService.updateAdvance(editingAdvanceId, {
          advanceDate: advForm.advanceDate,
          amount: numAmount,
          paymentMethod: advForm.paymentMethod,
          transactionRef: advForm.transactionRef,
          purpose: advForm.purpose,
          notes: advForm.notes,
          address: advForm.address
        });
        if (res.success) {
          setShowAdvanceModal(false);
          setEditingAdvanceId(null);
          loadData();
        }
      } else {
        if (advCustMode === 'EXISTING' && !advForm.customerId) {
          alert(isBengali ? 'একজন গ্রাহক নির্বাচন করুন।' : 'Please select a customer.');
          return;
        }
        if (advCustMode === 'NEW' && !advForm.customerName.trim()) {
          alert(isBengali ? 'গ্রাহকের নাম লিখুন।' : 'Customer name is required.');
          return;
        }
        const res = await jewelleryService.recordAdvance({
          customerSelectionType: advCustMode,
          ...advForm,
          amount: numAmount
        });
        if (res.success) {
          setShowAdvanceModal(false);
          setPrintAdvance(res.data?.advance);
          loadData();
        }
      }
    } catch (err) {
      alert(err.message || err.response?.data?.message || 'Error saving advance deposit.');
    } finally {
      setSubmittingAdv(false);
    }
  };

  const handleDeleteAdvance = async (adv) => {
    if (!window.confirm(`Delete Advance Receipt ${adv.receiptNumber} (₹${Number(adv.amount).toLocaleString('en-IN')}) for ${adv.customerName}?`)) {
      return;
    }
    try {
      const res = await jewelleryService.deleteAdvance(adv._id);
      if (res.success) {
        loadData();
      }
    } catch (err) {
      alert(err.message || err.response?.data?.message || 'Could not delete advance receipt.');
    }
  };

  const openCustomerModal = (cust = null) => {
    setEditingCustomer(cust);
    setCustForm({
      name: cust?.name || '',
      mobileNumber: cust?.mobileNumber || '',
      address: cust?.address || '',
      notes: cust?.notes || ''
    });
    setShowCustomerModal(true);
  };

  const handleSaveCustomer = async (e) => {
    e.preventDefault();
    if (!custForm.name.trim()) {
      alert(isBengali ? 'গ্রাহকের নাম লিখুন।' : 'Customer name is required.');
      return;
    }
    try {
      setSubmittingCust(true);
      if (editingCustomer) {
        await customerService.updateCustomer(editingCustomer._id, {
          name: custForm.name.trim(),
          mobileNumber: custForm.mobileNumber.trim(),
          address: custForm.address.trim(),
          notes: custForm.notes.trim()
        });
      } else {
        await jewelleryService.createCustomer({
          name: custForm.name.trim(),
          mobileNumber: custForm.mobileNumber.trim(),
          address: custForm.address.trim(),
          notes: custForm.notes.trim()
        });
      }
      setShowCustomerModal(false);
      setEditingCustomer(null);
      loadData();
    } catch (err) {
      alert(err.message || err.response?.data?.message || 'Failed to save customer.');
    } finally {
      setSubmittingCust(false);
    }
  };

  const handleDeleteCustomer = async (cust) => {
    const hasBalance = (cust.advanceBalance || 0) > 0 || (cust.outstandingBalance || 0) > 0;
    const msg = hasBalance
      ? `${cust.name} still has ₹${Number(cust.advanceBalance || 0).toLocaleString('en-IN')} advance / ₹${Number(cust.outstandingBalance || 0).toLocaleString('en-IN')} due. Force delete this customer?`
      : `Permanently delete jewellery customer "${cust.name}"?`;
    if (!window.confirm(msg)) return;
    try {
      await customerService.deleteCustomer(cust._id, hasBalance);
      loadData();
    } catch (err) {
      alert(err.message || err.response?.data?.message || 'Could not delete customer.');
    }
  };

  return (
    <div className="space-y-6 pb-20">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Users className="w-6 h-6 text-amber-600" />
            {isBengali ? 'জুয়েলারি গ্রাহক ও অগ্রিম বুকিং' : 'Jewellery Customers & Advance Bookings'}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {isBengali
              ? 'গ্রাহকদের অগ্রিম জমার হিসাব, রসিদ এবং বিলের সময় অ্যাডভান্স সমন্বয় পরিচালনা করুন।'
              : 'Collect customer booking advances upfront, print advance receipts, and redeem them later during billing.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {canCreate && (
            <>
              <Button variant="outline" onClick={() => openCustomerModal(null)}>
                <Plus className="w-4 h-4 mr-1.5" />
                {isBengali ? 'নতুন গ্রাহক' : 'New Customer'}
              </Button>
              <Button
                onClick={() => openCollectAdvanceModal(null)}
                className="bg-amber-600 hover:bg-amber-700 text-white shadow-sm"
              >
                <Wallet className="w-4 h-4 mr-1.5" />
                {isBengali ? 'অগ্রিম গ্রহণ করুন' : '+ Collect Advance'}
              </Button>
            </>
          )}
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4 border-l-4 border-l-amber-500 bg-gradient-to-br from-amber-50/60 to-white">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-[11px] font-bold uppercase text-amber-800">
                {isBengali ? 'মোট সক্রিয় অগ্রিম জমা' : 'Active Advance Held'}
              </p>
              <h3 className="text-xl font-black text-slate-900 mt-1 font-mono">
                ₹{totalActiveAdvance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </h3>
              <p className="text-[11px] text-amber-700 mt-1">
                {customersWithAdvanceCount} {isBengali ? 'জন গ্রাহকের অ্যাডভান্স বাকি আছে' : 'customers with unredeemed advance'}
              </p>
            </div>
            <div className="p-2 bg-amber-100 rounded-lg text-amber-700">
              <Wallet className="w-5 h-5" />
            </div>
          </div>
        </Card>

        <Card className="p-4 border-l-4 border-l-emerald-500 bg-gradient-to-br from-emerald-50/50 to-white">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-[11px] font-bold uppercase text-emerald-800">
                {isBengali ? 'মোট অগ্রিম গৃহীত' : 'Total Advance Collected'}
              </p>
              <h3 className="text-xl font-black text-slate-900 mt-1 font-mono">
                ₹{totalDeposited.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </h3>
              <p className="text-[11px] text-emerald-700 mt-1">
                {advances.length} {isBengali ? 'টি অগ্রিম রসিদ' : 'advance receipts recorded'}
              </p>
            </div>
            <div className="p-2 bg-emerald-100 rounded-lg text-emerald-700">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>
        </Card>

        <Card className="p-4 border-l-4 border-l-rose-500 bg-gradient-to-br from-rose-50/40 to-white">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-[11px] font-bold uppercase text-rose-800">
                {isBengali ? 'মোট বকেয়া (Due)' : 'Total Bill Dues'}
              </p>
              <h3 className="text-xl font-black text-rose-700 mt-1 font-mono">
                ₹{totalDue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </h3>
              <p className="text-[11px] text-slate-500 mt-1">
                {isBengali ? 'বিল বকেয়া হিসাব' : 'Pending recovery from bills'}
              </p>
            </div>
            <div className="p-2 bg-rose-100 rounded-lg text-rose-600">
              <IndianRupee className="w-5 h-5" />
            </div>
          </div>
        </Card>

        <Card className="p-4 border-l-4 border-l-indigo-500">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-[11px] font-bold uppercase text-slate-500">
                {isBengali ? 'মোট নথিভুক্ত গ্রাহক' : 'Registered Customers'}
              </p>
              <h3 className="text-xl font-black text-slate-900 mt-1 font-mono">{customers.length}</h3>
              <p className="text-[11px] text-indigo-700 mt-1 font-medium">Maa Bishalaxmi Jewellery Works</p>
            </div>
            <div className="p-2 bg-indigo-50 rounded-lg text-indigo-600">
              <Sparkles className="w-5 h-5" />
            </div>
          </div>
        </Card>
      </div>

      {/* Tabs + Search */}
      <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3">
        <div className="flex bg-slate-200/70 p-1 rounded-xl w-fit">
          <button
            type="button"
            onClick={() => setActiveTab('CUSTOMERS')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
              activeTab === 'CUSTOMERS' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {isBengali ? `গ্রাহক তালিকা (${customers.length})` : `Customers (${customers.length})`}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('ADVANCES')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
              activeTab === 'ADVANCES' ? 'bg-white text-amber-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {isBengali ? `অগ্রিম রসিদ সমূহ (${advances.length})` : `Advance History (${advances.length})`}
          </button>
        </div>

        <div className="flex gap-2 w-full sm:w-80">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder={isBengali ? 'নাম, মোবাইল বা রসিদ নং খুঁজুন...' : 'Search name, phone, address, receipt...'}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>
          <Button variant="outline" size="sm" onClick={loadData}>
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </div>

      {/* TAB 1: CUSTOMERS DIRECTORY */}
      {activeTab === 'CUSTOMERS' && (
        <Card className="overflow-hidden border-slate-200">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4">{isBengali ? 'গ্রাহক ও ঠিকানা' : 'Customer & Address'}</th>
                  <th className="py-3 px-4">{isBengali ? 'মোবাইল' : 'Phone'}</th>
                  <th className="py-3 px-4 text-right">{isBengali ? 'উপলব্ধ অগ্রিম' : 'Available Advance'}</th>
                  <th className="py-3 px-4 text-right">{isBengali ? 'মোট কেনাকাটা' : 'Total Purchases'}</th>
                  <th className="py-3 px-4 text-right">{isBengali ? 'বকেয়া (Due)' : 'Bill Due'}</th>
                  <th className="py-3 px-4 text-center">{isBengali ? 'পদক্ষেপ' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {loading && customers.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="py-10 text-center text-slate-400">Loading customers...</td>
                  </tr>
                ) : customers.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="py-10 text-center text-slate-400">
                      {isBengali ? 'কোনো জুয়েলারি গ্রাহক পাওয়া যায়নি।' : 'No jewellery customers found.'}
                    </td>
                  </tr>
                ) : (
                  customers.map((c) => {
                    const advBal = Number(c.advanceBalance || 0);
                    const dueBal = Number(c.outstandingBalance || 0);
                    return (
                      <tr key={c._id} className="hover:bg-amber-50/20 transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900">{c.name}</div>
                          <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                            <span className="font-mono text-amber-700 font-semibold">{c.customerId}</span>
                            {c.address && (
                              <>
                                <span>•</span>
                                <MapPin className="w-3 h-3 text-slate-400 inline shrink-0" />
                                <span>{c.address}</span>
                              </>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-slate-700">
                          {c.mobileNumber ? (
                            <span className="inline-flex items-center gap-1">
                              <Phone className="w-3 h-3 text-slate-400" />
                              {c.mobileNumber}
                            </span>
                          ) : '—'}
                        </td>
                        <td className="py-3 px-4 text-right">
                          {advBal > 0 ? (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-black font-mono bg-emerald-100 text-emerald-800 border border-emerald-200">
                              ₹{advBal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                            </span>
                          ) : (
                            <span className="text-slate-400 font-mono text-xs">₹0</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs text-slate-700">
                          ₹{Number(c.totalPurchasesAmount || 0).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-xs">
                          {dueBal > 0 ? (
                            <span className="text-rose-600">₹{dueBal.toLocaleString('en-IN')}</span>
                          ) : (
                            <span className="text-slate-400">₹0</span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-center gap-1.5 flex-wrap">
                            {canCreate && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openCollectAdvanceModal(c)}
                                  className="px-2.5 py-1 text-[11px] font-bold bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-md inline-flex items-center gap-1"
                                  title="Collect Advance Deposit"
                                >
                                  <Wallet className="w-3 h-3" />
                                  {isBengali ? 'অগ্রিম' : '+ Advance'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => navigate(`/jewellery/billing?customerId=${c._id}`)}
                                  className="px-2.5 py-1 text-[11px] font-bold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-md inline-flex items-center gap-1"
                                  title="Make Jewellery Bill"
                                >
                                  <FileText className="w-3 h-3" />
                                  {isBengali ? 'বিল' : 'Bill'}
                                </button>
                              </>
                            )}
                            {canManage && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openCustomerModal(c)}
                                  className="p-1.5 text-slate-500 hover:text-indigo-700 hover:bg-indigo-50 rounded"
                                  title="Edit Customer"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteCustomer(c)}
                                  className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded"
                                  title="Delete Customer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </div>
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

      {/* TAB 2: ADVANCE BOOKING HISTORY */}
      {activeTab === 'ADVANCES' && (
        <Card className="overflow-hidden border-slate-200">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4">{isBengali ? 'রসিদ নং ও তারিখ' : 'Receipt # & Date'}</th>
                  <th className="py-3 px-4">{isBengali ? 'গ্রাহক ও ঠিকানা' : 'Customer & Address'}</th>
                  <th className="py-3 px-4">{isBengali ? 'উদ্দেশ্য / অর্ডার' : 'Purpose / Order'}</th>
                  <th className="py-3 px-4">{isBengali ? 'পেমেন্ট ও স্টাফ' : 'Mode & Staff'}</th>
                  <th className="py-3 px-4 text-right">{isBengali ? 'অগ্রিম টাকা' : 'Amount (₹)'}</th>
                  <th className="py-3 px-4 text-center">{isBengali ? 'পদক্ষেপ' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {loading && advances.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="py-10 text-center text-slate-400">Loading advances...</td>
                  </tr>
                ) : advances.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="py-10 text-center text-slate-400">
                      {isBengali ? 'এখনও কোনো অগ্রিম রসিদ নথিভুক্ত হয়নি।' : 'No customer advances recorded yet.'}
                    </td>
                  </tr>
                ) : (
                  advances.map((adv) => {
                    const { formattedDate, formattedTime } = formatBillDateTime(adv.advanceDate, adv.createdAt);
                    return (
                      <tr key={adv._id} className="hover:bg-amber-50/20">
                        <td className="py-3 px-4">
                          <div className="font-mono font-bold text-amber-800 text-xs">{adv.receiptNumber}</div>
                          <div className="text-[11px] text-slate-500">{formattedDate} • {formattedTime}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900">{adv.customerName}</div>
                          <div className="text-[11px] text-slate-500">
                            {adv.customerMobile || '—'} • {adv.address || adv.customerId?.address || '—'}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-700">
                          {adv.purpose || <span className="text-slate-400">General Jewellery Advance</span>}
                          {adv.notes && <div className="text-[10px] text-slate-400">{adv.notes}</div>}
                        </td>
                        <td className="py-3 px-4 text-xs">
                          <span className="inline-block px-2 py-0.5 rounded bg-slate-100 font-bold text-[10px] text-slate-700 uppercase">
                            {adv.paymentMethod}
                          </span>
                          {adv.recordedBy?.name && (
                            <div className="text-[11px] text-slate-500 mt-0.5">By: {adv.recordedBy.name}</div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-black text-emerald-700">
                          ₹{Number(adv.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setPrintAdvance(adv)}
                              className="p-1.5 text-amber-700 hover:bg-amber-50 rounded"
                              title="Print Advance Receipt"
                            >
                              <Printer className="w-4 h-4" />
                            </button>
                            {canCreate && (
                              <button
                                type="button"
                                onClick={() => openEditAdvanceModal(adv)}
                                className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded"
                                title="Edit Advance"
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>
                            )}
                            {canManage && (
                              <button
                                type="button"
                                onClick={() => handleDeleteAdvance(adv)}
                                className="p-1.5 text-rose-600 hover:bg-rose-50 rounded"
                                title="Delete Advance"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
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

      {/* MODAL 1: COLLECT / EDIT ADVANCE */}
      {showAdvanceModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg border border-slate-200 overflow-hidden my-auto">
            <div className="flex items-center justify-between px-5 py-4 bg-amber-50 border-b border-amber-100">
              <div className="flex items-center gap-2">
                <Wallet className="w-5 h-5 text-amber-700" />
                <h2 className="font-bold text-slate-900">
                  {editingAdvanceId
                    ? (isBengali ? 'অগ্রিম রসিদ সংশোধন করুন' : 'Edit Customer Advance')
                    : (isBengali ? 'গ্রাহকের অগ্রিম জমা গ্রহণ করুন' : 'Collect Customer Advance Booking')}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowAdvanceModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-amber-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveAdvance} className="p-5 space-y-4">
              {!editingAdvanceId && (
                <div className="flex gap-2 bg-slate-100 p-1 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setAdvCustMode('EXISTING')}
                    className={`flex-1 py-1.5 text-xs font-bold rounded-md ${
                      advCustMode === 'EXISTING' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                    }`}
                  >
                    {isBengali ? 'পুরানো গ্রাহক' : 'Existing Customer'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdvCustMode('NEW')}
                    className={`flex-1 py-1.5 text-xs font-bold rounded-md ${
                      advCustMode === 'NEW' ? 'bg-white text-amber-800 shadow-2xs' : 'text-slate-600'
                    }`}
                  >
                    {isBengali ? 'নতুন গ্রাহক' : '+ New Customer'}
                  </button>
                </div>
              )}

              {editingAdvanceId ? (
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                  <div className="font-bold text-slate-900">{advForm.customerName}</div>
                  <div className="text-slate-500">{advForm.customerMobile} • {advForm.address || '—'}</div>
                </div>
              ) : advCustMode === 'EXISTING' ? (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {isBengali ? 'গ্রাহক নির্বাচন করুন *' : 'Select Customer *'}
                  </label>
                  <select
                    value={advForm.customerId}
                    onChange={(e) => {
                      const c = customers.find((x) => x._id === e.target.value);
                      setAdvForm({
                        ...advForm,
                        customerId: e.target.value,
                        address: c?.address || ''
                      });
                    }}
                    className="w-full text-sm border border-slate-300 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                    required
                  >
                    <option value="">-- Choose Jewellery Customer --</option>
                    {customers.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.name} ({c.mobileNumber || 'No Ph'}) {c.address ? `- ${c.address}` : ''} [Avail Adv: ₹{Number(c.advanceBalance || 0).toLocaleString('en-IN')}]
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-amber-50/40 p-3 rounded-xl border border-amber-100">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      {isBengali ? 'গ্রাহকের নাম *' : 'Customer Name *'}
                    </label>
                    <Input
                      required
                      placeholder="Full Name"
                      value={advForm.customerName}
                      onChange={(e) => setAdvForm({ ...advForm, customerName: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      {isBengali ? 'মোবাইল নম্বর' : 'Mobile Number'}
                    </label>
                    <Input
                      placeholder="10-digit mobile"
                      value={advForm.customerMobile}
                      onChange={(e) => setAdvForm({ ...advForm, customerMobile: e.target.value })}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      {isBengali ? 'ঠিকানা' : 'Address'}
                    </label>
                    <Input
                      placeholder={isBengali ? 'গ্রাহকের ঠিকানা লিখুন...' : 'Full Address'}
                      value={advForm.address}
                      onChange={(e) => setAdvForm({ ...advForm, address: e.target.value })}
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {isBengali ? 'অগ্রিম পরিমাণ (₹) *' : 'Advance Amount (₹) *'}
                  </label>
                  <Input
                    type="number"
                    min="1"
                    step="0.01"
                    required
                    placeholder="e.g. 25000"
                    className="font-mono font-bold"
                    value={advForm.amount}
                    onChange={(e) => setAdvForm({ ...advForm, amount: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {isBengali ? 'তারিখ' : 'Date'}
                  </label>
                  <Input
                    type="date"
                    value={advForm.advanceDate}
                    onChange={(e) => setAdvForm({ ...advForm, advanceDate: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {isBengali ? 'পেমেন্ট মাধ্যম' : 'Payment Mode'}
                  </label>
                  <select
                    value={advForm.paymentMethod}
                    onChange={(e) => setAdvForm({ ...advForm, paymentMethod: e.target.value })}
                    className="w-full text-sm border border-slate-300 rounded-lg px-3 py-2 bg-white"
                  >
                    <option value="CASH">Cash (নগদ)</option>
                    <option value="UPI">UPI / GPay / PhonePe</option>
                    <option value="BANK">Bank Transfer</option>
                    <option value="CARD">Debit/Credit Card</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {isBengali ? 'রেফারেন্স নং' : 'Txn Reference (Optional)'}
                  </label>
                  <Input
                    placeholder="UPI ID / Ref..."
                    value={advForm.transactionRef}
                    onChange={(e) => setAdvForm({ ...advForm, transactionRef: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {isBengali ? 'গহনার বিবরণ / উদ্দেশ্য' : 'Booking Purpose / Ornament Order'}
                </label>
                <Input
                  placeholder={isBengali ? 'যেমন: সোনার নেকলেস অর্ডার বুকিং' : 'e.g. 22K Gold Necklace Order Booking'}
                  value={advForm.purpose}
                  onChange={(e) => setAdvForm({ ...advForm, purpose: e.target.value })}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {isBengali ? 'মন্তব্য' : 'Remarks (Optional)'}
                </label>
                <Input
                  placeholder="Any delivery promise or note..."
                  value={advForm.notes}
                  onChange={(e) => setAdvForm({ ...advForm, notes: e.target.value })}
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <Button type="button" variant="outline" onClick={() => setShowAdvanceModal(false)}>
                  {isBengali ? 'বাতিল' : 'Cancel'}
                </Button>
                <Button type="submit" disabled={submittingAdv} className="bg-amber-600 hover:bg-amber-700 text-white">
                  {submittingAdv ? 'Saving...' : editingAdvanceId ? 'Update Advance' : 'Save & Print Receipt'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: ADD / EDIT JEWELLERY CUSTOMER */}
      {showCustomerModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 bg-slate-50 border-b border-slate-200">
              <h2 className="font-bold text-slate-900">
                {editingCustomer
                  ? (isBengali ? 'গ্রাহকের তথ্য সংশোধন' : 'Edit Jewellery Customer')
                  : (isBengali ? 'নতুন জুয়েলারি গ্রাহক' : 'Register Jewellery Customer')}
              </h2>
              <button
                type="button"
                onClick={() => setShowCustomerModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveCustomer} className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {isBengali ? 'গ্রাহকের নাম *' : 'Customer Name *'}
                </label>
                <Input
                  required
                  placeholder="Full Name"
                  value={custForm.name}
                  onChange={(e) => setCustForm({ ...custForm, name: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {isBengali ? 'মোবাইল নম্বর' : 'Mobile Number'}
                </label>
                <Input
                  placeholder="10-digit mobile"
                  value={custForm.mobileNumber}
                  onChange={(e) => setCustForm({ ...custForm, mobileNumber: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {isBengali ? 'ঠিকানা' : 'Address'}
                </label>
                <Input
                  placeholder={isBengali ? 'গ্রাহকের ঠিকানা লিখুন...' : 'Full Address'}
                  value={custForm.address}
                  onChange={(e) => setCustForm({ ...custForm, address: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {isBengali ? 'নোট' : 'Notes (Optional)'}
                </label>
                <Input
                  placeholder="Additional notes..."
                  value={custForm.notes}
                  onChange={(e) => setCustForm({ ...custForm, notes: e.target.value })}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setShowCustomerModal(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={submittingCust} className="bg-amber-600 hover:bg-amber-700 text-white">
                  {submittingCust ? 'Saving...' : editingCustomer ? 'Save Changes' : 'Register Customer'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PRINT ADVANCE RECEIPT MODAL */}
      <JewelleryAdvancePrintModal
        isOpen={Boolean(printAdvance)}
        onClose={() => setPrintAdvance(null)}
        advance={printAdvance}
      />
    </div>
  );
};

export default JewelleryCustomersPage;
