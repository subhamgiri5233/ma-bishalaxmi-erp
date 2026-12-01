import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft,
  Users,
  Phone,
  MapPin,
  Calendar,
  Wallet,
  Scale,
  Plus,
  Printer,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  FileText,
  CreditCard,
  Building2,
  X,
  Edit2
} from 'lucide-react';
import { riceService } from '../../services/riceService';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Modal from '../../components/common/Modal';
import Badge from '../../components/common/Badge';

const FarmerProfilePage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const isBengali = i18n.language === 'bn';

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  // Quick Advance Modal
  const [advanceModalOpen, setAdvanceModalOpen] = useState(false);
  const [advanceAmount, setAdvanceAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [transactionRef, setTransactionRef] = useState('');
  const [advanceDate, setAdvanceDate] = useState(new Date().toISOString().split('T')[0]);
  const [advanceNotes, setAdvanceNotes] = useState('');
  const [advanceLoading, setAdvanceLoading] = useState(false);
  const [advanceError, setAdvanceError] = useState('');

  // Print Statement Modal
  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [printFormat, setPrintFormat] = useState('THERMAL'); // 'THERMAL' or 'A4'

  // Edit Profile Modal
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editData, setEditData] = useState({
    name: '',
    mobileNumber: '',
    village: '',
    address: '',
    reference: '',
    bankName: '',
    accountNumber: '',
    ifsc: '',
    upiId: '',
    notes: '',
    status: 'ACTIVE'
  });
  const [editLoading, setEditLoading] = useState(false);
  const [editError, setEditError] = useState('');

  const fetchProfile = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await riceService.getFarmerProfile360(id);
      if (res.success && res.data) {
        setData(res.data);
        const f = res.data.farmer;
        setEditData({
          name: f.name || '',
          mobileNumber: f.mobileNumber || '',
          village: f.village || '',
          address: f.address || '',
          reference: f.reference || '',
          bankName: f.bankDetails?.bankName || '',
          accountNumber: f.bankDetails?.accountNumber || '',
          ifsc: f.bankDetails?.ifsc || '',
          upiId: f.bankDetails?.upiId || '',
          notes: f.notes || '',
          status: f.status || 'ACTIVE'
        });
      } else {
        setError(res.message || 'Failed to load farmer record');
      }
    } catch (err) {
      console.error('Failed to load farmer profile:', err);
      setError(err.response?.data?.message || 'Error connecting to server');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (id) {
      fetchProfile();
    }
  }, [id]);

  const handleDisburseAdvance = async (e) => {
    e.preventDefault();
    setAdvanceError('');

    const val = Number(advanceAmount);
    if (!val || val <= 0) {
      setAdvanceError(isBengali ? 'দয়া করে সঠিক অগ্রিম টাকার পরিমাণ লিখুন' : 'Please enter a valid advance amount');
      return;
    }

    if (paymentMethod !== 'CASH' && !transactionRef.trim()) {
      setAdvanceError(isBengali ? 'অনলাইন/ব্যাংক লেনদেনের জন্য UTR/Ref নম্বর আবশ্যক' : 'Transaction Ref/UTR is required for Online/Bank mode');
      return;
    }

    try {
      setAdvanceLoading(true);
      const res = await riceService.disburseAdvance({
        farmerId: id,
        amount: val,
        paymentMethod,
        transactionRef,
        advanceDate,
        notes: advanceNotes
      });

      if (res.success) {
        setAdvanceModalOpen(false);
        setAdvanceAmount('');
        setTransactionRef('');
        setAdvanceNotes('');
        await fetchProfile();
      } else {
        setAdvanceError(res.message || 'Advance disbursement failed');
      }
    } catch (err) {
      setAdvanceError(err.response?.data?.message || 'Server error while disbursing advance');
    } finally {
      setAdvanceLoading(false);
    }
  };

  const handleUpdateFarmer = async (e) => {
    e.preventDefault();
    setEditError('');

    if (!editData.name.trim() || !editData.mobileNumber.trim() || !editData.village.trim()) {
      setEditError(isBengali ? 'নাম, মোবাইল নম্বর ও গ্রামের নাম আবশ্যক' : 'Name, Mobile, and Village are required');
      return;
    }

    try {
      setEditLoading(true);
      const payload = {
        name: editData.name.trim(),
        mobileNumber: editData.mobileNumber.trim(),
        village: editData.village.trim(),
        address: editData.address.trim(),
        reference: editData.reference.trim(),
        notes: editData.notes.trim(),
        status: editData.status,
        bankDetails: {
          bankName: editData.bankName.trim(),
          accountNumber: editData.accountNumber.trim(),
          ifsc: editData.ifsc.trim(),
          upiId: editData.upiId.trim()
        }
      };

      const res = await riceService.updateFarmer(id, payload);
      if (res.success) {
        setEditModalOpen(false);
        await fetchProfile();
      } else {
        setEditError(res.message || 'Failed to update farmer');
      }
    } catch (err) {
      setEditError(err.response?.data?.message || 'Server error while updating farmer');
    } finally {
      setEditLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-slate-500">
        <RefreshCw className="w-8 h-8 animate-spin mb-3 text-emerald-600" />
        <p className="text-sm font-medium">
          {isBengali ? 'কৃষকের ৩৬০° খাতা ও প্রোফাইল লোড হচ্ছে...' : 'Loading Farmer 360° Profile & Khata...'}
        </p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-4xl mx-auto p-4 sm:p-6">
        <Card className="p-8 text-center bg-white border border-rose-200">
          <AlertCircle className="w-12 h-12 text-rose-500 mx-auto mb-3" />
          <h2 className="text-lg font-bold text-slate-800 mb-1">
            {isBengali ? 'কৃষক তথ্য পাওয়া যায়নি' : 'Farmer Record Not Found'}
          </h2>
          <p className="text-sm text-slate-600 mb-6">{error || 'Unknown error'}</p>
          <Button variant="outline" onClick={() => navigate('/rice/farmers')}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            {isBengali ? 'কৃষক তালিকায় ফিরে যান' : 'Back to Farmers List'}
          </Button>
        </Card>
      </div>
    );
  }

  const { farmer, kpis, advances, ledger, ledgerChronological } = data;

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Top Breadcrumb & Action Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/rice/farmers')}
            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors"
            title="Back to Farmers"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-emerald-600 uppercase tracking-wider bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                {farmer.farmerId}
              </span>
              <span className={`text-xs px-2 py-0.5 rounded-md font-semibold ${
                farmer.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-700'
              }`}>
                {farmer.status}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 mt-1">
              {farmer.name}
            </h1>
            <p className="text-xs text-slate-500 flex items-center gap-3 mt-1">
              <span className="flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-slate-400" />
                {farmer.village}
              </span>
              <span className="flex items-center gap-1">
                <Phone className="w-3.5 h-3.5 text-slate-400" />
                {farmer.mobileNumber}
              </span>
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setEditModalOpen(true)}
            className="border-slate-300 text-slate-700 hover:bg-slate-50"
          >
            <Edit2 className="w-4 h-4 mr-1.5 text-slate-500" />
            {isBengali ? 'এডিট প্রোফাইল' : 'Edit Profile'}
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setPrintModalOpen(true)}
            className="border-slate-300 text-slate-700 hover:bg-slate-50"
          >
            <Printer className="w-4 h-4 mr-1.5 text-emerald-600" />
            {isBengali ? 'খাতা প্রিন্ট (Print)' : 'Print Statement'}
          </Button>

          <Button
            variant="primary"
            size="sm"
            onClick={() => setAdvanceModalOpen(true)}
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
          >
            <Plus className="w-4 h-4 mr-1.5" />
            {isBengali ? 'অগ্রিম টাকা দিন (Advance)' : 'Disburse Advance'}
          </Button>
        </div>
      </div>

      {/* 4 Financial & Procurement KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* 1. Advance Receivable Balance */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs border-l-4 border-l-amber-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              {isBengali ? 'বর্তমান পাওনা অগ্রিম' : 'Active Advance (Asset)'}
            </span>
            <Wallet className="w-5 h-5 text-amber-500" />
          </div>
          <div className="text-2xl font-black text-amber-600 mt-2">
            ₹{Number(kpis.currentAdvanceBalance || 0).toLocaleString('en-IN')}
          </div>
          <div className="text-[11px] text-slate-500 mt-1 flex justify-between">
            <span>{isBengali ? 'মোট দেওয়া:' : 'Total Disbursed:'} ₹{Number(kpis.totalAdvanceGiven || 0).toLocaleString('en-IN')}</span>
            <span>{isBengali ? 'সমন্বিত:' : 'Adjusted:'} ₹{Number(kpis.totalAdvanceAdjusted || 0).toLocaleString('en-IN')}</span>
          </div>
        </div>

        {/* 2. Total Paddy Supplied */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs border-l-4 border-l-blue-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              {isBengali ? 'মোট ধান সরবরাহ' : 'Total Paddy Supplied'}
            </span>
            <Scale className="w-5 h-5 text-blue-500" />
          </div>
          <div className="text-2xl font-black text-slate-900 mt-2">
            {kpis.totalPaddyQuintals} <span className="text-sm font-semibold text-slate-500">Qtl</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {kpis.totalPaddySuppliedKg.toLocaleString('en-IN')} KG {isBengali ? 'মোট সরবরাহ' : 'net weight'}
          </p>
        </div>

        {/* 3. Total Procurement Value */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs border-l-4 border-l-purple-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              {isBengali ? 'মোট ক্রয় মূল্য' : 'Gross Purchases'}
            </span>
            <FileText className="w-5 h-5 text-purple-500" />
          </div>
          <div className="text-2xl font-black text-slate-900 mt-2">
            ₹{Number(kpis.totalProcurementValue || 0).toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {isBengali ? 'ধান ক্রয়ের মোট অর্থমূল্য' : 'Lifetime gross procurement'}
          </p>
        </div>

        {/* 4. Net Outstanding Payable */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs border-l-4 border-l-rose-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              {isBengali ? 'বাকি প্রদেয় বিল' : 'Net Payable Due'}
            </span>
            <CreditCard className="w-5 h-5 text-rose-500" />
          </div>
          <div className="text-2xl font-black text-rose-600 mt-2">
            ₹{Number(kpis.outstandingPayableBalance || 0).toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {kpis.outstandingPayableBalance > 0
              ? (isBengali ? 'কৃষককে টাকা দেওয়া বাকি আছে' : 'Pending payment to farmer')
              : (isBengali ? 'কোনো দেনা বাকি নেই' : 'No pending dues')}
          </p>
        </div>
      </div>

      {/* Profile Details & Bank Info Sub-panel */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Personal & Reference Details */}
        <Card className="p-5 bg-white border border-slate-200">
          <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3 flex items-center gap-1.5">
            <Users className="w-4 h-4 text-emerald-600" />
            {isBengali ? 'কৃষক তথ্য ও পরিচয়' : 'Identity & Village'}
          </h3>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between py-1 border-b border-slate-100">
              <span className="text-slate-500">{isBengali ? 'গ্রাম' : 'Village'}:</span>
              <span className="font-semibold text-slate-800">{farmer.village || '—'}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100">
              <span className="text-slate-500">{isBengali ? 'মোবাইল' : 'Mobile'}:</span>
              <span className="font-semibold text-slate-800">{farmer.mobileNumber}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100">
              <span className="text-slate-500">{isBengali ? 'রেফারেন্স' : 'Reference'}:</span>
              <span className="font-semibold text-slate-800">{farmer.reference || '—'}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100">
              <span className="text-slate-500">{isBengali ? 'ঠিকানা' : 'Address'}:</span>
              <span className="font-semibold text-slate-800 text-right max-w-[180px] truncate">{farmer.address || '—'}</span>
            </div>
            {farmer.partyId && (
              <div className="flex justify-between py-1">
                <span className="text-slate-500">{isBengali ? 'কমন পার্টি ID' : 'Party Master ID'}:</span>
                <span className="font-bold text-emerald-700">{farmer.partyId?.partyId || 'Linked'}</span>
              </div>
            )}
          </div>
        </Card>

        {/* Banking & UPI Details */}
        <Card className="p-5 bg-white border border-slate-200">
          <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3 flex items-center gap-1.5">
            <Building2 className="w-4 h-4 text-blue-600" />
            {isBengali ? 'ব্যাংক ও অনলাইন পেমেন্ট তথ্য' : 'Bank & UPI Details'}
          </h3>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between py-1 border-b border-slate-100">
              <span className="text-slate-500">{isBengali ? 'ব্যাংকের নাম' : 'Bank'}:</span>
              <span className="font-semibold text-slate-800">{farmer.bankDetails?.bankName || '—'}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100">
              <span className="text-slate-500">{isBengali ? 'অ্যাকাউন্ট নং' : 'A/C Number'}:</span>
              <span className="font-semibold font-mono text-slate-800">{farmer.bankDetails?.accountNumber || '—'}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100">
              <span className="text-slate-500">{isBengali ? 'IFSC কোড' : 'IFSC Code'}:</span>
              <span className="font-semibold font-mono text-slate-800">{farmer.bankDetails?.ifsc || '—'}</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-500">{isBengali ? 'UPI ID' : 'UPI ID'}:</span>
              <span className="font-semibold font-mono text-emerald-600">{farmer.bankDetails?.upiId || '—'}</span>
            </div>
          </div>
        </Card>

        {/* Advance Balance Status Note */}
        <Card className="p-5 bg-emerald-50/50 border border-emerald-200 flex flex-col justify-between">
          <div>
            <h3 className="text-xs font-bold text-emerald-800 uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              {isBengali ? 'খাতা ও অগ্রিম হিসাব নীতি' : 'Accounting & Advance Terms'}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              {isBengali
                ? 'চাষ শুরুর পূর্বে দেওয়া অগ্রিম টাকা কৃষকের প্রাপ্য ধান ক্রয়ের মোট মূল্য থেকে স্বয়ংক্রিয়ভাবে বাদ দেওয়া হবে। এটি কখনোই নতুন খরচ হিসেবে দ্বিগুণ গণ্য হবে না।'
                : 'Pre-harvest advance money is accounted as an asset receivable and adjusted against subsequent paddy delivery values without duplicate expense recording.'}
            </p>
          </div>
          <div className="pt-3 border-t border-emerald-200/60 flex items-center justify-between text-xs font-bold text-emerald-900">
            <span>{isBengali ? 'মোট ভাউচার:' : 'Total Vouchers:'}</span>
            <span>{advances.length} {isBengali ? 'টি অগ্রিম রেকর্ড' : 'Advances'}</span>
          </div>
        </Card>
      </div>

      {/* Chronological Running Ledger / Khata Table */}
      <Card className="overflow-hidden border border-slate-200 bg-white">
        <div className="px-6 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {isBengali ? 'কৃষকের হিসাব খাতা ও লেনদেন বিবরণী' : 'Farmer Running Khata & Ledger'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isBengali
                ? 'অগ্রিম প্রদান, ধান সরবরাহ ও সমন্বয়ের কালানুক্রমিক রানিং লেজার'
                : 'Chronological running statement of pre-harvest advances, paddy deliveries, and balance offsets'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 font-medium">
              {ledger.length} {isBengali ? 'টি লেনদেন' : 'Transactions'}
            </span>
          </div>
        </div>

        {ledger.length === 0 ? (
          <div className="py-16 text-center text-slate-500">
            <Wallet className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-700">
              {isBengali ? 'কোনো লেনদেন রেকর্ড পাওয়া যায়নি' : 'No transactions recorded yet'}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              {isBengali
                ? 'প্রথম অগ্রিম টাকা দিতে উপরের "অগ্রিম টাকা দিন" বাটনে ক্লিক করুন।'
                : 'Click "Disburse Advance" to record the first advance payment for this farmer.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                  <th className="py-3 px-4">{isBengali ? 'তারিখ' : 'Date'}</th>
                  <th className="py-3 px-4">{isBengali ? 'ভাউচার #' : 'Voucher #'}</th>
                  <th className="py-3 px-4">{isBengali ? 'বিবরণ' : 'Description'}</th>
                  <th className="py-3 px-4">{isBengali ? 'ধরন' : 'Type'}</th>
                  <th className="py-3 px-4 text-right text-emerald-700">{isBengali ? 'অগ্রিম প্রদান (Dr)' : 'Advance Given (Dr)'}</th>
                  <th className="py-3 px-4 text-right text-purple-700">{isBengali ? 'ধান ক্রয়/জমা (Cr)' : 'Paddy Credit (Cr)'}</th>
                  <th className="py-3 px-4 text-right text-slate-900">{isBengali ? 'রানিং ব্যালেন্স' : 'Running Advance'}</th>
                  <th className="py-3 px-4 text-center">{isBengali ? 'স্ট্যাটাস' : 'Status'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ledger.map((item) => (
                  <tr key={item._id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 whitespace-nowrap text-slate-600 font-medium">
                      {new Date(item.date).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric'
                      })}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap font-mono font-bold text-slate-900">
                      {item.referenceNumber}
                    </td>
                    <td className="py-3.5 px-4 text-slate-800">
                      <div className="font-semibold">{item.description}</div>
                      {item.notes && <div className="text-[11px] text-slate-500 mt-0.5">{item.notes}</div>}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                        {item.type}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap font-bold text-emerald-600">
                      {item.debit > 0 ? `₹${Number(item.debit).toLocaleString('en-IN')}` : '—'}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap font-bold text-purple-600">
                      {item.credit > 0 ? `₹${Number(item.credit).toLocaleString('en-IN')}` : '—'}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap font-bold font-mono text-slate-900 bg-slate-50/50">
                      ₹{Number(item.runningAdvance || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        item.status === 'ACTIVE'
                          ? 'bg-emerald-100 text-emerald-800'
                          : item.status === 'PARTIALLY_ADJUSTED'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-100 text-slate-700'
                      }`}>
                        {item.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Disburse Advance Modal */}
      <Modal
        isOpen={advanceModalOpen}
        onClose={() => setAdvanceModalOpen(false)}
        title={isBengali ? `${farmer.name}-কে ধান চাষের অগ্রিম টাকা প্রদান` : `Disburse Pre-Harvest Advance to ${farmer.name}`}
      >
        <form onSubmit={handleDisburseAdvance} className="space-y-4">
          {advanceError && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{advanceError}</span>
            </div>
          )}

          <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-900 flex justify-between items-center">
            <span>{isBengali ? 'পূর্বের বকেয়া অগ্রিম ব্যালেন্স:' : 'Current Active Advance Balance:'}</span>
            <span className="font-bold text-amber-800 font-mono text-sm">
              ₹{Number(kpis.currentAdvanceBalance || 0).toLocaleString('en-IN')}
            </span>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {isBengali ? 'অগ্রিম টাকার পরিমাণ (₹) *' : 'Advance Amount (₹) *'}
            </label>
            <Input
              type="number"
              min="1"
              step="any"
              required
              placeholder="e.g. 20000"
              value={advanceAmount}
              onChange={(e) => setAdvanceAmount(e.target.value)}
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
                {isBengali ? 'UTR / লেনদেন রেফারেন্স নং *' : 'Transaction Ref / UTR No. *'}
              </label>
              <Input
                type="text"
                required
                placeholder="e.g. UTR123456789 / UPI-Ref"
                value={transactionRef}
                onChange={(e) => setTransactionRef(e.target.value)}
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {isBengali ? 'মন্তব্য বা চাষের বিবরণ' : 'Notes / Crop Details (Optional)'}
            </label>
            <textarea
              rows={2}
              className="w-full p-2.5 border border-slate-300 rounded-lg text-xs text-slate-800 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
              placeholder={isBengali ? 'উদাঃ বোরো ধান চাষের জন্য অগ্রিম' : 'e.g. Advance for Aman/Boro paddy cultivation'}
              value={advanceNotes}
              onChange={(e) => setAdvanceNotes(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              onClick={() => setAdvanceModalOpen(false)}
              disabled={advanceLoading}
            >
              {isBengali ? 'বাতিল' : 'Cancel'}
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={advanceLoading}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
            >
              {advanceLoading
                ? (isBengali ? 'রেকর্ড হচ্ছে...' : 'Recording...')
                : (isBengali ? 'অগ্রিম নিশ্চিত করুন' : 'Confirm Advance')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Profile Modal */}
      <Modal
        isOpen={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        title={isBengali ? 'কৃষকের বিবরণ পরিবর্তন করুন' : 'Edit Farmer Profile'}
      >
        <form onSubmit={handleUpdateFarmer} className="space-y-4">
          {editError && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{editError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {isBengali ? 'কৃষকের নাম *' : 'Farmer Name *'}
              </label>
              <Input
                type="text"
                required
                value={editData.name}
                onChange={(e) => setEditData({ ...editData, name: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {isBengali ? 'মোবাইল নম্বর *' : 'Mobile Number *'}
              </label>
              <Input
                type="tel"
                required
                value={editData.mobileNumber}
                onChange={(e) => setEditData({ ...editData, mobileNumber: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {isBengali ? 'গ্রাম *' : 'Village *'}
              </label>
              <Input
                type="text"
                required
                value={editData.village}
                onChange={(e) => setEditData({ ...editData, village: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {isBengali ? 'রেফারেন্স' : 'Reference Person'}
              </label>
              <Input
                type="text"
                value={editData.reference}
                onChange={(e) => setEditData({ ...editData, reference: e.target.value })}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {isBengali ? 'ঠিকানা' : 'Address'}
            </label>
            <Input
              type="text"
              value={editData.address}
              onChange={(e) => setEditData({ ...editData, address: e.target.value })}
            />
          </div>

          <div className="pt-2 border-t border-slate-100">
            <h4 className="text-xs font-bold text-slate-600 mb-2">
              {isBengali ? 'ব্যাংক ও অনলাইন বিবরণ (ঐচ্ছিক)' : 'Bank Details (Optional)'}
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                placeholder="Bank Name"
                value={editData.bankName}
                onChange={(e) => setEditData({ ...editData, bankName: e.target.value })}
              />
              <Input
                placeholder="Account Number"
                value={editData.accountNumber}
                onChange={(e) => setEditData({ ...editData, accountNumber: e.target.value })}
              />
              <Input
                placeholder="IFSC Code"
                value={editData.ifsc}
                onChange={(e) => setEditData({ ...editData, ifsc: e.target.value })}
              />
              <Input
                placeholder="UPI ID"
                value={editData.upiId}
                onChange={(e) => setEditData({ ...editData, upiId: e.target.value })}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditModalOpen(false)}
              disabled={editLoading}
            >
              {isBengali ? 'বাতিল' : 'Cancel'}
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={editLoading}
            >
              {editLoading
                ? (isBengali ? 'সংরক্ষণ হচ্ছে...' : 'Saving...')
                : (isBengali ? 'পরিবর্তন সংরক্ষণ করুন' : 'Save Changes')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Printable Statement Modal (POS Thermal 80mm & A4 formats matching authentic shop cash memo) */}
      {printModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 print:p-0 print:bg-white print:static">
          <div className="relative w-full max-w-4xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden print:shadow-none print:border-none print:max-w-none print:w-full">
            {/* Action Bar (Hidden when printed) */}
            <div className="flex flex-wrap items-center justify-between px-6 py-4 bg-slate-50 border-b border-slate-200 print:hidden gap-3">
              <div className="flex items-center gap-2">
                <Printer className="w-5 h-5 text-emerald-600" />
                <h2 className="font-bold text-slate-800 text-sm sm:text-base">
                  {isBengali ? 'কৃষক অগ্রিম ও ধান খাতা প্রিন্ট' : 'Farmer Advance & Paddy Khata Print'}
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
                    <span>{isBengali ? 'A4 স্টেটমেন্ট' : 'A4 Statement'}</span>
                  </button>
                </div>

                <Button
                  variant="primary"
                  icon={Printer}
                  onClick={() => window.print()}
                  size="sm"
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                >
                  {isBengali ? 'প্রিন্ট করুন (Print)' : 'Print Now'}
                </Button>
                <button
                  type="button"
                  onClick={() => setPrintModalOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Printable Body */}
            <div className="p-4 sm:p-6 max-h-[85vh] overflow-y-auto print:max-h-none print:overflow-visible print:p-0 text-slate-800 text-xs">
              {printFormat === 'THERMAL' ? (
                /* ========================================================================= */
                /* 1. POS THERMAL RECEIPT (80mm)                                             */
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
                          কৃষক খাতা মেমো
                        </span>
                        <div className="text-right text-[10px] font-bold text-slate-800">
                          <div>M - 8348451793</div>
                          <div>9735647486 (পঙ্কজ)</div>
                          <div>8927797623</div>
                        </div>
                      </div>

                      {/* Main Business Name */}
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
                        *** FARMER PADDY & ADVANCE MEMO ***
                      </div>
                      <div className="text-center text-[10px] font-bold text-slate-800">
                        *** ধান চাষী অগ্রিম ও হিসাব বিবরণী ***
                      </div>
                      <div className="border-b border-dashed border-slate-600 my-1.5"></div>
                    </div>

                    {/* Farmer Details */}
                    <div className="space-y-1 text-[11px]">
                      <div className="flex justify-between">
                        <span>DATE:</span>
                        <span>{new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>FARMER ID:</span>
                        <span className="font-bold">{farmer.farmerId}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>NAME:</span>
                        <span className="font-bold truncate max-w-[170px]">{farmer.name}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>VILLAGE:</span>
                        <span className="font-bold">{farmer.village}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>MOBILE:</span>
                        <span>{farmer.mobileNumber}</span>
                      </div>
                    </div>

                    <div className="border-b border-dashed border-slate-400 my-2"></div>

                    {/* KPI Balance Summary */}
                    <div className="bg-slate-50 p-2 border border-dashed border-slate-400 rounded text-[11px] space-y-1">
                      <div className="flex justify-between font-bold text-slate-800">
                        <span>TOTAL ADVANCE GIVEN:</span>
                        <span>₹{Number(kpis.totalAdvanceGiven || 0).toLocaleString('en-IN')}</span>
                      </div>
                      <div className="flex justify-between text-slate-700">
                        <span>ADVANCE ADJUSTED:</span>
                        <span>₹{Number(kpis.totalAdvanceAdjusted || 0).toLocaleString('en-IN')}</span>
                      </div>
                      <div className="flex justify-between font-bold text-amber-700 pt-1 border-t border-slate-300">
                        <span>ACTIVE ADVANCE BALANCE:</span>
                        <span>₹{Number(kpis.currentAdvanceBalance || 0).toLocaleString('en-IN')}</span>
                      </div>
                      <div className="flex justify-between text-slate-700 pt-1">
                        <span>TOTAL PADDY SUPPLIED:</span>
                        <span>{kpis.totalPaddyQuintals} Qtl ({kpis.totalPaddySuppliedKg} KG)</span>
                      </div>
                      <div className="flex justify-between font-bold text-rose-700 pt-1 border-t border-slate-300">
                        <span>NET PAYABLE TO FARMER:</span>
                        <span>₹{Number(kpis.outstandingPayableBalance || 0).toLocaleString('en-IN')}</span>
                      </div>
                    </div>

                    <div className="border-b border-dashed border-slate-400 my-2"></div>

                    {/* Recent Ledger Lines */}
                    <div className="text-[10px] font-bold uppercase mb-1">
                      RECENT ADVANCE & PADDY TRANSACTIONS:
                    </div>
                    <div className="space-y-1 text-[10px]">
                      {ledgerChronological.slice(-8).map((it) => (
                        <div key={it._id} className="flex justify-between border-b border-dotted border-slate-300 pb-0.5">
                          <div>
                            <span className="font-bold">{it.referenceNumber}</span>
                            <span className="text-[9px] text-slate-600 block">{new Date(it.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}</span>
                          </div>
                          <div className="text-right">
                            <span className="font-bold">
                              {it.debit > 0 ? `+₹${Number(it.debit).toLocaleString('en-IN')}` : `-₹${Number(it.credit || 0).toLocaleString('en-IN')}`}
                            </span>
                            <span className="text-[9px] text-slate-600 block">Bal: ₹{Number(it.runningAdvance || 0).toLocaleString('en-IN')}</span>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Footer Signatures */}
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
                /* 2. FULL A4 COMMERCIAL STATEMENT                                           */
                /* ========================================================================= */
                <div className="p-4 sm:p-6 bg-white font-sans text-slate-900">
                  {/* Full Header Strip */}
                  <div className="border-b-2 border-slate-900 pb-4 mb-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <span className="bg-emerald-900 text-white text-[11px] font-bold px-2 py-0.5 rounded uppercase tracking-wider">
                          ধান ক্রয় ও চাষী অগ্রিম খাতা বিবরণী
                        </span>
                        <h1 className="text-2xl font-black text-slate-900 mt-1">মা বিশালাক্ষী এন্টারপ্রাইজ</h1>
                        <h2 className="text-xs font-bold text-slate-700 tracking-wider">MA BISHALAXMI ENTERPRISE</h2>
                        <p className="text-xs font-semibold text-slate-800 mt-0.5">বিল্ডিং মেটেরিয়ালস, ধান ও জেনারেল সাপ্লায়ার্স</p>
                        <p className="text-xs font-medium text-slate-700">প্রোঃ- বিপ্লব মাইতি, / পরিঃ- পঙ্কজ মাইতি</p>
                        <p className="text-xs text-slate-600">স্থান ঃ- রাক্ষসখালী হাইস্কুল বাজার, পাথরপ্রতিমা, দঃ ২৪ পরগণা - ৭৪৩৩৭১</p>
                      </div>
                      <div className="text-right text-xs font-medium text-slate-700 space-y-0.5">
                        <div className="font-bold text-slate-900">মোবাইল নম্বর:</div>
                        <div>8348451793</div>
                        <div>9735647486 (পঙ্কজ)</div>
                        <div>8927797623</div>
                        <div className="pt-2 text-[11px] text-slate-500">
                          তারিখ: {new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' })}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Farmer Details Box */}
                  <div className="grid grid-cols-2 gap-4 p-3 bg-slate-50 rounded-lg border border-slate-200 mb-6 text-xs">
                    <div>
                      <div className="text-slate-500 font-bold uppercase text-[10px]">কৃষকের বিবরণ (Farmer Info)</div>
                      <div className="font-bold text-sm text-slate-900 mt-0.5">{farmer.name}</div>
                      <div className="text-slate-600">গ্রাম: <span className="font-semibold text-slate-800">{farmer.village}</span></div>
                      <div className="text-slate-600">মোবাইল: <span className="font-semibold text-slate-800">{farmer.mobileNumber}</span></div>
                      {farmer.reference && (
                        <div className="text-slate-600">রেফারেন্স: <span className="font-semibold text-slate-800">{farmer.reference}</span></div>
                      )}
                    </div>
                    <div>
                      <div className="text-slate-500 font-bold uppercase text-[10px]">খাতা পরিচিতি (Account Info)</div>
                      <div className="font-mono font-bold text-emerald-800 mt-0.5">ID: {farmer.farmerId}</div>
                      {farmer.bankDetails?.bankName && (
                        <div className="text-slate-600">ব্যাংক: <span className="font-semibold text-slate-800">{farmer.bankDetails.bankName} (A/C: {farmer.bankDetails.accountNumber})</span></div>
                      )}
                      {farmer.bankDetails?.upiId && (
                        <div className="text-slate-600">UPI: <span className="font-semibold text-slate-800 font-mono">{farmer.bankDetails.upiId}</span></div>
                      )}
                    </div>
                  </div>

                  {/* Full Ledger Table */}
                  <div className="mb-6">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                      সম্পূর্ণ লেনদেন খাতা বিবরণী (Chronological Ledger)
                    </h3>
                    <table className="w-full text-left border-collapse border border-slate-300 text-xs">
                      <thead>
                        <tr className="bg-slate-100 text-slate-800 font-bold border-b border-slate-300">
                          <th className="py-2 px-3 border-r border-slate-300">তারিখ</th>
                          <th className="py-2 px-3 border-r border-slate-300">ভাউচার নং</th>
                          <th className="py-2 px-3 border-r border-slate-300">বিবরণ</th>
                          <th className="py-2 px-3 border-r border-slate-300 text-right">অগ্রিম প্রদান (Dr)</th>
                          <th className="py-2 px-3 border-r border-slate-300 text-right">ধান সরবরাহ মূল্য (Cr)</th>
                          <th className="py-2 px-3 text-right">রানিং ব্যালেন্স</th>
                        </tr>
                      </thead>
                      <tbody>
                        {ledgerChronological.map((row) => (
                          <tr key={row._id} className="border-b border-slate-200">
                            <td className="py-2 px-3 border-r border-slate-200">
                              {new Date(row.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                            </td>
                            <td className="py-2 px-3 border-r border-slate-200 font-mono font-bold">
                              {row.referenceNumber}
                            </td>
                            <td className="py-2 px-3 border-r border-slate-200">
                              {row.description}
                            </td>
                            <td className="py-2 px-3 border-r border-slate-200 text-right font-bold text-emerald-700">
                              {row.debit > 0 ? `₹${Number(row.debit).toLocaleString('en-IN')}` : '—'}
                            </td>
                            <td className="py-2 px-3 border-r border-slate-200 text-right font-bold text-purple-700">
                              {row.credit > 0 ? `₹${Number(row.credit).toLocaleString('en-IN')}` : '—'}
                            </td>
                            <td className="py-2 px-3 text-right font-mono font-bold">
                              ₹{Number(row.runningAdvance || 0).toLocaleString('en-IN')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Summary Box */}
                  <div className="flex justify-end mb-8">
                    <div className="w-72 bg-slate-50 p-3 rounded border border-slate-300 space-y-1.5 text-xs">
                      <div className="flex justify-between text-slate-700">
                        <span>মোট অগ্রিম প্রদান:</span>
                        <span className="font-bold">₹{Number(kpis.totalAdvanceGiven || 0).toLocaleString('en-IN')}</span>
                      </div>
                      <div className="flex justify-between text-slate-700">
                        <span>সমন্বিত অগ্রিম:</span>
                        <span className="font-bold">₹{Number(kpis.totalAdvanceAdjusted || 0).toLocaleString('en-IN')}</span>
                      </div>
                      <div className="flex justify-between font-bold text-amber-700 pt-1 border-t border-slate-300">
                        <span>বর্তমান সক্রিয় অগ্রিম (Asset):</span>
                        <span>₹{Number(kpis.currentAdvanceBalance || 0).toLocaleString('en-IN')}</span>
                      </div>
                      <div className="flex justify-between font-bold text-rose-700 pt-1 border-t border-slate-300">
                        <span>বাকি প্রদেয় দেনা (Payable):</span>
                        <span>₹{Number(kpis.outstandingPayableBalance || 0).toLocaleString('en-IN')}</span>
                      </div>
                    </div>
                  </div>

                  {/* Signatures */}
                  <div className="pt-12 flex justify-between text-xs">
                    <div className="text-center w-48 border-t border-slate-800 pt-1">
                      <div className="font-bold">কৃষকের স্বাক্ষর</div>
                      <div className="text-[10px] text-slate-500">Farmer Signature</div>
                    </div>
                    <div className="text-center w-48 border-t border-slate-800 pt-1">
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

export default FarmerProfilePage;
