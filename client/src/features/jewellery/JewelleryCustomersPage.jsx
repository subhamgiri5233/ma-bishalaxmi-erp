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
  IndianRupee,
  AlertTriangle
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
  const { user, hasRole, hasPermission } = useAuth();
  const isBengali = i18n.language === 'bn';

  const canCreate = hasRole('ADMIN') || hasPermission('canCreateJewelleryBill');
  const canManage = hasRole('ADMIN') || hasPermission('canManageJewellery');

  const [activeTab, setActiveTab] = useState('CUSTOMERS'); // 'CUSTOMERS' | 'ADVANCES'
  const [customers, setCustomers] = useState([]);
  const [advances, setAdvances] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Individual Customer Advance Bills Drawer/Modal
  const [selectedCustomerForBills, setSelectedCustomerForBills] = useState(null);

  // Conditional Delete Modals (Advance & Customer)
  const [deletingAdvance, setDeletingAdvance] = useState(null);
  const [forceDeleteAdvance, setForceDeleteAdvance] = useState(false);
  const [deleteAdvanceError, setDeleteAdvanceError] = useState('');
  const [deletingAdvanceLoading, setDeletingAdvanceLoading] = useState(false);

  const [deletingCustomer, setDeletingCustomer] = useState(null);
  const [forceDeleteCustomer, setForceDeleteCustomer] = useState(false);
  const [deleteCustomerError, setDeleteCustomerError] = useState('');
  const [deletingCustomerLoading, setDeletingCustomerLoading] = useState(false);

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

  const openDeleteAdvanceModal = (adv) => {
    setDeletingAdvance(adv);
    setForceDeleteAdvance(false);
    setDeleteAdvanceError('');
  };

  const confirmDeleteAdvance = async () => {
    if (!deletingAdvance) return;
    try {
      setDeletingAdvanceLoading(true);
      setDeleteAdvanceError('');
      const res = await jewelleryService.deleteAdvance(deletingAdvance._id, forceDeleteAdvance);
      if (res.success) {
        setDeletingAdvance(null);
        setForceDeleteAdvance(false);
        loadData();
      }
    } catch (err) {
      setDeleteAdvanceError(err.message || err.response?.data?.message || 'Could not delete advance bill.');
    } finally {
      setDeletingAdvanceLoading(false);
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

  const openDeleteCustomerModal = (cust) => {
    setDeletingCustomer(cust);
    setForceDeleteCustomer(false);
    setDeleteCustomerError('');
  };

  const confirmDeleteCustomer = async () => {
    if (!deletingCustomer) return;
    try {
      setDeletingCustomerLoading(true);
      setDeleteCustomerError('');
      await customerService.deleteCustomer(deletingCustomer._id, forceDeleteCustomer);
      setDeletingCustomer(null);
      setForceDeleteCustomer(false);
      if (selectedCustomerForBills?._id === deletingCustomer._id) {
        setSelectedCustomerForBills(null);
      }
      loadData();
    } catch (err) {
      setDeleteCustomerError(err.message || err.response?.data?.message || 'Could not delete customer.');
    } finally {
      setDeletingCustomerLoading(false);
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
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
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
            {isBengali ? `ব্যক্তিগত অগ্রিম বিল (${advances.length})` : `Individual Advance Bills (${advances.length})`}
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
          {/* Mobile Card View */}
          <div className="lg:hidden divide-y divide-slate-100">
            {loading && customers.length === 0 ? (
              <div className="py-10 text-center text-slate-400 text-sm">Loading customers...</div>
            ) : customers.length === 0 ? (
              <div className="py-10 text-center text-slate-400 text-sm">
                {isBengali ? 'কোনো জুয়েলারি গ্রাহক পাওয়া যায়নি।' : 'No jewellery customers found.'}
              </div>
            ) : (
              customers.map((c) => {
                const advBal = Number(c.advanceBalance || 0);
                const dueBal = Number(c.outstandingBalance || 0);
                const custAdvances = advances.filter(
                  (a) => String(a.customerId?._id || a.customerId) === String(c._id)
                );
                return (
                  <div key={c._id} className="p-3.5 space-y-2.5 bg-white">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-slate-900 text-sm">{c.name}</div>
                        <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-1 mt-0.5">
                          <span className="font-mono text-amber-700 font-semibold">{c.customerId}</span>
                          {c.mobileNumber && <span>• {c.mobileNumber}</span>}
                        </div>
                        {c.address && (
                          <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                            <span>{c.address}</span>
                          </div>
                        )}
                      </div>
                      <div className="text-right shrink-0">
                        {advBal > 0 && (
                          <span className="inline-flex px-2 py-0.5 rounded-full text-[11px] font-black font-mono bg-emerald-100 text-emerald-800 border border-emerald-200">
                            Adv: ₹{advBal.toLocaleString('en-IN')}
                          </span>
                        )}
                        {dueBal > 0 && (
                          <div className="text-[11px] font-bold font-mono text-rose-600 mt-0.5">
                            Due: ₹{dueBal.toLocaleString('en-IN')}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-500 bg-slate-50 px-2.5 py-1.5 rounded-lg">
                      <span>Purchases: <strong className="font-mono text-slate-800">₹{Number(c.totalPurchasesAmount || 0).toLocaleString('en-IN')}</strong></span>
                      <span>Advance Bills: <strong className="font-mono text-amber-800">{custAdvances.length}</strong></span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      <button
                        type="button"
                        onClick={() => setSelectedCustomerForBills(c)}
                        className="px-2.5 py-1.5 text-[11px] font-bold bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 rounded-lg inline-flex items-center gap-1"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        {isBengali ? `অগ্রিম বিল (${custAdvances.length})` : `Adv Bills (${custAdvances.length})`}
                      </button>
                      {canCreate && (
                        <>
                          <button
                            type="button"
                            onClick={() => openCollectAdvanceModal(c)}
                            className="px-2.5 py-1.5 text-[11px] font-bold bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-lg inline-flex items-center gap-1"
                          >
                            <Wallet className="w-3.5 h-3.5" />
                            + Advance
                          </button>
                          <button
                            type="button"
                            onClick={() => navigate(`/jewellery/billing?customerId=${c._id}`)}
                            className="px-2.5 py-1.5 text-[11px] font-bold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg inline-flex items-center gap-1"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            Bill
                          </button>
                        </>
                      )}
                      {canManage && (
                        <div className="ml-auto flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openCustomerModal(c)}
                            className="p-1.5 text-slate-500 hover:text-indigo-700 hover:bg-indigo-50 rounded-lg border border-slate-200"
                            title="Edit Customer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openDeleteCustomerModal(c)}
                            className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg border border-rose-200"
                            title="Delete Customer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="hidden lg:block overflow-x-auto">
            <table className="w-full min-w-[880px] text-left border-collapse">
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
                    const custAdvances = advances.filter(
                      (a) => String(a.customerId?._id || a.customerId) === String(c._id)
                    );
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
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="flex items-center justify-center gap-1.5 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setSelectedCustomerForBills(c)}
                              className="px-2.5 py-1 text-[11px] font-bold bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 rounded-md inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                              title="View Individual Advance Bills"
                            >
                              <Printer className="w-3 h-3 shrink-0" />
                              <span>
                                {isBengali
                                  ? `অগ্রিম বিল (${custAdvances.length})`
                                  : `Adv Bills (${custAdvances.length})`}
                              </span>
                            </button>
                            {canCreate && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openCollectAdvanceModal(c)}
                                  className="px-2.5 py-1 text-[11px] font-bold bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-md inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                                  title="Collect Advance Deposit"
                                >
                                  <Wallet className="w-3 h-3 shrink-0" />
                                  <span>{isBengali ? '+ অগ্রিম' : '+ Advance'}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => navigate(`/jewellery/billing?customerId=${c._id}`)}
                                  className="px-2.5 py-1 text-[11px] font-bold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-md inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                                  title="Make Jewellery Bill"
                                >
                                  <FileText className="w-3 h-3 shrink-0" />
                                  <span>{isBengali ? 'বিল' : 'Bill'}</span>
                                </button>
                              </>
                            )}
                            {canManage && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openCustomerModal(c)}
                                  className="p-1.5 text-slate-500 hover:text-indigo-700 hover:bg-indigo-50 rounded shrink-0"
                                  title="Edit Customer"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openDeleteCustomerModal(c)}
                                  className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded shrink-0"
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
          {/* Mobile Card View */}
          <div className="lg:hidden divide-y divide-slate-100">
            {loading && advances.length === 0 ? (
              <div className="py-10 text-center text-slate-400 text-sm">Loading advances...</div>
            ) : advances.length === 0 ? (
              <div className="py-10 text-center text-slate-400 text-sm">
                {isBengali ? 'এখনও কোনো অগ্রিম রসিদ নথিভুক্ত হয়নি।' : 'No customer advances recorded yet.'}
              </div>
            ) : (
              advances.map((adv) => {
                const { formattedDate, formattedTime } = formatBillDateTime(adv.advanceDate, adv.createdAt);
                return (
                  <div key={adv._id} className="p-3.5 space-y-2 bg-white">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-mono font-bold text-amber-800 text-xs">{adv.receiptNumber}</span>
                        <div className="font-bold text-slate-900 text-sm mt-0.5">{adv.customerName}</div>
                        <div className="text-[11px] text-slate-500">
                          {adv.customerMobile || '—'} • {adv.address || adv.customerId?.address || '—'}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-mono font-black text-emerald-700 text-sm">
                          ₹{Number(adv.amount || 0).toLocaleString('en-IN')}
                        </div>
                        <span className="inline-block px-1.5 py-0.5 rounded bg-slate-100 font-bold text-[10px] text-slate-700 uppercase mt-0.5">
                          {adv.paymentMethod}
                        </span>
                      </div>
                    </div>
                    <div className="text-[11px] text-slate-600 flex flex-wrap justify-between gap-1 bg-slate-50 px-2.5 py-1.5 rounded-lg">
                      <span>{adv.purpose || 'General Advance'}</span>
                      <span className="text-slate-500">{formattedDate} • {formattedTime}</span>
                    </div>
                    <div className="flex items-center gap-1.5 pt-0.5">
                      <button
                        type="button"
                        onClick={() => setPrintAdvance(adv)}
                        className="px-2.5 py-1.5 text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 rounded-lg inline-flex items-center gap-1"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        Print Bill
                      </button>
                      {canCreate && (
                        <button
                          type="button"
                          onClick={() => openEditAdvanceModal(adv)}
                          className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-lg border border-slate-200"
                          title="Edit Advance Bill"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {canManage && (
                        <button
                          type="button"
                          onClick={() => openDeleteAdvanceModal(adv)}
                          className="ml-auto p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg border border-rose-200"
                          title="Delete Advance Bill"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="hidden lg:block overflow-x-auto">
            <table className="w-full min-w-[880px] text-left border-collapse">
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
                              className="px-2 py-1 text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 rounded inline-flex items-center gap-1"
                              title="Open & Print Individual Advance Bill"
                            >
                              <Printer className="w-3.5 h-3.5" />
                              {isBengali ? 'বিল' : 'Bill'}
                            </button>
                            {canCreate && (
                              <button
                                type="button"
                                onClick={() => openEditAdvanceModal(adv)}
                                className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded"
                                title="Edit Advance Bill"
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>
                            )}
                            {canManage && (
                              <button
                                type="button"
                                onClick={() => openDeleteAdvanceModal(adv)}
                                className="p-1.5 text-rose-600 hover:bg-rose-50 rounded"
                                title="Delete Advance Bill"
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
                    <option value="BANK_TRANSFER">Bank Transfer</option>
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
                  {submittingAdv ? 'Saving...' : editingAdvanceId ? 'Update Advance Bill' : 'Save & Open Advance Bill'}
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

      {/* MODAL 3: INDIVIDUAL CUSTOMER ADVANCE BILLS VIEW */}
      {selectedCustomerForBills && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl border border-slate-200 overflow-hidden my-auto">
            <div className="flex items-center justify-between px-5 py-4 bg-amber-50 border-b border-amber-100">
              <div>
                <h2 className="font-bold text-slate-900 flex items-center gap-2">
                  <FileText className="w-5 h-5 text-amber-700" />
                  {selectedCustomerForBills.name} — {isBengali ? 'ব্যক্তিগত অগ্রিম বিল' : 'Individual Advance Bills'}
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  {selectedCustomerForBills.customerId} • {selectedCustomerForBills.mobileNumber || '—'} • {selectedCustomerForBills.address || '—'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCustomerForBills(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-amber-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs">
                <div>
                  <span className="text-slate-500 block">Available Advance Balance</span>
                  <strong className="font-mono text-base text-emerald-700">
                    ₹{Number(selectedCustomerForBills.advanceBalance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500 block">Total Advance Deposited</span>
                  <strong className="font-mono text-base text-slate-800">
                    ₹{Number(selectedCustomerForBills.totalAdvanceDeposited || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </strong>
                </div>
                <div className="flex items-center justify-end col-span-2 sm:col-span-1">
                  {canCreate && (
                    <Button
                      size="sm"
                      onClick={() => {
                        const c = selectedCustomerForBills;
                        setSelectedCustomerForBills(null);
                        openCollectAdvanceModal(c);
                      }}
                      className="bg-amber-600 hover:bg-amber-700 text-white text-xs"
                    >
                      <Plus className="w-3.5 h-3.5 mr-1" />
                      New Advance Bill
                    </Button>
                  )}
                </div>
              </div>

              {(() => {
                const custList = advances.filter(
                  (a) => String(a.customerId?._id || a.customerId) === String(selectedCustomerForBills._id)
                );
                if (custList.length === 0) {
                  return (
                    <div className="text-center py-8 text-slate-400 text-sm">
                      {isBengali ? 'এই গ্রাহকের এখনও কোনো অগ্রিম বিল নেই।' : 'No individual advance bills found for this customer.'}
                    </div>
                  );
                }
                return (
                  <div className="space-y-2.5">
                    {custList.map((adv) => {
                      const { formattedDate, formattedTime } = formatBillDateTime(adv.advanceDate, adv.createdAt);
                      return (
                        <div
                          key={adv._id}
                          className="p-3.5 rounded-xl border border-slate-200 bg-white hover:border-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono font-bold text-amber-800 text-xs">{adv.receiptNumber}</span>
                              <span className="text-[11px] text-slate-500">{formattedDate} • {formattedTime}</span>
                              <span className="px-1.5 py-0.5 bg-slate-100 rounded text-[10px] font-bold uppercase text-slate-700">
                                {adv.paymentMethod}
                              </span>
                            </div>
                            <div className="text-xs text-slate-700">
                              {adv.purpose || 'Jewellery Order Booking Advance'}
                              {adv.recordedBy?.name ? ` • By: ${adv.recordedBy.name}` : ''}
                            </div>
                          </div>

                          <div className="flex items-center justify-between sm:justify-end gap-2">
                            <span className="font-mono font-black text-emerald-700 text-base mr-2">
                              ₹{Number(adv.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                            </span>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setPrintAdvance(adv)}
                              className="border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 text-xs"
                            >
                              <Printer className="w-3.5 h-3.5 mr-1" />
                              Print Bill
                            </Button>
                            {canCreate && (
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedCustomerForBills(null);
                                  openEditAdvanceModal(adv);
                                }}
                                className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded"
                                title="Edit Advance Bill"
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>
                            )}
                            {canManage && (
                              <button
                                type="button"
                                onClick={() => openDeleteAdvanceModal(adv)}
                                className="p-1.5 text-rose-600 hover:bg-rose-50 rounded"
                                title="Delete Advance Bill"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: CONDITIONAL DELETE ADVANCE BILL */}
      {deletingAdvance && (() => {
        const linkedCustomer =
          typeof deletingAdvance.customerId === 'object' && deletingAdvance.customerId !== null
            ? deletingAdvance.customerId
            : customers.find((c) => String(c._id) === String(deletingAdvance.customerId));
        const custAvailBal = Number(linkedCustomer?.advanceBalance || 0);
        const alreadyUsed = custAvailBal + 0.01 < Number(deletingAdvance.amount || 0);
        const usedAmt = Math.max(0, Number(deletingAdvance.amount || 0) - custAvailBal);

        return (
          <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md border border-slate-200 overflow-hidden">
              <div className="flex items-center justify-between px-5 py-4 bg-rose-50 border-b border-rose-200">
                <h2 className="font-bold text-rose-900 flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-rose-600" />
                  {isBengali ? 'অগ্রিম বিল ডিলিট নিশ্চিত করুন' : 'Delete Advance Bill'}
                </h2>
                <button
                  type="button"
                  onClick={() => !deletingAdvanceLoading && setDeletingAdvance(null)}
                  className="p-1 rounded-lg text-rose-400 hover:text-rose-700"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-5 space-y-4 text-xs">
                {deleteAdvanceError && (
                  <div className="p-3 rounded-lg bg-rose-100 border border-rose-300 text-rose-800 font-semibold">
                    {deleteAdvanceError}
                  </div>
                )}

                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Advance Bill No:</span>
                    <strong className="font-mono text-amber-800">{deletingAdvance.receiptNumber}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Customer:</span>
                    <strong className="text-slate-900">{deletingAdvance.customerName}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Advance Amount:</span>
                    <strong className="font-mono text-emerald-700">
                      ₹{Number(deletingAdvance.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Customer Available Advance:</span>
                    <strong className="font-mono text-slate-800">
                      ₹{custAvailBal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </strong>
                  </div>
                </div>

                {alreadyUsed ? (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 space-y-2">
                    <div className="font-bold">
                      Condition Alert: ₹{usedAmt.toLocaleString('en-IN', { minimumFractionDigits: 2 })} of this advance has already been adjusted in billing.
                    </div>
                    <p className="text-[11px] text-amber-800">
                      Normally you should edit or delete the linked Jewellery bill first. If you still want to delete this advance receipt, enable force delete below.
                    </p>
                    <label className="flex items-center gap-2 pt-1 font-bold text-rose-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={forceDeleteAdvance}
                        onChange={(e) => setForceDeleteAdvance(e.target.checked)}
                        className="w-4 h-4 rounded text-rose-600"
                      />
                      <span>Force delete anyway (reset remaining balance to ₹0)</span>
                    </label>
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900">
                    Condition OK: None of this advance has been spent yet. Deleting this bill will safely deduct ₹{Number(deletingAdvance.amount || 0).toLocaleString('en-IN')} from the customer's advance balance.
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setDeletingAdvance(null)}
                    disabled={deletingAdvanceLoading}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    variant="danger"
                    disabled={deletingAdvanceLoading || (alreadyUsed && !forceDeleteAdvance)}
                    onClick={confirmDeleteAdvance}
                  >
                    {deletingAdvanceLoading ? 'Deleting...' : 'Delete Advance Bill'}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* MODAL 5: CONDITIONAL DELETE CUSTOMER */}
      {deletingCustomer && (() => {
        const custAdvancesCount = advances.filter(
          (a) => String(a.customerId?._id || a.customerId) === String(deletingCustomer._id)
        ).length;
        const hasConditions =
          (deletingCustomer.advanceBalance || 0) > 0 ||
          (deletingCustomer.outstandingBalance || 0) > 0 ||
          custAdvancesCount > 0 ||
          (deletingCustomer.totalPurchasesAmount || 0) > 0;

        return (
          <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md border border-slate-200 overflow-hidden">
              <div className="flex items-center justify-between px-5 py-4 bg-rose-50 border-b border-rose-200">
                <h2 className="font-bold text-rose-900 flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-rose-600" />
                  {isBengali ? 'গ্রাহক ডিলিট নিশ্চিত করুন' : 'Delete Jewellery Customer'}
                </h2>
                <button
                  type="button"
                  onClick={() => !deletingCustomerLoading && setDeletingCustomer(null)}
                  className="p-1 rounded-lg text-rose-400 hover:text-rose-700"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-5 space-y-4 text-xs">
                {deleteCustomerError && (
                  <div className="p-3 rounded-lg bg-rose-100 border border-rose-300 text-rose-800 font-semibold">
                    {deleteCustomerError}
                  </div>
                )}

                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Customer Name:</span>
                    <strong className="text-slate-900">{deletingCustomer.name}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Advance Balance:</span>
                    <strong className="font-mono text-emerald-700">
                      ₹{Number(deletingCustomer.advanceBalance || 0).toLocaleString('en-IN')}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Bill Due Balance:</span>
                    <strong className="font-mono text-rose-700">
                      ₹{Number(deletingCustomer.outstandingBalance || 0).toLocaleString('en-IN')}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Advance Bills Recorded:</span>
                    <strong className="font-mono">{custAdvancesCount}</strong>
                  </div>
                </div>

                {hasConditions ? (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 space-y-2">
                    <div className="font-bold">
                      Condition Alert: This customer has active balances or bill history.
                    </div>
                    <p className="text-[11px] text-amber-800">
                      Deleting this customer will permanently delete their unredeemed advance records and unlink past jewellery bills.
                    </p>
                    <label className="flex items-center gap-2 pt-1 font-bold text-rose-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={forceDeleteCustomer}
                        onChange={(e) => setForceDeleteCustomer(e.target.checked)}
                        className="w-4 h-4 rounded text-rose-600"
                      />
                      <span>Confirm Force Delete Customer &amp; Linked Advances</span>
                    </label>
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900">
                    Condition OK: Customer has ₹0 advance, ₹0 due, and no active bills. Ready to delete cleanly.
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setDeletingCustomer(null)}
                    disabled={deletingCustomerLoading}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    variant="danger"
                    disabled={deletingCustomerLoading || (hasConditions && !forceDeleteCustomer)}
                    onClick={confirmDeleteCustomer}
                  >
                    {deletingCustomerLoading ? 'Deleting...' : 'Delete Customer'}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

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
