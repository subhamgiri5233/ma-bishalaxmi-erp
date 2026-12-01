import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Wallet,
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
  ExternalLink
} from 'lucide-react';
import { riceService } from '../../services/riceService';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Modal from '../../components/common/Modal';
import Badge from '../../components/common/Badge';

const FarmerAdvancesPage = () => {
  const { t, i18n } = useTranslation();
  const isBengali = i18n.language === 'bn';

  const [advances, setAdvances] = useState([]);
  const [loading, setLoading] = useState(true);
  const [farmersList, setFarmersList] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [methodFilter, setMethodFilter] = useState('');
  const [search, setSearch] = useState('');
  const [summary, setSummary] = useState({
    totalDisbursed: 0,
    totalAdjusted: 0,
    totalUnadjusted: 0
  });

  // Disburse Advance Modal
  const [disburseModalOpen, setDisburseModalOpen] = useState(false);
  const [farmerSelectionType, setFarmerSelectionType] = useState('EXISTING'); // 'EXISTING', 'NEW', 'WALKIN'
  const [selectedFarmerId, setSelectedFarmerId] = useState('');
  const [newFarmerName, setNewFarmerName] = useState('');
  const [newFarmerMobile, setNewFarmerMobile] = useState('');
  const [newFarmerVillage, setNewFarmerVillage] = useState('');
  const [newFarmerAddress, setNewFarmerAddress] = useState('');
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [transactionRef, setTransactionRef] = useState('');
  const [advanceDate, setAdvanceDate] = useState(new Date().toISOString().split('T')[0]);
  const [notes, setNotes] = useState('');
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState('');

  // Print Voucher Modal
  const [selectedAdvanceForPrint, setSelectedAdvanceForPrint] = useState(null);
  const [printFormat, setPrintFormat] = useState('THERMAL'); // 'THERMAL' or 'A4'

  const fetchAdvances = async () => {
    try {
      setLoading(true);
      const params = {};
      if (statusFilter) params.status = statusFilter;
      if (methodFilter) params.paymentMethod = methodFilter;

      const res = await riceService.getAdvances(params);
      if (res.success && res.data) {
        setAdvances(res.data.advances || []);
        if (res.data.summary) {
          setSummary(res.data.summary);
        }
      }
    } catch (err) {
      console.error('Failed to fetch advances:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchFarmersForDropdown = async () => {
    try {
      const res = await riceService.getFarmers({ limit: 100 });
      if (res.success && res.data) {
        setFarmersList(res.data.farmers || []);
      }
    } catch (err) {
      console.error('Failed to fetch farmers list:', err);
    }
  };

  useEffect(() => {
    fetchAdvances();
  }, [statusFilter, methodFilter]);

  useEffect(() => {
    fetchFarmersForDropdown();
  }, []);

  const handleDisburseAdvance = async (e) => {
    e.preventDefault();
    setFormError('');

    if (farmerSelectionType === 'EXISTING' && !selectedFarmerId) {
      setFormError(isBengali ? 'দয়া করে একজন কৃষক নির্বাচন করুন' : 'Please select a farmer');
      return;
    }

    if (farmerSelectionType === 'NEW' && !newFarmerName.trim()) {
      setFormError(isBengali ? 'কৃষকের নাম আবশ্যক' : 'Farmer name is required');
      return;
    }

    const val = Number(amount);
    if (!val || val <= 0) {
      setFormError(isBengali ? 'অগ্রিম টাকার পরিমাণ শূন্যের চেয়ে বেশি হতে হবে' : 'Amount must be greater than zero');
      return;
    }

    if (paymentMethod !== 'CASH' && !transactionRef.trim()) {
      setFormError(isBengali ? 'অনলাইন/ব্যাংক পেমেন্টের জন্য UTR বা রেফারেন্স নম্বর আবশ্যক' : 'Transaction Ref/UTR is required for Online/Bank transfer');
      return;
    }

    try {
      setFormLoading(true);
      const isExisting = farmerSelectionType === 'EXISTING';
      const payload = {
        farmerSelectionType,
        farmerId: isExisting ? selectedFarmerId : undefined,
        farmerName: !isExisting ? (newFarmerName.trim() || (farmerSelectionType === 'WALKIN' ? (isBengali ? 'সাধারণ কৃষক (Walk-in)' : 'Walk-in Farmer') : '')) : undefined,
        mobileNumber: !isExisting ? newFarmerMobile.trim() : undefined,
        village: !isExisting ? newFarmerVillage.trim() : undefined,
        address: !isExisting ? newFarmerAddress.trim() : undefined,
        amount: val,
        paymentMethod,
        transactionRef,
        advanceDate,
        notes
      };

      const res = await riceService.disburseAdvance(payload);

      if (res.success) {
        setDisburseModalOpen(false);
        setSelectedFarmerId('');
        setFarmerSelectionType('EXISTING');
        setNewFarmerName('');
        setNewFarmerMobile('');
        setNewFarmerVillage('');
        setNewFarmerAddress('');
        setAmount('');
        setTransactionRef('');
        setNotes('');
        await fetchAdvances();
        await fetchFarmersForDropdown();
      } else {
        setFormError(res.message || 'Failed to disburse advance');
      }
    } catch (err) {
      setFormError(err.response?.data?.message || 'Server error while disbursing advance');
    } finally {
      setFormLoading(false);
    }
  };

  // Filtered in-memory for search query
  const filteredAdvances = advances.filter((adv) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    const farmerName = (adv.farmerId?.name || adv.farmerName || '').toLowerCase();
    const farmerId = (adv.farmerId?.farmerId || '').toLowerCase();
    const advNum = (adv.advanceNumber || '').toLowerCase();
    const village = (adv.farmerId?.village || '').toLowerCase();
    return farmerName.includes(q) || farmerId.includes(q) || advNum.includes(q) || village.includes(q);
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 shadow-2xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-amber-700 uppercase tracking-wider bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
              {isBengali ? 'ধান ক্রয় ব্যবস্থাপনা' : 'Rice Trading ERP'}
            </span>
            <span className="text-xs font-semibold text-slate-500">
              {isBengali ? 'চাষী অগ্রিম রেজিস্টার' : 'Pre-Harvest Advance Register'}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 mt-1 flex items-center gap-2">
            <Wallet className="w-6 h-6 text-amber-600" />
            {isBengali ? 'কৃষকদের অগ্রিম টাকা প্রদান ও রেজিস্টার' : 'Farmer Pre-Harvest Advance Register'}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {isBengali
              ? 'চাষ শুরুর পূর্বে কৃষকদের দেওয়া অগ্রিম টাকার ট্র্যাকিং ও হিসাব সমন্বয়'
              : 'Disburse and monitor pre-harvest advances to village farmers before paddy procurement'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={fetchAdvances}
            disabled={loading}
            className="border-slate-300 text-slate-700"
          >
            <RefreshCw className={`w-4 h-4 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
            {isBengali ? 'রিফ্রেশ' : 'Refresh'}
          </Button>

          <Button
            variant="primary"
            size="sm"
            onClick={() => setDisburseModalOpen(true)}
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
          >
            <Plus className="w-4 h-4 mr-1.5" />
            {isBengali ? 'নতুন অগ্রিম প্রদান (Disburse)' : 'Disburse Advance'}
          </Button>
        </div>
      </div>

      {/* 3 Summary Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* 1. Total Disbursed */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs border-l-4 border-l-emerald-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              {isBengali ? 'মোট প্রদত্ত অগ্রিম' : 'Total Disbursed'}
            </span>
            <Wallet className="w-5 h-5 text-emerald-500" />
          </div>
          <div className="text-2xl font-black text-slate-900 mt-2">
            ₹{Number(summary.totalDisbursed || 0).toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {isBengali ? 'চাষীদের মোট দেওয়া অগ্রিম অর্থ' : 'Lifetime cumulative advances to farmers'}
          </p>
        </div>

        {/* 2. Total Adjusted Against Paddy */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs border-l-4 border-l-purple-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              {isBengali ? 'ধান ক্রয়ে সমন্বিত' : 'Adjusted Against Paddy'}
            </span>
            <CheckCircle2 className="w-5 h-5 text-purple-500" />
          </div>
          <div className="text-2xl font-black text-purple-700 mt-2">
            ₹{Number(summary.totalAdjusted || 0).toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {isBengali ? 'ধান কেনার সময় সমন্বয় করা হয়েছে' : 'Offset against paddy purchase value'}
          </p>
        </div>

        {/* 3. Net Active Unadjusted Advance Balance */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs border-l-4 border-l-amber-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              {isBengali ? 'বর্তমান পাওনা অগ্রিম (সম্পদ)' : 'Active Unadjusted Balance'}
            </span>
            <Building2 className="w-5 h-5 text-amber-500" />
          </div>
          <div className="text-2xl font-black text-amber-600 mt-2">
            ₹{Number(summary.totalUnadjusted || 0).toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {isBengali ? 'কৃষকদের কাছে বর্তমানে পাওনা সম্পদ' : 'Active business receivable asset'}
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <Card className="p-4 bg-white border border-slate-200">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* Search Input */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              type="text"
              placeholder={isBengali ? 'কৃষক, গ্রাম বা ভাউচার নং দিয়ে খুঁজুন...' : 'Search by farmer, village or voucher #...'}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 text-xs"
            />
          </div>

          {/* Status Filter */}
          <div>
            <select
              className="w-full h-10 px-3 border border-slate-300 rounded-lg text-xs bg-white text-slate-700 font-medium focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">{isBengali ? 'সকল স্ট্যাটাস (All Statuses)' : 'All Statuses'}</option>
              <option value="ACTIVE">{isBengali ? 'সক্রিয় (Active / Unadjusted)' : 'Active (Unadjusted)'}</option>
              <option value="PARTIALLY_ADJUSTED">{isBengali ? 'আংশিক সমন্বিত (Partially Adjusted)' : 'Partially Adjusted'}</option>
              <option value="FULLY_ADJUSTED">{isBengali ? 'সম্পূর্ণ সমন্বিত (Fully Adjusted)' : 'Fully Adjusted'}</option>
            </select>
          </div>

          {/* Payment Method Filter */}
          <div>
            <select
              className="w-full h-10 px-3 border border-slate-300 rounded-lg text-xs bg-white text-slate-700 font-medium focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
              value={methodFilter}
              onChange={(e) => setMethodFilter(e.target.value)}
            >
              <option value="">{isBengali ? 'সকল পেমেন্ট মাধ্যম' : 'All Payment Methods'}</option>
              <option value="CASH">{isBengali ? 'নগদ ক্যাশ (Cash)' : 'Cash'}</option>
              <option value="ONLINE">{isBengali ? 'অনলাইন / UPI' : 'Online / UPI'}</option>
              <option value="BANK_TRANSFER">{isBengali ? 'ব্যাংক ট্রান্সফার' : 'Bank Transfer'}</option>
            </select>
          </div>
        </div>
      </Card>

      {/* Advances Table */}
      <Card className="overflow-hidden border border-slate-200 bg-white">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {isBengali ? 'প্রদত্ত অগ্রিম রেজিস্টার তালিকা' : 'Advance Disbursement Records'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {filteredAdvances.length} {isBengali ? 'টি ভাউচার পাওয়া গেছে' : 'vouchers found'}
            </p>
          </div>
        </div>

        {loading ? (
          <div className="py-16 text-center text-slate-500">
            <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-2 text-emerald-600" />
            <p className="text-xs font-medium">{isBengali ? 'অগ্রিম তালিকা লোড হচ্ছে...' : 'Loading advances...'}</p>
          </div>
        ) : filteredAdvances.length === 0 ? (
          <div className="py-16 text-center text-slate-500">
            <Wallet className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700">
              {isBengali ? 'কোনো অগ্রিম রেকর্ড পাওয়া যায়নি' : 'No advance records found'}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              {isBengali ? 'কৃষককে নতুন অগ্রিম দিতে উপরের বাটনে ক্লিক করুন।' : 'Click "Disburse Advance" above to register an advance.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                  <th className="py-3 px-4">{isBengali ? 'তারিখ' : 'Date'}</th>
                  <th className="py-3 px-4">{isBengali ? 'ভাউচার #' : 'Voucher #'}</th>
                  <th className="py-3 px-4">{isBengali ? 'কৃষকের নাম ও গ্রাম' : 'Farmer & Village'}</th>
                  <th className="py-3 px-4 text-right">{isBengali ? 'মোট অগ্রিম' : 'Amount'}</th>
                  <th className="py-3 px-4 text-right text-purple-700">{isBengali ? 'সমন্বিত' : 'Adjusted'}</th>
                  <th className="py-3 px-4 text-right text-amber-700">{isBengali ? 'বাকি সমন্বয়' : 'Unadjusted'}</th>
                  <th className="py-3 px-4">{isBengali ? 'পেমেন্ট মোড' : 'Method / UTR'}</th>
                  <th className="py-3 px-4 text-center">{isBengali ? 'স্ট্যাটাস' : 'Status'}</th>
                  <th className="py-3 px-4 text-right">{isBengali ? 'অ্যাকশন' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAdvances.map((adv) => {
                  const f = adv.farmerId || {};
                  return (
                    <tr key={adv._id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4 whitespace-nowrap text-slate-600 font-medium">
                        {new Date(adv.advanceDate).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric'
                        })}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap font-mono font-bold text-slate-900">
                        {adv.advanceNumber}
                      </td>
                      <td className="py-3.5 px-4">
                        {(f._id || adv.farmerId) ? (
                          <Link
                            to={`/rice/farmers/${f._id || adv.farmerId}`}
                            className="font-bold text-slate-900 hover:text-emerald-700 flex items-center gap-1.5"
                          >
                            <span>{adv.farmerName || f.name}</span>
                            <ExternalLink className="w-3 h-3 text-slate-400" />
                          </Link>
                        ) : (
                          <div className="font-bold text-slate-900 flex items-center gap-1.5">
                            <span>{adv.farmerName || (isBengali ? 'সাধারণ কৃষক' : 'Walk-in Farmer')}</span>
                            <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-normal">
                              Walk-in
                            </span>
                          </div>
                        )}
                        <div className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5">
                          <span>{adv.village || f.village || '—'}</span>
                          {(adv.farmerMobile || f.mobileNumber) && <span>• {adv.farmerMobile || f.mobileNumber}</span>}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap font-bold text-slate-900">
                        ₹{Number(adv.amount || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap font-semibold text-purple-700">
                        ₹{Number(adv.adjustedAmount || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap font-bold text-amber-600 font-mono">
                        ₹{Number(adv.remainingUnadjusted || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="font-semibold text-slate-700">
                          {adv.paymentMethod}
                        </span>
                        {adv.transactionRef && (
                          <div className="text-[10px] text-slate-500 font-mono">{adv.transactionRef}</div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          adv.status === 'ACTIVE'
                            ? 'bg-emerald-100 text-emerald-800'
                            : adv.status === 'PARTIALLY_ADJUSTED'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-100 text-slate-700'
                        }`}>
                          {adv.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedAdvanceForPrint(adv);
                            }}
                            className="p-1.5 text-slate-600 hover:text-emerald-700 hover:bg-slate-100 rounded-lg transition-colors"
                            title={isBengali ? 'ভাউচার প্রিন্ট' : 'Print Voucher'}
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                          {(f._id || adv.farmerId) && (
                            <Link
                              to={`/rice/farmers/${f._id || adv.farmerId}`}
                              className="px-2 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-50 rounded border border-emerald-200"
                            >
                              {isBengali ? 'খাতা' : 'Khata'}
                            </Link>
                          )}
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

      {/* Disburse Advance Modal */}
      <Modal
        isOpen={disburseModalOpen}
        onClose={() => setDisburseModalOpen(false)}
        title={isBengali ? 'কৃষককে ধান চাষের অগ্রিম টাকা প্রদান' : 'Disburse Pre-Harvest Advance to Farmer'}
      >
        <form onSubmit={handleDisburseAdvance} className="space-y-4">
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
                  <option value="">{isBengali ? '-- কৃষক বেছে নিন --' : '-- Choose Farmer --'}</option>
                  {farmersList.map((f) => (
                    <option key={f._id} value={f._id}>
                      {f.name} ({f.village}) — Mob: {f.mobileNumber} [Adv Bal: ₹{Number(f.currentAdvanceBalance || 0).toLocaleString('en-IN')}]
                    </option>
                  ))}
                </select>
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
                  {isBengali ? 'সাধারণ কৃষক (তাত্ক্ষণিক অগ্রিম প্রদান, কোনো পূর্ব রেজিস্ট্রি ছাড়া):' : 'Spot / Walk-in Farmer (Direct advance without pre-registration):'}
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

          {/* Advance Amount */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {isBengali ? 'অগ্রিম টাকার পরিমাণ (₹) *' : 'Advance Amount (₹) *'}
            </label>
            <Input
              type="number"
              min="1"
              step="any"
              required
              placeholder="e.g. 25000"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="text-base font-bold text-slate-900"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {isBengali ? 'প্রদানের তারিখ *' : 'Advance Date *'}
              </label>
              <Input
                type="date"
                required
                value={advanceDate}
                onChange={(e) => setAdvanceDate(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {isBengali ? 'পেমেন্ট মাধ্যম *' : 'Payment Method *'}
              </label>
              <select
                className="w-full h-10 px-3 border border-slate-300 rounded-lg text-xs bg-white text-slate-800 font-medium focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
              >
                <option value="CASH">{isBengali ? 'নগদ ক্যাশ (Cash)' : 'Cash'}</option>
                <option value="ONLINE">{isBengali ? 'অনলাইন / UPI (Google Pay, PhonePe)' : 'Online / UPI'}</option>
                <option value="BANK_TRANSFER">{isBengali ? 'ব্যাংক ট্রান্সফার (NEFT/RTGS/IMPS)' : 'Bank Transfer'}</option>
              </select>
            </div>
          </div>

          {paymentMethod !== 'CASH' && (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {isBengali ? 'লেনদেন রেফারেন্স / UTR নং *' : 'Transaction Ref / UTR No. *'}
              </label>
              <Input
                type="text"
                required
                placeholder="e.g. UTR-9876543210"
                value={transactionRef}
                onChange={(e) => setTransactionRef(e.target.value)}
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {isBengali ? 'মন্তব্য বা শর্ত' : 'Notes / Crop Details (Optional)'}
            </label>
            <textarea
              rows={2}
              className="w-full p-2.5 border border-slate-300 rounded-lg text-xs text-slate-800 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
              placeholder={isBengali ? 'উদাঃ খারিফ/বোরো ধান সরবরাহের বিপরীতে প্রদত্ত অগ্রিম' : 'e.g. Advance given for upcoming paddy harvest'}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDisburseModalOpen(false)}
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
                ? (isBengali ? 'রেকর্ড হচ্ছে...' : 'Recording...')
                : (isBengali ? 'অগ্রিম নিশ্চিত করুন' : 'Confirm Disbursement')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Advance Voucher Print Modal */}
      {selectedAdvanceForPrint && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 print:p-0 print:bg-white print:static">
          <div className="relative w-full max-w-3xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden print:shadow-none print:border-none print:max-w-none print:w-full">
            {/* Modal Header Bar */}
            <div className="flex flex-wrap items-center justify-between px-6 py-4 bg-slate-50 border-b border-slate-200 print:hidden gap-3">
              <div className="flex items-center gap-2">
                <Printer className="w-5 h-5 text-emerald-600" />
                <h2 className="font-bold text-slate-800 text-sm sm:text-base">
                  {isBengali ? 'ধান চাষী অগ্রিম ভাউচার প্রিন্ট' : 'Farmer Advance Voucher Receipt'}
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
                    <span>{isBengali ? 'A4 স্লিপ' : 'A4 Slip'}</span>
                  </button>
                </div>

                <Button
                  variant="primary"
                  icon={Printer}
                  onClick={() => window.print()}
                  size="sm"
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                >
                  {isBengali ? 'প্রিন্ট করুন' : 'Print Voucher'}
                </Button>
                <button
                  type="button"
                  onClick={() => setSelectedAdvanceForPrint(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Printable Voucher Content */}
            <div className="p-4 sm:p-6 max-h-[85vh] overflow-y-auto print:max-h-none print:overflow-visible print:p-0 text-slate-800 text-xs">
              {printFormat === 'THERMAL' ? (
                /* ========================================================================= */
                /* 1. THERMAL POS ADVANCE RECEIPT (80mm)                                     */
                /* ========================================================================= */
                <div className="flex justify-center print:block">
                  <div
                    className="w-full max-w-[340px] bg-white border border-slate-300 shadow-md p-4 text-slate-900 font-mono text-[12px] leading-tight print:shadow-none print:border-none print:p-2 print:max-w-none print:w-[78mm] print:m-0"
                    style={{ fontFamily: "'Courier New', Courier, monospace" }}
                  >
                    {/* Header Strip */}
                    <div className="pb-2">
                      <div className="flex justify-between items-start text-[10px] leading-tight pb-1 border-b border-dashed border-slate-400 mb-1.5">
                        <span className="px-1.5 py-0.5 rounded bg-slate-900 text-white font-bold text-[9px] uppercase tracking-wider">
                          অগ্রিম প্রদান ভাউচার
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
                        *** PADDY PRE-HARVEST ADVANCE RECEIPT ***
                      </div>
                      <div className="border-b border-dashed border-slate-600 my-1.5"></div>
                    </div>

                    {/* Voucher Details */}
                    <div className="space-y-1 text-[11px]">
                      <div className="flex justify-between">
                        <span>VOUCHER NO:</span>
                        <span className="font-bold">{selectedAdvanceForPrint.advanceNumber}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>DATE:</span>
                        <span>{new Date(selectedAdvanceForPrint.advanceDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>FARMER:</span>
                        <span className="font-bold truncate max-w-[170px]">{selectedAdvanceForPrint.farmerName}</span>
                      </div>
                      {selectedAdvanceForPrint.farmerId?.village && (
                        <div className="flex justify-between">
                          <span>VILLAGE:</span>
                          <span>{selectedAdvanceForPrint.farmerId.village}</span>
                        </div>
                      )}
                      {selectedAdvanceForPrint.farmerId?.mobileNumber && (
                        <div className="flex justify-between">
                          <span>MOBILE:</span>
                          <span>{selectedAdvanceForPrint.farmerId.mobileNumber}</span>
                        </div>
                      )}
                    </div>

                    <div className="border-b border-dashed border-slate-400 my-2"></div>

                    {/* Amount Block */}
                    <div className="bg-slate-50 p-2.5 border border-dashed border-slate-400 rounded text-center my-2">
                      <div className="text-[10px] text-slate-600 uppercase font-bold">ADVANCE AMOUNT DISBURSED</div>
                      <div className="text-2xl font-black text-slate-900 mt-0.5">
                        ₹{Number(selectedAdvanceForPrint.amount || 0).toLocaleString('en-IN')}
                      </div>
                      <div className="text-[10px] text-slate-600 mt-1">
                        Mode: <span className="font-bold">{selectedAdvanceForPrint.paymentMethod}</span>
                        {selectedAdvanceForPrint.transactionRef && (
                          <span> (Ref: {selectedAdvanceForPrint.transactionRef})</span>
                        )}
                      </div>
                    </div>

                    {selectedAdvanceForPrint.notes && (
                      <div className="text-[10px] text-slate-600 italic my-1">
                        Note: {selectedAdvanceForPrint.notes}
                      </div>
                    )}

                    <div className="text-[9px] text-slate-600 text-center my-2 leading-tight">
                      * ধান চাষের পূর্বে প্রদত্ত অগ্রিম অর্থ। পরবর্তী ধান ক্রয়ের মূল্য থেকে সমন্বিত হইবে। *
                    </div>

                    {/* Signatures */}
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
                /* ========================================================================= */
                /* 2. A4 VOUCHER RECEIPT                                                     */
                /* ========================================================================= */
                <div className="p-6 bg-white font-sans text-slate-900 max-w-2xl mx-auto border border-slate-300 rounded-xl">
                  {/* Header */}
                  <div className="border-b-2 border-slate-900 pb-3 mb-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <span className="bg-emerald-900 text-white text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider">
                          ধান চাষী অগ্রিম প্রদান রশিদ
                        </span>
                        <h1 className="text-xl font-black text-slate-900 mt-1">মা বিশালাক্ষী এন্টারপ্রাইজ</h1>
                        <h2 className="text-xs font-bold text-slate-700">MA BISHALAXMI ENTERPRISE</h2>
                        <p className="text-[11px] font-medium text-slate-700">বিল্ডিং মেটেরিয়ালস, ধান ও জেনারেল সাপ্লায়ার্স</p>
                        <p className="text-[11px] text-slate-600">স্থান ঃ- রাক্ষসখালী হাইস্কুল বাজার, পাথরপ্রতিমা, দঃ ২৪ পরগণা - ৭৪৩৩৭১</p>
                      </div>
                      <div className="text-right text-xs text-slate-700">
                        <div className="font-bold text-slate-900">ভাউচার নং: {selectedAdvanceForPrint.advanceNumber}</div>
                        <div>তারিখ: {new Date(selectedAdvanceForPrint.advanceDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</div>
                        <div className="text-[11px] text-slate-500 mt-1">ফোন: 8348451793 / 9735647486</div>
                      </div>
                    </div>
                  </div>

                  {/* Body Content */}
                  <div className="space-y-4 text-xs">
                    <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                      <div className="text-slate-500 font-bold uppercase text-[10px]">কৃষকের পরিচয় (Farmer Information)</div>
                      <div className="font-bold text-sm text-slate-900 mt-0.5">{selectedAdvanceForPrint.farmerName}</div>
                      <div className="text-slate-600">গ্রাম: <span className="font-semibold text-slate-800">{selectedAdvanceForPrint.farmerId?.village || '—'}</span></div>
                      {selectedAdvanceForPrint.farmerId?.mobileNumber && (
                        <div className="text-slate-600">মোবাইল: <span className="font-semibold text-slate-800">{selectedAdvanceForPrint.farmerId.mobileNumber}</span></div>
                      )}
                    </div>

                    <div className="p-4 bg-emerald-50 rounded-lg border border-emerald-200 text-center">
                      <div className="text-xs font-bold text-emerald-800 uppercase">অগ্রিম প্রদত্ত অর্থমূল্য (Advance Amount)</div>
                      <div className="text-3xl font-black text-emerald-700 mt-1 font-mono">
                        ₹{Number(selectedAdvanceForPrint.amount || 0).toLocaleString('en-IN')}
                      </div>
                      <div className="text-xs text-emerald-900 mt-1 font-semibold">
                        পেমেন্ট মাধ্যম: {selectedAdvanceForPrint.paymentMethod} {selectedAdvanceForPrint.transactionRef ? `(Ref: ${selectedAdvanceForPrint.transactionRef})` : ''}
                      </div>
                    </div>

                    {selectedAdvanceForPrint.notes && (
                      <div className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded border border-slate-200">
                        <span className="font-bold text-slate-700">মন্তব্য: </span>
                        {selectedAdvanceForPrint.notes}
                      </div>
                    )}

                    <div className="text-[11px] text-slate-500 italic pt-2">
                      * এই অগ্রিম টাকাটি কৃষকের ধান ক্রয়ের সময় স্বয়ংক্রিয়ভাবে মোট হিসাব থেকে সমন্বয় করা হবে। *
                    </div>
                  </div>

                  {/* Dual Signatures */}
                  <div className="pt-16 flex justify-between text-xs">
                    <div className="text-center w-44 border-t border-slate-800 pt-1">
                      <div className="font-bold">কৃষকের স্বাক্ষর / টিপ</div>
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

export default FarmerAdvancesPage;
