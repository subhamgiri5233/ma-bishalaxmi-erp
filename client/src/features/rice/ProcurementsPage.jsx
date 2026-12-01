import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Scale,
  Plus,
  Search,
  Printer,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Phone,
  MapPin,
  Calendar,
  FileText,
  CreditCard,
  Building2,
  X,
  ExternalLink,
  Wallet,
  Truck
} from 'lucide-react';
import { riceService } from '../../services/riceService';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Modal from '../../components/common/Modal';
import Badge from '../../components/common/Badge';

const ProcurementsPage = () => {
  const { t, i18n } = useTranslation();
  const isBengali = i18n.language === 'bn';

  const [procurements, setProcurements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [farmersList, setFarmersList] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [summary, setSummary] = useState({
    totalGrossValue: 0,
    totalAdvanceAdjusted: 0,
    totalInstantPaid: 0,
    totalRemainingDue: 0,
    totalNetWeightKg: 0,
    totalNetWeightQuintals: 0
  });

  // New Procurement Form Modal State
  const [isProcureModalOpen, setIsProcureModalOpen] = useState(false);
  const [farmerSelectionType, setFarmerSelectionType] = useState('EXISTING'); // 'EXISTING', 'NEW', 'WALKIN'
  const [selectedFarmerId, setSelectedFarmerId] = useState('');
  const [selectedFarmerObj, setSelectedFarmerObj] = useState(null);
  const [newFarmerName, setNewFarmerName] = useState('');
  const [newFarmerMobile, setNewFarmerMobile] = useState('');
  const [newFarmerVillage, setNewFarmerVillage] = useState('');
  const [newFarmerAddress, setNewFarmerAddress] = useState('');
  const [procurementDate, setProcurementDate] = useState(new Date().toISOString().split('T')[0]);
  const [variety, setVariety] = useState('General Paddy');
  const [qualityGrade, setQualityGrade] = useState('STANDARD');
  const [moisturePercentage, setMoisturePercentage] = useState('');
  const [inputUnit, setInputUnit] = useState('QUINTAL'); // 'QUINTAL', 'KG', 'TON'
  const [grossWeight, setGrossWeight] = useState('');
  const [deductionWeight, setDeductionWeight] = useState('');
  const [deductionReason, setDeductionReason] = useState('');
  const [ratePerUnit, setRatePerUnit] = useState('');
  const [transportCost, setTransportCost] = useState('');
  const [loadingCost, setLoadingCost] = useState('');
  const [autoAdjustAdvance, setAutoAdjustAdvance] = useState(true);
  const [customAdvanceAdjust, setCustomAdvanceAdjust] = useState('');
  const [instantPaidAmount, setInstantPaidAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [transactionRef, setTransactionRef] = useState('');
  const [storageLocation, setStorageLocation] = useState('Main Godown');
  const [bagCount, setBagCount] = useState('');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [notes, setNotes] = useState('');

  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState('');

  // Print Receipt Modal
  const [selectedProcurementForPrint, setSelectedProcurementForPrint] = useState(null);
  const [printFormat, setPrintFormat] = useState('THERMAL'); // 'THERMAL' or 'A4'

  // Pay Due Modal
  const [payDueModalOpen, setPayDueModalOpen] = useState(false);
  const [procurementForPayDue, setProcurementForPayDue] = useState(null);
  const [payDueAmount, setPayDueAmount] = useState('');
  const [payDueMethod, setPayDueMethod] = useState('CASH');
  const [payDueRef, setPayDueRef] = useState('');
  const [payDueLoading, setPayDueLoading] = useState(false);
  const [payDueError, setPayDueError] = useState('');

  const fetchProcurements = async () => {
    try {
      setLoading(true);
      const params = {};
      if (statusFilter) params.paymentStatus = statusFilter;
      if (search) params.search = search;

      const res = await riceService.getProcurements(params);
      if (res.success && res.data) {
        setProcurements(res.data.procurements || []);
        if (res.data.summary) {
          setSummary(res.data.summary);
        }
      }
    } catch (err) {
      console.error('Failed to fetch procurements:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchFarmersForDropdown = async () => {
    try {
      const res = await riceService.getFarmers({ limit: 150 });
      if (res.success && res.data) {
        setFarmersList(res.data.farmers || []);
      }
    } catch (err) {
      console.error('Failed to fetch farmers list:', err);
    }
  };

  useEffect(() => {
    fetchProcurements();
  }, [statusFilter, search]);

  useEffect(() => {
    fetchFarmersForDropdown();
  }, []);

  // When farmer is picked in modal, auto-detect advance balance
  useEffect(() => {
    if (selectedFarmerId) {
      const found = farmersList.find((f) => f._id === selectedFarmerId);
      setSelectedFarmerObj(found || null);
    } else {
      setSelectedFarmerObj(null);
    }
  }, [selectedFarmerId, farmersList]);

  // Derived calculations for New Procurement Form
  const numGross = Number(grossWeight) || 0;
  const numDeduction = Number(deductionWeight) || 0;
  const numNet = Math.max(0, Number((numGross - numDeduction).toFixed(2)));
  const numRate = Number(ratePerUnit) || 0;
  const numGrossValue = Number((numNet * numRate).toFixed(2));

  // Determine active advance balance available for adjustment
  const activeAdvanceBalance = Number(selectedFarmerObj?.currentAdvanceBalance || 0);
  const maxPossibleAdvanceAdjust = Math.min(activeAdvanceBalance, numGrossValue);

  const effectiveAdvanceAdjust = autoAdjustAdvance
    ? maxPossibleAdvanceAdjust
    : Math.min(Number(customAdvanceAdjust) || 0, maxPossibleAdvanceAdjust);

  const numInstantPaid = Number(instantPaidAmount) || 0;
  const remainingDueToFarmer = Math.max(0, Number((numGrossValue - effectiveAdvanceAdjust - numInstantPaid).toFixed(2)));

  const handleRecordProcurement = async (e) => {
    e.preventDefault();
    setFormError('');

    if (farmerSelectionType === 'EXISTING' && !selectedFarmerId) {
      setFormError(isBengali ? 'দয়া করে কৃষক নির্বাচন করুন' : 'Please select a farmer');
      return;
    }

    if (farmerSelectionType === 'NEW' && !newFarmerName.trim()) {
      setFormError(isBengali ? 'কৃষকের নাম আবশ্যক' : 'Farmer name is required');
      return;
    }

    if (numGross <= 0) {
      setFormError(isBengali ? 'মোট ধানের ওজন শূন্যের চেয়ে বেশি হতে হবে' : 'Gross weight must be greater than zero');
      return;
    }

    if (numDeduction >= numGross) {
      setFormError(isBengali ? 'বাদ দেওয়ার পরিমাণ ধানের পরিমাণের চেয়ে কম হতে হবে' : 'Deduction must be less than gross weight');
      return;
    }

    if (numRate <= 0) {
      setFormError(isBengali ? 'ধান ক্রয়ের দর বা রেট দেওয়া আবশ্যক' : 'Purchase rate is required');
      return;
    }

    if (numInstantPaid > 0 && paymentMethod !== 'CASH' && !transactionRef.trim()) {
      setFormError(isBengali ? 'অনলাইন/ব্যাংক পেমেন্টের জন্য UTR/Ref নম্বর আবশ্যক' : 'Transaction Ref/UTR is required for Online/Bank payment');
      return;
    }

    try {
      setFormLoading(true);
      const isExisting = farmerSelectionType === 'EXISTING';
      const payload = {
        farmerSelectionType,
        farmerId: isExisting ? selectedFarmerId : undefined,
        farmerName: !isExisting ? (newFarmerName.trim() || (farmerSelectionType === 'WALKIN' ? (isBengali ? 'সাধারণ কৃষক (Walk-in)' : 'Walk-in Farmer') : '')) : undefined,
        farmerMobile: !isExisting ? newFarmerMobile.trim() : undefined,
        village: !isExisting ? newFarmerVillage.trim() : undefined,
        address: !isExisting ? newFarmerAddress.trim() : undefined,
        procurementDate,
        variety: variety.trim(),
        qualityGrade,
        moisturePercentage: Number(moisturePercentage) || 0,
        inputUnit,
        grossWeight: numGross,
        deductionWeight: numDeduction,
        deductionReason: deductionReason.trim(),
        ratePerUnit: numRate,
        transportCost: Number(transportCost) || 0,
        loadingUnloadingCost: Number(loadingCost) || 0,
        autoAdjustAdvance: isExisting ? autoAdjustAdvance : false,
        requestedAdvanceAdjustment: (isExisting && !autoAdjustAdvance) ? effectiveAdvanceAdjust : undefined,
        instantPaidAmount: numInstantPaid,
        paymentMethod,
        transactionRef,
        storageLocation,
        bagCount: Number(bagCount) || 0,
        vehicleNumber,
        notes
      };

      const res = await riceService.recordProcurement(payload);
      if (res.success) {
        setIsProcureModalOpen(false);
        // Reset form
        setSelectedFarmerId('');
        setFarmerSelectionType('EXISTING');
        setNewFarmerName('');
        setNewFarmerMobile('');
        setNewFarmerVillage('');
        setNewFarmerAddress('');
        setGrossWeight('');
        setDeductionWeight('');
        setDeductionReason('');
        setRatePerUnit('');
        setInstantPaidAmount('');
        setTransactionRef('');
        setNotes('');
        await fetchProcurements();
        await fetchFarmersForDropdown();
      } else {
        setFormError(res.message || 'Failed to record procurement');
      }
    } catch (err) {
      setFormError(err.response?.data?.message || 'Server error while recording procurement');
    } finally {
      setFormLoading(false);
    }
  };

  const handlePayDueSubmit = async (e) => {
    e.preventDefault();
    setPayDueError('');

    const val = Number(payDueAmount);
    if (!val || val <= 0) {
      setPayDueError(isBengali ? 'পরিশোধের টাকার পরিমাণ আবশ্যক' : 'Payment amount is required');
      return;
    }

    if (val > procurementForPayDue.remainingPayableDue) {
      setPayDueError(isBengali ? 'টাকার পরিমাণ বকেয়া দেনার চেয়ে বেশি হতে পারে না' : 'Amount cannot exceed remaining due');
      return;
    }

    try {
      setPayDueLoading(true);
      const res = await riceService.payProcurementDue(procurementForPayDue._id, {
        amount: val,
        paymentMethod: payDueMethod,
        transactionRef: payDueRef
      });

      if (res.success) {
        setPayDueModalOpen(false);
        setProcurementForPayDue(null);
        setPayDueAmount('');
        setPayDueRef('');
        await fetchProcurements();
        await fetchFarmersForDropdown();
      } else {
        setPayDueError(res.message || 'Payment recording failed');
      }
    } catch (err) {
      setPayDueError(err.response?.data?.message || 'Server error while recording payment');
    } finally {
      setPayDueLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 shadow-2xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-emerald-700 uppercase tracking-wider bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
              {isBengali ? 'ধান ক্রয় রেজিস্টার' : 'Paddy Procurement'}
            </span>
            <span className="text-xs font-semibold text-slate-500">
              {isBengali ? 'কৃষকদের থেকে সরাসরি ধান ক্রয়' : 'Direct Village Farmgate Purchases'}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 mt-1 flex items-center gap-2">
            <Scale className="w-6 h-6 text-emerald-600" />
            {isBengali ? 'ধান ক্রয় ব্যবস্থাপনা ও রসিদ রেজিস্টার' : 'Paddy Procurement & Receipt Management'}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {isBengali
              ? 'ওজন, ছাড়, অগ্রিম সমন্বয় ও কৃষকদের বিল পরিশোধের পূর্ণাঙ্গ রেজিস্টার'
              : 'Procurement entry, tare deduction, pre-harvest advance deduction, and farmgate purchase memos'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={fetchProcurements}
            disabled={loading}
            className="border-slate-300 text-slate-700"
          >
            <RefreshCw className={`w-4 h-4 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
            {isBengali ? 'রিফ্রেশ' : 'Refresh'}
          </Button>

          <Button
            variant="primary"
            size="sm"
            onClick={() => setIsProcureModalOpen(true)}
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
          >
            <Plus className="w-4 h-4 mr-1.5" />
            {isBengali ? 'নতুন ধান ক্রয় এন্ট্রি' : 'New Procurement'}
          </Button>
        </div>
      </div>

      {/* 4 Summary Statistics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* 1. Total Paddy Procured */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs border-l-4 border-l-emerald-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              {isBengali ? 'মোট সংগৃহীত ধান' : 'Total Net Paddy'}
            </span>
            <Scale className="w-5 h-5 text-emerald-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 mt-2">
            {summary.totalNetWeightQuintals} <span className="text-sm font-semibold text-slate-500">Qtl</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {summary.totalNetWeightKg.toLocaleString('en-IN')} KG {isBengali ? 'মোট ওজন' : 'total weight'}
          </p>
        </div>

        {/* 2. Gross Purchase Value */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs border-l-4 border-l-purple-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              {isBengali ? 'মোট ক্রয়ের মূল্য' : 'Gross Purchases'}
            </span>
            <FileText className="w-5 h-5 text-purple-600" />
          </div>
          <div className="text-2xl font-black text-purple-700 mt-2">
            ₹{Number(summary.totalGrossValue || 0).toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {isBengali ? 'ধানের মোট অর্থমূল্য' : 'Total procurement valuation'}
          </p>
        </div>

        {/* 3. Advances Offset / Adjusted */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs border-l-4 border-l-amber-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              {isBengali ? 'সমন্বিত অগ্রিম অর্থ' : 'Advance Offset'}
            </span>
            <Wallet className="w-5 h-5 text-amber-500" />
          </div>
          <div className="text-2xl font-black text-amber-600 mt-2">
            ₹{Number(summary.totalAdvanceAdjusted || 0).toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {isBengali ? 'পূর্বের অগ্রিম থেকে সমন্বয়' : 'Deducted from pre-harvest advance'}
          </p>
        </div>

        {/* 4. Net Remaining Payable to Farmers */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs border-l-4 border-l-rose-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              {isBengali ? 'বাকি প্রদেয় দেনা' : 'Unpaid Dues'}
            </span>
            <CreditCard className="w-5 h-5 text-rose-500" />
          </div>
          <div className="text-2xl font-black text-rose-600 mt-2">
            ₹{Number(summary.totalRemainingDue || 0).toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {isBengali ? 'কৃষকদের মোট পরিশোধ বাকি' : 'Pending balance to farmers'}
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <Card className="p-4 bg-white border border-slate-200">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              type="text"
              placeholder={isBengali ? 'কৃষক, গ্রাম বা ভাউচার নং দিয়ে খুঁজুন...' : 'Search farmer, village or voucher #...'}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 text-xs"
            />
          </div>

          <div>
            <select
              className="w-full h-10 px-3 border border-slate-300 rounded-lg text-xs bg-white text-slate-700 font-medium focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">{isBengali ? 'সকল পেমেন্ট স্ট্যাটাস' : 'All Payment Statuses'}</option>
              <option value="PAID">{isBengali ? 'পরিশোধিত (Paid)' : 'Paid'}</option>
              <option value="PARTIALLY_PAID">{isBengali ? 'আংশিক পরিশোধ (Partially Paid)' : 'Partially Paid'}</option>
              <option value="UNPAID">{isBengali ? 'বাকি (Unpaid Due)' : 'Unpaid'}</option>
            </select>
          </div>
        </div>
      </Card>

      {/* Procurements Table */}
      <Card className="overflow-hidden border border-slate-200 bg-white">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {isBengali ? 'ধান ক্রয়ের তালিকা ও বিবরণী' : 'Paddy Procurement Records'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {procurements.length} {isBengali ? 'টি চালান পাওয়া গেছে' : 'procurements found'}
            </p>
          </div>
        </div>

        {loading ? (
          <div className="py-16 text-center text-slate-500">
            <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-2 text-emerald-600" />
            <p className="text-xs font-medium">{isBengali ? 'ধান ক্রয় তালিকা লোড হচ্ছে...' : 'Loading procurements...'}</p>
          </div>
        ) : procurements.length === 0 ? (
          <div className="py-16 text-center text-slate-500">
            <Scale className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700">
              {isBengali ? 'কোনো ধান ক্রয় রেকর্ড পাওয়া যায়নি' : 'No procurement records found'}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              {isBengali ? 'নতুন ধান ক্রয় রেকর্ড করতে উপরের বাটনে ক্লিক করুন।' : 'Click "New Procurement" above to record a purchase.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto -mx-3.5 sm:mx-0 px-3.5 sm:px-0">
            <table className="w-full text-left border-collapse text-xs min-w-[850px]">
              <thead>
                <tr className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                  <th className="py-3 px-4">{isBengali ? 'তারিখ' : 'Date'}</th>
                  <th className="py-3 px-4">{isBengali ? 'ভাউচার #' : 'Voucher #'}</th>
                  <th className="py-3 px-4">{isBengali ? 'কৃষকের নাম ও গ্রাম' : 'Farmer & Village'}</th>
                  <th className="py-3 px-4">{isBengali ? 'ধানের ধরন' : 'Variety'}</th>
                  <th className="py-3 px-4 text-right">{isBengali ? 'মোট ওজন' : 'Net Weight'}</th>
                  <th className="py-3 px-4 text-right">{isBengali ? 'দর (Rate)' : 'Rate'}</th>
                  <th className="py-3 px-4 text-right">{isBengali ? 'মোট মূল্য' : 'Gross Value'}</th>
                  <th className="py-3 px-4 text-right text-amber-700">{isBengali ? 'অগ্রিম সমন্বয়' : 'Adv Offset'}</th>
                  <th className="py-3 px-4 text-right text-rose-700">{isBengali ? 'বাকি দেনা' : 'Due Balance'}</th>
                  <th className="py-3 px-4 text-center">{isBengali ? 'স্ট্যাটাস' : 'Status'}</th>
                  <th className="py-3 px-4 text-right">{isBengali ? 'অ্যাকশন' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {procurements.map((proc) => {
                  const f = proc.farmerId || {};
                  return (
                    <tr key={proc._id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4 whitespace-nowrap text-slate-600 font-medium">
                        {new Date(proc.procurementDate).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric'
                        })}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap font-mono font-bold text-slate-900">
                        {proc.procurementNumber}
                      </td>
                      <td className="py-3.5 px-4">
                        {(f._id || proc.farmerId) ? (
                          <Link
                            to={`/rice/farmers/${f._id || proc.farmerId}`}
                            className="font-bold text-slate-900 hover:text-emerald-700 flex items-center gap-1.5"
                          >
                            <span>{proc.farmerName}</span>
                            <ExternalLink className="w-3 h-3 text-slate-400" />
                          </Link>
                        ) : (
                          <div className="font-bold text-slate-900 flex items-center gap-1.5">
                            <span>{proc.farmerName || (isBengali ? 'সাধারণ কৃষক' : 'Walk-in Farmer')}</span>
                            <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-normal">
                              Walk-in
                            </span>
                          </div>
                        )}
                        <div className="text-[11px] text-slate-500">{proc.village || f.village || '—'}</div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="font-semibold text-slate-800">{proc.variety}</span>
                        <div className="text-[10px] text-slate-500">{proc.qualityGrade}</div>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap font-bold text-slate-900">
                        {proc.netWeight} {proc.inputUnit}
                        <div className="text-[10px] text-slate-500 font-normal">
                          {proc.netWeightKg} KG
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap text-slate-700 font-medium">
                        ₹{Number(proc.ratePerUnit || 0).toLocaleString('en-IN')}/{proc.inputUnit}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap font-bold text-slate-900">
                        ₹{Number(proc.grossPurchaseValue || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap font-bold text-amber-600 font-mono">
                        {proc.advanceAdjusted > 0 ? `₹${Number(proc.advanceAdjusted).toLocaleString('en-IN')}` : '—'}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap font-bold text-rose-600 font-mono">
                        {proc.remainingPayableDue > 0 ? `₹${Number(proc.remainingPayableDue).toLocaleString('en-IN')}` : '₹0'}
                      </td>
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          proc.paymentStatus === 'PAID'
                            ? 'bg-emerald-100 text-emerald-800'
                            : proc.paymentStatus === 'PARTIALLY_PAID'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}>
                          {proc.paymentStatus}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          {proc.remainingPayableDue > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setProcurementForPayDue(proc);
                                setPayDueAmount(String(proc.remainingPayableDue));
                                setPayDueModalOpen(true);
                              }}
                              className="px-2 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-50 rounded border border-rose-200"
                              title="Pay Due"
                            >
                              {isBengali ? 'বাকি দিন' : 'Pay Due'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setSelectedProcurementForPrint(proc)}
                            className="p-1.5 text-slate-600 hover:text-emerald-700 hover:bg-slate-100 rounded-lg transition-colors"
                            title="Print Purchase Memo"
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Record New Procurement Modal */}
      <Modal
        isOpen={isProcureModalOpen}
        onClose={() => setIsProcureModalOpen(false)}
        title={isBengali ? 'চাষীর কাছ থেকে ধান ক্রয় এন্ট্রি (Paddy Procurement)' : 'Direct Farmgate Paddy Procurement'}
      >
        <form onSubmit={handleRecordProcurement} className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
          {formError && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {/* Farmer Selection Mode & Pill Switcher */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold text-slate-700">
                {isBengali ? 'কৃষক তথ্য (Farmer Selection) *' : 'Farmer Account *'}
              </label>
              <div className="flex text-xs bg-slate-100 rounded-lg p-0.5 border border-slate-200">
                <button
                  type="button"
                  onClick={() => setFarmerSelectionType('EXISTING')}
                  className={`px-3 py-1 rounded-md font-medium transition-colors ${
                    farmerSelectionType === 'EXISTING' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {isBengali ? 'তালিকা থেকে' : 'Existing'}
                </button>
                <button
                  type="button"
                  onClick={() => setFarmerSelectionType('NEW')}
                  className={`px-3 py-1 rounded-md font-medium transition-colors ${
                    farmerSelectionType === 'NEW' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {isBengali ? '+ নতুন কৃষক' : '+ New'}
                </button>
                <button
                  type="button"
                  onClick={() => setFarmerSelectionType('WALKIN')}
                  className={`px-3 py-1 rounded-md font-medium transition-colors ${
                    farmerSelectionType === 'WALKIN' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {isBengali ? 'সাধারণ কৃষক' : 'Walk-in'}
                </button>
              </div>
            </div>

            {farmerSelectionType === 'EXISTING' && (
              <div>
                <select
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg text-xs bg-white text-slate-800 font-medium focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                  value={selectedFarmerId}
                  onChange={(e) => setSelectedFarmerId(e.target.value)}
                  required={farmerSelectionType === 'EXISTING'}
                >
                  <option value="">{isBengali ? '-- কৃষক নির্বাচন করুন --' : '-- Choose Farmer --'}</option>
                  {farmersList.map((f) => (
                    <option key={f._id} value={f._id}>
                      {f.name} ({f.village}) — Adv Bal: ₹{Number(f.currentAdvanceBalance || 0).toLocaleString('en-IN')}
                    </option>
                  ))}
                </select>

                {selectedFarmerObj && selectedFarmerObj.currentAdvanceBalance > 0 && (
                  <div className="mt-2 p-2.5 bg-amber-50 rounded-lg border border-amber-200 text-xs text-amber-900 flex justify-between items-center">
                    <span>{isBengali ? 'এই কৃষকের সক্রিয় অগ্রিম পাওনা রয়েছে:' : 'Farmer has active pre-harvest advance balance:'}</span>
                    <span className="font-bold text-amber-800 font-mono text-sm">
                      ₹{Number(selectedFarmerObj.currentAdvanceBalance).toLocaleString('en-IN')}
                    </span>
                  </div>
                )}
              </div>
            )}

            {farmerSelectionType === 'NEW' && (
              <div className="p-3 bg-emerald-50/50 rounded-lg border border-emerald-200/80 space-y-2.5">
                <div className="text-[11px] font-semibold text-emerald-800 mb-1">
                  {isBengali ? 'নতুন কৃষকের তথ্য (অটোমেটিক রেজিস্ট্রেশন ও খাতা তৈরি হবে):' : 'New Farmer Details (Automatically registered with khata):'}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-0.5">{isBengali ? 'কৃষকের নাম *' : 'Farmer Name *'}</label>
                    <input
                      type="text"
                      className="w-full h-9 px-2.5 border border-slate-300 rounded-md text-xs bg-white text-slate-800 font-medium focus:ring-2 focus:ring-emerald-500"
                      placeholder={isBengali ? 'নাম লিখুন...' : 'Farmer Name'}
                      value={newFarmerName}
                      onChange={(e) => setNewFarmerName(e.target.value)}
                      required={farmerSelectionType === 'NEW'}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-0.5">{isBengali ? 'গ্রাম *' : 'Village *'}</label>
                    <input
                      type="text"
                      className="w-full h-9 px-2.5 border border-slate-300 rounded-md text-xs bg-white text-slate-800 font-medium focus:ring-2 focus:ring-emerald-500"
                      placeholder={isBengali ? 'গ্রামের নাম...' : 'Village name'}
                      value={newFarmerVillage}
                      onChange={(e) => setNewFarmerVillage(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-0.5">{isBengali ? 'মোবাইল নম্বর' : 'Mobile Number'}</label>
                    <input
                      type="tel"
                      className="w-full h-9 px-2.5 border border-slate-300 rounded-md text-xs bg-white text-slate-800 font-medium focus:ring-2 focus:ring-emerald-500"
                      placeholder="10 digit mobile"
                      value={newFarmerMobile}
                      onChange={(e) => setNewFarmerMobile(e.target.value)}
                    />
                  </div>
                </div>
              </div>
            )}

            {farmerSelectionType === 'WALKIN' && (
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-2.5">
                <div className="text-[11px] font-semibold text-slate-700 mb-1">
                  {isBengali ? 'সাধারণ বা তাৎক্ষণিক বিক্রেতা (কোন পূর্ব রেজিস্ট্রি বা অগ্রিম ছাড়া সরাসরি ক্রয়):' : 'Spot / Walk-in Farmer (Immediate direct purchase without pre-registration):'}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-0.5">{isBengali ? 'নাম (ঐচ্ছিক)' : 'Farmer Name (Optional)'}</label>
                    <input
                      type="text"
                      className="w-full h-9 px-2.5 border border-slate-300 rounded-md text-xs bg-white text-slate-800 font-medium"
                      placeholder={isBengali ? 'সাধারণ কৃষক' : 'Walk-in Farmer'}
                      value={newFarmerName}
                      onChange={(e) => setNewFarmerName(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-0.5">{isBengali ? 'গ্রাম (ঐচ্ছিক)' : 'Village (Optional)'}</label>
                    <input
                      type="text"
                      className="w-full h-9 px-2.5 border border-slate-300 rounded-md text-xs bg-white text-slate-800 font-medium"
                      placeholder={isBengali ? 'গ্রামের নাম...' : 'Village'}
                      value={newFarmerVillage}
                      onChange={(e) => setNewFarmerVillage(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-0.5">{isBengali ? 'মোবাইল (ঐচ্ছিক)' : 'Mobile (Optional)'}</label>
                    <input
                      type="tel"
                      className="w-full h-9 px-2.5 border border-slate-300 rounded-md text-xs bg-white text-slate-800 font-medium"
                      placeholder="Mobile number"
                      value={newFarmerMobile}
                      onChange={(e) => setNewFarmerMobile(e.target.value)}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {isBengali ? 'ক্রয়ের তারিখ *' : 'Procurement Date *'}
              </label>
              <Input
                type="date"
                required
                value={procurementDate}
                onChange={(e) => setProcurementDate(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {isBengali ? 'ধানের ধরন / ভ্যারাইটি' : 'Variety / Name'}
              </label>
              <Input
                type="text"
                placeholder="e.g. Swarna, Minikit, Hybrid"
                value={variety}
                onChange={(e) => setVariety(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {isBengali ? 'মানের গ্রেড' : 'Quality Grade'}
              </label>
              <select
                className="w-full h-10 px-3 border border-slate-300 rounded-lg text-xs bg-white text-slate-800 font-medium focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                value={qualityGrade}
                onChange={(e) => setQualityGrade(e.target.value)}
              >
                <option value="STANDARD">Standard</option>
                <option value="GRADE_A">Grade A (Fine)</option>
                <option value="SUPER">Super / Export</option>
                <option value="FAIR">Fair (Common)</option>
              </select>
            </div>
          </div>

          {/* Weight & Units Section */}
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
            <div className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
              <Scale className="w-4 h-4 text-emerald-600" />
              {isBengali ? 'ধানের ওজন ও ছাড় গণনা (Gross - Deduction = Net)' : 'Weight & Deduction Calculator'}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  {isBengali ? 'ওজন ইউনিট *' : 'Unit *'}
                </label>
                <select
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg text-xs bg-white text-slate-800 font-bold"
                  value={inputUnit}
                  onChange={(e) => setInputUnit(e.target.value)}
                >
                  <option value="QUINTAL">Quintal (কুইন্টাল = 100 KG)</option>
                  <option value="KG">Kilogram (কেজি)</option>
                  <option value="TON">Metric Ton (টন = 1000 KG)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  {isBengali ? 'মোট গ্রস ওজন *' : 'Gross Weight *'}
                </label>
                <Input
                  type="number"
                  min="0.01"
                  step="any"
                  required
                  placeholder="e.g. 50"
                  value={grossWeight}
                  onChange={(e) => setGrossWeight(e.target.value)}
                  className="font-bold"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  {isBengali ? 'বাদ / ছাড় (Deduction)' : 'Deduction'}
                </label>
                <Input
                  type="number"
                  min="0"
                  step="any"
                  placeholder="e.g. 1.5"
                  value={deductionWeight}
                  onChange={(e) => setDeductionWeight(e.target.value)}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-emerald-800 mb-1">
                  {isBengali ? 'প্রকৃত নেট ওজন' : 'Net Weight'}
                </label>
                <div className="h-10 px-3 flex items-center bg-emerald-100/70 border border-emerald-300 rounded-lg font-bold font-mono text-emerald-900 text-sm">
                  {numNet} {inputUnit}
                </div>
              </div>
            </div>

            <div>
              <Input
                type="text"
                placeholder={isBengali ? 'ছাড় বা কাটার কারণ (যেমন: আর্দ্রতা, ধুলো, ছেঁড়া বস্তা)' : 'Deduction reason (e.g. Moisture / tare / dust)'}
                value={deductionReason}
                onChange={(e) => setDeductionReason(e.target.value)}
                className="text-xs"
              />
            </div>
          </div>

          {/* Rate & Purchase Value Calculation */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {isBengali ? `ক্রয় দর (₹ প্রতি ${inputUnit}) *` : `Purchase Rate (₹ per ${inputUnit}) *`}
              </label>
              <Input
                type="number"
                min="0.01"
                step="any"
                required
                placeholder="e.g. 2300"
                value={ratePerUnit}
                onChange={(e) => setRatePerUnit(e.target.value)}
                className="text-base font-bold text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-purple-900 mb-1">
                {isBengali ? 'মোট ধানের মূল্য (Gross Value)' : 'Total Gross Value'}
              </label>
              <div className="h-10 px-3 flex items-center bg-purple-50 border border-purple-300 rounded-lg font-black font-mono text-purple-950 text-base">
                ₹{numGrossValue.toLocaleString('en-IN')}
              </div>
            </div>
          </div>

          {/* Advance Adjustment Section */}
          {activeAdvanceBalance > 0 && (
            <div className="p-3.5 bg-amber-50 rounded-xl border border-amber-300 space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-amber-900 flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoAdjustAdvance}
                    onChange={(e) => setAutoAdjustAdvance(e.target.checked)}
                    className="w-4 h-4 text-emerald-600 rounded"
                  />
                  <span>{isBengali ? 'স্বয়ংক্রিয়ভাবে কৃষকের অগ্রিম থেকে সমন্বয় করুন' : 'Auto-adjust against active farmer advance'}</span>
                </label>
                <span className="font-bold text-amber-800 font-mono text-xs">
                  -₹{effectiveAdvanceAdjust.toLocaleString('en-IN')}
                </span>
              </div>
              <p className="text-[11px] text-amber-700">
                {isBengali
                  ? `ধানের মোট বিল থেকে ₹${effectiveAdvanceAdjust.toLocaleString('en-IN')} অগ্রিম সমন্বয় করা হবে। কোনো অতিরিক্ত খরচ তৈরি হবে না।`
                  : `₹${effectiveAdvanceAdjust.toLocaleString('en-IN')} will be deducted from purchase value without creating a duplicate cash expense.`}
              </p>
            </div>
          )}

          {/* Spot Payment Section */}
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
            <div className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
              <Wallet className="w-4 h-4 text-blue-600" />
              {isBengali ? 'তাত্ক্ষণিক পেমেন্ট প্রদান (Spot Payment)' : 'Spot Cash/Bank Payment'}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  {isBengali ? 'নগদ/ব্যাংক প্রদত্ত টাকা (₹)' : 'Instant Paid (₹)'}
                </label>
                <Input
                  type="number"
                  min="0"
                  step="any"
                  placeholder="0"
                  value={instantPaidAmount}
                  onChange={(e) => setInstantPaidAmount(e.target.value)}
                  className="font-bold"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  {isBengali ? 'পেমেন্ট মাধ্যম' : 'Payment Method'}
                </label>
                <select
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg text-xs bg-white text-slate-800 font-medium"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                >
                  <option value="CASH">{isBengali ? 'নগদ ক্যাশ (Cash)' : 'Cash'}</option>
                  <option value="ONLINE">{isBengali ? 'অনলাইন / UPI' : 'Online / UPI'}</option>
                  <option value="BANK_TRANSFER">{isBengali ? 'ব্যাংক ট্রান্সফার' : 'Bank Transfer'}</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  {isBengali ? 'UTR / রেফারেন্স নং' : 'Ref / UTR No.'}
                </label>
                <Input
                  type="text"
                  placeholder="UTR ref"
                  value={transactionRef}
                  onChange={(e) => setTransactionRef(e.target.value)}
                />
              </div>
            </div>

            <div className="flex justify-between items-center pt-2 border-t border-slate-200 text-xs">
              <span className="font-bold text-rose-800">
                {isBengali ? 'কৃষককে বাকি প্রদেয় বকেয়া (Due):' : 'Remaining Unpaid Balance to Farmer:'}
              </span>
              <span className="font-black text-rose-700 font-mono text-base">
                ₹{remainingDueToFarmer.toLocaleString('en-IN')}
              </span>
            </div>
          </div>

          {/* Ancillary Storage & Notes */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {isBengali ? 'গুদাম / স্থান' : 'Storage Location'}
              </label>
              <Input
                type="text"
                placeholder="Main Godown"
                value={storageLocation}
                onChange={(e) => setStorageLocation(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {isBengali ? 'বস্তার সংখ্যা' : 'Bag Count'}
              </label>
              <Input
                type="number"
                placeholder="e.g. 80"
                value={bagCount}
                onChange={(e) => setBagCount(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {isBengali ? 'গাড়ি নম্বর' : 'Vehicle Number'}
              </label>
              <Input
                type="text"
                placeholder="e.g. WB-96-1234"
                value={vehicleNumber}
                onChange={(e) => setVehicleNumber(e.target.value)}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsProcureModalOpen(false)}
              disabled={formLoading}
            >
              {isBengali ? 'বাতিল' : 'Cancel'}
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={formLoading}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
            >
              {formLoading
                ? (isBengali ? 'সংরক্ষণ হচ্ছে...' : 'Saving...')
                : (isBengali ? 'ধান ক্রয় নিশ্চিত করুন' : 'Confirm Purchase')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Pay Remaining Due Modal */}
      {procurementForPayDue && (
        <Modal
          isOpen={payDueModalOpen}
          onClose={() => setPayDueModalOpen(false)}
          title={isBengali ? `চালান ${procurementForPayDue.procurementNumber}-এর বাকি বিল পরিশোধ` : `Settle Due for ${procurementForPayDue.procurementNumber}`}
        >
          <form onSubmit={handlePayDueSubmit} className="space-y-4">
            {payDueError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{payDueError}</span>
              </div>
            )}

            <div className="p-3 bg-rose-50 rounded-xl border border-rose-200 text-xs text-rose-900 flex justify-between items-center">
              <span>{isBengali ? 'বর্তমান বাকি বকেয়া দেনা:' : 'Current Outstanding Due:'}</span>
              <span className="font-black text-rose-800 font-mono text-base">
                ₹{Number(procurementForPayDue.remainingPayableDue).toLocaleString('en-IN')}
              </span>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {isBengali ? 'পরিশোধের পরিমাণ (₹) *' : 'Payment Amount (₹) *'}
              </label>
              <Input
                type="number"
                min="1"
                max={procurementForPayDue.remainingPayableDue}
                step="any"
                required
                value={payDueAmount}
                onChange={(e) => setPayDueAmount(e.target.value)}
                className="text-base font-bold text-slate-900"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {isBengali ? 'পেমেন্ট মাধ্যম' : 'Payment Method'}
                </label>
                <select
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg text-xs bg-white text-slate-800 font-medium"
                  value={payDueMethod}
                  onChange={(e) => setPayDueMethod(e.target.value)}
                >
                  <option value="CASH">{isBengali ? 'নগদ ক্যাশ (Cash)' : 'Cash'}</option>
                  <option value="ONLINE">{isBengali ? 'অনলাইন / UPI' : 'Online / UPI'}</option>
                  <option value="BANK_TRANSFER">{isBengali ? 'ব্যাংক ট্রান্সফার' : 'Bank Transfer'}</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {isBengali ? 'রেফারেন্স / UTR নং' : 'Ref / UTR No.'}
                </label>
                <Input
                  type="text"
                  placeholder="e.g. UTR12345"
                  value={payDueRef}
                  onChange={(e) => setPayDueRef(e.target.value)}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                onClick={() => setPayDueModalOpen(false)}
                disabled={payDueLoading}
              >
                {isBengali ? 'বাতিল' : 'Cancel'}
              </Button>
              <Button
                type="submit"
                variant="primary"
                disabled={payDueLoading}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
              >
                {payDueLoading ? (isBengali ? 'প্রসেসিং...' : 'Processing...') : (isBengali ? 'পেমেন্ট নিশ্চিত করুন' : 'Confirm Payment')}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Printable Purchase Receipt (Thermal & A4) */}
      {selectedProcurementForPrint && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 print:p-0 print:bg-white print:static">
          <div className="relative w-full max-w-3xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden print:shadow-none print:border-none print:max-w-none print:w-full">
            <div className="flex flex-wrap items-center justify-between px-6 py-4 bg-slate-50 border-b border-slate-200 print:hidden gap-3">
              <div className="flex items-center gap-2">
                <Printer className="w-5 h-5 text-emerald-600" />
                <h2 className="font-bold text-slate-800 text-sm sm:text-base">
                  {isBengali ? 'ধান ক্রয় চালান রসিদ' : 'Paddy Purchase Invoice Receipt'}
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <div className="flex bg-slate-200/80 p-0.5 rounded-lg text-xs font-medium">
                  <button
                    type="button"
                    onClick={() => setPrintFormat('THERMAL')}
                    className={`px-3 py-1.5 rounded-md transition-all flex items-center gap-1 ${
                      printFormat === 'THERMAL'
                        ? 'bg-white text-slate-900 shadow-2xs font-bold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Building2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{isBengali ? 'POS মেমো (80mm)' : 'POS Thermal (80mm)'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrintFormat('A4')}
                    className={`px-3 py-1.5 rounded-md transition-all flex items-center gap-1 ${
                      printFormat === 'A4'
                        ? 'bg-white text-slate-900 shadow-2xs font-bold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5 text-blue-600" />
                    <span>{isBengali ? 'A4 ইনভয়েস' : 'A4 Invoice'}</span>
                  </button>
                </div>

                <Button
                  variant="primary"
                  icon={Printer}
                  onClick={() => window.print()}
                  size="sm"
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                >
                  {isBengali ? 'প্রিন্ট করুন' : 'Print Now'}
                </Button>
                <button
                  type="button"
                  onClick={() => setSelectedProcurementForPrint(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="p-4 sm:p-6 max-h-[85vh] overflow-y-auto print:max-h-none print:overflow-visible print:p-0 text-slate-800 text-xs">
              {printFormat === 'THERMAL' ? (
                /* Thermal 80mm */
                <div className="flex justify-center print:block">
                  <div
                    className="w-full max-w-[340px] bg-white border border-slate-300 shadow-md p-4 text-slate-900 font-mono text-[12px] leading-tight print:shadow-none print:border-none print:p-2 print:max-w-none print:w-[78mm] print:m-0"
                    style={{ fontFamily: "'Courier New', Courier, monospace" }}
                  >
                    <div className="pb-2">
                      <div className="flex justify-between items-start text-[10px] leading-tight pb-1 border-b border-dashed border-slate-400 mb-1.5">
                        <span className="px-1.5 py-0.5 rounded bg-slate-900 text-white font-bold text-[9px] uppercase tracking-wider">
                          ধান ক্রয় চালান
                        </span>
                        <div className="text-right text-[10px] font-bold text-slate-800">
                          <div>M - 8348451793</div>
                          <div>9735647486 (পঙ্কজ)</div>
                          <div>8927797623</div>
                        </div>
                      </div>

                      <div className="text-center">
                        <div className="font-black text-base tracking-tight text-slate-900 leading-tight">
                          মা বিশালাক্ষী এন্টারপ্রাইজ
                        </div>
                        <div className="text-[10px] font-extrabold text-slate-800 uppercase tracking-wide">
                          MA BISHALAXMI ENTERPRISE
                        </div>
                        <div className="text-[10px] font-bold text-slate-800 mt-0.5">
                          বিল্ডিং মেটেরিয়ালস, ধান ও জেনারেল সাপ্লায়ার্স
                        </div>
                        <div className="text-[10px] font-bold text-slate-900 mt-1 border-y border-dotted border-slate-400 py-0.5">
                          প্রোঃ- বিপ্লব মাইতি, / পরিঃ- পঙ্কজ মাইতি
                        </div>
                        <div className="text-[9px] text-slate-700 mt-1">
                          স্থান ঃ- রাক্ষসখালী হাইস্কুল বাজার, দঃ ২৪ পরগণা - ৭৪৩৩৭১
                        </div>
                      </div>

                      <div className="border-b-2 border-dashed border-slate-800 my-1.5"></div>
                      <div className="text-center text-[11px] font-bold uppercase tracking-wider">
                        *** PADDY PURCHASE MEMO ***
                      </div>
                      <div className="border-b border-dashed border-slate-600 my-1.5"></div>
                    </div>

                    <div className="space-y-1 text-[11px]">
                      <div className="flex justify-between">
                        <span>VOUCHER:</span>
                        <span className="font-bold">{selectedProcurementForPrint.procurementNumber}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>DATE:</span>
                        <span>{new Date(selectedProcurementForPrint.procurementDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>FARMER:</span>
                        <span className="font-bold truncate max-w-[170px]">{selectedProcurementForPrint.farmerName}</span>
                      </div>
                      {selectedProcurementForPrint.village && (
                        <div className="flex justify-between">
                          <span>VILLAGE:</span>
                          <span>{selectedProcurementForPrint.village}</span>
                        </div>
                      )}
                    </div>

                    <div className="border-b border-dashed border-slate-400 my-2"></div>

                    {/* Weight Breakdown */}
                    <div className="space-y-1 text-[11px]">
                      <div className="flex justify-between">
                        <span>VARIETY:</span>
                        <span className="font-bold">{selectedProcurementForPrint.variety}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>GROSS WEIGHT:</span>
                        <span>{selectedProcurementForPrint.grossWeight} {selectedProcurementForPrint.inputUnit}</span>
                      </div>
                      {selectedProcurementForPrint.deductionWeight > 0 && (
                        <div className="flex justify-between text-rose-700">
                          <span>DEDUCTION (ছাড়):</span>
                          <span>-{selectedProcurementForPrint.deductionWeight} {selectedProcurementForPrint.inputUnit}</span>
                        </div>
                      )}
                      <div className="flex justify-between font-bold text-slate-900 border-t border-dotted border-slate-400 pt-0.5">
                        <span>NET WEIGHT:</span>
                        <span>{selectedProcurementForPrint.netWeight} {selectedProcurementForPrint.inputUnit} ({selectedProcurementForPrint.netWeightKg} KG)</span>
                      </div>
                      <div className="flex justify-between">
                        <span>RATE:</span>
                        <span>₹{Number(selectedProcurementForPrint.ratePerUnit || 0).toLocaleString('en-IN')} / {selectedProcurementForPrint.inputUnit}</span>
                      </div>
                    </div>

                    <div className="border-b border-dashed border-slate-400 my-2"></div>

                    {/* Financial Breakdown */}
                    <div className="bg-slate-50 p-2 border border-dashed border-slate-400 rounded space-y-1 text-[11px]">
                      <div className="flex justify-between font-bold">
                        <span>GROSS PURCHASE VALUE:</span>
                        <span>₹{Number(selectedProcurementForPrint.grossPurchaseValue || 0).toLocaleString('en-IN')}</span>
                      </div>
                      {selectedProcurementForPrint.advanceAdjusted > 0 && (
                        <div className="flex justify-between font-bold text-amber-700">
                          <span>ADVANCE ADJUSTED:</span>
                          <span>-₹{Number(selectedProcurementForPrint.advanceAdjusted).toLocaleString('en-IN')}</span>
                        </div>
                      )}
                      {selectedProcurementForPrint.instantPaidAmount > 0 && (
                        <div className="flex justify-between text-blue-700">
                          <span>PAID NOW ({selectedProcurementForPrint.paymentMethod}):</span>
                          <span>-₹{Number(selectedProcurementForPrint.instantPaidAmount).toLocaleString('en-IN')}</span>
                        </div>
                      )}
                      <div className="flex justify-between font-bold text-rose-700 border-t border-slate-400 pt-1">
                        <span>REMAINING PAYABLE DUE:</span>
                        <span>₹{Number(selectedProcurementForPrint.remainingPayableDue || 0).toLocaleString('en-IN')}</span>
                      </div>
                    </div>

                    <div className="pt-8 pb-2 mt-4 border-t border-dashed border-slate-400 flex justify-between text-[10px]">
                      <div className="text-center">
                        <div className="border-t border-slate-700 pt-0.5 px-2">কৃষকের স্বাক্ষর</div>
                        <div className="text-[8px] text-slate-600">Farmer Signature</div>
                      </div>
                      <div className="text-center">
                        <div className="border-t border-slate-700 pt-0.5 px-2">কর্তৃপক্ষের স্বাক্ষর</div>
                        <div className="text-[8px] text-slate-600">Authorized Signatory</div>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                /* A4 Format */
                <div className="p-6 bg-white font-sans text-slate-900 max-w-3xl mx-auto border border-slate-300 rounded-xl">
                  <div className="border-b-2 border-slate-900 pb-3 mb-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <span className="bg-emerald-900 text-white text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider">
                          ধান ক্রয় চালান মেমো (Paddy Procurement Invoice)
                        </span>
                        <h1 className="text-2xl font-black text-slate-900 mt-1">মা বিশালাক্ষী এন্টারপ্রাইজ</h1>
                        <h2 className="text-xs font-bold text-slate-700">MA BISHALAXMI ENTERPRISE</h2>
                        <p className="text-[11px] font-medium text-slate-700">বিল্ডিং মেটেরিয়ালস, ধান ও জেনারেল সাপ্লায়ার্স</p>
                        <p className="text-[11px] text-slate-600">স্থান ঃ- রাক্ষসখালী হাইস্কুল বাজার, পাথরপ্রতিমা, দঃ ২৪ পরগণা - ৭৪৩৩৭১</p>
                      </div>
                      <div className="text-right text-xs text-slate-700">
                        <div className="font-bold text-slate-900">চালান নং: {selectedProcurementForPrint.procurementNumber}</div>
                        <div>তারিখ: {new Date(selectedProcurementForPrint.procurementDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</div>
                        <div className="text-[11px] text-slate-500 mt-1">ফোন: 8348451793 / 9735647486</div>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 p-3 bg-slate-50 rounded-lg border border-slate-200 mb-4 text-xs">
                    <div>
                      <div className="text-slate-500 font-bold uppercase text-[10px]">কৃষকের বিবরণ</div>
                      <div className="font-bold text-sm text-slate-900 mt-0.5">{selectedProcurementForPrint.farmerName}</div>
                      <div className="text-slate-600">গ্রাম: <span className="font-semibold text-slate-800">{selectedProcurementForPrint.village || '—'}</span></div>
                    </div>
                    <div>
                      <div className="text-slate-500 font-bold uppercase text-[10px]">চালান ও গুদাম তথ্য</div>
                      <div className="text-slate-600">ভ্যারাইটি: <span className="font-semibold text-slate-800">{selectedProcurementForPrint.variety} ({selectedProcurementForPrint.qualityGrade})</span></div>
                      <div className="text-slate-600">গুদাম: <span className="font-semibold text-slate-800">{selectedProcurementForPrint.storageLocation || 'Main Godown'}</span></div>
                    </div>
                  </div>

                  <table className="w-full text-left border-collapse border border-slate-300 text-xs mb-4">
                    <thead>
                      <tr className="bg-slate-100 text-slate-800 font-bold border-b border-slate-300">
                        <th className="py-2 px-3 border-r border-slate-300">বিবরণ</th>
                        <th className="py-2 px-3 border-r border-slate-300 text-right">গ্রস ওজন</th>
                        <th className="py-2 px-3 border-r border-slate-300 text-right">ছাড় (Deduction)</th>
                        <th className="py-2 px-3 border-r border-slate-300 text-right">নেট প্রকৃত ওজন</th>
                        <th className="py-2 px-3 border-r border-slate-300 text-right">দর (Rate)</th>
                        <th className="py-2 px-3 text-right">মোট ক্রয় মূল্য</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="border-b border-slate-200">
                        <td className="py-2 px-3 border-r border-slate-200 font-semibold">
                          ধান সরবরাহ ({selectedProcurementForPrint.variety})
                        </td>
                        <td className="py-2 px-3 border-r border-slate-200 text-right">
                          {selectedProcurementForPrint.grossWeight} {selectedProcurementForPrint.inputUnit}
                        </td>
                        <td className="py-2 px-3 border-r border-slate-200 text-right text-rose-700">
                          {selectedProcurementForPrint.deductionWeight || 0} {selectedProcurementForPrint.inputUnit}
                        </td>
                        <td className="py-2 px-3 border-r border-slate-200 text-right font-bold text-slate-900">
                          {selectedProcurementForPrint.netWeight} {selectedProcurementForPrint.inputUnit} ({selectedProcurementForPrint.netWeightKg} KG)
                        </td>
                        <td className="py-2 px-3 border-r border-slate-200 text-right font-mono">
                          ₹{Number(selectedProcurementForPrint.ratePerUnit || 0).toLocaleString('en-IN')}/{selectedProcurementForPrint.inputUnit}
                        </td>
                        <td className="py-2 px-3 text-right font-bold font-mono text-slate-900">
                          ₹{Number(selectedProcurementForPrint.grossPurchaseValue || 0).toLocaleString('en-IN')}
                        </td>
                      </tr>
                    </tbody>
                  </table>

                  <div className="flex justify-end mb-6">
                    <div className="w-80 bg-slate-50 p-3 rounded border border-slate-300 space-y-1.5 text-xs">
                      <div className="flex justify-between text-slate-800 font-bold">
                        <span>মোট ধানের মূল্য:</span>
                        <span>₹{Number(selectedProcurementForPrint.grossPurchaseValue || 0).toLocaleString('en-IN')}</span>
                      </div>
                      {selectedProcurementForPrint.advanceAdjusted > 0 && (
                        <div className="flex justify-between font-bold text-amber-700">
                          <span>সমন্বিত অগ্রিম (Advance Offset):</span>
                          <span>-₹{Number(selectedProcurementForPrint.advanceAdjusted).toLocaleString('en-IN')}</span>
                        </div>
                      )}
                      {selectedProcurementForPrint.instantPaidAmount > 0 && (
                        <div className="flex justify-between font-semibold text-blue-700">
                          <span>নগদ/অনলাইন পরিশোধ:</span>
                          <span>-₹{Number(selectedProcurementForPrint.instantPaidAmount).toLocaleString('en-IN')}</span>
                        </div>
                      )}
                      <div className="flex justify-between font-black text-rose-700 pt-1 border-t border-slate-300 text-sm">
                        <span>বাকি প্রদেয় দেনা (Due):</span>
                        <span>₹{Number(selectedProcurementForPrint.remainingPayableDue || 0).toLocaleString('en-IN')}</span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-16 flex justify-between text-xs">
                    <div className="text-center w-44 border-t border-slate-800 pt-1">
                      <div className="font-bold">কৃষকের স্বাক্ষর</div>
                      <div className="text-[10px] text-slate-500">Farmer Signature</div>
                    </div>
                    <div className="text-center w-44 border-t border-slate-800 pt-1">
                      <div className="font-bold">মা বিশালাক্ষী এন্টারপ্রাইজ</div>
                      <div className="text-[10px] text-slate-500">Authorized Signatory</div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProcurementsPage;
