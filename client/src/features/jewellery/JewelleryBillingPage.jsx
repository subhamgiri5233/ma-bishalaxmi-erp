import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import {
  Sparkles,
  Plus,
  Trash2,
  Printer,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Phone,
  MapPin,
  Calendar,
  CreditCard,
  Building2,
  X,
  Wallet,
  ShieldCheck,
  Scale,
  Search
} from 'lucide-react';
import { jewelleryService } from '../../services/jewelleryService';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Modal from '../../components/common/Modal';
import JewelleryBillPrintModal from './JewelleryBillPrintModal';

const ORNAMENT_TYPES = [
  'সোনার নেকলেস (Gold Necklace)',
  'সোনার চেন (Gold Chain)',
  'সোনার আংটি (Gold Ring)',
  'সোনার বালা / চুড় (Gold Bangles)',
  'সোনার দুল / কানবালা (Gold Earrings)',
  'সোনার টিকলি / নথ (Gold Tikli / Nath)',
  'সোনার লকেট / পেন্ডেন্ট (Gold Pendant)',
  'সোনার শাঁখা বাঁধানো (Shankha Gold Fitting)',
  'সোনার পলা বাঁধানো (Pola Gold Fitting)',
  'রূপার নূপুর / পায়েল (Silver Payel)',
  'রূপার চেন / আংটি (Silver Chain / Ring)',
  'রূপার থালা / বাটি / বাসন (Silver Utensils)',
  'অন্যান্য অলঙ্কার (Other Custom)'
];

const JewelleryBillingPage = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const isBengali = i18n.language === 'bn';
  const editBillId = searchParams.get('edit') || '';
  const preselectCustomerId = searchParams.get('customerId') || '';

  // Live Daily Rates
  const [rates, setRates] = useState({
    goldRate22K: 7480,
    goldRate24K: 8150,
    goldRate18K: 6120,
    silverRate: 98
  });
  const [isRatesModalOpen, setIsRatesModalOpen] = useState(false);
  const [newRatesData, setNewRatesData] = useState({
    goldRate22K: 7480,
    goldRate24K: 8150,
    goldRate18K: 6120,
    silverRate: 98,
    notes: ''
  });

  // Customers (Strictly Jewellery Works section)
  const [customersList, setCustomersList] = useState([]);
  const [customerSearch, setCustomerSearch] = useState('');
  const [loading, setLoading] = useState(false);

  // Form States
  const [customerSelectionType, setCustomerSelectionType] = useState('WALKIN'); // 'EXISTING', 'NEW', 'WALKIN'
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [newCustomerName, setNewCustomerName] = useState('');
  const [newCustomerMobile, setNewCustomerMobile] = useState('');
  const [newCustomerAddress, setNewCustomerAddress] = useState('');
  const [customerPan, setCustomerPan] = useState('');
  const [customerAadhaar, setCustomerAadhaar] = useState('');
  const [billDate, setBillDate] = useState(new Date().toISOString().split('T')[0]);
  const [billType, setBillType] = useState('CASH_MEMO'); // Default Cash Memo

  // Helper for completely blank new item (No pre-filled text or numbers)
  const createBlankItem = () => ({
    id: Date.now() + Math.random(),
    ornamentType: '',
    metalType: 'GOLD',
    purity: '',
    hsnCode: '7113',
    hallmarkHUID: '',
    quantity: 1,
    grossWeight: '',
    stoneWeight: '',
    metalRatePerGram: '',
    makingChargeType: 'PER_PIECE',
    makingChargeRate: '',
    stoneCharge: ''
  });

  // Items Cart - starts completely blank
  const [items, setItems] = useState([createBlankItem()]);

  // Old Gold Exchange
  const [hasOldGold, setHasOldGold] = useState(false);
  const [oldGoldData, setOldGoldData] = useState({
    description: '',
    metalType: 'GOLD',
    grossWeight: '',
    meltingLossWeight: '',
    purityPercentage: 85,
    ratePerGram: ''
  });

  // Financials - clean without pre-fills
  const [discountAmount, setDiscountAmount] = useState('');
  const [applyGst, setApplyGst] = useState(false); // Default off
  const [advanceAdjusted, setAdvanceAdjusted] = useState('');
  const [instantPaidAmount, setInstantPaidAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [transactionRef, setTransactionRef] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [notes, setNotes] = useState('');

  // Generated Bill for Print Modal & Edit state
  const [editingBill, setEditingBill] = useState(null);
  const [generatedBill, setGeneratedBill] = useState(null);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const hydrateBillIntoForm = (bill) => {
    if (!bill) return;
    setEditingBill(bill);
    if (bill.customerId) {
      setCustomerSelectionType('EXISTING');
      setSelectedCustomerId(typeof bill.customerId === 'object' ? bill.customerId._id : bill.customerId);
    } else if (!bill.isWalkIn && bill.customerName) {
      setCustomerSelectionType('NEW');
      setNewCustomerName(bill.customerName || '');
      setNewCustomerMobile(bill.customerMobile || '');
      setNewCustomerAddress(bill.address || bill.village || '');
    } else {
      setCustomerSelectionType('WALKIN');
      setNewCustomerName(bill.customerName || '');
      setNewCustomerMobile(bill.customerMobile || '');
      setNewCustomerAddress(bill.address || bill.village || '');
    }

    setCustomerPan(bill.customerPan || '');
    setCustomerAadhaar(bill.customerAadhaar || '');
    setBillDate(bill.billDate ? new Date(bill.billDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0]);
    setBillType(bill.billType || 'CASH_MEMO');
    setApplyGst(Number(bill.taxRatePercentage || 0) > 0);
    setDiscountAmount(bill.discountAmount ? String(bill.discountAmount) : '');
    setAdvanceAdjusted(bill.advanceAdjusted ? String(bill.advanceAdjusted) : '');
    setInstantPaidAmount(bill.instantPaidAmount !== undefined ? String(bill.instantPaidAmount) : '');
    setPaymentMethod(bill.paymentMethod || 'CASH');
    setTransactionRef(bill.transactionRef || '');
    setDueDate(bill.dueDate ? new Date(bill.dueDate).toISOString().split('T')[0] : '');
    setNotes(bill.notes || '');

    if (bill.oldGoldExchange?.hasExchange) {
      setHasOldGold(true);
      setOldGoldData({
        description: bill.oldGoldExchange.description || '',
        metalType: bill.oldGoldExchange.metalType || 'GOLD',
        grossWeight: bill.oldGoldExchange.grossWeight ? String(bill.oldGoldExchange.grossWeight) : '',
        meltingLossWeight: bill.oldGoldExchange.meltingLossWeight ? String(bill.oldGoldExchange.meltingLossWeight) : '',
        purityPercentage: bill.oldGoldExchange.purityPercentage || 85,
        ratePerGram: bill.oldGoldExchange.ratePerGram ? String(bill.oldGoldExchange.ratePerGram) : ''
      });
    } else {
      setHasOldGold(false);
    }

    if (Array.isArray(bill.items) && bill.items.length > 0) {
      setItems(
        bill.items.map((it, idx) => ({
          id: Date.now() + idx,
          ornamentType: it.ornamentType || '',
          metalType: it.metalType || 'GOLD',
          purity: it.purity || '',
          hsnCode: it.hsnCode || '7113',
          hallmarkHUID: it.hallmarkHUID || '',
          quantity: it.quantity || 1,
          grossWeight: it.grossWeight ? String(it.grossWeight) : '',
          stoneWeight: it.stoneWeight ? String(it.stoneWeight) : '',
          metalRatePerGram: it.metalRatePerGram ? String(it.metalRatePerGram) : '',
          makingChargeType: it.makingChargeType || 'PER_PIECE',
          makingChargeRate: it.makingChargeRate !== undefined ? String(it.makingChargeRate) : '',
          stoneCharge: it.stoneCharge ? String(it.stoneCharge) : ''
        }))
      );
    }
  };

  // Load daily rates, customers, and optional edit bill
  useEffect(() => {
    fetchRates();
    fetchCustomers();
  }, []);

  useEffect(() => {
    const stateBill = location.state?.editBill;
    if (stateBill && (!editBillId || stateBill._id === editBillId)) {
      hydrateBillIntoForm(stateBill);
      return;
    }
    if (editBillId) {
      jewelleryService
        .getBillById(editBillId)
        .then((res) => {
          if (res.success && res.data?.bill) {
            hydrateBillIntoForm(res.data.bill);
          }
        })
        .catch((err) => {
          console.error('Failed to load bill for editing:', err);
          setFormError('Failed to load selected invoice for editing');
        });
    } else {
      setEditingBill(null);
      if (preselectCustomerId) {
        setCustomerSelectionType('EXISTING');
        setSelectedCustomerId(preselectCustomerId);
      }
    }
  }, [editBillId, preselectCustomerId]);

  const fetchRates = async () => {
    try {
      const res = await jewelleryService.getDailyRates();
      if (res.success && res.data?.rate) {
        const r = res.data.rate;
        setRates(r);
        setNewRatesData(r);
      }
    } catch (err) {
      console.error('Failed to load daily rates:', err);
    }
  };

  const fetchCustomers = async () => {
    try {
      const res = await jewelleryService.getCustomers({ limit: 500 });
      if (res.success && res.data?.customers) {
        setCustomersList(res.data.customers);
      }
    } catch (err) {
      console.error('Failed to load jewellery customers:', err);
    }
  };

  const selectedJewelleryCustomer = customersList.find((c) => c._id === selectedCustomerId);

  // Add Item (Completely blank item)
  const handleAddItem = () => {
    setItems((prev) => [...prev, createBlankItem()]);
  };

  // Remove Item
  const handleRemoveItem = (id) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((it) => it.id !== id));
  };

  // Update Item field
  const handleItemChange = (id, field, value) => {
    setItems((prev) =>
      prev.map((it) => {
        if (it.id !== id) return it;
        const updated = { ...it, [field]: value };

        // Auto update metal rate if purity changes (24, 23, 22, 20, 18, 14, 9, Silver)
        if (field === 'purity') {
          const gold24 = Number(rates.goldRate24K) || 8150;
          if (value.startsWith('24')) {
            updated.metalType = 'GOLD';
            updated.metalRatePerGram = gold24;
          } else if (value.startsWith('23')) {
            updated.metalType = 'GOLD';
            updated.metalRatePerGram = Math.round((gold24 * 23) / 24);
          } else if (value.startsWith('22')) {
            updated.metalType = 'GOLD';
            updated.metalRatePerGram = Number(rates.goldRate22K) || Math.round((gold24 * 22) / 24);
          } else if (value.startsWith('20')) {
            updated.metalType = 'GOLD';
            updated.metalRatePerGram = Math.round((gold24 * 20) / 24);
          } else if (value.startsWith('18')) {
            updated.metalType = 'GOLD';
            updated.metalRatePerGram = Number(rates.goldRate18K) || Math.round((gold24 * 18) / 24);
          } else if (value.startsWith('14')) {
            updated.metalType = 'GOLD';
            updated.metalRatePerGram = Math.round((gold24 * 14) / 24);
          } else if (value.startsWith('9')) {
            updated.metalType = 'GOLD';
            updated.metalRatePerGram = Math.round((gold24 * 9) / 24);
          } else if (value.includes('Silver')) {
            updated.metalType = 'SILVER';
            updated.metalRatePerGram = Number(rates.silverRate) || 98;
          }
        }
        return updated;
      })
    );
  };

  // Calculations for preview (Making charge calculated per piece by default)
  const calculatedItems = items.map((it) => {
    const gross = Number(it.grossWeight) || 0;
    const stone = Number(it.stoneWeight) || 0;
    const net = Math.max(0, Number((gross - stone).toFixed(3)));
    const rate = Number(it.metalRatePerGram) || 0;
    const metalVal = Number((net * rate).toFixed(2));

    let makingVal = 0;
    const mcRate = Number(it.makingChargeRate) || 0;
    const qty = Number(it.quantity) || 1;

    // Making charge calculated per piece as requested
    if (it.makingChargeType === 'PER_GRAM') {
      makingVal = Number((net * mcRate).toFixed(2));
    } else if (it.makingChargeType === 'PERCENTAGE') {
      makingVal = Number(((metalVal * mcRate) / 100).toFixed(2));
    } else {
      // PER_PIECE (Default)
      makingVal = Number((mcRate * qty).toFixed(2));
    }

    const stoneVal = Number(it.stoneCharge) || 0;
    const total = Number((metalVal + makingVal + stoneVal).toFixed(2));

    return {
      ...it,
      netWeight: net,
      metalAmount: metalVal,
      makingChargeAmount: makingVal,
      itemTotal: total
    };
  });

  const totalGrossWeight = calculatedItems.reduce((acc, it) => acc + (Number(it.grossWeight) || 0), 0);
  const totalNetGoldWeight = calculatedItems
    .filter((it) => it.metalType !== 'SILVER')
    .reduce((acc, it) => acc + it.netWeight, 0);
  const totalNetSilverWeight = calculatedItems
    .filter((it) => it.metalType === 'SILVER')
    .reduce((acc, it) => acc + it.netWeight, 0);

  const subtotalOrnamentValue = calculatedItems.reduce((acc, it) => acc + it.itemTotal, 0);

  // Old Gold Value Calculation
  let oldGoldCredit = 0;
  if (hasOldGold) {
    const exGross = Number(oldGoldData.grossWeight) || 0;
    const exLoss = Number(oldGoldData.meltingLossWeight) || 0;
    const exNet = Math.max(0, Number((exGross - exLoss).toFixed(3)));
    const exPurity = Number(oldGoldData.purityPercentage) || 85;
    const exRate = Number(oldGoldData.ratePerGram) || 0;
    oldGoldCredit = Number(((exNet * (exPurity / 100)) * exRate).toFixed(2));
  }

  const numDiscount = Number(discountAmount) || 0;
  const taxableBase = Math.max(0, Number((subtotalOrnamentValue - numDiscount).toFixed(2)));

  const taxAmount = applyGst ? Number(((taxableBase * 3) / 100).toFixed(2)) : 0;
  const finalGrandTotal = Math.max(0, Number((taxableBase + taxAmount - oldGoldCredit).toFixed(2)));

  const sameBillPrevAdv =
    editingBill &&
    customerSelectionType === 'EXISTING' &&
    selectedCustomerId &&
    (editingBill.customerId?._id === selectedCustomerId || editingBill.customerId === selectedCustomerId)
      ? Number(editingBill.advanceAdjusted || 0)
      : 0;
  const availableCustomerAdvance =
    customerSelectionType === 'EXISTING' && selectedJewelleryCustomer
      ? Number((Number(selectedJewelleryCustomer.advanceBalance || 0) + sameBillPrevAdv).toFixed(2))
      : 0;
  const maxAllowedAdvance = Number(Math.min(finalGrandTotal, availableCustomerAdvance).toFixed(2));
  const rawRequestedAdvance = customerSelectionType === 'EXISTING' ? Math.max(0, Number(advanceAdjusted) || 0) : 0;
  const numAdvanceAdjusted = Number(Math.min(maxAllowedAdvance, rawRequestedAdvance).toFixed(2));
  const remainingAdvanceAfterBill = Math.max(0, Number((availableCustomerAdvance - numAdvanceAdjusted).toFixed(2)));

  const netPayableAfterAdvance = Math.max(0, Number((finalGrandTotal - numAdvanceAdjusted).toFixed(2)));
  const numPaid = Number(instantPaidAmount) || 0;
  const remainingDue = Math.max(0, Number((netPayableAfterAdvance - numPaid).toFixed(2)));

  // Save Rates
  const handleSaveRates = async (e) => {
    e.preventDefault();
    try {
      const res = await jewelleryService.updateDailyRates(newRatesData);
      if (res.success && res.data?.rate) {
        setRates(res.data.rate);
        setIsRatesModalOpen(false);
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update rates');
    }
  };

  // Submit and Generate Bill
  const handleGenerateBill = async (e) => {
    e.preventDefault();
    setFormError('');

    if (customerSelectionType === 'EXISTING' && !selectedCustomerId) {
      setFormError(isBengali ? 'দয়া করে একজন বিদ্যমান গ্রাহক নির্বাচন করুন' : 'Please select an existing customer');
      return;
    }

    if (customerSelectionType === 'NEW' && !newCustomerName.trim()) {
      setFormError(isBengali ? 'নতুন গ্রাহকের নাম আবশ্যক' : 'Customer name is required');
      return;
    }

    // Validate weights
    for (let i = 0; i < calculatedItems.length; i++) {
      const it = calculatedItems[i];
      if (!it.grossWeight || Number(it.grossWeight) <= 0) {
        setFormError(isBengali ? `আইটেম #${i + 1}-এর গ্রস ওজন ০-এর বেশি হতে হবে` : `Item #${i + 1} gross weight must be > 0`);
        return;
      }
      if (Number(it.stoneWeight) >= Number(it.grossWeight)) {
        setFormError(isBengali ? `আইটেম #${i + 1}-এর বাদ ওজন মোট ওজনের চেয়ে কম হতে হবে` : `Item #${i + 1} stone deduction must be less than gross weight`);
        return;
      }
      if (it.metalRatePerGram <= 0) {
        setFormError(isBengali ? `আইটেম #${i + 1}-এর রেট দেওয়া আবশ্যক` : `Item #${i + 1} metal rate is required`);
        return;
      }
    }

    if (rawRequestedAdvance > availableCustomerAdvance + 0.01) {
      setFormError(
        isBengali
          ? `সমন্বয়কৃত অগ্রিম (₹${rawRequestedAdvance}) গ্রাহকের উপলব্ধ অগ্রিমের (₹${availableCustomerAdvance}) চেয়ে বেশি হতে পারে না`
          : `Advance adjustment (₹${rawRequestedAdvance}) cannot exceed available advance balance (₹${availableCustomerAdvance})`
      );
      return;
    }

    if (numPaid > 0 && paymentMethod !== 'CASH' && !transactionRef.trim()) {
      setFormError(isBengali ? 'অনলাইন/UPI পেমেন্টের জন্য রেফারেন্স/UTR নম্বর আবশ্যক' : 'Transaction Ref/UTR is required for Online/UPI payment');
      return;
    }

    try {
      setSubmitting(true);
      const payload = {
        customerSelectionType,
        customerId: customerSelectionType === 'EXISTING' ? selectedCustomerId : undefined,
        customerName: customerSelectionType === 'EXISTING' ? undefined : (newCustomerName.trim() || 'সাধারণ গ্রাহক (Walk-in)'),
        customerMobile: customerSelectionType === 'EXISTING' ? undefined : newCustomerMobile.trim(),
        address: customerSelectionType === 'EXISTING' ? undefined : newCustomerAddress.trim(),
        customerPan: customerPan.trim(),
        customerAadhaar: customerAadhaar.trim(),
        billDate,
        billType: applyGst ? 'TAX_INVOICE' : 'CASH_MEMO',
        items: calculatedItems.map((it) => ({
          ornamentType: it.ornamentType,
          metalType: it.metalType,
          purity: it.purity,
          hsnCode: it.hsnCode,
          hallmarkHUID: it.hallmarkHUID,
          quantity: Number(it.quantity) || 1,
          grossWeight: Number(it.grossWeight),
          stoneWeight: Number(it.stoneWeight) || 0,
          netWeight: it.netWeight,
          metalRatePerGram: Number(it.metalRatePerGram),
          makingChargeType: it.makingChargeType,
          makingChargeRate: Number(it.makingChargeRate),
          stoneCharge: Number(it.stoneCharge) || 0
        })),
        oldGoldExchange: {
          hasExchange: hasOldGold,
          description: oldGoldData.description,
          metalType: oldGoldData.metalType,
          grossWeight: Number(oldGoldData.grossWeight) || 0,
          meltingLossWeight: Number(oldGoldData.meltingLossWeight) || 0,
          purityPercentage: Number(oldGoldData.purityPercentage) || 85,
          ratePerGram: Number(oldGoldData.ratePerGram) || 0
        },
        discountAmount: numDiscount,
        taxRatePercentage: applyGst ? 3 : 0,
        advanceAdjusted: numAdvanceAdjusted,
        instantPaidAmount: numPaid,
        paymentMethod,
        transactionRef,
        dueDate: dueDate ? dueDate : null,
        notes
      };

      const res = editingBill
        ? await jewelleryService.updateBill(editingBill._id, payload)
        : await jewelleryService.createBill(payload);

      if (res.success && res.data?.bill) {
        setGeneratedBill(res.data.bill);
        setIsPrintModalOpen(true);

        if (editingBill) {
          setEditingBill(null);
          navigate('/jewellery/billing', { replace: true });
        }

        // Reset form
        setSelectedCustomerId('');
        setNewCustomerName('');
        setNewCustomerMobile('');
        setNewCustomerAddress('');
        setCustomerPan('');
        setCustomerAadhaar('');
        setAdvanceAdjusted('');
        setInstantPaidAmount('');
        setTransactionRef('');
        setDiscountAmount('');
        setHasOldGold(false);
        setNotes('');
        setItems([createBlankItem()]);
        fetchCustomers();
      } else {
        setFormError(res.message || 'Failed to generate bill');
      }
    } catch (err) {
      setFormError(err.message || err.response?.data?.message || 'Server error while generating computerized bill');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Top Banner: Jewellery Branding & Live Rates Ticker */}
      <div className="bg-gradient-to-r from-amber-900 via-amber-800 to-yellow-900 text-white rounded-2xl p-5 shadow-lg border border-amber-700/50 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-200 border border-amber-400/30 text-[10px] font-bold uppercase tracking-wider">
              {isBengali ? 'স্বর্ণ ও রৌপ্য অলঙ্কার শোরুম' : 'Hallmark Jewellery Showroom'}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black tracking-wide mt-1 flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-yellow-400 shrink-0" />
            <span>{isBengali ? 'মা বিশালাক্ষী জুয়েলারি ওয়ার্কস' : 'Maa Bishalaxmi Jewellery Works'}</span>
          </h1>
          <p className="text-xs text-amber-200/80 mt-0.5">
            {isBengali
              ? 'হলমার্কযুক্ত (916 HUID) আধুনিক সোনার ও রূপার গহনার কম্পিউটারাইজড বিলিং ও বিক্রয়'
              : 'Computerized Billing Generator for BIS 916 Hallmarked Gold & Silver Ornaments'}
          </p>
        </div>

        {/* Live Rates Ticker */}
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 bg-black/25 p-2 rounded-xl border border-amber-600/30">
          <div className="px-2.5 py-1 bg-amber-950/70 rounded-lg border border-yellow-500/30 text-center">
            <span className="text-[10px] text-amber-300 block font-bold">22K সোনা (916)</span>
            <span className="text-xs sm:text-sm font-black font-mono text-yellow-400">₹{Number(rates.goldRate22K || 0).toLocaleString('en-IN')}/g</span>
          </div>
          <div className="px-2.5 py-1 bg-amber-950/70 rounded-lg border border-yellow-500/30 text-center">
            <span className="text-[10px] text-amber-300 block font-bold">24K খাঁটি সোনা</span>
            <span className="text-xs sm:text-sm font-black font-mono text-yellow-300">₹{Number(rates.goldRate24K || 0).toLocaleString('en-IN')}/g</span>
          </div>
          <div className="px-2.5 py-1 bg-slate-900/70 rounded-lg border border-slate-400/30 text-center">
            <span className="text-[10px] text-slate-300 block font-bold">রূপা (Silver)</span>
            <span className="text-xs sm:text-sm font-black font-mono text-white">₹{Number(rates.silverRate || 0).toLocaleString('en-IN')}/g</span>
          </div>

          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setIsRatesModalOpen(true)}
            className="border-amber-400 text-yellow-300 hover:bg-amber-800/60 text-xs font-bold col-span-2 sm:col-span-1"
          >
            {isBengali ? 'দর পরিবর্তন' : 'Update Rates'}
          </Button>
        </div>
      </div>

      {/* Main Billing Form */}
      <form onSubmit={handleGenerateBill} className="space-y-6">
        {editingBill && (
          <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 text-xs flex flex-wrap items-center justify-between gap-2 font-medium">
            <div>
              <span className="font-bold uppercase tracking-wider bg-blue-100 text-blue-800 px-2 py-0.5 rounded mr-2">
                {isBengali ? 'এডিট মোড' : 'Editing Mode'}
              </span>
              {isBengali
                ? `ইনভয়েস ${editingBill.billNumber} সম্পাদনা করছেন`
                : `Updating Invoice ${editingBill.billNumber} — saving will recalculate bill totals and customer balance.`}
            </div>
            <button
              type="button"
              onClick={() => navigate('/jewellery/invoices')}
              className="px-2.5 py-1 rounded-lg border border-blue-300 bg-white text-blue-800 font-bold hover:bg-blue-100"
            >
              {isBengali ? 'বাতিল করুন' : 'Cancel Edit'}
            </button>
          </div>
        )}
        {formError && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2 font-medium">
            <AlertCircle className="w-5 h-5 shrink-0 text-rose-600" />
            <span>{formError}</span>
          </div>
        )}

        {/* SECTION 1: Customer Details */}
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center font-bold text-xs">
                ১
              </div>
              <h2 className="font-bold text-slate-900 text-sm">
                {isBengali ? 'গ্রাহকের তথ্য (Customer Details)' : 'Customer Details'}
              </h2>
            </div>

            {/* Pill Selector: Existing / + New / Walk-in */}
            <div className="w-full sm:w-auto grid grid-cols-3 sm:flex text-xs bg-slate-100 rounded-lg p-0.5 border border-slate-200">
              <button
                type="button"
                onClick={() => setCustomerSelectionType('EXISTING')}
                className={`text-center px-2 sm:px-3 py-1.5 sm:py-1 rounded-md font-medium transition-colors ${
                  customerSelectionType === 'EXISTING'
                    ? 'bg-emerald-600 text-white shadow-xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {isBengali ? 'তালিকা থেকে' : 'Existing'}
              </button>
              <button
                type="button"
                onClick={() => setCustomerSelectionType('NEW')}
                className={`text-center px-2 sm:px-3 py-1.5 sm:py-1 rounded-md font-medium transition-colors ${
                  customerSelectionType === 'NEW'
                    ? 'bg-emerald-600 text-white shadow-xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {isBengali ? '+ নতুন' : '+ New'}
              </button>
              <button
                type="button"
                onClick={() => setCustomerSelectionType('WALKIN')}
                className={`text-center px-2 sm:px-3 py-1.5 sm:py-1 rounded-md font-medium transition-colors ${
                  customerSelectionType === 'WALKIN'
                    ? 'bg-emerald-600 text-white shadow-xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {isBengali ? 'সাধারণ' : 'Walk-in'}
              </button>
            </div>
          </div>

          <div className="pt-4">
            {customerSelectionType === 'EXISTING' && (
              <div className="space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div className="sm:col-span-3 space-y-2">
                    <label className="block text-xs font-bold text-slate-700">
                      {isBengali ? 'জুয়েলারি গ্রাহক নির্বাচন করুন *' : 'Select Jewellery Customer *'}
                    </label>
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={customerSearch}
                        onChange={(e) => setCustomerSearch(e.target.value)}
                        placeholder={isBengali ? 'নাম, মোবাইল বা ঠিকানা দিয়ে খুঁজুন...' : 'Search by name, mobile, or address...'}
                        className="w-full h-9 pl-8 pr-3 border border-slate-300 rounded-lg text-xs bg-white text-slate-800 focus:ring-2 focus:ring-amber-500"
                      />
                    </div>
                    <select
                      value={selectedCustomerId}
                      onChange={(e) => setSelectedCustomerId(e.target.value)}
                      className="w-full h-10 px-3 border border-slate-300 rounded-lg text-xs bg-white text-slate-800 font-medium focus:ring-2 focus:ring-amber-500"
                      required={customerSelectionType === 'EXISTING'}
                    >
                      <option value="">{isBengali ? '-- জুয়েলারি গ্রাহক নির্বাচন করুন --' : '-- Choose Jewellery Customer --'}</option>
                      {customersList
                        .filter((c) => {
                          if (!customerSearch.trim()) return true;
                          const q = customerSearch.trim().toLowerCase();
                          return (
                            (c.name || '').toLowerCase().includes(q) ||
                            (c.mobileNumber || '').toLowerCase().includes(q) ||
                            (c.address || '').toLowerCase().includes(q) ||
                            (c.customerId || '').toLowerCase().includes(q)
                          );
                        })
                        .map((c) => (
                          <option key={c._id} value={c._id}>
                            {c.name} {c.mobileNumber ? `(${c.mobileNumber})` : ''} {c.address ? `— ${c.address}` : ''} [বাকি: ₹{Number(c.outstandingBalance || 0).toLocaleString('en-IN')}{Number(c.advanceBalance || 0) > 0 ? ` | Adv: ₹${Number(c.advanceBalance).toLocaleString('en-IN')}` : ''}]
                          </option>
                        ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      {isBengali ? 'বিল তারিখ *' : 'Bill Date *'}
                    </label>
                    <Input
                      type="date"
                      value={billDate}
                      onChange={(e) => setBillDate(e.target.value)}
                      required
                    />
                  </div>
                </div>

                {selectedJewelleryCustomer && (
                  <div className="p-2.5 rounded-lg bg-amber-50/70 border border-amber-200 text-xs flex flex-wrap items-center justify-between gap-2 text-amber-950">
                    <div>
                      <span className="font-bold">{selectedJewelleryCustomer.name}</span>
                      {selectedJewelleryCustomer.customerId && (
                        <span className="ml-1.5 font-mono text-[10px] bg-white px-1.5 py-0.5 rounded border border-amber-200">
                          {selectedJewelleryCustomer.customerId}
                        </span>
                      )}
                      {selectedJewelleryCustomer.mobileNumber && (
                        <span className="ml-2 font-mono text-slate-700">{selectedJewelleryCustomer.mobileNumber}</span>
                      )}
                      {selectedJewelleryCustomer.address && (
                        <span className="ml-2 text-slate-600">• {selectedJewelleryCustomer.address}</span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      {availableCustomerAdvance > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold">
                          {isBengali ? 'অগ্রিম জমা:' : 'Advance Available:'} ₹{availableCustomerAdvance.toLocaleString('en-IN')}
                        </span>
                      )}
                      {selectedJewelleryCustomer.outstandingBalance > 0 && (
                        <span className="font-bold text-rose-700">
                          {isBengali ? 'পূর্বের বাকি:' : 'Previous Due:'} ₹{Number(selectedJewelleryCustomer.outstandingBalance).toLocaleString('en-IN')}
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {customerSelectionType === 'NEW' && (
              <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 bg-amber-50/40 p-3.5 rounded-xl border border-amber-200/80">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    {isBengali ? 'গ্রাহকের নাম *' : 'Customer Name *'}
                  </label>
                  <Input
                    placeholder={isBengali ? 'নাম লিখুন...' : 'Customer Name'}
                    value={newCustomerName}
                    onChange={(e) => setNewCustomerName(e.target.value)}
                    required={customerSelectionType === 'NEW'}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    {isBengali ? 'মোবাইল নম্বর *' : 'Mobile Number *'}
                  </label>
                  <Input
                    type="tel"
                    placeholder="10-digit mobile"
                    value={newCustomerMobile}
                    onChange={(e) => setNewCustomerMobile(e.target.value)}
                    required={customerSelectionType === 'NEW'}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    {isBengali ? 'ঠিকানা' : 'Address'}
                  </label>
                  <Input
                    placeholder={isBengali ? 'গ্রাহকের ঠিকানা...' : 'Address'}
                    value={newCustomerAddress}
                    onChange={(e) => setNewCustomerAddress(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    PAN / Aadhaar (ঐচ্ছিক)
                  </label>
                  <Input
                    placeholder="PAN / Aadhaar"
                    value={customerPan}
                    onChange={(e) => setCustomerPan(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    {isBengali ? 'বিল তারিখ *' : 'Bill Date *'}
                  </label>
                  <Input
                    type="date"
                    value={billDate}
                    onChange={(e) => setBillDate(e.target.value)}
                    required
                  />
                </div>
              </div>
            )}

            {customerSelectionType === 'WALKIN' && (
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    {isBengali ? 'গ্রাহকের নাম' : 'Customer Name'}
                  </label>
                  <Input
                    placeholder={isBengali ? 'সাধারণ গ্রাহক (ঐচ্ছিক)' : 'Walk-in Customer'}
                    value={newCustomerName}
                    onChange={(e) => setNewCustomerName(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    {isBengali ? 'মোবাইল নম্বর (ঐচ্ছিক)' : 'Mobile (Optional)'}
                  </label>
                  <Input
                    type="tel"
                    placeholder="Mobile number"
                    value={newCustomerMobile}
                    onChange={(e) => setNewCustomerMobile(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    {isBengali ? 'ঠিকানা (ঐচ্ছিক)' : 'Address (Optional)'}
                  </label>
                  <Input
                    placeholder={isBengali ? 'ঠিকানা লিখুন...' : 'Address'}
                    value={newCustomerAddress}
                    onChange={(e) => setNewCustomerAddress(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    {isBengali ? 'বিল তারিখ' : 'Bill Date'}
                  </label>
                  <Input
                    type="date"
                    value={billDate}
                    onChange={(e) => setBillDate(e.target.value)}
                    required
                  />
                </div>
              </div>
            )}
          </div>
        </Card>

        {/* SECTION 2: Ornaments Cart */}
        <Card>
          <div className="flex items-center justify-between pb-3 border-b border-slate-200">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center font-bold text-xs">
                ২
              </div>
              <h2 className="font-bold text-slate-900 text-sm">
                {isBengali ? 'অলঙ্কারের বিবরণ ও ওজন (Ornaments Cart)' : 'Jewellery Items & Weight Specifications'}
              </h2>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={Plus}
              onClick={handleAddItem}
              className="border-amber-600 text-amber-800 hover:bg-amber-50 font-bold text-xs"
            >
              {isBengali ? '+ আরও অলঙ্কার যোগ করুন' : '+ Add Item'}
            </Button>
          </div>

          <div className="space-y-4 pt-4">
            {calculatedItems.map((it, idx) => (
              <div
                key={it.id}
                className="p-4 rounded-xl border border-slate-300 bg-slate-50/50 hover:bg-slate-50 transition-colors space-y-3 relative"
              >
                {/* Item header strip */}
                <div className="flex justify-between items-center text-xs font-bold text-amber-900 border-b border-slate-200 pb-2">
                  <span className="flex items-center gap-1.5">
                    <span className="w-5 h-5 rounded-full bg-amber-600 text-white flex items-center justify-center text-[10px]">
                      {idx + 1}
                    </span>
                    <span>{isBengali ? `অলঙ্কার #${idx + 1}` : `Ornament #${idx + 1}`}</span>
                  </span>

                  <div className="flex items-center gap-3">
                    <span className="text-slate-700 font-mono text-sm">
                      মোট: <strong className="text-slate-900">₹{it.itemTotal.toLocaleString('en-IN')}</strong>
                    </span>
                    {items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(it.id)}
                        className="text-rose-600 hover:text-rose-800 p-1"
                        title="Remove Item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Row 1: Ornament description, Metal, Purity, HUID */}
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      {isBengali ? 'অলঙ্কার টাইপ / নাম *' : 'Ornament Description *'}
                    </label>
                    <input
                      list={`ornaments-list-${it.id}`}
                      className="w-full h-9 px-3 border border-slate-300 rounded-lg text-xs bg-white text-slate-800 font-semibold focus:ring-2 focus:ring-amber-500"
                      value={it.ornamentType}
                      onChange={(e) => handleItemChange(it.id, 'ornamentType', e.target.value)}
                      placeholder="e.g. Gold Necklace"
                      required
                    />
                    <datalist id={`ornaments-list-${it.id}`}>
                      {ORNAMENT_TYPES.map((o) => (
                        <option key={o} value={o} />
                      ))}
                    </datalist>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      {isBengali ? 'ধাতু (Metal) *' : 'Metal Type *'}
                    </label>
                    <select
                      className="w-full h-9 px-3 border border-slate-300 rounded-lg text-xs bg-white text-slate-800 font-semibold"
                      value={it.metalType}
                      onChange={(e) => handleItemChange(it.id, 'metalType', e.target.value)}
                    >
                      <option value="GOLD">Gold (সোনা)</option>
                      <option value="SILVER">Silver (রূপা)</option>
                      <option value="OTHER">Other</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      {isBengali ? 'বিশুদ্ধতা / ক্যারেট *' : 'Purity / Hallmark *'}
                    </label>
                    <select
                      className="w-full h-9 px-3 border border-slate-300 rounded-lg text-xs bg-white text-slate-800 font-semibold"
                      value={it.purity}
                      onChange={(e) => handleItemChange(it.id, 'purity', e.target.value)}
                    >
                      <option value="">{isBengali ? '-- নির্বাচন করুন --' : '-- Select Purity --'}</option>
                      <option value="24K (999)">24K (999)</option>
                      <option value="23K (958)">23K (958)</option>
                      <option value="22K (916)">22K (916)</option>
                      <option value="20K (833)">20K (833)</option>
                      <option value="18K (750)">18K (750)</option>
                      <option value="14K (585)">14K (585)</option>
                      <option value="9K (375)">9K (375)</option>
                      <option value="Silver 925">Silver 925</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Hallmark HUID কোড (ঐচ্ছিক)
                    </label>
                    <Input
                      placeholder="e.g. 6-digit HUID"
                      value={it.hallmarkHUID}
                      onChange={(e) => handleItemChange(it.id, 'hallmarkHUID', e.target.value.toUpperCase())}
                      className="uppercase font-mono"
                    />
                  </div>
                </div>

                {/* Row 2: Weights & Rates */}
                <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 pt-1">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                      {isBengali ? 'মোট ওজন (Gross g) *' : 'Gross Wt (g) *'}
                    </label>
                    <Input
                      type="number"
                      step="0.001"
                      min="0.001"
                      placeholder="0.000"
                      value={it.grossWeight}
                      onChange={(e) => handleItemChange(it.id, 'grossWeight', e.target.value)}
                      required
                      className="font-bold font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                      {isBengali ? 'পাথর/গালা বাদ (Stone g)' : 'Stone Wt (g)'}
                    </label>
                    <Input
                      type="number"
                      step="0.001"
                      min="0"
                      placeholder="0.000"
                      value={it.stoneWeight}
                      onChange={(e) => handleItemChange(it.id, 'stoneWeight', e.target.value)}
                      className="font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-amber-900 mb-0.5">
                      {isBengali ? 'প্রকৃত নেট ওজন' : 'Net Wt (g)'}
                    </label>
                    <div className="h-9 px-2.5 flex items-center bg-amber-100/70 border border-amber-300 rounded-lg font-bold font-mono text-amber-950 text-xs">
                      {it.netWeight.toFixed(3)}g
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                      {isBengali ? 'দর প্রতি গ্রাম (₹) *' : 'Rate/g (₹) *'}
                    </label>
                    <Input
                      type="number"
                      min="1"
                      placeholder="e.g. 7480"
                      value={it.metalRatePerGram}
                      onChange={(e) => handleItemChange(it.id, 'metalRatePerGram', e.target.value)}
                      required
                      className="font-bold font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                      {isBengali ? 'মজুরি প্রতি পিস (₹)' : 'Making/Pc (₹)'}
                    </label>
                    <Input
                      type="number"
                      min="0"
                      placeholder="e.g. 500"
                      value={it.makingChargeRate}
                      onChange={(e) => handleItemChange(it.id, 'makingChargeRate', e.target.value)}
                      className="font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                      {isBengali ? 'পাথর মূল্য (Stone ₹)' : 'Stone Charge (₹)'}
                    </label>
                    <Input
                      type="number"
                      min="0"
                      placeholder="0"
                      value={it.stoneCharge}
                      onChange={(e) => handleItemChange(it.id, 'stoneCharge', e.target.value)}
                      className="font-mono"
                    />
                  </div>
                </div>

                {/* Sub-breakdown line */}
                <div className="flex flex-wrap items-center justify-between text-[11px] text-slate-600 pt-1 border-t border-dashed border-slate-200">
                  <span>
                    ধাতু মূল্য: <strong className="text-slate-800">₹{it.metalAmount.toLocaleString('en-IN')}</strong> ({it.netWeight.toFixed(3)}g × ₹{it.metalRatePerGram})
                  </span>
                  <span>
                    মোট মজুরি: <strong className="text-slate-800">₹{it.makingChargeAmount.toLocaleString('en-IN')}</strong>
                  </span>
                  {it.stoneCharge > 0 && (
                    <span>পাথর: <strong className="text-slate-800">₹{Number(it.stoneCharge).toLocaleString('en-IN')}</strong></span>
                  )}
                  <span className="font-bold text-slate-900 text-xs">
                    আইটেম মোট: ₹{it.itemTotal.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* SECTION 3: Old Gold Exchange (পুরানো সোনা পরিবর্তন) */}
        <Card>
          <div className="flex items-center justify-between pb-2 border-b border-slate-200">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center font-bold text-xs">
                ৩
              </div>
              <div>
                <h2 className="font-bold text-slate-900 text-sm">
                  {isBengali ? 'পুরানো সোনা / রূপা জমা ও পরিবর্তন (Old Gold Exchange)' : 'Old Gold & Silver Exchange'}
                </h2>
                <p className="text-[11px] text-slate-500">
                  {isBengali ? 'গ্রাহকের পুরানো গহনার ধাতুমূল্য বর্তমান বিল থেকে সরাসরি বাদ দিন' : 'Deduct value of customer old gold from final bill'}
                </p>
              </div>
            </div>

            <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-amber-900">
              <input
                type="checkbox"
                checked={hasOldGold}
                onChange={(e) => setHasOldGold(e.target.checked)}
                className="w-4 h-4 text-amber-600 rounded"
              />
              <span>{isBengali ? 'পুরানো গহনা রয়েছে' : 'Exchange Old Metal'}</span>
            </label>
          </div>

          {hasOldGold && (
            <div className="pt-4 grid grid-cols-1 sm:grid-cols-5 gap-3 bg-amber-50/50 p-4 rounded-xl border border-amber-200">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  {isBengali ? 'পুরানো গহনার বিবরণ *' : 'Description *'}
                </label>
                <Input
                  value={oldGoldData.description}
                  onChange={(e) => setOldGoldData({ ...oldGoldData, description: e.target.value })}
                  placeholder="e.g. Broken 22K chain"
                  required={hasOldGold}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  {isBengali ? 'মোট ওজন (Gross g) *' : 'Gross Wt (g) *'}
                </label>
                <Input
                  type="number"
                  step="0.001"
                  min="0.01"
                  value={oldGoldData.grossWeight}
                  onChange={(e) => setOldGoldData({ ...oldGoldData, grossWeight: e.target.value })}
                  placeholder="0.000"
                  required={hasOldGold}
                  className="font-bold font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  {isBengali ? 'গালা/ধুলো বাদ (Loss g)' : 'Melting/Dust Loss (g)'}
                </label>
                <Input
                  type="number"
                  step="0.001"
                  min="0"
                  value={oldGoldData.meltingLossWeight}
                  onChange={(e) => setOldGoldData({ ...oldGoldData, meltingLossWeight: e.target.value })}
                  placeholder="0.000"
                  className="font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  {isBengali ? 'এক্সচেঞ্জ রেট (₹/g) *' : 'Exchange Rate (₹/g) *'}
                </label>
                <Input
                  type="number"
                  min="1"
                  value={oldGoldData.ratePerGram}
                  onChange={(e) => setOldGoldData({ ...oldGoldData, ratePerGram: e.target.value })}
                  placeholder="7200"
                  required={hasOldGold}
                  className="font-bold font-mono"
                />
              </div>

              <div className="sm:col-span-5 flex justify-between items-center bg-white p-2.5 rounded-lg border border-amber-300 text-xs">
                <span className="text-amber-900 font-semibold">
                  {isBengali ? 'পুরানো গহনার হিসাবকৃত এক্সচেঞ্জ মূল্য:' : 'Calculated Old Gold Credit Value:'}
                </span>
                <span className="text-sm font-black font-mono text-emerald-800">
                  -₹{oldGoldCredit.toLocaleString('en-IN')}
                </span>
              </div>
            </div>
          )}
        </Card>

        {/* SECTION 4: Bill Settlement & Payment */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Notes & Extra Info (2 cols) */}
          <Card className="lg:col-span-2">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-200">
              <div className="w-7 h-7 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center font-bold text-xs">
                ৪
              </div>
              <h2 className="font-bold text-slate-900 text-sm">
                {isBengali ? 'পেমেন্ট ও অতিরিক্ত বিবরণ' : 'Payment Details & Remarks'}
              </h2>
            </div>

            <div className="space-y-4 pt-4">
              {customerSelectionType === 'EXISTING' && availableCustomerAdvance > 0 && (
                <div className="p-3.5 rounded-xl bg-emerald-50/80 border border-emerald-200 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold text-emerald-900">
                      {isBengali
                        ? `গ্রাহকের অগ্রিম জমা উপলব্ধ: ₹${availableCustomerAdvance.toLocaleString('en-IN')}`
                        : `Available Advance Balance: ₹${availableCustomerAdvance.toLocaleString('en-IN')}`}
                    </div>
                    <button
                      type="button"
                      onClick={() => setAdvanceAdjusted(String(maxAllowedAdvance))}
                      className="px-2.5 py-1 text-[11px] font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-md"
                    >
                      {isBengali ? `সর্বোচ্চ সমন্বয় করুন (₹${maxAllowedAdvance.toLocaleString('en-IN')})` : `Apply Max (₹${maxAllowedAdvance.toLocaleString('en-IN')})`}
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                    <div>
                      <label className="block text-[11px] font-bold text-emerald-800 mb-1">
                        {isBengali ? 'বিলের সাথে অগ্রিম সমন্বয় (₹)' : 'Adjust From Advance (₹)'}
                      </label>
                      <Input
                        type="number"
                        min="0"
                        max={maxAllowedAdvance}
                        step="0.01"
                        placeholder="0.00"
                        value={advanceAdjusted}
                        onChange={(e) => setAdvanceAdjusted(e.target.value)}
                        className="font-bold font-mono border-emerald-300 bg-white"
                      />
                    </div>
                    <div className="text-[11px] text-emerald-800 space-y-0.5 pt-2 sm:pt-4">
                      <div>
                        {isBengali ? 'সমন্বয়ের পর বাকি অগ্রিম:' : 'Advance Left After Bill:'}{' '}
                        <strong className="font-mono">₹{remainingAdvanceAfterBill.toLocaleString('en-IN')}</strong>
                      </div>
                      <div>
                        {isBengali ? 'অগ্রিম বাদ দিয়ে দেয় টাকা:' : 'Net Payable After Advance:'}{' '}
                        <strong className="font-mono text-amber-900">₹{netPayableAfterAdvance.toLocaleString('en-IN')}</strong>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {isBengali ? 'নগদ / অনলাইন প্রদত্ত টাকা (₹) *' : 'Instant Paid Amount (₹) *'}
                  </label>
                  <Input
                    type="number"
                    min="0"
                    placeholder="0.00"
                    value={instantPaidAmount}
                    onChange={(e) => setInstantPaidAmount(e.target.value)}
                    className="text-base font-bold font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {isBengali ? 'পেমেন্ট মাধ্যম (Payment Method)' : 'Payment Method'}
                  </label>
                  <select
                    className="w-full h-10 px-3 border border-slate-300 rounded-lg text-xs bg-white text-slate-800 font-bold"
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                  >
                    <option value="CASH">Cash (নগদ টাকা)</option>
                    <option value="UPI">UPI / GooglePay / PhonePe</option>
                    <option value="BANK_TRANSFER">Bank Transfer / NEFT</option>
                    <option value="CARD">Debit / Credit Card</option>
                    <option value="OLD_GOLD_EXCHANGE">Old Gold Exchange Full</option>
                    <option value="MIXED">Mixed (নগদ + অনলাইন)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {isBengali ? 'UTR / অনলাইন রেফারেন্স নম্বর' : 'UTR / Transaction Ref'}
                  </label>
                  <Input
                    placeholder="e.g. UTR / UPI Ref"
                    value={transactionRef}
                    onChange={(e) => setTransactionRef(e.target.value)}
                    className="font-mono text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {isBengali ? 'বাকি পরিশোধের নির্ধারিত তারিখ' : 'Due Settlement Target Date'}
                  </label>
                  <Input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {isBengali ? 'বিল সংক্রান্ত মন্তব্য বা নোট (Remarks)' : 'Notes / Remarks'}
                </label>
                <Input
                  placeholder={isBengali ? 'যেকোনো বিশেষ নির্দেশিকা বা নোট...' : 'Any special notes for this invoice...'}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
            </div>
          </Card>

          {/* Live Bill Summary Card (1 col) */}
          <div className="bg-white rounded-2xl border-2 border-amber-600/60 p-5 shadow-md flex flex-col justify-between space-y-4">
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-amber-200">
                <span className="font-extrabold text-amber-950 text-sm">
                  {isBengali ? 'কম্পিউটারাইজড বিল হিসাব' : 'Invoice Computation'}
                </span>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-900 font-mono">
                  {calculatedItems.length} {isBengali ? 'টি গহনা' : 'Items'}
                </span>
              </div>

              {/* Summary Specs */}
              <div className="space-y-2 py-3 text-xs border-b border-slate-100">
                <div className="flex justify-between text-slate-600">
                  <span>মোট গ্রস ওজন:</span>
                  <span className="font-mono font-bold text-slate-900">{totalGrossWeight.toFixed(3)}g</span>
                </div>
                <div className="flex justify-between text-amber-900 font-semibold">
                  <span>মোট নেট সোনা:</span>
                  <span className="font-mono font-bold">{totalNetGoldWeight.toFixed(3)}g</span>
                </div>
                {totalNetSilverWeight > 0 && (
                  <div className="flex justify-between text-slate-700">
                    <span>মোট নেট রূপা:</span>
                    <span className="font-mono font-bold">{totalNetSilverWeight.toFixed(3)}g</span>
                  </div>
                )}
                <div className="flex justify-between text-slate-600">
                  <span>মোট অলঙ্কার মূল্য:</span>
                  <span className="font-mono font-semibold text-slate-900">₹{subtotalOrnamentValue.toLocaleString('en-IN')}</span>
                </div>

                {hasOldGold && (
                  <div className="flex justify-between text-amber-800 font-semibold">
                    <span>পুরানো সোনা বাদ:</span>
                    <span className="font-mono">-₹{oldGoldCredit.toLocaleString('en-IN')}</span>
                  </div>
                )}

                {/* Discount */}
                <div className="flex items-center justify-between pt-1">
                  <span className="text-slate-600">ছাড় (Discount ₹):</span>
                  <input
                    type="number"
                    min="0"
                    placeholder="0"
                    value={discountAmount}
                    onChange={(e) => setDiscountAmount(e.target.value)}
                    className="w-24 h-7 text-right px-2 border border-slate-300 rounded text-xs font-mono"
                  />
                </div>

                {/* GST Toggle */}
                <div className="flex items-center justify-between pt-1">
                  <label className="flex items-center gap-1.5 cursor-pointer text-slate-700">
                    <input
                      type="checkbox"
                      checked={applyGst}
                      onChange={(e) => setApplyGst(e.target.checked)}
                      className="w-3.5 h-3.5 text-amber-600 rounded"
                    />
                    <span>GST (3%):</span>
                  </label>
                  <span className="font-mono text-slate-800">
                    {applyGst ? `+₹${taxAmount.toLocaleString('en-IN')}` : '₹0'}
                  </span>
                </div>
              </div>

              {/* Net Total */}
              <div className="pt-3 space-y-2">
                <div className="flex justify-between items-baseline text-slate-900">
                  <span className="font-black text-sm">{isBengali ? 'মোট বিল মূল্য:' : 'Bill Total:'}</span>
                  <span className="text-xl font-black font-mono text-amber-950">
                    ₹{finalGrandTotal.toLocaleString('en-IN')}
                  </span>
                </div>

                {numAdvanceAdjusted > 0 && (
                  <div className="flex justify-between text-xs text-emerald-700 font-bold">
                    <span>{isBengali ? 'অগ্রিম সমন্বয় (Advance):' : 'Advance Adjusted:'}</span>
                    <span className="font-mono">-₹{numAdvanceAdjusted.toLocaleString('en-IN')}</span>
                  </div>
                )}

                <div className="flex justify-between text-xs text-emerald-800 font-bold">
                  <span>{isBengali ? 'নগদ/অনলাইন প্রদত্ত:' : 'Cash / Online Paid:'}</span>
                  <span className="font-mono">₹{numPaid.toLocaleString('en-IN')}</span>
                </div>

                {remainingDue > 0 ? (
                  <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs flex justify-between items-center text-rose-800 font-bold">
                    <span>বাকি দেনা (Due):</span>
                    <span className="font-mono text-sm">₹{remainingDue.toLocaleString('en-IN')}</span>
                  </div>
                ) : (
                  <div className="text-center text-[11px] font-bold text-emerald-700 py-1 bg-emerald-50 rounded-lg">
                    ✓ সম্পূর্ণ পরিশোধিত (Paid in Full)
                  </div>
                )}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="space-y-2 pt-2">
              <Button
                type="submit"
                variant="primary"
                size="lg"
                loading={submitting}
                icon={Printer}
                className="w-full bg-amber-600 hover:bg-amber-700 text-white font-extrabold shadow-md"
              >
                {editingBill
                  ? (isBengali ? 'ইনভয়েস আপডেট ও প্রিন্ট' : 'Update & Print Bill')
                  : (isBengali ? 'কম্পিউটারাইজড বিল তৈরি ও প্রিন্ট' : 'Generate & Print Bill')}
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => navigate('/jewellery/invoices')}
                className="w-full border-slate-300 text-slate-700 text-xs"
              >
                {isBengali ? 'সকল বিল ও ইনভয়েস তালিকা' : 'View Invoices List'}
              </Button>
            </div>
          </div>
        </div>
      </form>

      {/* Daily Rates Update Modal */}
      <Modal
        isOpen={isRatesModalOpen}
        onClose={() => setIsRatesModalOpen(false)}
        title={isBengali ? 'সোনার ও রূপার দৈনিক বাজার দর পরিবর্তন' : 'Update Gold & Silver Daily Rates'}
      >
        <form onSubmit={handleSaveRates} className="space-y-4">
          <p className="text-xs text-slate-500">
            {isBengali
              ? 'এখানে প্রতিদিনের প্রতি গ্রাম সোনার ও রূপার দর সেট করুন। নতুন বিলিংয়ে এই দর সরাসরি প্রযোজ্য হবে।'
              : 'Set daily benchmark rates per gram. New bills will automatically use these rates.'}
          </p>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                22K সোনা (916) দর (₹/g) *
              </label>
              <Input
                type="number"
                min="1000"
                value={newRatesData.goldRate22K}
                onChange={(e) => setNewRatesData({ ...newRatesData, goldRate22K: e.target.value })}
                required
                className="font-bold font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                24K খাঁটি সোনা দর (₹/g)
              </label>
              <Input
                type="number"
                min="1000"
                value={newRatesData.goldRate24K}
                onChange={(e) => setNewRatesData({ ...newRatesData, goldRate24K: e.target.value })}
                className="font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                18K সোনা (750) দর (₹/g)
              </label>
              <Input
                type="number"
                min="1000"
                value={newRatesData.goldRate18K}
                onChange={(e) => setNewRatesData({ ...newRatesData, goldRate18K: e.target.value })}
                className="font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                রূপা দর (Silver ₹/g) *
              </label>
              <Input
                type="number"
                min="10"
                value={newRatesData.silverRate}
                onChange={(e) => setNewRatesData({ ...newRatesData, silverRate: e.target.value })}
                required
                className="font-bold font-mono"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
            <Button type="button" variant="outline" onClick={() => setIsRatesModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" className="bg-amber-600 hover:bg-amber-700 text-white font-bold">
              Save Daily Rates
            </Button>
          </div>
        </form>
      </Modal>

      {/* Instant Print Modal */}
      {generatedBill && (
        <JewelleryBillPrintModal
          isOpen={isPrintModalOpen}
          onClose={() => setIsPrintModalOpen(false)}
          bill={generatedBill}
        />
      )}
    </div>
  );
};

export default JewelleryBillingPage;
