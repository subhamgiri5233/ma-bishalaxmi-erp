import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  TrendingUp,
  Plus,
  Search,
  Calendar,
  AlertCircle,
  Eye,
  RotateCcw,
  CheckCircle2,
  PenTool,
  CreditCard,
  Banknote,
  User,
  RefreshCw,
  Trash2,
  Edit2,
  Layers,
  Receipt,
  Printer
} from 'lucide-react';
import SaleReceiptPrintModal from './SaleReceiptPrintModal';
import { saleService } from '../../services/saleService';
import { categoryService } from '../../services/categoryService';
import { customerService } from '../../services/customerService';
import { useAuth } from '../../context/AuthContext';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Badge from '../../components/common/Badge';
import Modal from '../../components/common/Modal';
import SignaturePad from '../../components/common/SignaturePad';

const SalesPage = () => {
  const { t, i18n } = useTranslation();
  const { user, hasRole, hasPermission } = useAuth();
  const canRecord = hasRole('ADMIN') || hasPermission('canRecordSales');
  const isAdmin = hasRole('ADMIN');

  const [sales, setSales] = useState([]);
  const [categories, setCategories] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [paymentTypeFilter, setPaymentTypeFilter] = useState('');
  const [summary, setSummary] = useState({
    totalRevenue: 0,
    totalAmountPaid: 0,
    totalDueAmount: 0,
    totalGrossProfit: 0
  });

  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingSale, setEditingSale] = useState(null);
  const [selectedSale, setSelectedSale] = useState(null);
  const [printingSale, setPrintingSale] = useState(null);
  const [cancellingSale, setCancellingSale] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelLoading, setCancelLoading] = useState(false);
  const [deletingSale, setDeletingSale] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  // Form states
  const [customerSelectionType, setCustomerSelectionType] = useState('EXISTING'); // 'EXISTING', 'NEW', 'WALKIN'
  const [customerSearch, setCustomerSearch] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [customCustomerName, setCustomCustomerName] = useState('');
  const [customCustomerMobile, setCustomCustomerMobile] = useState('');
  const [salesDate, setSalesDate] = useState(new Date().toISOString().split('T')[0]);

  // Multi-Category Cart Items Array: [{ id, categoryId, quantity, sellingRate }]
  const [cartItems, setCartItems] = useState([
    { id: 1, categoryId: '', quantity: '', sellingRate: '' }
  ]);

  // Payment states
  const [paymentType, setPaymentType] = useState('INSTANT'); // 'INSTANT' or 'CREDIT'
  const [instantMethod, setInstantMethod] = useState('CASH'); // 'CASH' or 'ONLINE'
  const [utrNumber, setUtrNumber] = useState('');
  const [receivedBy, setReceivedBy] = useState(user?.name || '');
  const [signatureData, setSignatureData] = useState('');

  // Credit & Advance states
  const [creditPaidNow, setCreditPaidNow] = useState('');
  const [creditDueDate, setCreditDueDate] = useState('');
  const [advanceAdjusted, setAdvanceAdjusted] = useState('');

  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');
  const [formLoading, setFormLoading] = useState(false);

  const activeCustomer = customers.find((c) => c._id === selectedCustomerId);

  // Cart Calculations
  const calculatedGrandTotal = Number(
    cartItems
      .reduce((sum, it) => sum + (Number(it.quantity || 0) * Number(it.sellingRate || 0)), 0)
      .toFixed(2)
  );

  const editHeldAdvance =
    editingSale &&
    editingSale.status !== 'CANCELLED' &&
    customerSelectionType === 'EXISTING' &&
    String(typeof editingSale.customerId === 'object' ? editingSale.customerId?._id : editingSale.customerId) === String(selectedCustomerId)
      ? Number(editingSale.advanceAdjusted || 0)
      : 0;
  const availableAdvance = customerSelectionType === 'EXISTING' && activeCustomer
    ? Number((Number(activeCustomer.advanceBalance || 0) + editHeldAdvance).toFixed(2))
    : 0;
  const maxAllowedAdvance = Math.max(0, Number(Math.min(calculatedGrandTotal, availableAdvance).toFixed(2)));
  const numAdvanceAdjusted = customerSelectionType === 'EXISTING'
    ? Math.min(Math.max(0, Number(advanceAdjusted || 0)), maxAllowedAdvance)
    : 0;
  const netPayableAfterAdvance = Math.max(0, Number((calculatedGrandTotal - numAdvanceAdjusted).toFixed(2)));

  const numCreditPaid = Number(creditPaidNow || 0);
  const calculatedDue = paymentType === 'CREDIT' ? Math.max(0, Number((netPayableAfterAdvance - numCreditPaid).toFixed(2))) : 0;

  // Helper to compute available stock for a category, adding back qty held by the sale being edited
  const getEffectiveAvailableStock = (cat) => {
    if (!cat) return 0;
    let available = Number(cat.currentStock || 0);
    if (editingSale && editingSale.status !== 'CANCELLED') {
      const oldItems =
        editingSale.items && editingSale.items.length > 0
          ? editingSale.items
          : [{ categoryId: editingSale.categoryId, quantity: editingSale.quantity, baseQuantity: editingSale.quantity }];
      for (const oldIt of oldItems) {
        const oldCatId = typeof oldIt.categoryId === 'object' ? oldIt.categoryId?._id : oldIt.categoryId;
        if (String(oldCatId) === String(cat._id)) {
          available += Number(oldIt.baseQuantity || oldIt.quantity || 0);
        }
      }
    }
    return Number(available.toFixed(3));
  };

  // Check if any cart row has insufficient stock (respecting dual-unit conversion & edit mode)
  const hasInsufficientStock = cartItems.some((it) => {
    if (!it.categoryId || !it.quantity) return false;
    const cat = categories.find((c) => c._id === it.categoryId);
    if (!cat) return false;
    const txUnit = it.unit || cat.unit;
    const factor = txUnit !== cat.unit ? (Number(it.conversionFactor) > 0 ? Number(it.conversionFactor) : 1) : 1;
    const baseQty = Number((Number(it.quantity) * factor).toFixed(3));
    return baseQty > getEffectiveAvailableStock(cat);
  });

  const fetchSales = async () => {
    try {
      setLoading(true);
      const params = {};
      if (search) params.search = search;
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;
      if (paymentTypeFilter) params.paymentType = paymentTypeFilter;

      const res = await saleService.getSales(params);
      if (res.success && res.data) {
        setSales(res.data.sales || []);
        if (res.data.summary) {
          setSummary(res.data.summary);
        }
      }
    } catch (err) {
      console.error('Failed to fetch sales:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchDependencies = async () => {
    try {
      const [catRes, custRes] = await Promise.all([
        categoryService.getCategories({ status: 'ACTIVE' }),
        customerService.getCustomers({ businessModule: 'BUSINESS', limit: 500 })
      ]);
      if (catRes.success && catRes.data?.categories) setCategories(catRes.data.categories);
      if (custRes.success && custRes.data?.customers) setCustomers(custRes.data.customers);
    } catch (err) {
      console.error('Failed to load dependencies:', err);
    }
  };

  useEffect(() => {
    fetchSales();
    fetchDependencies();
  }, [search, startDate, endDate, paymentTypeFilter]);

  const handleOpenAddModal = () => {
    setEditingSale(null);
    setCustomerSelectionType('EXISTING');
    setCustomerSearch('');
    setSelectedCustomerId('');
    setCustomCustomerName('');
    setCustomCustomerMobile('');
    setSalesDate(new Date().toISOString().split('T')[0]);

    // Initial item row
    const firstCat = categories[0];
    setCartItems([
      {
        id: Date.now(),
        categoryId: firstCat?._id || '',
        quantity: '',
        unit: firstCat?.unit || 'Bag',
        conversionFactor: 1,
        sellingRate: ''
      }
    ]);

    setPaymentType('INSTANT');
    setInstantMethod('CASH');
    setUtrNumber('');
    setReceivedBy(user?.name || '');
    setSignatureData('');
    setCreditPaidNow('');
    setCreditDueDate('');
    setAdvanceAdjusted('');
    setNotes('');
    setFormError('');
    setIsAddModalOpen(true);
  };

  const handleOpenEditModal = (s) => {
    setEditingSale(s);
    const custId = typeof s.customerId === 'object' ? s.customerId?._id : s.customerId;
    if (custId) {
      setCustomerSelectionType('EXISTING');
      setSelectedCustomerId(custId);
      setCustomCustomerName('');
      setCustomCustomerMobile('');
    } else if (s.customerName && !s.customerName.toLowerCase().includes('walk-in') && s.customerName !== 'সাধারণ নগদ গ্রাহক') {
      setCustomerSelectionType('NEW');
      setSelectedCustomerId('');
      setCustomCustomerName(s.customerName || '');
      setCustomCustomerMobile(s.customerMobile || '');
    } else {
      setCustomerSelectionType('WALKIN');
      setSelectedCustomerId('');
      setCustomCustomerName('');
      setCustomCustomerMobile('');
    }
    setCustomerSearch('');
    setSalesDate(s.salesDate ? new Date(s.salesDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0]);

    const rawItems =
      s.items && s.items.length > 0
        ? s.items
        : [{ categoryId: s.categoryId, quantity: s.quantity, unit: s.unit, baseQuantity: s.quantity, sellingRate: s.sellingRate }];

    setCartItems(
      rawItems.map((it, idx) => {
        const catId = typeof it.categoryId === 'object' ? it.categoryId?._id : it.categoryId;
        const cat = categories.find((c) => c._id === catId);
        const baseUnit = it.baseUnit || cat?.unit || it.unit;
        const txUnit = it.unit || baseUnit || 'Bag';
        const qtyVal = Number(it.quantity || 0);
        const baseQtyVal = Number(it.baseQuantity || qtyVal);
        const derivedFactor =
          txUnit !== baseUnit && qtyVal > 0 && baseQtyVal > 0
            ? Number((baseQtyVal / qtyVal).toFixed(3))
            : 1;
        return {
          id: Date.now() + idx,
          categoryId: catId || '',
          quantity: String(it.quantity ?? ''),
          unit: txUnit,
          conversionFactor: derivedFactor,
          sellingRate: String(it.sellingRate ?? '')
        };
      })
    );

    setPaymentType(s.paymentType || 'INSTANT');
    setInstantMethod(s.paymentMethod === 'ONLINE' ? 'ONLINE' : 'CASH');
    setUtrNumber(s.onlineDetails?.utrNumber || '');
    setReceivedBy(s.offlineDetails?.receivedBy || user?.name || '');
    setSignatureData(s.offlineDetails?.signatureData || '');
    setCreditPaidNow(s.paymentType === 'CREDIT' ? String(s.amountPaid ?? '') : '');
    setCreditDueDate(s.dueDate ? new Date(s.dueDate).toISOString().split('T')[0] : '');
    setAdvanceAdjusted(Number(s.advanceAdjusted || 0) > 0 ? String(s.advanceAdjusted) : '');
    setNotes(s.notes || '');
    setFormError('');
    setIsAddModalOpen(true);
  };

  // Cart operations
  const handleAddCartRow = () => {
    const firstCat = categories[0];
    setCartItems((prev) => [
      ...prev,
      {
        id: Date.now(),
        categoryId: firstCat?._id || '',
        quantity: '',
        unit: firstCat?.unit || 'Bag',
        conversionFactor: 1,
        sellingRate: ''
      }
    ]);
  };

  const handleRemoveCartRow = (rowId) => {
    if (cartItems.length <= 1) return;
    setCartItems((prev) => prev.filter((r) => r.id !== rowId));
  };

  const getSelectableUnits = (cat) => {
    if (!cat) return ['Bag'];
    const units = [cat.unit];
    if (cat.secondaryUnit && !units.includes(cat.secondaryUnit)) units.push(cat.secondaryUnit);
    if (cat.unit === 'CFT' || cat.unit === 'Bag' || cat.secondaryUnit === 'CFT' || cat.secondaryUnit === 'Bag') {
      if (!units.includes('Bag')) units.push('Bag');
      if (!units.includes('CFT')) units.push('CFT');
    }
    return units;
  };

  const handleUpdateCartRow = (rowId, field, value) => {
    setCartItems((prev) =>
      prev.map((r) => {
        if (r.id !== rowId) return r;
        if (field === 'categoryId') {
          const cat = categories.find((c) => c._id === value);
          return {
            ...r,
            categoryId: value,
            unit: cat?.unit || 'Bag',
            conversionFactor: 1
          };
        }
        if (field === 'unit') {
          const cat = categories.find((c) => c._id === r.categoryId);
          let nextFactor = 1;
          if (cat && value !== cat.unit) {
            nextFactor = cat.secondaryUnit === value && Number(cat.conversionFactor) > 0 ? cat.conversionFactor : 1;
          }
          return { ...r, unit: value, conversionFactor: nextFactor };
        }
        return { ...r, [field]: value };
      })
    );
  };

  const handleCreateSale = async (e) => {
    e.preventDefault();
    setFormError('');

    if (cartItems.length === 0) {
      setFormError(i18n.language === 'bn' ? 'কমপক্ষে একটি ক্যাটাগরি পণ্য যোগ করুন' : 'Please add at least one category item');
      return;
    }

    // Validate each cart item
    for (let i = 0; i < cartItems.length; i++) {
      const it = cartItems[i];
      if (!it.categoryId) {
        setFormError(i18n.language === 'bn' ? `পণ্য #${i + 1} এর ক্যাটাগরি নির্বাচন করুন` : `Select category for item #${i + 1}`);
        return;
      }
      const qty = Number(it.quantity);
      if (!qty || qty <= 0) {
        setFormError(i18n.language === 'bn' ? `পণ্য #${i + 1} এর সঠিক পরিমাণ লিখুন` : `Enter valid quantity for item #${i + 1}`);
        return;
      }
      const rate = Number(it.sellingRate);
      if (rate < 0 || it.sellingRate === '') {
        setFormError(i18n.language === 'bn' ? `পণ্য #${i + 1} এর সঠিক বিক্রয় দর লিখুন` : `Enter valid rate for item #${i + 1}`);
        return;
      }
      const cat = categories.find((c) => c._id === it.categoryId);
      const txUnit = it.unit || cat?.unit;
      const factor = cat && txUnit !== cat.unit ? (Number(it.conversionFactor) > 0 ? Number(it.conversionFactor) : 0) : 1;
      if (cat && txUnit !== cat.unit && factor <= 0) {
        setFormError(i18n.language === 'bn' ? `পণ্য #${i + 1} এর সঠিক কনভার্শন রেট দিন` : `Enter valid conversion factor for item #${i + 1}`);
        return;
      }
      const baseQty = Number((qty * factor).toFixed(3));
      const availableStock = getEffectiveAvailableStock(cat);
      if (cat && baseQty > availableStock) {
        setFormError(
          i18n.language === 'bn'
            ? `'${cat.name}' এর স্টক ঘাটতি! উপলব্ধ স্টক: ${availableStock} ${cat.unit}, বিক্রয়ের পরিমাণ: ${qty} ${txUnit}${txUnit !== cat.unit ? ` (${baseQty} ${cat.unit})` : ''}`
            : `Insufficient stock for '${cat.name}'. Available: ${availableStock} ${cat.unit}, requested: ${qty} ${txUnit}${txUnit !== cat.unit ? ` (${baseQty} ${cat.unit})` : ''}`
        );
        return;
      }
    }

    // Resolve Customer
    let custId = null;
    let custName = '';
    let custMobile = '';

    if (customerSelectionType === 'EXISTING') {
      if (!activeCustomer) {
        setFormError(i18n.language === 'bn' ? 'অনুগ্রহ করে তালিকা থেকে একজন গ্রাহক নির্বাচন করুন' : 'Please select an existing customer from the list');
        return;
      }
      custId = activeCustomer._id;
      custName = activeCustomer.name;
      custMobile = activeCustomer.mobileNumber;
    } else if (customerSelectionType === 'NEW') {
      if (!customCustomerName.trim()) {
        setFormError(i18n.language === 'bn' ? 'গ্রাহকের নাম আবশ্যক' : 'Customer name is required');
        return;
      }
      custName = customCustomerName.trim();
      custMobile = customCustomerMobile.trim();
    } else {
      custName = i18n.language === 'bn' ? 'সাধারণ নগদ গ্রাহক' : 'Walk-in Customer';
    }

    if (paymentType === 'INSTANT' && instantMethod === 'ONLINE' && !utrNumber.trim()) {
      setFormError(i18n.language === 'bn' ? 'অনলাইন পেমেন্টের UTR নম্বর আবশ্যক' : 'UTR / Transaction Reference is required');
      return;
    }

    try {
      setFormLoading(true);

      const itemsPayload = cartItems.map((it) => {
        const cat = categories.find((c) => c._id === it.categoryId);
        const txUnit = it.unit || cat?.unit;
        return {
          categoryId: it.categoryId,
          quantity: Number(it.quantity),
          unit: txUnit,
          conversionFactor: cat && txUnit !== cat.unit ? Number(it.conversionFactor) || 1 : 1,
          sellingRate: Number(it.sellingRate)
        };
      });

      const payload = {
        items: itemsPayload,
        customerId: custId,
        customerName: custName,
        customerMobile: custMobile,
        salesDate,
        paymentType,
        paymentMethod: paymentType === 'INSTANT' ? instantMethod : 'CREDIT',
        advanceAdjusted: numAdvanceAdjusted,
        amountPaid: paymentType === 'INSTANT' ? netPayableAfterAdvance : numCreditPaid,
        dueAmount: calculatedDue,
        dueDate: creditDueDate || null,
        onlineDetails: {
          utrNumber: utrNumber.trim(),
          paymentStatus: 'COMPLETED'
        },
        offlineDetails: {
          receivedBy: receivedBy.trim(),
          signatureData
        },
        creditDetails: {
          paidNow: numCreditPaid,
          remainingDue: calculatedDue,
          dueDate: creditDueDate || null
        },
        notes: notes.trim()
      };

      const res = editingSale
        ? await saleService.updateSale(editingSale._id, payload)
        : await saleService.createSale(payload);
      if (res.success) {
        setIsAddModalOpen(false);
        setEditingSale(null);
        fetchSales();
        fetchDependencies(); // Refresh category stocks & customer balance
        if (res.data?.sale && !editingSale) {
          setPrintingSale(res.data.sale);
        }
      }
    } catch (err) {
      setFormError(err.message || (editingSale ? 'Failed to update sale' : 'Failed to record sale'));
    } finally {
      setFormLoading(false);
    }
  };

  const handleDeleteSale = async () => {
    if (!deletingSale) return;
    try {
      setDeleteLoading(true);
      setDeleteError('');
      await saleService.deleteSale(deletingSale._id);
      setDeletingSale(null);
      fetchSales();
      fetchDependencies();
    } catch (err) {
      setDeleteError(err.message || 'Failed to delete sale');
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleCancelSale = async (e) => {
    e.preventDefault();
    if (!cancellingSale || !cancelReason.trim()) return;

    try {
      setCancelLoading(true);
      await saleService.cancelSale(cancellingSale._id, cancelReason);
      setCancellingSale(null);
      setCancelReason('');
      fetchSales();
      fetchDependencies();
    } catch (err) {
      alert(err.message || 'Failed to cancel sale');
    } finally {
      setCancelLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <TrendingUp className="w-6 h-6 text-brand-600" />
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              {i18n.language === 'bn' ? 'বিক্রয় ও বিলিং ব্যবস্থাপনা' : 'Sales & Invoicing'}
            </h1>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            {i18n.language === 'bn'
              ? 'একাধিক ক্যাটাগরি পণ্য বিক্রয়, তাৎক্ষণিক পেমেন্ট (অনলাইন UTR / নগদ স্বাক্ষর) এবং বাকি খাতা হিসাব'
              : 'Multi-category sales with dual payment (Instant UTR / Cash Signature) and Credit (বাকি) Khata tracking'}
          </p>
        </div>
        {canRecord && (
          <Button onClick={handleOpenAddModal} variant="primary" icon={Plus}>
            {i18n.language === 'bn' ? 'নতুন বিক্রয় বিল তৈরি করুন' : 'Record New Sale'}
          </Button>
        )}
      </div>

      {/* Financial KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <Card className="p-4 border-l-4 border-l-brand-500">
          <div className="text-xs font-semibold text-slate-500 uppercase">
            {i18n.language === 'bn' ? 'মোট বিক্রয় আয়' : 'Total Sales Revenue'}
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1">₹{summary.totalRevenue.toLocaleString('en-IN')}</div>
        </Card>
        <Card className="p-4 border-l-4 border-l-emerald-500">
          <div className="text-xs font-semibold text-slate-500 uppercase">
            {i18n.language === 'bn' ? 'নগদ/অনলাইন সংগৃহীত' : 'Total Amount Paid'}
          </div>
          <div className="text-2xl font-bold text-emerald-700 mt-1">₹{summary.totalAmountPaid.toLocaleString('en-IN')}</div>
        </Card>
        <Card className="p-4 border-l-4 border-l-rose-500">
          <div className="text-xs font-semibold text-slate-500 uppercase">
            {i18n.language === 'bn' ? 'নতুন বাকি বিক্রয়' : 'Total Due Outstanding'}
          </div>
          <div className="text-2xl font-bold text-rose-600 mt-1">₹{summary.totalDueAmount.toLocaleString('en-IN')}</div>
        </Card>
        <Card className="p-4 border-l-4 border-l-blue-500">
          <div className="text-xs font-semibold text-slate-500 uppercase">
            {i18n.language === 'bn' ? 'আনুমানিক মোট লাভ' : 'Estimated Gross Profit'}
          </div>
          <div className="text-2xl font-bold text-blue-700 mt-1">₹{summary.totalGrossProfit.toLocaleString('en-IN')}</div>
        </Card>
      </div>

      {/* Filter Toolbar */}
      <Card className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-center">
          <div className="sm:col-span-2">
            <Input
              icon={Search}
              placeholder={i18n.language === 'bn' ? 'ইনভয়েস #, গ্রাহক বা ক্যাটাগরি খুঁজুন...' : 'Search invoice #, customer, category...'}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full"
            />
          </div>
          <div>
            <select
              value={paymentTypeFilter}
              onChange={(e) => setPaymentTypeFilter(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              <option value="">{i18n.language === 'bn' ? 'সকল পেমেন্ট টাইপ' : 'All Payment Types'}</option>
              <option value="INSTANT">{i18n.language === 'bn' ? 'তাৎক্ষণিক পরিশোধ (Instant)' : 'Instant Payment'}</option>
              <option value="CREDIT">{i18n.language === 'bn' ? 'বাকি' : 'Due (বাকি)'}</option>
            </select>
          </div>
          <div>
            <Input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              label={i18n.language === 'bn' ? 'শুরুর তারিখ' : 'From Date'}
            />
          </div>
          <div>
            <Input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              label={i18n.language === 'bn' ? 'শেষ তারিখ' : 'To Date'}
            />
          </div>
        </div>
      </Card>

      {/* Sales Invoices Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto -mx-3.5 sm:mx-0 px-3.5 sm:px-0">
          <table className="w-full text-left border-collapse min-w-[750px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase tracking-wider">
                <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'ইনভয়েস #' : 'Invoice #'}</th>
                <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'তারিখ' : 'Date'}</th>
                <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'গ্রাহক' : 'Customer'}</th>
                <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'ক্যাটাগরি সমূহ' : 'Categories / Items'}</th>
                <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'মোট বিক্রয়' : 'Total'}</th>
                <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'পেমেন্ট ধরন' : 'Payment Type'}</th>
                <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'পরিশোধ / বাকি' : 'Paid / Due'}</th>
                <th className="py-3.5 px-4 text-right">{i18n.language === 'bn' ? 'পদক্ষেপ' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-brand-600" />
                    {i18n.language === 'bn' ? 'লোড হচ্ছে...' : 'Loading sales...'}
                  </td>
                </tr>
              ) : sales.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    <TrendingUp className="w-10 h-10 mx-auto mb-2 text-slate-300" />
                    {i18n.language === 'bn' ? 'কোনো বিক্রয়ের তথ্য নেই' : 'No sales invoices found.'}
                  </td>
                </tr>
              ) : (
                sales.map((s) => {
                  const isCancelled = s.status === 'CANCELLED';
                  const isCredit = s.paymentType === 'CREDIT';
                  const itemsCount = s.items?.length || 1;
                  return (
                    <tr key={s._id} className={`hover:bg-slate-50/70 transition-colors ${isCancelled ? 'opacity-50' : ''}`}>
                      <td className="py-3 px-4 font-mono font-medium text-slate-900">{s.invoiceNumber}</td>
                      <td className="py-3 px-4 text-slate-600">
                        {new Date(s.salesDate).toLocaleDateString(i18n.language === 'bn' ? 'bn-IN' : 'en-IN')}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-semibold text-slate-900">{s.customerName}</span>
                          {(s.customerCode || s.customerId?.customerId) && (
                            <span className="inline-block px-1.5 py-0.2 bg-slate-100 text-slate-700 rounded text-[10px] font-mono font-bold border border-slate-200">
                              {s.customerCode || s.customerId?.customerId}
                            </span>
                          )}
                        </div>
                        {s.customerMobile && <div className="text-xs text-slate-400 font-mono">{s.customerMobile}</div>}
                      </td>
                      <td className="py-3 px-4">
                        {s.items && s.items.length > 0 ? (
                          <div className="space-y-0.5">
                            {s.items.map((it, idx) => (
                              <div key={idx} className="text-xs font-medium text-slate-800">
                                <span className="font-semibold text-brand-700">{it.quantity} {it.unit}</span> {it.categoryName}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <span className="font-medium text-slate-800">
                            {s.quantity} {s.unit} {s.categoryName}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-bold text-slate-900">₹{s.totalAmount?.toLocaleString('en-IN')}</td>
                      <td className="py-3 px-4">
                        {isCredit ? (
                          s.dueAmount > 0 ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                              {i18n.language === 'bn' ? 'বাকি' : 'Due (বাকি)'}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              <span>{i18n.language === 'bn' ? 'বাকি পরিশোধিত' : 'Due Settled'}</span>
                            </span>
                          )
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                            {s.paymentMethod === 'ONLINE' ? (
                              <>
                                <CreditCard className="w-3 h-3" />
                                <span>Online</span>
                              </>
                            ) : (
                              <>
                                <Banknote className="w-3 h-3" />
                                <span>Cash</span>
                                {s.offlineDetails?.signatureData && <PenTool className="w-2.5 h-2.5 text-brand-600" title="Signed" />}
                              </>
                            )}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <div className="text-emerald-700 font-semibold">
                          {i18n.language === 'bn' ? 'পরিশোধ:' : 'Paid:'} ₹{s.amountPaid?.toLocaleString('en-IN')}
                        </div>
                        {s.dueAmount > 0 ? (
                          <div className="text-rose-600 font-bold">
                            {i18n.language === 'bn' ? 'বাকি:' : 'Due:'} ₹{s.dueAmount?.toLocaleString('en-IN')}
                          </div>
                        ) : isCredit ? (
                          <div className="text-emerald-600 font-medium text-[11px] flex items-center gap-1 mt-0.5">
                            <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600 shrink-0" />
                            <span>{i18n.language === 'bn' ? 'সম্পূর্ণ পরিশোধিত' : 'Fully Paid'}</span>
                          </div>
                        ) : null}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPrintingSale(s)}
                            className="p-1.5 rounded-lg text-brand-600 hover:bg-brand-50 hover:text-brand-800 transition-colors"
                            title={i18n.language === 'bn' ? 'বিলিং মেশিন রসিদ প্রিন্ট' : 'Print Billing Machine Receipt'}
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedSale(s)}
                            className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                            title="View Invoice & Items"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {canRecord && !isCancelled && (
                            <button
                              type="button"
                              onClick={() => handleOpenEditModal(s)}
                              className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 transition-colors"
                              title={i18n.language === 'bn' ? 'বিল এডিট করুন' : 'Edit Sale Invoice'}
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                          )}
                          {isAdmin && !isCancelled && (
                            <button
                              type="button"
                              onClick={() => setCancellingSale(s)}
                              className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50 transition-colors"
                              title="Cancel & Restore Stock"
                            >
                              <RotateCcw className="w-4 h-4" />
                            </button>
                          )}
                          {canRecord && (
                            <button
                              type="button"
                              onClick={() => {
                                setDeleteError('');
                                setDeletingSale(s);
                              }}
                              className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors"
                              title={i18n.language === 'bn' ? 'বিল ডিলিট করুন' : 'Delete Sale Invoice'}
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

      {/* Record / Edit Sale Modal with Multi-Category Support */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => {
          setIsAddModalOpen(false);
          setEditingSale(null);
        }}
        title={
          editingSale
            ? (i18n.language === 'bn' ? `বিক্রয় বিল সম্পাদনা — ${editingSale.invoiceNumber}` : `Edit Sale Invoice — ${editingSale.invoiceNumber}`)
            : (i18n.language === 'bn' ? 'নতুন বিক্রয় বিল ও পেমেন্ট এন্ট্রি' : 'Record Sale Transaction')
        }
      >
        <form onSubmit={handleCreateSale} className="space-y-4 max-h-[82vh] overflow-y-auto pr-1">
          {formError && (
            <div className="p-3 text-xs bg-rose-50 border border-rose-200 text-rose-700 rounded-lg flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
              <span>{formError}</span>
            </div>
          )}

          {/* 1. Customer Selection */}
          <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-brand-600" />
                <span>{i18n.language === 'bn' ? 'গ্রাহক তথ্য' : 'Customer Account'}</span>
              </label>
              <div className="flex text-xs bg-white rounded-lg p-0.5 border border-slate-200">
                <button
                  type="button"
                  onClick={() => setCustomerSelectionType('EXISTING')}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                    customerSelectionType === 'EXISTING' ? 'bg-brand-600 text-white' : 'text-slate-600'
                  }`}
                >
                  {i18n.language === 'bn' ? 'তালিকা থেকে' : 'Existing'}
                </button>
                <button
                  type="button"
                  onClick={() => setCustomerSelectionType('NEW')}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                    customerSelectionType === 'NEW' ? 'bg-brand-600 text-white' : 'text-slate-600'
                  }`}
                >
                  {i18n.language === 'bn' ? '+ নতুন গ্রাহক' : '+ New'}
                </button>
                <button
                  type="button"
                  onClick={() => setCustomerSelectionType('WALKIN')}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                    customerSelectionType === 'WALKIN' ? 'bg-brand-600 text-white' : 'text-slate-600'
                  }`}
                >
                  {i18n.language === 'bn' ? 'সাধারণ/অন্যান্য' : 'Walk-in'}
                </button>
              </div>
            </div>

            {customerSelectionType === 'EXISTING' && (
              <div className="space-y-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    placeholder={i18n.language === 'bn' ? 'গ্রাহকের নাম বা মোবাইল নম্বর দিয়ে খুঁজুন...' : 'Search customer by name, mobile, or ID...'}
                    className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>
                <select
                  value={selectedCustomerId}
                  onChange={(e) => setSelectedCustomerId(e.target.value)}
                  required={customerSelectionType === 'EXISTING'}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-500 font-medium"
                >
                  <option value="">
                    {i18n.language === 'bn' ? '-- গ্রাহক নির্বাচন করুন --' : '-- Choose Existing Customer --'}
                  </option>
                    {customers
                      .filter((c) => {
                        if (!customerSearch.trim()) return true;
                        const q = customerSearch.trim().toLowerCase();
                        return (
                          (c.name || '').toLowerCase().includes(q) ||
                          (c.mobileNumber || '').toLowerCase().includes(q) ||
                          (c.customerId || '').toLowerCase().includes(q)
                        );
                      })
                      .map((c) => (
                        <option key={c._id} value={c._id}>
                          {c.name} {c.mobileNumber ? `(${c.mobileNumber})` : ''} — {i18n.language === 'bn' ? 'বাকি:' : 'Due:'} ₹
                          {Number(c.outstandingBalance || 0).toLocaleString('en-IN')}
                          {Number(c.advanceBalance || 0) > 0 ? ` | Adv: ₹${Number(c.advanceBalance).toLocaleString('en-IN')}` : ''}
                        </option>
                      ))}
                  </select>
                  {activeCustomer && (
                    <div className="mt-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs flex flex-wrap items-center justify-between gap-1 text-emerald-900">
                      <div>
                        <span className="font-bold">{activeCustomer.name}</span>
                        {activeCustomer.customerId && (
                          <span className="ml-1.5 font-mono text-[10px] bg-white px-1.5 py-0.5 rounded border border-emerald-200">
                            {activeCustomer.customerId}
                          </span>
                        )}
                        {activeCustomer.mobileNumber && (
                          <span className="ml-2 text-[11px] font-mono text-emerald-700">{activeCustomer.mobileNumber}</span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {availableAdvance > 0 && (
                          <span className="text-amber-800 bg-amber-100 px-2 py-0.5 rounded font-bold border border-amber-300">
                            {i18n.language === 'bn'
                              ? `অগ্রিম জমা: ₹${availableAdvance.toLocaleString('en-IN')}`
                              : `Advance Available: ₹${availableAdvance.toLocaleString('en-IN')}`}
                          </span>
                        )}
                        {activeCustomer.outstandingBalance > 0 && (
                          <span className="text-rose-600 font-bold flex items-center gap-1">
                            <AlertCircle className="w-3 h-3" />
                            {i18n.language === 'bn'
                              ? `পূর্বের বাকি: ₹${Number(activeCustomer.outstandingBalance).toLocaleString('en-IN')}`
                              : `Previous Due: ₹${Number(activeCustomer.outstandingBalance).toLocaleString('en-IN')}`}
                          </span>
                        )}
                      </div>
                    </div>
                  )}
              </div>
            )}

            {customerSelectionType === 'NEW' && (
              <div className="grid grid-cols-2 gap-2">
                <Input
                  label={i18n.language === 'bn' ? 'গ্রাহকের নাম *' : 'Customer Name *'}
                  placeholder="e.g. Rahul Das"
                  value={customCustomerName}
                  onChange={(e) => setCustomCustomerName(e.target.value)}
                  required
                />
                <Input
                  label={i18n.language === 'bn' ? 'মোবাইল নম্বর' : 'Mobile Number'}
                  placeholder="e.g. 9830112233"
                  value={customCustomerMobile}
                  onChange={(e) => setCustomCustomerMobile(e.target.value)}
                />
              </div>
            )}

            {customerSelectionType === 'WALKIN' && (
              <div className="text-xs text-slate-500 bg-white p-2 rounded border border-slate-200">
                {i18n.language === 'bn' ? 'সাধারণ নগদ গ্রাহক হিসেবে বিল তৈরি হবে।' : 'Billed as anonymous walk-in retail customer.'}
              </div>
            )}
          </div>

          <div className="w-full">
            <Input
              type="date"
              label={i18n.language === 'bn' ? 'বিক্রয়ের তারিখ *' : 'Sales Date *'}
              value={salesDate}
              onChange={(e) => setSalesDate(e.target.value)}
              required
            />
          </div>

          {/* 2. MULTI-CATEGORY ITEMS CART */}
          <div className="border border-slate-200 rounded-xl p-3 bg-white space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <label className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-brand-600" />
                <span>{i18n.language === 'bn' ? 'পণ্য ও ক্যাটাগরি তালিকা (Items Cart)' : 'Category Items Cart'}</span>
              </label>
              <button
                type="button"
                onClick={handleAddCartRow}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-brand-700 bg-brand-50 border border-brand-200 rounded-lg hover:bg-brand-100 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{i18n.language === 'bn' ? '+ আরেকটি ক্যাটাগরি যোগ করুন' : '+ Add More Category'}</span>
              </button>
            </div>

            {/* List of Cart Rows */}
            <div className="space-y-3">
              {cartItems.map((item, index) => {
                const cat = categories.find((c) => c._id === item.categoryId);
                const stock = cat ? getEffectiveAvailableStock(cat) : 0;
                const baseUnit = cat ? cat.unit : 'Unit';
                const txUnit = item.unit || baseUnit;
                const selectableUnits = getSelectableUnits(cat);
                const factor = cat && txUnit !== baseUnit ? (Number(item.conversionFactor) > 0 ? Number(item.conversionFactor) : 1) : 1;
                const rowQty = Number(item.quantity || 0);
                const baseQty = Number((rowQty * factor).toFixed(3));
                const rowRate = Number(item.sellingRate || 0);
                const rowTotal = Number((rowQty * rowRate).toFixed(2));
                const isOverStock = cat && baseQty > stock;

                return (
                  <div
                    key={item.id}
                    className={`p-3 rounded-lg border text-xs transition-colors ${
                      isOverStock ? 'bg-rose-50/60 border-rose-300' : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-bold text-slate-700">
                        {i18n.language === 'bn' ? `পণ্য #${index + 1}` : `Item #${index + 1}`}
                      </span>
                      {cartItems.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveCartRow(item.id)}
                          className="text-rose-600 hover:text-rose-800 p-1 rounded hover:bg-rose-100 transition-colors"
                          title="Remove item"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                      {/* Category Selection */}
                      <div className="sm:col-span-4">
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          {i18n.language === 'bn' ? 'ক্যাটাগরি *' : 'Category *'}
                        </label>
                        <select
                          value={item.categoryId}
                          onChange={(e) => handleUpdateCartRow(item.id, 'categoryId', e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-brand-500 font-medium"
                          required
                        >
                          {categories.map((c) => (
                            <option key={c._id} value={c._id}>
                              {c.name} ({c.unit}{c.secondaryUnit ? ` / ${c.secondaryUnit}` : ''}) — {i18n.language === 'bn' ? 'স্টক:' : 'Stock:'} {c.currentStock} {c.unit}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Quantity */}
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          {i18n.language === 'bn' ? 'পরিমাণ *' : 'Qty *'} ({txUnit})
                        </label>
                        <input
                          type="number"
                          step="any"
                          min="0.001"
                          placeholder="e.g. 10"
                          value={item.quantity}
                          onChange={(e) => handleUpdateCartRow(item.id, 'quantity', e.target.value)}
                          className={`w-full px-2.5 py-1.5 text-xs bg-white border rounded-lg focus:outline-none focus:ring-1 ${
                            isOverStock ? 'border-rose-500 focus:ring-rose-500' : 'border-slate-300 focus:ring-brand-500'
                          }`}
                          required
                        />
                      </div>

                      {/* Unit Selection */}
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          {i18n.language === 'bn' ? 'ইউনিট' : 'Unit'}
                        </label>
                        <select
                          value={txUnit}
                          onChange={(e) => handleUpdateCartRow(item.id, 'unit', e.target.value)}
                          className="w-full px-2 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-brand-500 font-semibold"
                        >
                          {selectableUnits.map((u) => (
                            <option key={u} value={u}>
                              {u}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Selling Rate */}
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          {i18n.language === 'bn' ? `দর (₹/${txUnit}) *` : `Rate (₹/${txUnit}) *`}
                        </label>
                        <input
                          type="number"
                          step="any"
                          min="0"
                          placeholder="e.g. 400"
                          value={item.sellingRate}
                          onChange={(e) => handleUpdateCartRow(item.id, 'sellingRate', e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-brand-500"
                          required
                        />
                      </div>

                      {/* Line Total */}
                      <div className="sm:col-span-2 text-right">
                        <div className="text-[10px] text-slate-500 mb-0.5">{i18n.language === 'bn' ? 'মোট মূল্য' : 'Subtotal'}</div>
                        <div className="font-bold text-slate-900 text-sm">₹{rowTotal.toLocaleString('en-IN')}</div>
                      </div>
                    </div>

                    {/* Dual-Unit Conversion Row */}
                    {cat && txUnit !== baseUnit && (
                      <div className="mt-2.5 pt-2 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2 bg-blue-50/60 px-2.5 py-1.5 rounded-md border border-blue-100">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-semibold text-blue-900">
                            {i18n.language === 'bn'
                              ? `১ ${txUnit} = কত ${baseUnit}:`
                              : `1 ${txUnit} =`}
                          </span>
                          <input
                            type="number"
                            step="any"
                            min="0.001"
                            value={item.conversionFactor ?? 1}
                            onChange={(e) => handleUpdateCartRow(item.id, 'conversionFactor', e.target.value)}
                            className="w-20 px-2 py-1 text-xs bg-white border border-blue-300 rounded font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                            required
                          />
                          {!i18n.language?.startsWith('bn') && (
                            <span className="text-[11px] font-semibold text-blue-900">{baseUnit}</span>
                          )}
                        </div>
                        <div className="text-[11px] font-bold text-blue-950">
                          {i18n.language === 'bn' ? 'স্টক থেকে কমবে:' : 'Stock Deducted:'} {baseQty} {baseUnit}
                        </div>
                      </div>
                    )}

                    {/* Stock Alert info */}
                    {isOverStock && (
                      <div className="mt-2 text-[11px] text-rose-700 font-semibold flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" />
                        <span>
                          {i18n.language === 'bn'
                            ? `স্টক ঘাটতি! উপলব্ধ স্টক মাত্র ${stock} ${baseUnit}`
                            : `Stock exceeded! Only ${stock} ${baseUnit} available in store`}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Grand Total Bar */}
            <div className="bg-emerald-50/80 border border-emerald-200 rounded-xl p-3 flex justify-between items-center">
              <div>
                <span className="text-xs font-semibold text-emerald-800">
                  {i18n.language === 'bn' ? 'মোট পণ্যের সংখ্যা:' : 'Total Categories in Cart:'}{' '}
                  <strong>{cartItems.length}</strong>
                </span>
              </div>
              <div className="text-right">
                <span className="text-xs text-emerald-800 font-medium block">
                  {i18n.language === 'bn' ? 'সর্বমোট বিক্রয় মূল্য (Grand Total):' : 'Grand Total Sales Amount:'}
                </span>
                <span className="text-2xl font-black text-emerald-900">
                  ₹{calculatedGrandTotal.toLocaleString('en-IN')}
                </span>
              </div>
            </div>
          </div>

          {/* 3. Payment Architecture Tabs */}
          <div className="border border-slate-200 rounded-xl p-3 bg-slate-50/50 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                {i18n.language === 'bn' ? 'পেমেন্ট পদ্ধতি নির্বাচন করুন' : 'Payment Type'}
              </label>
              <div className="flex bg-white rounded-lg p-0.5 border border-slate-200 text-xs">
                <button
                  type="button"
                  onClick={() => setPaymentType('INSTANT')}
                  className={`px-3 py-1 rounded-md font-semibold transition-colors ${
                    paymentType === 'INSTANT' ? 'bg-emerald-600 text-white' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {i18n.language === 'bn' ? 'তাৎক্ষণিক পরিশোধ (Instant)' : 'Instant Payment'}
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentType('CREDIT')}
                  className={`px-3 py-1 rounded-md font-semibold transition-colors ${
                    paymentType === 'CREDIT' ? 'bg-rose-600 text-white' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {i18n.language === 'bn' ? 'বাকি বিক্রয় (Due)' : 'Due Sale (বাকি)'}
                </button>
              </div>
            </div>

            {/* Advance Redemption Box (When existing customer has available advance) */}
            {customerSelectionType === 'EXISTING' && availableAdvance > 0 && (
              <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-amber-900">
                    {i18n.language === 'bn'
                      ? `গ্রাহকের অগ্রিম ব্যালেন্স: ₹${availableAdvance.toLocaleString('en-IN')}`
                      : `Customer Advance Available: ₹${availableAdvance.toLocaleString('en-IN')}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => setAdvanceAdjusted(String(maxAllowedAdvance))}
                    className="px-2 py-0.5 rounded bg-amber-600 text-white font-semibold hover:bg-amber-700 text-[11px]"
                  >
                    Apply Max (₹{maxAllowedAdvance.toLocaleString('en-IN')})
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-end">
                  <Input
                    label={i18n.language === 'bn' ? 'অগ্রিম থেকে সমন্বয় (₹)' : 'Adjust Advance Amount (₹)'}
                    type="number"
                    min="0"
                    max={maxAllowedAdvance}
                    step="0.01"
                    placeholder="0"
                    value={advanceAdjusted}
                    onChange={(e) => setAdvanceAdjusted(e.target.value)}
                  />
                  <div className="px-3 py-2 rounded-lg bg-white border border-amber-200 text-xs flex justify-between items-center">
                    <span className="text-slate-600 font-semibold">Net Payable:</span>
                    <span className="font-black text-emerald-700 text-sm">
                      ₹{netPayableAfterAdvance.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* INSTANT PAYMENT SUB-OPTIONS */}
            {paymentType === 'INSTANT' && (
              <div className="space-y-3 pt-1">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setInstantMethod('CASH')}
                    className={`flex-1 py-1.5 px-3 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 ${
                      instantMethod === 'CASH'
                        ? 'bg-white border-brand-500 text-brand-700 shadow-2xs'
                        : 'bg-slate-100 border-slate-200 text-slate-600'
                    }`}
                  >
                    <Banknote className="w-3.5 h-3.5" />
                    <span>{i18n.language === 'bn' ? 'নগদ ক্যাশ (স্বাক্ষর সহ)' : 'Offline Cash (Signature)'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setInstantMethod('ONLINE')}
                    className={`flex-1 py-1.5 px-3 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 ${
                      instantMethod === 'ONLINE'
                        ? 'bg-white border-brand-500 text-brand-700 shadow-2xs'
                        : 'bg-slate-100 border-slate-200 text-slate-600'
                    }`}
                  >
                    <CreditCard className="w-3.5 h-3.5" />
                    <span>{i18n.language === 'bn' ? 'অনলাইন (UPI / UTR)' : 'Online (UPI / UTR)'}</span>
                  </button>
                </div>

                {instantMethod === 'ONLINE' ? (
                  <div className="bg-white p-3 rounded-lg border border-slate-200 space-y-2">
                    <Input
                      label={i18n.language === 'bn' ? 'সম্পূর্ণ UTR / লেনদেন রেফারেন্স নম্বর *' : 'Full UTR / Reference Number *'}
                      placeholder="e.g. UTR-HDFC-99882211"
                      value={utrNumber}
                      onChange={(e) => setUtrNumber(e.target.value)}
                      required
                    />
                  </div>
                ) : (
                  <div className="bg-white p-3 rounded-lg border border-slate-200 space-y-3">
                    <Input
                      label={i18n.language === 'bn' ? 'নগদ অর্থ গ্রহণকারী কর্মী' : 'Cash Received By'}
                      value={receivedBy}
                      onChange={(e) => setReceivedBy(e.target.value)}
                    />
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {i18n.language === 'bn' ? 'গ্রাহকের ডিজিটাল স্বাক্ষর (টাচ বা মাউস)' : 'Customer Digital Signature (Touch / Stylus / Mouse)'}
                      </label>
                      <SignaturePad height={140} onSave={(base64) => setSignatureData(base64)} />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* DUE (বাকি) PAYMENT OPTIONS */}
            {paymentType === 'CREDIT' && (
              <div className="bg-white p-3 rounded-lg border border-rose-200 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {i18n.language === 'bn' ? 'এখনই জমা দিয়েছেন (₹)' : 'Amount Paid Now (₹)'}
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      max={calculatedGrandTotal}
                      placeholder="e.g. 2000"
                      value={creditPaidNow}
                      onChange={(e) => setCreditPaidNow(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 font-semibold"
                    />
                  </div>

                  <div className="bg-rose-50 border border-rose-200 rounded-lg p-2 flex flex-col justify-center">
                    <div className="text-[11px] font-semibold text-rose-800">
                      {i18n.language === 'bn' ? 'অবশিষ্ট বাকি থাকবে:' : 'Remaining Due Balance:'}
                    </div>
                    <div className="text-lg font-bold text-rose-700 mt-0.5">
                      ₹{calculatedDue.toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>

                <Input
                  type="date"
                  label={i18n.language === 'bn' ? 'পরিশোধের সম্ভাব্য তারিখ (Due Date)' : 'Promised Due Date (Optional)'}
                  value={creditDueDate}
                  onChange={(e) => setCreditDueDate(e.target.value)}
                />
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {i18n.language === 'bn' ? 'নোট / মন্তব্য (ঐচ্ছিক)' : 'Notes / Remarks (Optional)'}
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
              placeholder="e.g. Site delivery to Contractor Rahul"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setIsAddModalOpen(false);
                setEditingSale(null);
              }}
            >
              {i18n.language === 'bn' ? 'বাতিল' : 'Cancel'}
            </Button>
            <Button type="submit" variant="primary" loading={formLoading} disabled={hasInsufficientStock}>
              {editingSale
                ? (i18n.language === 'bn' ? 'বিক্রয় বিল আপডেট করুন' : 'Update Sale Invoice')
                : (i18n.language === 'bn' ? 'বিক্রয় ও বিল সম্পূর্ণ করুন' : 'Confirm Sale & Deduct Stock')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* View Invoice & Multi-Item Details Modal */}
      {selectedSale && (
        <Modal
          isOpen={Boolean(selectedSale)}
          onClose={() => setSelectedSale(null)}
          title={`${i18n.language === 'bn' ? 'বিক্রয় ইনভয়েস বিবরণ' : 'Sales Invoice'} — ${selectedSale.invoiceNumber}`}
        >
          <div className="space-y-4 text-sm">
            <div className="bg-slate-50 p-3 rounded-lg grid grid-cols-2 gap-2 text-xs">
              <div>
                <span className="text-slate-400">{i18n.language === 'bn' ? 'তারিখ:' : 'Date:'} </span>
                <span className="font-semibold text-slate-800">{new Date(selectedSale.salesDate).toLocaleDateString()}</span>
              </div>
              <div>
                <span className="text-slate-400">{i18n.language === 'bn' ? 'গ্রাহক:' : 'Customer:'} </span>
                <span className="font-semibold text-slate-800">{selectedSale.customerName}</span>
                {(selectedSale.customerCode || selectedSale.customerId?.customerId) && (
                  <span className="ml-2 font-mono text-xs font-bold text-brand-700 bg-brand-50 px-1.5 py-0.5 rounded border border-brand-200">
                    {selectedSale.customerCode || selectedSale.customerId?.customerId}
                  </span>
                )}
              </div>
              <div>
                <span className="text-slate-400">{i18n.language === 'bn' ? 'মোবাইল:' : 'Mobile:'} </span>
                <span className="font-semibold text-slate-800">{selectedSale.customerMobile || '-'}</span>
              </div>
              <div>
                <span className="text-slate-400">{i18n.language === 'bn' ? 'বিলিং কর্মী:' : 'Billed By:'} </span>
                <span className="font-semibold text-slate-800">{selectedSale.recordedBy?.name || 'Staff'}</span>
              </div>
            </div>

            {/* Itemized Table */}
            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <div className="bg-slate-100/70 px-3 py-2 text-xs font-bold text-slate-700 uppercase">
                {i18n.language === 'bn' ? 'ইনভয়েস আইটেম বিবরণ' : 'Itemized Bill Breakdown'}
              </div>
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="p-2.5">Category</th>
                    <th className="p-2.5">Quantity</th>
                    <th className="p-2.5">Rate</th>
                    <th className="p-2.5 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {selectedSale.items && selectedSale.items.length > 0 ? (
                    selectedSale.items.map((it, idx) => (
                      <tr key={idx}>
                        <td className="p-2.5 font-semibold text-slate-900">{it.categoryName}</td>
                        <td className="p-2.5">{Number(it.quantity || 0).toLocaleString('en-IN')} {it.unit}</td>
                        <td className="p-2.5">₹{Number(it.sellingRate || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                        <td className="p-2.5 text-right font-bold text-slate-900">₹{it.totalAmount?.toLocaleString('en-IN')}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td className="p-2.5 font-semibold text-slate-900">{selectedSale.categoryName}</td>
                      <td className="p-2.5">{Number(selectedSale.quantity || 0).toLocaleString('en-IN')} {selectedSale.unit}</td>
                      <td className="p-2.5">₹{Number(selectedSale.sellingRate || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                      <td className="p-2.5 text-right font-bold text-slate-900">₹{selectedSale.totalAmount?.toLocaleString('en-IN')}</td>
                    </tr>
                  )}
                </tbody>
              </table>

              <div className="bg-slate-50 p-3 border-t border-slate-200 flex justify-between items-center text-xs">
                <span>{i18n.language === 'bn' ? 'মোট বিল:' : 'Grand Total:'} <strong>₹{selectedSale.totalAmount?.toLocaleString('en-IN')}</strong></span>
                <span className="text-emerald-700 font-bold">
                  {i18n.language === 'bn' ? 'পরিশোধিত:' : 'Paid:'} ₹{selectedSale.amountPaid?.toLocaleString('en-IN')}
                </span>
                {selectedSale.dueAmount > 0 ? (
                  <span className="text-rose-600 font-bold">
                    {i18n.language === 'bn' ? 'বাকি:' : 'Due:'} ₹{selectedSale.dueAmount?.toLocaleString('en-IN')}
                  </span>
                ) : selectedSale.paymentType === 'CREDIT' ? (
                  <span className="text-emerald-700 font-bold flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    {i18n.language === 'bn' ? 'বাকি পরিশোধিত' : 'Due Settled'}
                  </span>
                ) : null}
              </div>
            </div>

            {/* Online UTR Display */}
            {selectedSale.onlineDetails?.utrNumber && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-2 text-xs flex justify-between items-center">
                <span className="text-blue-700 font-medium">Online Transaction UTR:</span>
                <span className="font-mono font-bold text-blue-900">{selectedSale.onlineDetails.utrNumber}</span>
              </div>
            )}

            {/* Offline Digital Signature Display */}
            {selectedSale.offlineDetails?.signatureData && (
              <div className="border border-slate-200 rounded-lg p-3 bg-white space-y-1">
                <div className="text-xs font-semibold text-slate-600 flex items-center gap-1">
                  <PenTool className="w-3.5 h-3.5 text-brand-600" />
                  <span>{i18n.language === 'bn' ? 'গ্রাহকের ডিজিটাল স্বাক্ষর:' : 'Customer Digital Signature:'}</span>
                </div>
                <div className="border border-dashed border-slate-200 rounded p-1 bg-slate-50 flex justify-center">
                  <img
                    src={selectedSale.offlineDetails.signatureData}
                    alt="Customer Signature"
                    className="h-20 object-contain"
                  />
                </div>
              </div>
            )}

            {/* Print Action in Invoice Modal */}
            <div className="flex items-center justify-between pt-3 border-t border-slate-200">
              <span className="text-xs text-slate-500">
                {i18n.language === 'bn' ? 'ডিজিটাল বিলিং মেশিন রসিদ অথবা A4 চালান' : 'POS thermal slip or standard invoice'}
              </span>
              <Button
                variant="primary"
                icon={Printer}
                size="sm"
                onClick={() => setPrintingSale(selectedSale)}
              >
                {i18n.language === 'bn' ? 'বিল প্রিন্ট করুন (Print)' : 'Print Billing Receipt'}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Cancel Sale Modal */}
      {cancellingSale && (
        <Modal
          isOpen={Boolean(cancellingSale)}
          onClose={() => setCancellingSale(null)}
          title={i18n.language === 'bn' ? 'বিক্রয় বাতিল নিশ্চিতকরণ' : 'Cancel Sale Invoice'}
        >
          <form onSubmit={handleCancelSale} className="space-y-4">
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg text-xs leading-relaxed">
              {i18n.language === 'bn'
                ? `সতর্কতা: ইনভয়েস "${cancellingSale.invoiceNumber}" বাতিল করলে সংশ্লিষ্ট সকল পণ্যের ক্যাটাগরি স্টক পুনরুদ্ধার হবে এবং গ্রাহকের খাতা সমন্বয় হবে।`
                : `Warning: Cancelling "${cancellingSale.invoiceNumber}" will restore all item stocks and adjust customer ledger.`}
            </div>

            <Input
              label={i18n.language === 'bn' ? 'বাতিলকরণের কারণ *' : 'Cancellation Reason *'}
              placeholder="e.g. Customer cancelled order / delivery returned"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              required
              autoFocus
            />

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setCancellingSale(null)}>
                {i18n.language === 'bn' ? 'ফিরে যান' : 'Go Back'}
              </Button>
              <Button type="submit" variant="danger" loading={cancelLoading}>
                {i18n.language === 'bn' ? 'বাতিল ও স্টক পুনরুদ্ধার' : 'Cancel & Restore Stock'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Delete Sale Confirmation Modal */}
      {deletingSale && (
        <Modal
          isOpen={Boolean(deletingSale)}
          onClose={() => !deleteLoading && setDeletingSale(null)}
          title={i18n.language === 'bn' ? 'বিক্রয় বিল ডিলিট নিশ্চিত করুন' : 'Delete Sale Invoice'}
        >
          <div className="space-y-4">
            {deleteError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg text-xs">
                {deleteError}
              </div>
            )}

            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-900 rounded-lg text-xs leading-relaxed space-y-1">
              <div>
                {i18n.language === 'bn'
                  ? `আপনি কি নিশ্চিতভাবে ইনভয়েস "${deletingSale.invoiceNumber}" (${deletingSale.customerName} — ₹${Number(deletingSale.totalAmount || 0).toLocaleString('en-IN')}) স্থায়ীভাবে ডিলিট করতে চান?`
                  : `Are you sure you want to permanently delete invoice "${deletingSale.invoiceNumber}" (${deletingSale.customerName} — ₹${Number(deletingSale.totalAmount || 0).toLocaleString('en-IN')})?`}
              </div>
              {deletingSale.status !== 'CANCELLED' && (
                <div className="text-[11px] text-rose-700 font-medium">
                  {i18n.language === 'bn'
                    ? 'সংশ্লিষ্ট স্টক পুনরুদ্ধার হবে এবং গ্রাহকের খাতা ব্যালেন্স স্বয়ংক্রিয়ভাবে সমন্বয় হবে।'
                    : 'Item stocks will be restored and customer khata balances will be adjusted automatically.'}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setDeletingSale(null)} disabled={deleteLoading}>
                {i18n.language === 'bn' ? 'বাতিল' : 'Cancel'}
              </Button>
              <Button type="button" variant="danger" loading={deleteLoading} onClick={handleDeleteSale}>
                {i18n.language === 'bn' ? 'হ্যাঁ, ডিলিট করুন' : 'Delete Sale'}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* PROFESSIONAL BILLING MACHINE RECEIPT PRINT MODAL */}
      <SaleReceiptPrintModal
        isOpen={Boolean(printingSale)}
        onClose={() => setPrintingSale(null)}
        sale={
          printingSale
            ? {
                ...printingSale,
                customerCode:
                  printingSale.customerCode ||
                  printingSale.customerId?.customerId ||
                  customers.find(
                    (c) =>
                      c._id === printingSale.customerId ||
                      c._id === printingSale.customerId?._id ||
                      c.customerId === printingSale.customerId
                  )?.customerId ||
                  ''
              }
            : null
        }
        customerDueBalance={
          customers.find(
            (c) =>
              c._id === printingSale?.customerId ||
              c._id === printingSale?.customerId?._id ||
              c.customerId === printingSale?.customerId
          )?.outstandingBalance ??
          customers.find(
            (c) =>
              c._id === printingSale?.customerId ||
              c._id === printingSale?.customerId?._id ||
              c.customerId === printingSale?.customerId
          )?.outstandingDue
        }
      />
    </div>
  );
};

export default SalesPage;
