import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Users,
  Plus,
  Search,
  Phone,
  ArrowRight,
  RefreshCw,
  Wallet,
  CheckCircle,
  FileText,
  Printer,
  Edit2,
  Trash2,
  AlertTriangle,
  Receipt
} from 'lucide-react';
import { customerService } from '../../services/customerService';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Modal from '../../components/common/Modal';
import Badge from '../../components/common/Badge';
import CustomerBillingPrintModal from './CustomerBillingPrintModal';
import EnterpriseAdvancePrintModal from '../enterprise/EnterpriseAdvancePrintModal';
import EnterpriseAdvanceOverviewStrip from '../enterprise/EnterpriseAdvanceOverviewStrip';

const getTodayLocalDate = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const CustomersPage = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [activeTab, setActiveTab] = useState(searchParams.get('tab') === 'ADVANCES' ? 'ADVANCES' : 'CUSTOMERS'); // 'CUSTOMERS' | 'ADVANCES'
  const [advOverviewRefreshKey, setAdvOverviewRefreshKey] = useState(0);
  const [customers, setCustomers] = useState([]);
  const [allCustomers, setAllCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [hasDueOnly, setHasDueOnly] = useState(false);
  const [summary, setSummary] = useState({ totalDueSum: 0, totalSalesSum: 0, totalPaidSum: 0, totalAdvanceSum: 0 });

  // Advances state
  const [advances, setAdvances] = useState([]);
  const [advancesLoading, setAdvancesLoading] = useState(false);
  const [advanceModalOpen, setAdvanceModalOpen] = useState(false);
  const [editingAdvance, setEditingAdvance] = useState(null);
  const [advanceForm, setAdvanceForm] = useState({
    customerSelectionType: 'EXISTING',
    customerId: '',
    customerName: '',
    customerMobile: '',
    address: '',
    advanceDate: getTodayLocalDate(),
    amount: '',
    paymentMethod: 'CASH',
    transactionRef: '',
    purpose: '',
    notes: ''
  });
  const [advanceFormLoading, setAdvanceFormLoading] = useState(false);
  const [advanceFormError, setAdvanceFormError] = useState('');
  const [printAdvance, setPrintAdvance] = useState(null);
  const [customerAdvModalTarget, setCustomerAdvModalTarget] = useState(null);
  const [deletingAdvance, setDeletingAdvance] = useState(null);
  const [deleteAdvLoading, setDeleteAdvLoading] = useState(false);
  const [deleteAdvError, setDeleteAdvError] = useState('');
  const [deleteAdvNeedsForce, setDeleteAdvNeedsForce] = useState(false);

  // Print Statement Modal State
  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [selectedCustomerForPrint, setSelectedCustomerForPrint] = useState(null);

  // Add / Edit / Delete Customer Modal states
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [deletingCustomer, setDeletingCustomer] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [deleteNeedsForce, setDeleteNeedsForce] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    mobileNumber: '',
    address: '',
    notes: '',
    status: 'ACTIVE'
  });
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState('');

  const fetchCustomers = async () => {
    try {
      setLoading(true);
      const params = { businessModule: 'BUSINESS' };
      if (search) params.search = search;
      if (hasDueOnly) params.hasDue = true;

      const res = await customerService.getCustomers(params);
      if (res.success && res.data) {
        setCustomers(res.data.customers || []);
        if (res.data.summary) {
          setSummary(res.data.summary);
        }
      }
    } catch (err) {
      console.error('Failed to fetch customers:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchAdvances = async () => {
    try {
      setAdvancesLoading(true);
      const params = { limit: 200 };
      if (search) params.search = search;
      const res = await customerService.getAdvances(params);
      if (res.success && res.data) {
        setAdvances(res.data.advances || []);
      }
    } catch (err) {
      console.error('Failed to fetch advances:', err);
    } finally {
      setAdvancesLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers();
    fetchAdvances();
  }, [search, hasDueOnly]);

  useEffect(() => {
    customerService
      .getCustomers({ businessModule: 'BUSINESS', limit: 500 })
      .then((res) => {
        if (res.success && res.data) {
          setAllCustomers(res.data.customers || []);
        }
      })
      .catch(() => {});
  }, []);

  const handleOpenAddModal = () => {
    setEditingCustomer(null);
    setFormData({ name: '', mobileNumber: '', address: '', notes: '', status: 'ACTIVE' });
    setFormError('');
    setIsAddModalOpen(true);
  };

  const handleOpenEditModal = (customer, e) => {
    if (e) e.stopPropagation();
    setEditingCustomer(customer);
    setFormData({
      name: customer.name || '',
      mobileNumber: customer.mobileNumber || '',
      address: customer.address || '',
      notes: customer.notes || '',
      status: customer.status || 'ACTIVE'
    });
    setFormError('');
    setIsAddModalOpen(true);
  };

  const handleSaveCustomer = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!formData.name.trim()) {
      setFormError(i18n.language === 'bn' ? 'গ্রাহকের নাম আবশ্যক' : 'Customer name is required');
      return;
    }

    try {
      setFormLoading(true);
      const res = editingCustomer
        ? await customerService.updateCustomer(editingCustomer._id, formData)
        : await customerService.createCustomer({ ...formData, businessModule: 'BUSINESS' });
      if (res.success) {
        setIsAddModalOpen(false);
        setEditingCustomer(null);
        setFormData({ name: '', mobileNumber: '', address: '', notes: '', status: 'ACTIVE' });
        fetchCustomers();
      }
    } catch (err) {
      setFormError(err.message || (editingCustomer ? 'Failed to update customer' : 'Failed to create customer'));
    } finally {
      setFormLoading(false);
    }
  };

  const handleDeleteCustomer = async (force = false) => {
    if (!deletingCustomer) return;
    try {
      setDeleteLoading(true);
      setDeleteError('');
      await customerService.deleteCustomer(deletingCustomer._id, force);
      setDeletingCustomer(null);
      setDeleteNeedsForce(false);
      fetchCustomers();
    } catch (err) {
      setDeleteError(err.message || 'Failed to delete customer');
      if (err.error === 'CUSTOMER_HAS_TRANSACTIONS' || err.hasTransactions || err.response?.data?.hasTransactions) {
        setDeleteNeedsForce(true);
      }
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleOpenAdvanceModal = (preselectedCustomer = null, e) => {
    if (e) e.stopPropagation();
    setEditingAdvance(null);
    setAdvanceFormError('');
    setAdvanceForm({
      customerSelectionType: preselectedCustomer ? 'EXISTING' : 'EXISTING',
      customerId: preselectedCustomer?._id || '',
      customerName: preselectedCustomer?.name || '',
      customerMobile: preselectedCustomer?.mobileNumber || '',
      address: preselectedCustomer?.address || '',
      advanceDate: getTodayLocalDate(),
      amount: '',
      paymentMethod: 'CASH',
      transactionRef: '',
      purpose: '',
      notes: ''
    });
    setAdvanceModalOpen(true);
  };

  const handleOpenEditAdvance = (adv, e) => {
    if (e) e.stopPropagation();
    setEditingAdvance(adv);
    setAdvanceFormError('');
    setAdvanceForm({
      customerSelectionType: 'EXISTING',
      customerId: adv.customerId?._id || adv.customerId || '',
      customerName: adv.customerName || '',
      customerMobile: adv.customerMobile || '',
      address: adv.address || '',
      advanceDate: adv.advanceDate ? String(adv.advanceDate).slice(0, 10) : getTodayLocalDate(),
      amount: adv.amount ?? '',
      paymentMethod: adv.paymentMethod || 'CASH',
      transactionRef: adv.transactionRef || '',
      purpose: adv.purpose || '',
      notes: adv.notes || ''
    });
    setAdvanceModalOpen(true);
  };

  const handleSaveAdvance = async (e) => {
    e.preventDefault();
    setAdvanceFormError('');
    const amt = Number(advanceForm.amount);
    if (!amt || amt <= 0) {
      setAdvanceFormError(i18n.language === 'bn' ? 'সঠিক অগ্রিম পরিমাণ লিখুন' : 'Please enter a valid positive advance amount');
      return;
    }

    if (!editingAdvance) {
      if (advanceForm.customerSelectionType === 'EXISTING' && !advanceForm.customerId) {
        setAdvanceFormError(i18n.language === 'bn' ? 'একজন গ্রাহক নির্বাচন করুন' : 'Please select an existing customer');
        return;
      }
      if (advanceForm.customerSelectionType === 'NEW' && !advanceForm.customerName.trim()) {
        setAdvanceFormError(i18n.language === 'bn' ? 'নতুন গ্রাহকের নাম দিন' : 'New customer name is required');
        return;
      }
    }

    try {
      setAdvanceFormLoading(true);
      if (editingAdvance) {
        const res = await customerService.updateAdvance(editingAdvance._id, {
          advanceDate: advanceForm.advanceDate,
          amount: amt,
          paymentMethod: advanceForm.paymentMethod,
          transactionRef: advanceForm.transactionRef,
          purpose: advanceForm.purpose,
          notes: advanceForm.notes,
          address: advanceForm.address
        });
        if (res.success) {
          setAdvanceModalOpen(false);
          setEditingAdvance(null);
          setAdvOverviewRefreshKey((k) => k + 1);
          await Promise.all([fetchCustomers(), fetchAdvances()]);
        }
      } else {
        const res = await customerService.recordAdvance({
          customerSelectionType: advanceForm.customerSelectionType,
          customerId: advanceForm.customerSelectionType === 'EXISTING' ? advanceForm.customerId : undefined,
          customerName: advanceForm.customerName,
          customerMobile: advanceForm.customerMobile,
          address: advanceForm.address,
          advanceDate: advanceForm.advanceDate,
          amount: amt,
          paymentMethod: advanceForm.paymentMethod,
          transactionRef: advanceForm.transactionRef,
          purpose: advanceForm.purpose,
          notes: advanceForm.notes
        });
        if (res.success && res.data?.advance) {
          setAdvanceModalOpen(false);
          setAdvOverviewRefreshKey((k) => k + 1);
          await Promise.all([fetchCustomers(), fetchAdvances()]);
          setPrintAdvance(res.data.advance);
        }
      }
    } catch (err) {
      setAdvanceFormError(err.message || 'Failed to save customer advance');
    } finally {
      setAdvanceFormLoading(false);
    }
  };

  const handleDeleteAdvance = async (force = false) => {
    if (!deletingAdvance) return;
    try {
      setDeleteAdvLoading(true);
      setDeleteAdvError('');
      await customerService.deleteAdvance(deletingAdvance._id, force);
      setDeletingAdvance(null);
      setDeleteAdvNeedsForce(false);
      setAdvOverviewRefreshKey((k) => k + 1);
      await Promise.all([fetchCustomers(), fetchAdvances()]);
    } catch (err) {
      setDeleteAdvError(err.message || 'Failed to delete advance receipt');
      if (err.error === 'ADVANCE_ALREADY_REDEEMED' || err.hasSettlements || err.response?.data?.hasSettlements) {
        setDeleteAdvNeedsForce(true);
      }
    } finally {
      setDeleteAdvLoading(false);
    }
  };

  useEffect(() => {
    const qTab = searchParams.get('tab');
    const qOpenAdv = searchParams.get('openAdvance');
    if (qTab === 'ADVANCES') {
      setActiveTab('ADVANCES');
    }
    if (qOpenAdv === '1') {
      handleOpenAdvanceModal(null);
      const next = new URLSearchParams(searchParams);
      next.delete('openAdvance');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams]);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Users className="w-6 h-6 text-brand-600" />
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              {i18n.language === 'bn' ? 'গ্রাহক ও অগ্রিম ব্যবস্থাপনা' : 'Customer & Advance Management'}
            </h1>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            {i18n.language === 'bn'
              ? 'গ্রাহক প্রোফাইল, অগ্রিম জমা রসিদ, মোট বিক্রয় ও বকেয়া বাকি (খাতা) হিসাব'
              : 'Customer directory, upfront advance receipts, lifetime sales, and running due khata ledger'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            onClick={() => handleOpenAdvanceModal(null)}
            variant="outline"
            icon={Wallet}
            className="border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 whitespace-nowrap"
          >
            {i18n.language === 'bn' ? '+ গ্রাহক থেকে অগ্রিম নিন (প্রাপ্ত)' : '+ Receive Advance (You Received)'}
          </Button>
          <Button onClick={handleOpenAddModal} variant="primary" icon={Plus} className="whitespace-nowrap">
            {i18n.language === 'bn' ? 'নতুন গ্রাহক' : 'Add Customer'}
          </Button>
        </div>
      </div>

      {/* Advance Flow Summary: You Received vs You Sent */}
      <EnterpriseAdvanceOverviewStrip
        currentSection="CUSTOMERS"
        refreshKey={advOverviewRefreshKey}
        onReceiveAdvanceClick={() => handleOpenAdvanceModal(null)}
      />

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card className="p-4 border-l-4 border-l-rose-500">
          <div className="text-xs font-semibold text-slate-500 uppercase">
            {i18n.language === 'bn' ? 'মোট গ্রাহক বাকি (Due)' : 'Total Outstanding Due'}
          </div>
          <div className="text-xl sm:text-2xl font-bold text-rose-600 mt-1">₹{(summary.totalDueSum || 0).toLocaleString('en-IN')}</div>
        </Card>
        <Card className="p-4 border-l-4 border-l-amber-500">
          <div className="text-xs font-semibold text-slate-500 uppercase">
            {i18n.language === 'bn' ? 'আপনি অগ্রিম পেয়েছেন (সক্রিয়)' : 'You Received Advance (Active)'}
          </div>
          <div className="text-xl sm:text-2xl font-bold text-amber-700 mt-1">₹{(summary.totalAdvanceSum || 0).toLocaleString('en-IN')}</div>
        </Card>
        <Card className="p-4 border-l-4 border-l-brand-500">
          <div className="text-xs font-semibold text-slate-500 uppercase">
            {i18n.language === 'bn' ? 'গ্রাহকদের মোট বিক্রয়' : 'Lifetime Sales'}
          </div>
          <div className="text-xl sm:text-2xl font-bold text-slate-900 mt-1">₹{(summary.totalSalesSum || 0).toLocaleString('en-IN')}</div>
        </Card>
        <Card className="p-4 border-l-4 border-l-emerald-500">
          <div className="text-xs font-semibold text-slate-500 uppercase">
            {i18n.language === 'bn' ? 'মোট সংগৃহীত পেমেন্ট' : 'Total Payments Collected'}
          </div>
          <div className="text-xl sm:text-2xl font-bold text-emerald-700 mt-1">₹{(summary.totalPaidSum || 0).toLocaleString('en-IN')}</div>
        </Card>
      </div>

      {/* Tab Switcher */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab('CUSTOMERS')}
          className={`px-4 py-2 rounded-lg text-sm font-semibold flex items-center gap-2 transition-colors ${
            activeTab === 'CUSTOMERS'
              ? 'bg-brand-600 text-white shadow-2xs'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>{i18n.language === 'bn' ? `গ্রাহক তালিকা (${customers.length})` : `Customers Directory (${customers.length})`}</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('ADVANCES')}
          className={`px-4 py-2 rounded-lg text-sm font-semibold flex items-center gap-2 transition-colors ${
            activeTab === 'ADVANCES'
              ? 'bg-amber-600 text-white shadow-2xs'
              : 'bg-white text-slate-600 hover:bg-amber-50 border border-slate-200'
          }`}
        >
          <Receipt className="w-4 h-4" />
          <span>{i18n.language === 'bn' ? `আপনি পেয়েছেন — অগ্রিম রসিদ (${advances.length})` : `You Received Advances (${advances.length})`}</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <Card className="p-4">
        <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
          <div className="w-full sm:w-96">
            <Input
              icon={Search}
              placeholder={
                activeTab === 'CUSTOMERS'
                  ? (i18n.language === 'bn' ? 'গ্রাহকের নাম, মোবাইল বা ID খুঁজুন...' : 'Search by name, mobile, customer ID...')
                  : (i18n.language === 'bn' ? 'রসিদ নম্বর, গ্রাহক বা মোবাইল খুঁজুন...' : 'Search by voucher #, customer name or mobile...')
              }
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full"
            />
          </div>
          <div className="flex items-center gap-3 w-full sm:w-auto">
            {activeTab === 'CUSTOMERS' && (
              <button
                type="button"
                onClick={() => setHasDueOnly(!hasDueOnly)}
                className={`px-3 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                  hasDueOnly
                    ? 'bg-rose-50 border-rose-300 text-rose-700'
                    : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {hasDueOnly
                  ? (i18n.language === 'bn' ? '✓ কেবল বাকি রয়েছে' : '✓ Showing Debtors Only')
                  : (i18n.language === 'bn' ? 'বাকিদার ফিল্টার' : 'Filter Due Balance')}
              </button>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                fetchCustomers();
                fetchAdvances();
              }}
              icon={RefreshCw}
            >
              {i18n.language === 'bn' ? 'রিফ্রেশ' : 'Refresh'}
            </Button>
          </div>
        </div>
      </Card>

      {activeTab === 'CUSTOMERS' ? (
        <Card className="overflow-hidden">
          {/* Mobile Cards */}
          <div className="lg:hidden divide-y divide-slate-200">
            {loading ? (
              <div className="py-8 text-center text-slate-400">
                <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-brand-600" />
                {i18n.language === 'bn' ? 'লোড হচ্ছে...' : 'Loading customers...'}
              </div>
            ) : customers.length === 0 ? (
              <div className="py-8 text-center text-slate-400">
                <Users className="w-10 h-10 mx-auto mb-2 text-slate-300" />
                {i18n.language === 'bn' ? 'কোনো গ্রাহকের তথ্য পাওয়া যায়নি' : 'No customers found.'}
              </div>
            ) : (
              customers.map((c) => {
                const hasDue = (c.outstandingBalance || 0) > 0;
                const advBal = Number(c.advanceBalance || 0);
                const custAdvancesCount = advances.filter(
                  (a) => String(a.customerId?._id || a.customerId) === String(c._id)
                ).length;
                return (
                  <div
                    key={c._id}
                    onClick={() => navigate(`/customers/${c._id}`)}
                    className="p-4 space-y-3 hover:bg-slate-50 cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-slate-900">{c.name}</span>
                          <span className="font-mono text-[11px] bg-slate-100 px-1.5 py-0.5 rounded text-slate-600">
                            {c.customerId}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {c.mobileNumber || '-'} {c.address ? `• ${c.address}` : ''}
                        </div>
                      </div>
                      <div className="text-right shrink-0 space-y-1">
                        {hasDue && (
                          <div className="inline-flex px-2 py-0.5 rounded text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
                            Due ₹{Number(c.outstandingBalance).toLocaleString('en-IN')}
                          </div>
                        )}
                        {advBal > 0 && (
                          <div className="inline-flex px-2 py-0.5 rounded text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
                            Adv ₹{advBal.toLocaleString('en-IN')}
                          </div>
                        )}
                        {!hasDue && advBal <= 0 && (
                          <span className="text-xs text-emerald-600 font-medium">Zero Due</span>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-2.5 rounded-lg">
                      <div>
                        <span className="text-slate-500">Sales: </span>
                        <span className="font-semibold text-slate-900">₹{(c.totalPurchasesAmount || 0).toLocaleString('en-IN')}</span>
                      </div>
                      <div>
                        <span className="text-slate-500">Paid: </span>
                        <span className="font-semibold text-emerald-700">₹{(c.totalAmountPaid || 0).toLocaleString('en-IN')}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => setCustomerAdvModalTarget(c)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 whitespace-nowrap"
                      >
                        <Receipt className="w-3.5 h-3.5" />
                        <span>Adv Bills ({custAdvancesCount})</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleOpenAdvanceModal(c, e)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap"
                      >
                        <Wallet className="w-3.5 h-3.5" />
                        <span>+ Advance</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedCustomerForPrint(c);
                          setPrintModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-brand-50 text-brand-700 border border-brand-200 whitespace-nowrap"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Bill</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleOpenEditModal(c, e)}
                        className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 border border-blue-200"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteError('');
                          setDeleteNeedsForce(false);
                          setDeletingCustomer(c);
                        }}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 border border-rose-200"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Desktop Table */}
          <div className="hidden lg:block overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[820px]">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase tracking-wider">
                  <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'গ্রাহক আইডি' : 'Customer ID'}</th>
                  <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'নাম' : 'Name'}</th>
                  <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'মোবাইল ও ঠিকানা' : 'Mobile & Address'}</th>
                  <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'মোট বিক্রয়' : 'Total Sales'}</th>
                  <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'মোট পরিশোধ' : 'Total Paid'}</th>
                  <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'বাকি / অগ্রিম' : 'Due / Advance'}</th>
                  <th className="py-3.5 px-4 text-right">{i18n.language === 'bn' ? 'বিলিং ও প্রোফাইল' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-brand-600" />
                      {i18n.language === 'bn' ? 'লোড হচ্ছে...' : 'Loading customers...'}
                    </td>
                  </tr>
                ) : customers.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      <Users className="w-10 h-10 mx-auto mb-2 text-slate-300" />
                      {i18n.language === 'bn' ? 'কোনো গ্রাহকের তথ্য পাওয়া যায়নি' : 'No customers found.'}
                    </td>
                  </tr>
                ) : (
                  customers.map((c) => {
                    const hasDue = (c.outstandingBalance || 0) > 0;
                    const advBal = Number(c.advanceBalance || 0);
                    const custAdvancesCount = advances.filter(
                      (a) => String(a.customerId?._id || a.customerId) === String(c._id)
                    ).length;
                    return (
                      <tr
                        key={c._id}
                        onClick={() => navigate(`/customers/${c._id}`)}
                        className="hover:bg-slate-50 cursor-pointer transition-colors"
                      >
                        <td className="py-3 px-4 font-mono font-medium text-slate-700 text-xs">{c.customerId}</td>
                        <td className="py-3 px-4 font-semibold text-slate-900">{c.name}</td>
                        <td className="py-3 px-4 text-slate-600 text-xs">
                          <div>{c.mobileNumber || '-'}</div>
                          {c.address && <div className="text-slate-400 truncate max-w-[200px]">{c.address}</div>}
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-900">
                          ₹{(c.totalPurchasesAmount || 0).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4 font-medium text-emerald-700">
                          ₹{(c.totalAmountPaid || 0).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex flex-col items-start gap-1">
                            {hasDue ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
                                Due ₹{(c.outstandingBalance || 0).toLocaleString('en-IN')}
                              </span>
                            ) : advBal <= 0 ? (
                              <span className="inline-flex items-center gap-1 text-xs text-slate-400 font-medium">
                                <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />
                                <span>{i18n.language === 'bn' ? 'বাকি নেই' : 'Zero Due'}</span>
                              </span>
                            ) : null}
                            {advBal > 0 && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                Adv ₹{advBal.toLocaleString('en-IN')}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setCustomerAdvModalTarget(c)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200 transition-colors whitespace-nowrap"
                              title="View / Print Advance Bills"
                            >
                              <Receipt className="w-3.5 h-3.5" />
                              <span>Adv ({custAdvancesCount})</span>
                            </button>

                            <button
                              type="button"
                              onClick={(e) => handleOpenAdvanceModal(c, e)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 transition-colors whitespace-nowrap"
                              title="Collect Advance from Customer"
                            >
                              <Wallet className="w-3.5 h-3.5" />
                              <span>+ Adv</span>
                            </button>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedCustomerForPrint(c);
                                setPrintModalOpen(true);
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold bg-brand-50 text-brand-700 hover:bg-brand-100 border border-brand-200 transition-colors whitespace-nowrap"
                              title={i18n.language === 'bn' ? 'গ্রাহকের সম্পূর্ণ বিলিং বিবরণী প্রিন্ট করুন' : 'Print Customer Billing Details'}
                            >
                              <Printer className="w-3.5 h-3.5" />
                              <span>Bill</span>
                            </button>

                            <button
                              type="button"
                              onClick={(e) => handleOpenEditModal(c, e)}
                              className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 border border-transparent hover:border-blue-200 transition-colors"
                              title={i18n.language === 'bn' ? 'গ্রাহক এডিট করুন' : 'Edit Customer'}
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setDeleteError('');
                                setDeleteNeedsForce(false);
                                setDeletingCustomer(c);
                              }}
                              className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition-colors"
                              title={i18n.language === 'bn' ? 'গ্রাহক ডিলিট করুন' : 'Delete Customer'}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                navigate(`/customers/${c._id}`);
                              }}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-brand-600 ml-1 whitespace-nowrap"
                            >
                              <span>{i18n.language === 'bn' ? 'খাতা' : 'Ledger'}</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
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
      ) : (
        /* Customer Advance Receipts Tab */
        <Card className="overflow-hidden">
          <div className="lg:hidden divide-y divide-slate-200">
            {advancesLoading ? (
              <div className="py-8 text-center text-slate-400">
                <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-amber-600" />
                Loading advance receipts...
              </div>
            ) : advances.length === 0 ? (
              <div className="py-8 text-center text-slate-400">No advance receipts found.</div>
            ) : (
              advances.map((adv) => (
                <div key={adv._id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-mono text-xs font-bold text-amber-800">{adv.receiptNumber}</div>
                      <div className="font-bold text-slate-900">{adv.customerName}</div>
                      <div className="text-xs text-slate-500">
                        {adv.customerMobile || '-'} • {adv.advanceDate ? new Date(adv.advanceDate).toLocaleDateString('en-IN') : '-'}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-base font-bold text-emerald-700">₹{Number(adv.amount || 0).toLocaleString('en-IN')}</div>
                      <div className="text-[11px] font-semibold text-slate-500">{adv.paymentMethod}</div>
                    </div>
                  </div>
                  {adv.purpose && <div className="text-xs text-slate-600 bg-slate-50 p-2 rounded">Purpose: {adv.purpose}</div>}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setPrintAdvance(adv)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 whitespace-nowrap"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Print Advance Bill</span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleOpenEditAdvance(adv, e)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200 whitespace-nowrap"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteAdvError('');
                        setDeleteAdvNeedsForce(false);
                        setDeletingAdvance(adv);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200 whitespace-nowrap"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="hidden lg:block overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[780px]">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase tracking-wider">
                  <th className="py-3.5 px-4">Voucher #</th>
                  <th className="py-3.5 px-4">Date</th>
                  <th className="py-3.5 px-4">Customer</th>
                  <th className="py-3.5 px-4">Mode</th>
                  <th className="py-3.5 px-4">Purpose</th>
                  <th className="py-3.5 px-4 text-right">Amount</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {advancesLoading ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-amber-600" />
                      Loading advance receipts...
                    </td>
                  </tr>
                ) : advances.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">No advance receipts recorded yet.</td>
                  </tr>
                ) : (
                  advances.map((adv) => (
                    <tr key={adv._id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-mono text-xs font-bold text-amber-800">{adv.receiptNumber}</td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {adv.advanceDate ? new Date(adv.advanceDate).toLocaleDateString('en-IN') : '-'}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{adv.customerName}</div>
                        <div className="text-xs text-slate-500">{adv.customerCode || ''} {adv.customerMobile ? `• ${adv.customerMobile}` : ''}</div>
                      </td>
                      <td className="py-3 px-4 text-xs font-semibold text-slate-700">{adv.paymentMethod}</td>
                      <td className="py-3 px-4 text-xs text-slate-600 max-w-xs truncate">{adv.purpose || '-'}</td>
                      <td className="py-3 px-4 text-right font-bold text-emerald-700">
                        ₹{Number(adv.amount || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPrintAdvance(adv)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200 whitespace-nowrap"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>Adv Bill</span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleOpenEditAdvance(adv, e)}
                            className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50"
                            title="Edit Advance"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteAdvError('');
                              setDeleteAdvNeedsForce(false);
                              setDeletingAdvance(adv);
                            }}
                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                            title="Delete Advance"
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

      {/* Add / Edit Customer Modal */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => {
          setIsAddModalOpen(false);
          setEditingCustomer(null);
        }}
        title={
          editingCustomer
            ? (i18n.language === 'bn' ? `গ্রাহক সম্পাদনা — ${editingCustomer.name}` : `Edit Customer — ${editingCustomer.name}`)
            : (i18n.language === 'bn' ? 'নতুন গ্রাহক যোগ করুন' : 'Add New Customer')
        }
      >
        <form onSubmit={handleSaveCustomer} className="space-y-4">
          {formError && (
            <div className="p-3 text-xs bg-rose-50 border border-rose-200 text-rose-700 rounded-lg">
              {formError}
            </div>
          )}
          <Input
            label={i18n.language === 'bn' ? 'গ্রাহকের পুরো নাম *' : 'Full Name *'}
            placeholder="e.g. Rahul Das"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            required
            autoFocus
          />
          <Input
            label={i18n.language === 'bn' ? 'মোবাইল নম্বর' : 'Mobile Number'}
            placeholder="e.g. 9830112233"
            value={formData.mobileNumber}
            onChange={(e) => setFormData({ ...formData, mobileNumber: e.target.value })}
          />
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {i18n.language === 'bn' ? 'ঠিকানা' : 'Address'}
            </label>
            <textarea
              rows={2}
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
              placeholder="e.g. Rakshaskhali, Pathar Pratima"
            />
          </div>
          {editingCustomer && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {i18n.language === 'bn' ? 'অ্যাকাউন্ট স্ট্যাটাস' : 'Account Status'}
              </label>
              <select
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-500"
              >
                <option value="ACTIVE">{i18n.language === 'bn' ? 'সক্রিয় (Active)' : 'Active'}</option>
                <option value="INACTIVE">{i18n.language === 'bn' ? 'নিষ্ক্রিয় (Inactive)' : 'Inactive'}</option>
              </select>
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {i18n.language === 'bn' ? 'নোট / মন্তব্য (ঐচ্ছিক)' : 'Notes (Optional)'}
            </label>
            <textarea
              rows={2}
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setIsAddModalOpen(false);
                setEditingCustomer(null);
              }}
            >
              {i18n.language === 'bn' ? 'বাতিল' : 'Cancel'}
            </Button>
            <Button type="submit" variant="primary" loading={formLoading}>
              {editingCustomer
                ? (i18n.language === 'bn' ? 'গ্রাহক আপডেট করুন' : 'Update Customer')
                : (i18n.language === 'bn' ? 'গ্রাহক সংরক্ষণ করুন' : 'Save Customer')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Customer Confirmation Modal */}
      <Modal
        isOpen={Boolean(deletingCustomer)}
        onClose={() => !deleteLoading && setDeletingCustomer(null)}
        title={i18n.language === 'bn' ? 'গ্রাহক ডিলিট নিশ্চিত করুন' : 'Delete Customer'}
      >
        {deletingCustomer && (
          <div className="space-y-4">
            {deleteError && (
              <div className="p-3 text-xs bg-rose-50 border border-rose-200 text-rose-800 rounded-lg space-y-2">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                  <span>{deleteError}</span>
                </div>
                {deleteNeedsForce && (
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    loading={deleteLoading}
                    onClick={() => handleDeleteCustomer(true)}
                  >
                    {i18n.language === 'bn' ? 'তবুও ডিলিট করুন (Force Delete)' : 'Confirm Force Delete'}
                  </Button>
                )}
              </div>
            )}

            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-900 space-y-1">
              <div>
                {i18n.language === 'bn'
                  ? `আপনি কি নিশ্চিতভাবে "${deletingCustomer.name}" (${deletingCustomer.customerId || ''}) ডিলিট করতে চান?`
                  : `Are you sure you want to permanently delete "${deletingCustomer.name}" (${deletingCustomer.customerId || ''})?`}
              </div>
              {deletingCustomer.outstandingBalance > 0 && (
                <div className="font-bold text-rose-700">
                  {i18n.language === 'bn'
                    ? `সতর্কতা: বর্তমান বাকি ₹${Number(deletingCustomer.outstandingBalance).toLocaleString('en-IN')}`
                    : `Warning: Outstanding due balance is ₹${Number(deletingCustomer.outstandingBalance).toLocaleString('en-IN')}`}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setDeletingCustomer(null)} disabled={deleteLoading}>
                {i18n.language === 'bn' ? 'বাতিল' : 'Cancel'}
              </Button>
              <Button type="button" variant="danger" loading={deleteLoading} onClick={() => handleDeleteCustomer(false)}>
                {i18n.language === 'bn' ? 'হ্যাঁ, ডিলিট করুন' : 'Delete Customer'}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Collect / Edit Customer Advance Modal */}
      <Modal
        isOpen={advanceModalOpen}
        onClose={() => {
          if (!advanceFormLoading) {
            setAdvanceModalOpen(false);
            setEditingAdvance(null);
          }
        }}
        title={
          editingAdvance
            ? `Edit Advance Receipt — ${editingAdvance.receiptNumber}`
            : (i18n.language === 'bn' ? 'গ্রাহকের কাছ থেকে অগ্রিম জমা নিন' : 'Collect Customer Advance')
        }
      >
        <form onSubmit={handleSaveAdvance} className="space-y-4">
          {advanceFormError && (
            <div className="p-3 text-xs bg-rose-50 border border-rose-200 text-rose-700 rounded-lg">
              {advanceFormError}
            </div>
          )}

          {!editingAdvance && (
            <div className="space-y-3 p-3 bg-slate-50 border border-slate-200 rounded-xl">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setAdvanceForm({ ...advanceForm, customerSelectionType: 'EXISTING' })}
                  className={`flex-1 py-1.5 text-xs font-bold rounded-lg border ${
                    advanceForm.customerSelectionType === 'EXISTING'
                      ? 'bg-amber-600 text-white border-amber-600'
                      : 'bg-white text-slate-600 border-slate-300'
                  }`}
                >
                  Existing Customer
                </button>
                <button
                  type="button"
                  onClick={() => setAdvanceForm({ ...advanceForm, customerSelectionType: 'NEW', customerId: '' })}
                  className={`flex-1 py-1.5 text-xs font-bold rounded-lg border ${
                    advanceForm.customerSelectionType === 'NEW'
                      ? 'bg-amber-600 text-white border-amber-600'
                      : 'bg-white text-slate-600 border-slate-300'
                  }`}
                >
                  + New Customer
                </button>
              </div>

              {advanceForm.customerSelectionType === 'EXISTING' ? (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Select Customer *</label>
                  <select
                    value={advanceForm.customerId}
                    onChange={(e) => {
                      const sel = allCustomers.find((x) => x._id === e.target.value);
                      setAdvanceForm({
                        ...advanceForm,
                        customerId: e.target.value,
                        address: sel?.address || advanceForm.address
                      });
                    }}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                    required
                  >
                    <option value="">-- Select Enterprise Customer --</option>
                    {allCustomers.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.name} ({c.customerId}){c.mobileNumber ? ` • ${c.mobileNumber}` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Input
                    label="Customer Name *"
                    placeholder="e.g. Rahul Das"
                    value={advanceForm.customerName}
                    onChange={(e) => setAdvanceForm({ ...advanceForm, customerName: e.target.value })}
                    required
                  />
                  <Input
                    label="Mobile Number"
                    placeholder="e.g. 9830112233"
                    value={advanceForm.customerMobile}
                    onChange={(e) => setAdvanceForm({ ...advanceForm, customerMobile: e.target.value })}
                  />
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Advance Amount (₹) *"
              type="number"
              min="1"
              step="0.01"
              value={advanceForm.amount}
              onChange={(e) => setAdvanceForm({ ...advanceForm, amount: e.target.value })}
              required
            />
            <Input
              label="Advance Date *"
              type="date"
              value={advanceForm.advanceDate}
              onChange={(e) => setAdvanceForm({ ...advanceForm, advanceDate: e.target.value })}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Payment Method</label>
              <select
                value={advanceForm.paymentMethod}
                onChange={(e) => setAdvanceForm({ ...advanceForm, paymentMethod: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
              >
                <option value="CASH">Cash (নগদ)</option>
                <option value="UPI">UPI</option>
                <option value="ONLINE">Online / NetBanking</option>
                <option value="BANK_TRANSFER">Bank Transfer</option>
                <option value="CARD">Card</option>
              </select>
            </div>
            <Input
              label="Txn Ref / UTR (Optional)"
              placeholder="Optional reference"
              value={advanceForm.transactionRef}
              onChange={(e) => setAdvanceForm({ ...advanceForm, transactionRef: e.target.value })}
            />
          </div>

          <Input
            label="Address"
            placeholder="Customer address"
            value={advanceForm.address}
            onChange={(e) => setAdvanceForm({ ...advanceForm, address: e.target.value })}
          />
          <Input
            label="Purpose / Material Booking (Optional)"
            placeholder="e.g. Cement / Rod / Sand advance booking"
            value={advanceForm.purpose}
            onChange={(e) => setAdvanceForm({ ...advanceForm, purpose: e.target.value })}
          />
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Notes (Optional)</label>
            <textarea
              rows={2}
              value={advanceForm.notes}
              onChange={(e) => setAdvanceForm({ ...advanceForm, notes: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setAdvanceModalOpen(false)} disabled={advanceFormLoading}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={advanceFormLoading}>
              {editingAdvance ? 'Update Advance' : 'Save & Generate Advance Bill'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Customer Individual Advance Bills Modal */}
      <Modal
        isOpen={Boolean(customerAdvModalTarget)}
        onClose={() => setCustomerAdvModalTarget(null)}
        title={
          customerAdvModalTarget
            ? `Advance Bills — ${customerAdvModalTarget.name} (${customerAdvModalTarget.customerId})`
            : 'Advance Bills'
        }
        size="lg"
      >
        {customerAdvModalTarget && (() => {
          const custAdvances = advances.filter(
            (a) => String(a.customerId?._id || a.customerId) === String(customerAdvModalTarget._id)
          );
          return (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-amber-50 border border-amber-200 rounded-xl text-sm">
                <div>
                  <span className="text-amber-900 font-semibold">Current Available Advance Balance: </span>
                  <span className="font-black text-emerald-700">
                    ₹{Number(customerAdvModalTarget.advanceBalance || 0).toLocaleString('en-IN')}
                  </span>
                </div>
                <Button
                  size="sm"
                  variant="primary"
                  icon={Plus}
                  onClick={() => {
                    const target = customerAdvModalTarget;
                    setCustomerAdvModalTarget(null);
                    handleOpenAdvanceModal(target);
                  }}
                >
                  Collect New Advance
                </Button>
              </div>

              {custAdvances.length === 0 ? (
                <div className="py-8 text-center text-sm text-slate-400">
                  No advance bills recorded for this customer yet.
                </div>
              ) : (
                <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
                  {custAdvances.map((adv) => (
                    <div key={adv._id} className="p-3 flex flex-wrap items-center justify-between gap-3 bg-white">
                      <div>
                        <div className="font-mono text-xs font-bold text-amber-800">{adv.receiptNumber}</div>
                        <div className="text-xs text-slate-500">
                          {adv.advanceDate ? new Date(adv.advanceDate).toLocaleDateString('en-IN') : '-'} • {adv.paymentMethod}
                          {adv.purpose ? ` • ${adv.purpose}` : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-emerald-700 text-sm">
                          ₹{Number(adv.amount || 0).toLocaleString('en-IN')}
                        </span>
                        <button
                          type="button"
                          onClick={() => setPrintAdvance(adv)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>Print</span>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            setCustomerAdvModalTarget(null);
                            handleOpenEditAdvance(adv, e);
                          }}
                          className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteAdvError('');
                            setDeleteAdvNeedsForce(false);
                            setDeletingAdvance(adv);
                          }}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })()}
      </Modal>

      {/* Delete Advance Confirmation Modal */}
      <Modal
        isOpen={Boolean(deletingAdvance)}
        onClose={() => !deleteAdvLoading && setDeletingAdvance(null)}
        title="Delete Customer Advance Receipt"
      >
        {deletingAdvance && (
          <div className="space-y-4">
            {deleteAdvError && (
              <div className="p-3 text-xs bg-rose-50 border border-rose-200 text-rose-800 rounded-lg space-y-2">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                  <span>{deleteAdvError}</span>
                </div>
                {deleteAdvNeedsForce && (
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    loading={deleteAdvLoading}
                    onClick={() => handleDeleteAdvance(true)}
                  >
                    Confirm Force Delete
                  </Button>
                )}
              </div>
            )}
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-900">
              Are you sure you want to delete advance receipt <strong>{deletingAdvance.receiptNumber}</strong> (₹
              {Number(deletingAdvance.amount || 0).toLocaleString('en-IN')}) for <strong>{deletingAdvance.customerName}</strong>?
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setDeletingAdvance(null)} disabled={deleteAdvLoading}>
                Cancel
              </Button>
              <Button type="button" variant="danger" loading={deleteAdvLoading} onClick={() => handleDeleteAdvance(false)}>
                Delete Advance
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Individual Advance Receipt Print Modal */}
      <EnterpriseAdvancePrintModal
        isOpen={Boolean(printAdvance)}
        onClose={() => setPrintAdvance(null)}
        advance={printAdvance}
        mode="CUSTOMER"
      />
    </div>
  );
};

export default CustomersPage;

