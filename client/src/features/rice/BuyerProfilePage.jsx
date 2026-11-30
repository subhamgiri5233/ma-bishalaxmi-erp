import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft,
  Building2,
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
  Truck,
  X,
  Edit2
} from 'lucide-react';
import { riceService } from '../../services/riceService';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Modal from '../../components/common/Modal';
import Badge from '../../components/common/Badge';

const BuyerProfilePage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const isBengali = i18n.language === 'bn';

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  // Print Statement Modal
  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [printFormat, setPrintFormat] = useState('THERMAL'); // 'THERMAL' or 'A4'

  // Edit Buyer Modal
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editData, setEditData] = useState({
    name: '',
    businessName: '',
    mobileNumber: '',
    address: '',
    destinationCity: '',
    gstin: '',
    notes: '',
    status: 'ACTIVE'
  });
  const [editLoading, setEditLoading] = useState(false);
  const [editError, setEditError] = useState('');

  const fetchProfile = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await riceService.getBuyerProfile360(id);
      if (res.success && res.data) {
        setData(res.data);
        const b = res.data.buyer;
        setEditData({
          name: b.name || '',
          businessName: b.businessName || '',
          mobileNumber: b.mobileNumber || '',
          address: b.address || '',
          destinationCity: b.destinationCity || '',
          gstin: b.gstin || '',
          notes: b.notes || '',
          status: b.status || 'ACTIVE'
        });
      } else {
        setError(res.message || 'Failed to load buyer record');
      }
    } catch (err) {
      console.error('Failed to load buyer profile:', err);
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

  const handleUpdateBuyer = async (e) => {
    e.preventDefault();
    setEditError('');

    if (!editData.name.trim() || !editData.mobileNumber.trim()) {
      setEditError(isBengali ? 'ক্রেতার নাম ও মোবাইল নম্বর আবশ্যক' : 'Name and Mobile are required');
      return;
    }

    try {
      setEditLoading(true);
      const res = await riceService.updateBuyer(id, editData);
      if (res.success) {
        setEditModalOpen(false);
        await fetchProfile();
      } else {
        setEditError(res.message || 'Failed to update buyer');
      }
    } catch (err) {
      setEditError(err.response?.data?.message || 'Server error while updating buyer');
    } finally {
      setEditLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-slate-500">
        <RefreshCw className="w-8 h-8 animate-spin mb-3 text-purple-600" />
        <p className="text-sm font-medium">
          {isBengali ? 'ক্রেতার ৩৬০° খাতা লোড হচ্ছে...' : 'Loading Buyer 360° Profile & Khata...'}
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
            {isBengali ? 'ক্রেতার তথ্য পাওয়া যায়নি' : 'Buyer Record Not Found'}
          </h2>
          <p className="text-sm text-slate-600 mb-6">{error || 'Unknown error'}</p>
          <Button variant="outline" onClick={() => navigate('/rice/buyers')}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            {isBengali ? 'ক্রেতা তালিকায় ফিরে যান' : 'Back to Buyers List'}
          </Button>
        </Card>
      </div>
    );
  }

  const { buyer, kpis, sales, ledger, ledgerChronological } = data;

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/rice/buyers')}
            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-purple-700 uppercase tracking-wider bg-purple-50 px-2 py-0.5 rounded-md border border-purple-200">
                {buyer.buyerId}
              </span>
              <span className={`text-xs px-2 py-0.5 rounded-md font-semibold ${
                buyer.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-700'
              }`}>
                {buyer.status}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 mt-1">
              {buyer.name} {buyer.businessName && <span className="text-slate-500 text-lg font-normal">({buyer.businessName})</span>}
            </h1>
            <p className="text-xs text-slate-500 flex items-center gap-3 mt-1">
              {buyer.destinationCity && (
                <span className="flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                  {buyer.destinationCity}
                </span>
              )}
              <span className="flex items-center gap-1">
                <Phone className="w-3.5 h-3.5 text-slate-400" />
                {buyer.mobileNumber}
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setEditModalOpen(true)}
            className="border-slate-300 text-slate-700 hover:bg-slate-50"
          >
            <Edit2 className="w-4 h-4 mr-1.5 text-slate-500" />
            {isBengali ? 'এডিট' : 'Edit'}
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setPrintModalOpen(true)}
            className="border-slate-300 text-slate-700 hover:bg-slate-50"
          >
            <Printer className="w-4 h-4 mr-1.5 text-purple-600" />
            {isBengali ? 'খাতা প্রিন্ট' : 'Print Khata'}
          </Button>
        </div>
      </div>

      {/* 4 Financial KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* 1. Outstanding Due Balance */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs border-l-4 border-l-rose-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              {isBengali ? 'মোট বাকি পাওনা' : 'Receivable Balance'}
            </span>
            <CreditCard className="w-5 h-5 text-rose-500" />
          </div>
          <div className="text-2xl font-black text-rose-600 mt-2">
            ₹{Number(kpis.outstandingDueBalance || 0).toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {kpis.outstandingDueBalance > 0
              ? (isBengali ? 'ক্রেতার কাছে বকেয়া পাওনা রয়েছে' : 'Credit balance to collect')
              : (isBengali ? 'কোনো বাকি নেই' : 'All clear')}
          </p>
        </div>

        {/* 2. Total Purchases Value */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs border-l-4 border-l-purple-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              {isBengali ? 'মোট বিক্রয় মূল্য' : 'Total Sales'}
            </span>
            <FileText className="w-5 h-5 text-purple-600" />
          </div>
          <div className="text-2xl font-black text-purple-700 mt-2">
            ₹{Number(kpis.totalPurchasesValue || 0).toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {isBengali ? 'মোট বিক্রয় কারবার' : 'Lifetime wholesale turnover'}
          </p>
        </div>

        {/* 3. Total Payments Collected */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs border-l-4 border-l-emerald-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              {isBengali ? 'মোট সংগৃহীত টাকা' : 'Total Paid'}
            </span>
            <Wallet className="w-5 h-5 text-emerald-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 mt-2">
            ₹{Number(kpis.totalPaymentsMade || 0).toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {isBengali ? 'আদায়কৃত নগদ ও ব্যাংক অর্থ' : 'Collected payments'}
          </p>
        </div>

        {/* 4. Total Paddy Purchased */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs border-l-4 border-l-blue-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              {isBengali ? 'মোট কেনা ধান' : 'Paddy Purchased'}
            </span>
            <Scale className="w-5 h-5 text-blue-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 mt-2">
            {kpis.totalPaddyPurchasedQuintals} <span className="text-sm font-semibold text-slate-500">Qtl</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {Number(kpis.totalPaddyPurchasedKg || 0).toLocaleString('en-IN')} KG {isBengali ? 'মোট ওজন' : 'total weight'}
          </p>
        </div>
      </div>

      {/* Chronological Khata Ledger Table */}
      <Card className="overflow-hidden border border-slate-200 bg-white">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {isBengali ? 'ক্রেতার পাইকারি চালান ও বাকি খাতা বিবরণী' : 'Buyer Running Khata & Ledger'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {ledger.length} {isBengali ? 'টি লেনদেন রেকর্ড' : 'transactions recorded'}
            </p>
          </div>
        </div>

        {ledger.length === 0 ? (
          <div className="py-16 text-center text-slate-500 text-xs">
            {isBengali ? 'কোনো লেনদেন রেকর্ড পাওয়া যায়নি' : 'No transactions recorded yet'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                  <th className="py-3 px-4">{isBengali ? 'তারিখ' : 'Date'}</th>
                  <th className="py-3 px-4">{isBengali ? 'চালান #' : 'Invoice #'}</th>
                  <th className="py-3 px-4">{isBengali ? 'বিবরণ' : 'Description'}</th>
                  <th className="py-3 px-4 text-right text-purple-700">{isBengali ? 'বিক্রয় মূল্য (Dr)' : 'Sale Value (Dr)'}</th>
                  <th className="py-3 px-4 text-right text-emerald-700">{isBengali ? 'পরিশোধিত (Cr)' : 'Paid (Cr)'}</th>
                  <th className="py-3 px-4 text-right font-bold text-slate-900">{isBengali ? 'রানিং বাকি' : 'Running Due'}</th>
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
                      {item.vehicleNumber && (
                        <div className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5">
                          <span>গাড়ি: {item.vehicleNumber}</span>
                          {item.destination && <span>• গন্তব্য: {item.destination}</span>}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap font-bold text-purple-700">
                      ₹{Number(item.debit || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap font-bold text-emerald-600">
                      {item.credit > 0 ? `₹${Number(item.credit).toLocaleString('en-IN')}` : '—'}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap font-bold font-mono text-slate-900 bg-slate-50/50">
                      ₹{Number(item.runningDue || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        item.status === 'PAID'
                          ? 'bg-emerald-100 text-emerald-800'
                          : item.status === 'PARTIALLY_PAID'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-rose-100 text-rose-800'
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

      {/* Edit Buyer Modal */}
      <Modal
        isOpen={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        title={isBengali ? 'ক্রেতার তথ্য পরিবর্তন' : 'Edit Buyer Details'}
      >
        <form onSubmit={handleUpdateBuyer} className="space-y-4">
          {editError && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{editError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {isBengali ? 'ক্রেতার নাম *' : 'Buyer Name *'}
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
                {isBengali ? 'প্রতিষ্ঠানের নাম' : 'Business Name'}
              </label>
              <Input
                type="text"
                value={editData.businessName}
                onChange={(e) => setEditData({ ...editData, businessName: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {isBengali ? 'গন্তব্য শহর' : 'Destination City'}
              </label>
              <Input
                type="text"
                value={editData.destinationCity}
                onChange={(e) => setEditData({ ...editData, destinationCity: e.target.value })}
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
              {editLoading ? (isBengali ? 'সংরক্ষণ হচ্ছে...' : 'Saving...') : (isBengali ? 'সংরক্ষণ করুন' : 'Save Changes')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Printable Statement Modal */}
      {printModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 print:p-0 print:bg-white print:static">
          <div className="relative w-full max-w-4xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden print:shadow-none print:border-none print:max-w-none print:w-full">
            <div className="flex flex-wrap items-center justify-between px-6 py-4 bg-slate-50 border-b border-slate-200 print:hidden gap-3">
              <div className="flex items-center gap-2">
                <Printer className="w-5 h-5 text-purple-600" />
                <h2 className="font-bold text-slate-800 text-sm sm:text-base">
                  {isBengali ? 'ক্রেতার বাকি খাতা প্রিন্ট' : 'Buyer Due Ledger Print'}
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="primary"
                  icon={Printer}
                  onClick={() => window.print()}
                  size="sm"
                  className="bg-purple-600 hover:bg-purple-700 text-white font-bold"
                >
                  {isBengali ? 'প্রিন্ট করুন' : 'Print Now'}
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

            <div className="p-6 bg-white font-sans text-slate-900 max-w-3xl mx-auto">
              <div className="border-b-2 border-slate-900 pb-3 mb-4">
                <div className="flex justify-between items-start">
                  <div>
                    <span className="bg-purple-900 text-white text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider">
                      ধান পাইকারি খাতা বিবরণী (Buyer Due Statement)
                    </span>
                    <h1 className="text-2xl font-black text-slate-900 mt-1">মা বিশালাক্ষী এন্টারপ্রাইজ</h1>
                    <h2 className="text-xs font-bold text-slate-700">MA BISHALAXMI ENTERPRISE</h2>
                    <p className="text-[11px] font-medium text-slate-700">বিল্ডিং মেটেরিয়ালস, ধান ও জেনারেল সাপ্লায়ার্স</p>
                    <p className="text-[11px] text-slate-600">স্থান ঃ- রাক্ষসখালী হাইস্কুল বাজার, পাথরপ্রতিমা, দঃ ২৪ পরগণা - ৭৪৩৩৭১</p>
                  </div>
                  <div className="text-right text-xs text-slate-700">
                    <div className="font-bold text-slate-900">তারিখ: {new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</div>
                    <div className="text-[11px] text-slate-500 mt-1">ফোন: 8348451793 / 9735647486</div>
                  </div>
                </div>
              </div>

              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 mb-4 text-xs">
                <div className="text-slate-500 font-bold uppercase text-[10px]">ক্রেতার বিবরণ (Buyer Details)</div>
                <div className="font-bold text-sm text-slate-900 mt-0.5">{buyer.name} {buyer.businessName ? `(${buyer.businessName})` : ''}</div>
                <div className="text-slate-600">গন্তব্য / শহর: <span className="font-semibold text-slate-800">{buyer.destinationCity || '—'}</span></div>
                <div className="text-slate-600">মোবাইল: <span className="font-semibold text-slate-800">{buyer.mobileNumber}</span></div>
              </div>

              <table className="w-full text-left border-collapse border border-slate-300 text-xs mb-4">
                <thead>
                  <tr className="bg-slate-100 text-slate-800 font-bold border-b border-slate-300">
                    <th className="py-2 px-3 border-r border-slate-300">তারিখ</th>
                    <th className="py-2 px-3 border-r border-slate-300">চালান নং</th>
                    <th className="py-2 px-3 border-r border-slate-300">বিবরণ</th>
                    <th className="py-2 px-3 border-r border-slate-300 text-right">বিক্রয় মূল্য</th>
                    <th className="py-2 px-3 border-r border-slate-300 text-right">আদায়কৃত টাকা</th>
                    <th className="py-2 px-3 text-right">রানিং বাকি</th>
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
                      <td className="py-2 px-3 border-r border-slate-200 text-right font-bold text-purple-700">
                        ₹{Number(row.debit || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="py-2 px-3 border-r border-slate-200 text-right font-bold text-emerald-700">
                        {row.credit > 0 ? `₹${Number(row.credit).toLocaleString('en-IN')}` : '—'}
                      </td>
                      <td className="py-2 px-3 text-right font-bold font-mono text-slate-900">
                        ₹{Number(row.runningDue || 0).toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="flex justify-end mb-6">
                <div className="w-72 bg-slate-50 p-3 rounded border border-slate-300 space-y-1.5 text-xs">
                  <div className="flex justify-between text-slate-700">
                    <span>মোট বিক্রয়:</span>
                    <span className="font-bold">₹{Number(kpis.totalPurchasesValue || 0).toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between text-slate-700">
                    <span>মোট আদায়:</span>
                    <span className="font-bold">₹{Number(kpis.totalPaymentsMade || 0).toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between font-black text-rose-700 pt-1 border-t border-slate-300 text-sm">
                    <span>বর্তমান বাকি পাওনা (Due):</span>
                    <span>₹{Number(kpis.outstandingDueBalance || 0).toLocaleString('en-IN')}</span>
                  </div>
                </div>
              </div>

              <div className="pt-16 flex justify-between text-xs">
                <div className="text-center w-44 border-t border-slate-800 pt-1">
                  <div className="font-bold">ক্রেতার স্বাক্ষর</div>
                  <div className="text-[10px] text-slate-500">Buyer Signature</div>
                </div>
                <div className="text-center w-44 border-t border-slate-800 pt-1">
                  <div className="font-bold">মা বিশালাক্ষী এন্টারপ্রাইজ</div>
                  <div className="text-[10px] text-slate-500">Authorized Signatory</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default BuyerProfilePage;
