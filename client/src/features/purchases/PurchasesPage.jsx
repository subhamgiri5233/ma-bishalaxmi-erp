import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ShoppingBag,
  Plus,
  Search,
  Calendar,
  AlertCircle,
  Eye,
  RotateCcw,
  Layers,
  Calculator,
  RefreshCw,
  Printer,
  Edit2,
  Trash2,
  Building2
} from 'lucide-react';
import { purchaseService } from '../../services/purchaseService';
import { categoryService } from '../../services/categoryService';
import { mahajonService } from '../../services/mahajonService';
import { useAuth } from '../../context/AuthContext';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Badge from '../../components/common/Badge';
import Modal from '../../components/common/Modal';
import PurchaseVoucherPrintModal from './PurchaseVoucherPrintModal';

const generateAutoInvoiceRef = () => {
  const now = new Date();
  const yyyymmdd = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  return `PINV-${yyyymmdd}-${randomSuffix}`;
};

const PurchasesPage = () => {
  const { t, i18n } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { hasRole, hasPermission } = useAuth();
  const canRecord = hasRole('ADMIN') || hasPermission('canRecordPurchases');
  const isAdmin = hasRole('ADMIN');

  const [purchases, setPurchases] = useState([]);
  const [categories, setCategories] = useState([]);
  const [mahajons, setMahajons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [summary, setSummary] = useState({ totalExpenditure: 0, totalQty: 0 });

  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedPurchase, setSelectedPurchase] = useState(null);
  const [printingPurchase, setPrintingPurchase] = useState(null);
  const [cancellingPurchase, setCancellingPurchase] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelLoading, setCancelLoading] = useState(false);
  const [editingPurchase, setEditingPurchase] = useState(null);
  const [deletingPurchase, setDeletingPurchase] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  // Form states
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(new Date().toISOString().split('T')[0]);
  const [quantity, setQuantity] = useState('');
  const [purchaseUnit, setPurchaseUnit] = useState('Bag');
  const [conversionFactor, setConversionFactor] = useState('1');
  const [totalAmount, setTotalAmount] = useState('');
  const [supplierName, setSupplierName] = useState('');
  const [supplierMode, setSupplierMode] = useState('MAHAJON'); // 'MAHAJON' | 'MANUAL'
  const [selectedMahajonId, setSelectedMahajonId] = useState('');
  const [advanceAdjusted, setAdvanceAdjusted] = useState('');
  const [paidAmount, setPaidAmount] = useState('');
  const [paymentMode, setPaymentMode] = useState('CASH');
  const [invoiceRefNumber, setInvoiceRefNumber] = useState(generateAutoInvoiceRef());
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');
  const [formLoading, setFormLoading] = useState(false);

  const activeMahajon = mahajons.find((m) => m._id === selectedMahajonId);
  const totalCostNum = Math.max(0, Number(totalAmount || 0));
  const editHeldMahajonAdv =
    editingPurchase &&
    editingPurchase.status !== 'CANCELLED' &&
    supplierMode === 'MAHAJON' &&
    String(typeof editingPurchase.mahajonId === 'object' ? editingPurchase.mahajonId?._id : editingPurchase.mahajonId) ===
      String(selectedMahajonId)
      ? Number(editingPurchase.advanceAdjusted || 0)
      : 0;
  const availableMahajonAdvance =
    supplierMode === 'MAHAJON' && activeMahajon
      ? Number((Number(activeMahajon.advanceBalance || 0) + editHeldMahajonAdv).toFixed(2))
      : 0;
  const maxMahajonAdvance = Math.max(0, Number(Math.min(totalCostNum, availableMahajonAdvance).toFixed(2)));
  const numMahajonAdvAdj =
    supplierMode === 'MAHAJON' ? Math.min(Math.max(0, Number(advanceAdjusted || 0)), maxMahajonAdvance) : 0;
  const netPayableAfterAdv = Math.max(0, Number((totalCostNum - numMahajonAdvAdj).toFixed(2)));
  const numPaidAmount =
    supplierMode === 'MAHAJON' ? Math.max(0, Math.min(netPayableAfterAdv, Number(paidAmount || 0))) : totalCostNum;
  const calculatedDueToMahajon =
    supplierMode === 'MAHAJON' ? Math.max(0, Number((netPayableAfterAdv - numPaidAmount).toFixed(2))) : 0;

  // Active category details
  const activeCategory = categories.find((c) => c._id === selectedCategoryId);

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

  const selectableUnits = getSelectableUnits(activeCategory);
  const parsedFactor = purchaseUnit === activeCategory?.unit ? 1 : (Number(conversionFactor) > 0 ? Number(conversionFactor) : 1);
  const convertedBaseQty = Number(quantity) > 0 ? Number((Number(quantity) * parsedFactor).toFixed(3)) : 0;

  // Auto-calculated Cost per Unit = Total Purchase Amount / Quantity (in selected transaction unit)
  const calculatedCostPerUnit =
    Number(quantity) > 0 && Number(totalAmount) >= 0
      ? (Number(totalAmount) / Number(quantity)).toFixed(2)
      : '0.00';

  const handleCategoryChange = (catId) => {
    setSelectedCategoryId(catId);
    const cat = categories.find((c) => c._id === catId);
    setPurchaseUnit(cat?.unit || 'Bag');
    setConversionFactor('1');
  };

  const handleUnitChange = (newUnit) => {
    setPurchaseUnit(newUnit);
    if (!activeCategory || newUnit === activeCategory.unit) {
      setConversionFactor('1');
    } else if (activeCategory.secondaryUnit === newUnit && Number(activeCategory.conversionFactor) > 0) {
      setConversionFactor(String(activeCategory.conversionFactor));
    } else {
      setConversionFactor('1');
    }
  };

  const fetchPurchases = async () => {
    try {
      setLoading(true);
      const params = {};
      if (search) params.search = search;
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;

      const res = await purchaseService.getPurchases(params);
      if (res.success && res.data) {
        setPurchases(res.data.purchases || []);
        if (res.data.summary) {
          setSummary(res.data.summary);
        }
      }
    } catch (err) {
      console.error('Failed to fetch purchases:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const [catRes, mahRes] = await Promise.all([
        categoryService.getCategories({ status: 'ACTIVE' }),
        mahajonService.getMahajons({ limit: 500 })
      ]);
      if (catRes.success && catRes.data?.categories) {
        setCategories(catRes.data.categories);
      }
      if (mahRes.success && mahRes.data?.mahajons) {
        setMahajons(mahRes.data.mahajons);
      }
    } catch (err) {
      console.error('Failed to fetch categories/mahajons:', err);
    }
  };

  useEffect(() => {
    fetchPurchases();
    fetchCategories();
  }, [search, startDate, endDate]);

  useEffect(() => {
    const qMahId = searchParams.get('mahajonId');
    if (qMahId && mahajons.length > 0 && categories.length > 0) {
      const firstCat = categories[0];
      setEditingPurchase(null);
      setSelectedCategoryId(firstCat?._id || '');
      setPurchaseUnit(firstCat?.unit || 'Bag');
      setConversionFactor('1');
      setPurchaseDate(new Date().toISOString().split('T')[0]);
      setQuantity('');
      setTotalAmount('');
      setSupplierMode('MAHAJON');
      setSelectedMahajonId(qMahId);
      setAdvanceAdjusted('');
      setPaidAmount('');
      setPaymentMode('CASH');
      setSupplierName('');
      setInvoiceRefNumber(generateAutoInvoiceRef());
      setNotes('');
      setFormError('');
      setIsAddModalOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, mahajons, categories]);

  const handleOpenAddModal = () => {
    const firstCat = categories[0];
    setEditingPurchase(null);
    setSelectedCategoryId(firstCat?._id || '');
    setPurchaseUnit(firstCat?.unit || 'Bag');
    setConversionFactor('1');
    setPurchaseDate(new Date().toISOString().split('T')[0]);
    setQuantity('');
    setTotalAmount('');
    setSupplierMode(mahajons.length > 0 ? 'MAHAJON' : 'MANUAL');
    setSelectedMahajonId('');
    setAdvanceAdjusted('');
    setPaidAmount('');
    setPaymentMode('CASH');
    setSupplierName('');
    setInvoiceRefNumber(generateAutoInvoiceRef());
    setNotes('');
    setFormError('');
    setIsAddModalOpen(true);
  };

  const handleOpenEditModal = (p) => {
    const catId = p.categoryId?._id || p.categoryId || '';
    const baseUnit = p.baseUnit || p.categoryId?.unit || p.unit;
    const txUnit = p.unit || baseUnit || 'Bag';
    const qtyVal = Number(p.quantity || 0);
    const baseQtyVal = Number(p.baseQuantity || qtyVal);
    const derivedFactor =
      txUnit !== baseUnit && qtyVal > 0 && baseQtyVal > 0
        ? Number((baseQtyVal / qtyVal).toFixed(3))
        : 1;
    const mahId = typeof p.mahajonId === 'object' ? p.mahajonId?._id : p.mahajonId;

    setEditingPurchase(p);
    setSelectedCategoryId(catId);
    setPurchaseUnit(txUnit);
    setConversionFactor(String(derivedFactor));
    setPurchaseDate(p.purchaseDate ? new Date(p.purchaseDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0]);
    setQuantity(String(p.quantity ?? ''));
    setTotalAmount(String(p.totalAmount ?? ''));
    setSupplierMode(mahId ? 'MAHAJON' : 'MANUAL');
    setSelectedMahajonId(mahId || '');
    setAdvanceAdjusted(Number(p.advanceAdjusted || 0) > 0 ? String(p.advanceAdjusted) : '');
    setPaidAmount(mahId && p.paidAmount !== undefined && p.paidAmount !== null ? String(p.paidAmount) : '');
    setPaymentMode(p.paymentMode || 'CASH');
    setSupplierName(p.supplierName || '');
    setInvoiceRefNumber(p.invoiceRefNumber || '');
    setNotes(p.notes || '');
    setFormError('');
    setIsAddModalOpen(true);
  };

  const handleCreatePurchase = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!selectedCategoryId) {
      setFormError(i18n.language === 'bn' ? 'অনুগ্রহ করে একটি ক্যাটাগরি নির্বাচন করুন' : 'Please select a category');
      return;
    }

    if (!quantity || Number(quantity) <= 0) {
      setFormError(i18n.language === 'bn' ? 'সঠিক পরিমাণ লিখুন' : 'Please enter a valid quantity');
      return;
    }

    if (activeCategory && purchaseUnit !== activeCategory.unit && (!conversionFactor || Number(conversionFactor) <= 0)) {
      setFormError(i18n.language === 'bn' ? 'সঠিক কনভার্শন রেট দিন' : 'Please enter a valid conversion factor');
      return;
    }

    if (!totalAmount || Number(totalAmount) < 0) {
      setFormError(i18n.language === 'bn' ? 'মোট ক্রয়ের মূল্য লিখুন' : 'Please enter total purchase amount');
      return;
    }

    try {
      setFormLoading(true);
      const effectiveSupplierName =
        supplierMode === 'MAHAJON' && activeMahajon
          ? activeMahajon.firmName || activeMahajon.name
          : supplierName.trim();
      const payload = {
        categoryId: selectedCategoryId,
        purchaseDate,
        quantity: Number(quantity),
        unit: purchaseUnit,
        conversionFactor: activeCategory && purchaseUnit !== activeCategory.unit ? Number(conversionFactor) : 1,
        totalAmount: Number(totalAmount),
        mahajonId: supplierMode === 'MAHAJON' && selectedMahajonId ? selectedMahajonId : null,
        advanceAdjusted: supplierMode === 'MAHAJON' && selectedMahajonId ? numMahajonAdvAdj : 0,
        paidAmount: supplierMode === 'MAHAJON' && selectedMahajonId ? numPaidAmount : Number(totalAmount),
        paymentMode: paymentMode || 'CASH',
        supplierName: effectiveSupplierName,
        invoiceRefNumber: (invoiceRefNumber || generateAutoInvoiceRef()).trim(),
        notes: notes.trim()
      };

      const res = editingPurchase
        ? await purchaseService.updatePurchase(editingPurchase._id, payload)
        : await purchaseService.createPurchase(payload);

      if (res.success) {
        setIsAddModalOpen(false);
        setEditingPurchase(null);
        fetchPurchases();
        fetchCategories(); // Refresh category stock
        if (res.data?.purchase && !editingPurchase) {
          setPrintingPurchase(res.data.purchase);
        }
      }
    } catch (err) {
      setFormError(err.message || (editingPurchase ? 'Failed to update purchase voucher' : 'Failed to record purchase voucher'));
    } finally {
      setFormLoading(false);
    }
  };

  const handleDeletePurchase = async (force = false) => {
    if (!deletingPurchase) return;
    try {
      setDeleteLoading(true);
      setDeleteError('');
      await purchaseService.deletePurchase(deletingPurchase._id, force);
      setDeletingPurchase(null);
      fetchPurchases();
      fetchCategories();
    } catch (err) {
      setDeleteError(err.message || 'Failed to delete purchase voucher');
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleCancelPurchase = async (e) => {
    e.preventDefault();
    if (!cancellingPurchase || !cancelReason.trim()) return;

    try {
      setCancelLoading(true);
      await purchaseService.cancelPurchase(cancellingPurchase._id, cancelReason);
      setCancellingPurchase(null);
      setCancelReason('');
      fetchPurchases();
      fetchCategories();
    } catch (err) {
      alert(err.message || 'Failed to cancel purchase');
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
            <ShoppingBag className="w-6 h-6 text-brand-600" />
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              {i18n.language === 'bn' ? 'ক্রয় ব্যবস্থাপনা (Purchases)' : 'Purchase Management'}
            </h1>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            {i18n.language === 'bn'
              ? 'ক্যাটাগরি অনুযায়ী পণ্য ক্রয় ও স্টক যুক্ত করুন (স্বয়ংক্রিয় ইউনিট খরচ গণনা)'
              : 'Record category purchases and auto-calculate cost per unit with instant stock addition'}
          </p>
        </div>
        {canRecord && (
          <Button onClick={handleOpenAddModal} variant="primary" icon={Plus}>
            {i18n.language === 'bn' ? 'নতুন ক্রয় ভাউচার' : 'Record Purchase'}
          </Button>
        )}
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-4 border-l-4 border-l-brand-500">
          <div className="text-xs font-semibold text-slate-500 uppercase">
            {i18n.language === 'bn' ? 'মোট ক্রয় ব্যয়' : 'Total Purchase Expenditure'}
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1">₹{summary.totalExpenditure.toLocaleString('en-IN')}</div>
        </Card>
        <Card className="p-4 border-l-4 border-l-blue-500">
          <div className="text-xs font-semibold text-slate-500 uppercase">
            {i18n.language === 'bn' ? 'মোট ভাউচার সংখ্যা' : 'Total Vouchers'}
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1">{purchases.length}</div>
        </Card>
        <Card className="p-4 border-l-4 border-l-amber-500">
          <div className="text-xs font-semibold text-slate-500 uppercase">
            {i18n.language === 'bn' ? 'মোট ইনকামিং পরিমাণ' : 'Total Units Purchased'}
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1">{summary.totalQty.toLocaleString('en-IN')}</div>
        </Card>
      </div>

      {/* Filter Toolbar */}
      <Card className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-center">
          <div className="sm:col-span-2">
            <Input
              icon={Search}
              placeholder={i18n.language === 'bn' ? 'ভাউচার #, ক্যাটাগরি বা সরবরাহকারী খুঁজুন...' : 'Search voucher #, category, supplier...'}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full"
            />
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

      {/* Purchases Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto -mx-3.5 sm:mx-0 px-3.5 sm:px-0">
          <table className="w-full text-left border-collapse min-w-[760px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase tracking-wider">
                <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'ভাউচার #' : 'Voucher #'}</th>
                <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'তারিখ' : 'Date'}</th>
                <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'ক্যাটাগরি' : 'Category'}</th>
                <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'পরিমাণ' : 'Quantity'}</th>
                <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'দর / ইউনিট' : 'Cost / Unit'}</th>
                <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'মোট ক্রয় মূল্য' : 'Total Amount'}</th>
                <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'সরবরাহকারী' : 'Supplier'}</th>
                <th className="py-3.5 px-4">{i18n.language === 'bn' ? 'স্ট্যাটাস' : 'Status'}</th>
                <th className="py-3.5 px-4 text-right">{i18n.language === 'bn' ? 'পদক্ষেপ' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-brand-600" />
                    {i18n.language === 'bn' ? 'লোড হচ্ছে...' : 'Loading purchases...'}
                  </td>
                </tr>
              ) : purchases.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-400">
                    <ShoppingBag className="w-10 h-10 mx-auto mb-2 text-slate-300" />
                    {i18n.language === 'bn' ? 'কোনো ক্রয়ের তথ্য পাওয়া যায়নি' : 'No purchases found.'}
                  </td>
                </tr>
              ) : (
                purchases.map((p) => {
                  const isCancelled = p.status === 'CANCELLED';
                  const unitRate = p.unitRate || (p.quantity ? p.totalAmount / p.quantity : 0);
                  return (
                    <tr key={p._id} className={`hover:bg-slate-50/70 transition-colors ${isCancelled ? 'opacity-50' : ''}`}>
                      <td className="py-3 px-4 font-mono font-medium text-slate-900">{p.purchaseNumber}</td>
                      <td className="py-3 px-4 text-slate-600">
                        {new Date(p.purchaseDate).toLocaleDateString(i18n.language === 'bn' ? 'bn-IN' : 'en-IN')}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900">
                        {p.categoryName || p.categoryId?.name}
                      </td>
                      <td className="py-3 px-4 font-bold text-slate-800">
                        {Number(p.quantity || 0).toLocaleString('en-IN')} {p.unit}
                      </td>
                      <td className="py-3 px-4 text-slate-700 font-medium">₹{Number(unitRate).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                      <td className="py-3 px-4 font-bold text-slate-900">
                        <div>₹{p.totalAmount?.toLocaleString('en-IN')}</div>
                        {Number(p.advanceAdjusted || 0) > 0 && (
                          <div className="text-[11px] font-semibold text-amber-700">
                            Adv Adj: -₹{Number(p.advanceAdjusted).toLocaleString('en-IN')}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        <div>{p.supplierName || (i18n.language === 'bn' ? 'সাধারণ সরবরাহকারী' : 'General Supplier')}</div>
                        {(p.mahajonId?.mahajonId || Number(p.dueToMahajon || 0) > 0) && (
                          <div className="text-[11px] text-slate-500 flex flex-wrap gap-1 mt-0.5">
                            {p.mahajonId?.mahajonId && (
                              <span className="font-mono bg-amber-50 text-amber-800 px-1.5 rounded border border-amber-200">
                                {p.mahajonId.mahajonId}
                              </span>
                            )}
                            {Number(p.dueToMahajon || 0) > 0 && (
                              <span className="font-semibold text-rose-600">
                                Due: ₹{Number(p.dueToMahajon).toLocaleString('en-IN')}
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <Badge variant={isCancelled ? 'danger' : 'success'}>
                          {isCancelled ? (i18n.language === 'bn' ? 'বাতিল' : 'Cancelled') : (i18n.language === 'bn' ? 'সম্পূর্ণ' : 'Completed')}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPrintingPurchase(p)}
                            className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 transition-colors"
                            title={i18n.language === 'bn' ? 'ক্রয় ইনভয়েস প্রিন্ট করুন' : 'Print Purchase Invoice'}
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedPurchase(p)}
                            className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                            title="View Voucher"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {canRecord && !isCancelled && (
                            <button
                              type="button"
                              onClick={() => handleOpenEditModal(p)}
                              className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 transition-colors"
                              title={i18n.language === 'bn' ? 'ক্রয় এডিট করুন' : 'Edit Purchase'}
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                          )}
                          {isAdmin && !isCancelled && (
                            <button
                              type="button"
                              onClick={() => setCancellingPurchase(p)}
                              className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50 transition-colors"
                              title="Cancel & Reverse Stock"
                            >
                              <RotateCcw className="w-4 h-4" />
                            </button>
                          )}
                          {canRecord && (
                            <button
                              type="button"
                              onClick={() => {
                                setDeleteError('');
                                setDeletingPurchase(p);
                              }}
                              className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors"
                              title={i18n.language === 'bn' ? 'ক্রয় ডিলিট করুন' : 'Delete Purchase'}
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

      {/* Record / Edit Purchase Modal */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => {
          setIsAddModalOpen(false);
          setEditingPurchase(null);
        }}
        title={
          editingPurchase
            ? (i18n.language === 'bn' ? `ক্রয় ভাউচার সম্পাদনা — ${editingPurchase.purchaseNumber}` : `Edit Purchase — ${editingPurchase.purchaseNumber}`)
            : (i18n.language === 'bn' ? 'নতুন ক্রয় চালান ও ইনভয়েস এন্ট্রি' : 'Record Purchase Invoice')
        }
      >
        <form onSubmit={handleCreatePurchase} className="space-y-4">
          {formError && (
            <div className="p-3 text-xs bg-rose-50 border border-rose-200 text-rose-700 rounded-lg flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
              <span>{formError}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {i18n.language === 'bn' ? 'ক্যাটাগরি নির্বাচন করুন *' : 'Select Category *'}
            </label>
            <select
              value={selectedCategoryId}
              onChange={(e) => handleCategoryChange(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-500 font-medium"
              required
            >
              {categories.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name} ({c.unit}{c.secondaryUnit ? ` / ${c.secondaryUnit}` : ''}) — {i18n.language === 'bn' ? 'স্টক:' : 'Stock:'} {c.currentStock} {c.unit}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              type="date"
              label={i18n.language === 'bn' ? 'ক্রয়ের তারিখ *' : 'Purchase Date *'}
              value={purchaseDate}
              onChange={(e) => setPurchaseDate(e.target.value)}
              required
            />
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {i18n.language === 'bn' ? 'পরিমাণ *' : 'Quantity *'} ({purchaseUnit})
              </label>
              <input
                type="number"
                step="any"
                min="0.001"
                placeholder="e.g. 100"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {i18n.language === 'bn' ? 'ক্রয়ের ইউনিট *' : 'Purchase Unit *'}
              </label>
              <select
                value={purchaseUnit}
                onChange={(e) => handleUnitChange(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-500 font-semibold"
              >
                {selectableUnits.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {activeCategory && purchaseUnit !== activeCategory.unit && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-blue-50/70 border border-blue-200 rounded-lg items-center">
              <div>
                <label className="block text-[11px] font-semibold text-blue-900 mb-1">
                  {i18n.language === 'bn'
                    ? `কনভার্শন: ১ ${purchaseUnit} = কত ${activeCategory.unit}?`
                    : `Conversion: 1 ${purchaseUnit} = ? ${activeCategory.unit}`}
                </label>
                <input
                  type="number"
                  step="any"
                  min="0.001"
                  value={conversionFactor}
                  onChange={(e) => setConversionFactor(e.target.value)}
                  className="w-full px-3 py-1.5 text-sm bg-white border border-blue-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-semibold"
                  required
                />
              </div>
              <div className="text-xs text-blue-900 bg-white/80 rounded-lg px-3 py-2 border border-blue-100">
                <div className="text-[10px] uppercase tracking-wider text-blue-700 font-semibold">
                  {i18n.language === 'bn' ? 'স্টকে যোগ হবে' : 'Stock Impact (Base Unit)'}
                </div>
                <div className="text-sm font-bold text-blue-950 mt-0.5">
                  +{convertedBaseQty} {activeCategory.unit}
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {i18n.language === 'bn' ? 'মোট ক্রয় মূল্য (₹) *' : 'Total Purchase Amount (₹) *'}
              </label>
              <input
                type="number"
                step="any"
                min="0"
                placeholder="e.g. 35000"
                value={totalAmount}
                onChange={(e) => setTotalAmount(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 font-bold text-slate-900"
                required
              />
            </div>

            {/* Auto-calculated Cost per Unit */}
            <div className="bg-emerald-50/80 border border-emerald-200 rounded-lg p-2.5 flex flex-col justify-center">
              <div className="text-[11px] font-semibold text-emerald-800 flex items-center gap-1">
                <Calculator className="w-3.5 h-3.5" />
                <span>{i18n.language === 'bn' ? 'প্রতি ইউনিটের খরচ (স্বয়ংক্রিয়)' : 'Cost Per Unit (Auto)'}</span>
              </div>
              <div className="text-lg font-bold text-emerald-900 mt-0.5">
                ₹{Number(calculatedCostPerUnit || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} / {purchaseUnit}
              </div>
            </div>
          </div>

          {/* Mahajon / Supplier & Advance Settlement Box */}
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-amber-600" />
                <span>{i18n.language === 'bn' ? 'মহাজন / সরবরাহকারী নির্বাচন' : 'Supplier / Mahajon Selection'}</span>
              </span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setSupplierMode('MAHAJON')}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold border ${
                    supplierMode === 'MAHAJON'
                      ? 'bg-amber-600 text-white border-amber-600'
                      : 'bg-white text-slate-600 border-slate-300'
                  }`}
                >
                  Registered Mahajon
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSupplierMode('MANUAL');
                    setSelectedMahajonId('');
                    setAdvanceAdjusted('');
                    setPaidAmount('');
                  }}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold border ${
                    supplierMode === 'MANUAL'
                      ? 'bg-brand-600 text-white border-brand-600'
                      : 'bg-white text-slate-600 border-slate-300'
                  }`}
                >
                  Manual Supplier
                </button>
              </div>
            </div>

            {supplierMode === 'MAHAJON' ? (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {i18n.language === 'bn' ? 'মহাজন নির্বাচন করুন' : 'Select Mahajon'}
                  </label>
                  <select
                    value={selectedMahajonId}
                    onChange={(e) => {
                      setSelectedMahajonId(e.target.value);
                      setAdvanceAdjusted('');
                    }}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                  >
                    <option value="">-- Optional: Select Registered Mahajon --</option>
                    {mahajons.map((m) => (
                      <option key={m._id} value={m._id}>
                        {m.name} ({m.mahajonId}){Number(m.advanceBalance || 0) > 0 ? ` — Adv: ₹${Number(m.advanceBalance).toLocaleString('en-IN')}` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                {activeMahajon && (
                  <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 space-y-2.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-bold text-amber-950">{activeMahajon.name}</span>
                        {activeMahajon.firmName && (
                          <span className="text-amber-800 ml-1">({activeMahajon.firmName})</span>
                        )}
                      </div>
                      <span className="font-bold text-emerald-700 bg-white px-2 py-0.5 rounded border border-amber-300">
                        Advance Balance with Mahajon: ₹{availableMahajonAdvance.toLocaleString('en-IN')}
                      </span>
                    </div>

                    {availableMahajonAdvance > 0 && (
                      <div className="flex flex-wrap items-end justify-between gap-2 pt-1">
                        <div className="flex-1 min-w-[160px]">
                          <Input
                            label="Adjust From Mahajon Advance (₹)"
                            type="number"
                            min="0"
                            max={maxMahajonAdvance}
                            step="0.01"
                            placeholder="0"
                            value={advanceAdjusted}
                            onChange={(e) => setAdvanceAdjusted(e.target.value)}
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => setAdvanceAdjusted(String(maxMahajonAdvance))}
                          className="px-3 py-2 rounded-lg bg-amber-600 text-white font-semibold hover:bg-amber-700 whitespace-nowrap"
                        >
                          Apply Max (₹{maxMahajonAdvance.toLocaleString('en-IN')})
                        </button>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-end pt-1">
                      <div>
                        <Input
                          label="Cash / Bank Paid Now (₹)"
                          type="number"
                          min="0"
                          max={netPayableAfterAdv}
                          step="0.01"
                          placeholder="0"
                          value={paidAmount}
                          onChange={(e) => setPaidAmount(e.target.value)}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Mode</label>
                        <select
                          value={paymentMode}
                          onChange={(e) => setPaymentMode(e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                        >
                          <option value="CASH">Cash</option>
                          <option value="UPI">UPI</option>
                          <option value="BANK_TRANSFER">Bank Transfer</option>
                          <option value="ONLINE">Online</option>
                          <option value="CHEQUE">Cheque</option>
                        </select>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPaidAmount(String(netPayableAfterAdv))}
                        className="px-2.5 py-2 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-700 whitespace-nowrap"
                      >
                        Pay Full Bal (₹{netPayableAfterAdv.toLocaleString('en-IN')})
                      </button>
                    </div>

                    <div className="flex flex-wrap justify-between gap-2 pt-1 border-t border-amber-200 font-semibold">
                      <span className="text-slate-700">
                        Adv Adjusted: <strong className="text-amber-800">₹{numMahajonAdvAdj.toLocaleString('en-IN')}</strong>
                      </span>
                      <span className="text-slate-700">
                        Paid Now: <strong className="text-emerald-700">₹{numPaidAmount.toLocaleString('en-IN')}</strong>
                      </span>
                      <span className="text-slate-700">
                        Due to Mahajon:{' '}
                        <strong className={calculatedDueToMahajon > 0 ? 'text-rose-700' : 'text-emerald-700'}>
                          ₹{calculatedDueToMahajon.toLocaleString('en-IN')}
                        </strong>
                      </span>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <Input
                label={i18n.language === 'bn' ? 'সরবরাহকারীর নাম' : 'Supplier Name'}
                placeholder="e.g. Ultratech Depot"
                value={supplierName}
                onChange={(e) => setSupplierName(e.target.value)}
              />
            )}

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-700">
                  {i18n.language === 'bn' ? 'রেফারেন্স / ইনভয়েস #' : 'Invoice Ref #'}
                </label>
                <button
                  type="button"
                  onClick={() => setInvoiceRefNumber(generateAutoInvoiceRef())}
                  className="text-[11px] text-brand-600 hover:text-brand-700 font-semibold flex items-center gap-1 hover:underline"
                  title="Generate new invoice reference number"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>{i18n.language === 'bn' ? 'নতুন তৈরি করুন' : 'Auto Generate'}</span>
                </button>
              </div>
              <input
                type="text"
                placeholder="e.g. PINV-20261110-1234"
                value={invoiceRefNumber}
                onChange={(e) => setInvoiceRefNumber(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 font-mono font-medium text-slate-900 bg-white"
              />
            </div>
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
              placeholder="e.g. Monsoon stock delivery"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setIsAddModalOpen(false);
                setEditingPurchase(null);
              }}
            >
              {i18n.language === 'bn' ? 'বাতিল' : 'Cancel'}
            </Button>
            <Button type="submit" variant="primary" loading={formLoading}>
              {editingPurchase
                ? (i18n.language === 'bn' ? 'ক্রয় আপডেট করুন' : 'Update Purchase')
                : (i18n.language === 'bn' ? 'সংরক্ষণ ও স্টক বৃদ্ধি করুন' : 'Save & Add Stock')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* View Voucher Modal */}
      {selectedPurchase && (
        <Modal
          isOpen={Boolean(selectedPurchase)}
          onClose={() => setSelectedPurchase(null)}
          title={`${i18n.language === 'bn' ? 'ক্রয় ভাউচার বিবরণ' : 'Purchase Voucher'} — ${selectedPurchase.purchaseNumber}`}
        >
          <div className="space-y-4 text-sm">
            <div className="bg-slate-50 p-3 rounded-lg grid grid-cols-2 gap-2 text-xs">
              <div>
                <span className="text-slate-400">{i18n.language === 'bn' ? 'তারিখ:' : 'Date:'} </span>
                <span className="font-semibold text-slate-800">
                  {new Date(selectedPurchase.purchaseDate).toLocaleDateString()}
                </span>
              </div>
              <div>
                <span className="text-slate-400">{i18n.language === 'bn' ? 'সরবরাহকারী:' : 'Supplier:'} </span>
                <span className="font-semibold text-slate-800">{selectedPurchase.supplierName || 'General'}</span>
              </div>
              <div>
                <span className="text-slate-400">{i18n.language === 'bn' ? 'বিল রেফারেন্স:' : 'Bill Ref:'} </span>
                <span className="font-semibold text-slate-800">{selectedPurchase.invoiceRefNumber || '-'}</span>
              </div>
              <div>
                <span className="text-slate-400">{i18n.language === 'bn' ? 'রেকর্ড করেছেন:' : 'Recorded By:'} </span>
                <span className="font-semibold text-slate-800">{selectedPurchase.recordedBy?.name || 'Staff'}</span>
              </div>
            </div>

            <div className="border border-slate-200 rounded-lg p-3">
              <div className="flex justify-between items-center pb-2 border-b border-slate-200">
                <span className="font-bold text-slate-900">{selectedPurchase.categoryName}</span>
                <span className="font-bold text-emerald-700">
                  {selectedPurchase.quantity} {selectedPurchase.unit}
                </span>
              </div>
              <div className="pt-2 flex justify-between text-xs text-slate-600">
                <span>{i18n.language === 'bn' ? 'প্রতি ইউনিটের খরচ:' : 'Unit Rate:'} ₹{Number(selectedPurchase.unitRate || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                <span className="font-bold text-slate-900 text-sm">
                  {i18n.language === 'bn' ? 'মোট:' : 'Total:'} ₹{selectedPurchase.totalAmount?.toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            {selectedPurchase.notes && (
              <div className="text-xs text-slate-500 bg-slate-50 p-2 rounded">
                <strong>{i18n.language === 'bn' ? 'মন্তব্য:' : 'Notes:'}</strong> {selectedPurchase.notes}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <Button
                type="button"
                variant="primary"
                icon={Printer}
                onClick={() => {
                  setPrintingPurchase(selectedPurchase);
                }}
              >
                {i18n.language === 'bn' ? 'প্রিন্ট ভাউচার (Print)' : 'Print Voucher'}
              </Button>
              <Button type="button" variant="outline" onClick={() => setSelectedPurchase(null)}>
                {i18n.language === 'bn' ? 'বন্ধ করুন' : 'Close'}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Cancel Purchase Modal */}
      {cancellingPurchase && (
        <Modal
          isOpen={Boolean(cancellingPurchase)}
          onClose={() => setCancellingPurchase(null)}
          title={i18n.language === 'bn' ? 'ক্রয় বাতিলকরণ নিশ্চিত করুন' : 'Confirm Purchase Cancellation'}
        >
          <form onSubmit={handleCancelPurchase} className="space-y-4">
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg text-xs leading-relaxed">
              {i18n.language === 'bn'
                ? `সতর্কতা: ভাউচার "${cancellingPurchase.purchaseNumber}" বাতিল করলে ${cancellingPurchase.quantity} ${cancellingPurchase.unit} স্টক তাৎক্ষণিকভাবে হ্রাস পাবে।`
                : `Warning: Cancelling "${cancellingPurchase.purchaseNumber}" will deduct ${cancellingPurchase.quantity} ${cancellingPurchase.unit} from current category stock.`}
            </div>

            <Input
              label={i18n.language === 'bn' ? 'বাতিলকরণের কারণ *' : 'Cancellation Reason *'}
              placeholder="e.g. Defective materials returned to supplier"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              required
              autoFocus
            />

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setCancellingPurchase(null)}>
                {i18n.language === 'bn' ? 'ফিরে যান' : 'Go Back'}
              </Button>
              <Button type="submit" variant="danger" loading={cancelLoading}>
                {i18n.language === 'bn' ? 'বাতিল ও স্টক হ্রাস করুন' : 'Cancel & Reverse Stock'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Delete Purchase Modal */}
      {deletingPurchase && (
        <Modal
          isOpen={Boolean(deletingPurchase)}
          onClose={() => !deleteLoading && setDeletingPurchase(null)}
          title={i18n.language === 'bn' ? 'ক্রয় ভাউচার ডিলিট নিশ্চিত করুন' : 'Delete Purchase Voucher'}
        >
          <div className="space-y-4">
            {deleteError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg text-xs space-y-2">
                <div>{deleteError}</div>
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  loading={deleteLoading}
                  onClick={() => handleDeletePurchase(true)}
                >
                  {i18n.language === 'bn' ? 'ফোর্স ডিলিট করুন' : 'Force Delete Anyway'}
                </Button>
              </div>
            )}

            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-900 rounded-lg text-xs leading-relaxed">
              {i18n.language === 'bn'
                ? `আপনি কি নিশ্চিতভাবে ভাউচার "${deletingPurchase.purchaseNumber}" (${deletingPurchase.quantity} ${deletingPurchase.unit} ${deletingPurchase.categoryName}) স্থায়ীভাবে ডিলিট করতে চান?`
                : `Are you sure you want to permanently delete "${deletingPurchase.purchaseNumber}" (${deletingPurchase.quantity} ${deletingPurchase.unit} ${deletingPurchase.categoryName})?${deletingPurchase.status !== 'CANCELLED' ? ' Category stock will be reversed automatically.' : ''}`}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setDeletingPurchase(null)} disabled={deleteLoading}>
                {i18n.language === 'bn' ? 'বাতিল' : 'Cancel'}
              </Button>
              <Button type="button" variant="danger" loading={deleteLoading} onClick={() => handleDeletePurchase(false)}>
                {i18n.language === 'bn' ? 'হ্যাঁ, ডিলিট করুন' : 'Delete Purchase'}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Purchase Voucher Print Modal */}
      <PurchaseVoucherPrintModal
        isOpen={Boolean(printingPurchase)}
        onClose={() => setPrintingPurchase(null)}
        purchase={printingPurchase}
      />
    </div>
  );
};

export default PurchasesPage;
