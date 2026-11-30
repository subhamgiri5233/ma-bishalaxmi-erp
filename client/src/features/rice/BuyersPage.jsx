import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Users,
  Plus,
  Search,
  Phone,
  ArrowRight,
  RefreshCw,
  Wallet,
  Building2,
  MapPin,
  CreditCard,
  FileText,
  AlertCircle,
  Truck,
  ExternalLink
} from 'lucide-react';
import { riceService } from '../../services/riceService';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Modal from '../../components/common/Modal';
import Badge from '../../components/common/Badge';

const BuyersPage = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const isBengali = i18n.language === 'bn';

  const [buyers, setBuyers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [destinationFilter, setDestinationFilter] = useState('');
  const [hasDueOnly, setHasDueOnly] = useState(false);
  const [summary, setSummary] = useState({
    totalDueSum: 0,
    totalSalesSum: 0,
    totalPaidSum: 0,
    totalPaddyKgSum: 0,
    totalPaddyQuintals: 0
  });

  // Add Buyer Modal
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    businessName: '',
    mobileNumber: '',
    address: '',
    destinationCity: '',
    gstin: '',
    notes: ''
  });
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState('');

  const fetchBuyers = async () => {
    try {
      setLoading(true);
      const params = {};
      if (search) params.search = search;
      if (destinationFilter) params.destinationCity = destinationFilter;
      if (hasDueOnly) params.hasDue = true;

      const res = await riceService.getBuyers(params);
      if (res.success && res.data) {
        setBuyers(res.data.buyers || []);
        if (res.data.summary) {
          setSummary(res.data.summary);
        }
      }
    } catch (err) {
      console.error('Failed to fetch buyers:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBuyers();
  }, [search, destinationFilter, hasDueOnly]);

  const handleCreateBuyer = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!formData.name.trim()) {
      setFormError(isBengali ? 'ক্রেতার নাম আবশ্যক' : 'Buyer name is required');
      return;
    }

    if (!formData.mobileNumber.trim()) {
      setFormError(isBengali ? 'মোবাইল নম্বর আবশ্যক' : 'Mobile number is required');
      return;
    }

    try {
      setFormLoading(true);
      const res = await riceService.createBuyer(formData);
      if (res.success) {
        setIsAddModalOpen(false);
        setFormData({
          name: '',
          businessName: '',
          mobileNumber: '',
          address: '',
          destinationCity: '',
          gstin: '',
          notes: ''
        });
        await fetchBuyers();
      } else {
        setFormError(res.message || 'Failed to create buyer');
      }
    } catch (err) {
      setFormError(err.response?.data?.message || 'Server error while creating buyer');
    } finally {
      setFormLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 shadow-2xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-purple-700 uppercase tracking-wider bg-purple-50 px-2 py-0.5 rounded-md border border-purple-200">
              {isBengali ? 'ধান পাইকারি ক্রেতা' : 'Wholesale Buyers'}
            </span>
            <span className="text-xs font-semibold text-slate-500">
              {isBengali ? 'দূরবর্তী ও স্থানীয় পাইকার খাতা' : 'B2B Rice & Paddy Clients'}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 mt-1 flex items-center gap-2">
            <Building2 className="w-6 h-6 text-purple-600" />
            {isBengali ? 'পাইকারি ক্রেতা তালিকা ও বাকি খাতা' : 'Wholesale Paddy Buyer Directory & Ledgers'}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {isBengali
              ? 'দূর-দূরান্তের চালকল বা বড় পাইকারি ক্রেতাদের প্রোফাইল, পরিবহন ও বকেয়া হিসাব'
              : 'Directory of long-distance wholesale paddy buyers, credit accounts, and running ledgers'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={fetchBuyers}
            disabled={loading}
            className="border-slate-300 text-slate-700"
          >
            <RefreshCw className={`w-4 h-4 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
            {isBengali ? 'রিফ্রেশ' : 'Refresh'}
          </Button>

          <Button
            variant="primary"
            size="sm"
            onClick={() => setIsAddModalOpen(true)}
            className="bg-purple-600 hover:bg-purple-700 text-white font-bold"
          >
            <Plus className="w-4 h-4 mr-1.5" />
            {isBengali ? 'নতুন ক্রেতা যোগ করুন' : 'Add Wholesale Buyer'}
          </Button>
        </div>
      </div>

      {/* 4 Summary Statistics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* 1. Total Outstanding Receivable */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs border-l-4 border-l-rose-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              {isBengali ? 'মোট বাকি পাওনা (Due)' : 'Outstanding Receivables'}
            </span>
            <CreditCard className="w-5 h-5 text-rose-500" />
          </div>
          <div className="text-2xl font-black text-rose-600 mt-2">
            ₹{Number(summary.totalDueSum || 0).toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {isBengali ? 'ক্রেতাদের কাছে মোট বাকি পাওনা' : 'Total credit balance to collect'}
          </p>
        </div>

        {/* 2. Total Wholesale Sales */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs border-l-4 border-l-purple-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              {isBengali ? 'মোট পাইকারি বিক্রয়' : 'Gross Sales Value'}
            </span>
            <FileText className="w-5 h-5 text-purple-600" />
          </div>
          <div className="text-2xl font-black text-purple-700 mt-2">
            ₹{Number(summary.totalSalesSum || 0).toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {isBengali ? 'ক্রেতাদের মোট বিক্রিত মূল্য' : 'Lifetime wholesale turnover'}
          </p>
        </div>

        {/* 3. Total Payments Collected */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs border-l-4 border-l-emerald-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              {isBengali ? 'মোট সংগৃহীত পেমেন্ট' : 'Total Payments Collected'}
            </span>
            <Wallet className="w-5 h-5 text-emerald-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 mt-2">
            ₹{Number(summary.totalPaidSum || 0).toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {isBengali ? 'নগদ ও ব্যাংকে আদায়কৃত অর্থ' : 'Cash & bank settlements'}
          </p>
        </div>

        {/* 4. Total Paddy Dispatched */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs border-l-4 border-l-blue-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              {isBengali ? 'মোট সরবরাহকৃত ধান' : 'Paddy Dispatched'}
            </span>
            <Truck className="w-5 h-5 text-blue-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 mt-2">
            {summary.totalPaddyQuintals} <span className="text-sm font-semibold text-slate-500">Qtl</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {summary.totalPaddyKgSum.toLocaleString('en-IN')} KG {isBengali ? 'মোট ওজন' : 'total weight'}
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
              placeholder={isBengali ? 'ক্রেতার নাম, ব্যবসা বা শহর দিয়ে খুঁজুন...' : 'Search buyer, business, or destination...'}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 text-xs"
            />
          </div>

          <div>
            <Input
              type="text"
              placeholder={isBengali ? 'গন্তব্য শহর দিয়ে ফিল্টার (যেমন: মেদিনীপুর, হাওড়া)...' : 'Filter by destination city...'}
              value={destinationFilter}
              onChange={(e) => setDestinationFilter(e.target.value)}
              className="text-xs"
            />
          </div>

          <div className="flex items-center">
            <label className="text-xs font-bold text-slate-700 flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={hasDueOnly}
                onChange={(e) => setHasDueOnly(e.target.checked)}
                className="w-4 h-4 text-purple-600 rounded"
              />
              <span>{isBengali ? 'শুধুমাত্র বাকি দেনা থাকা ক্রেতা' : 'Only Buyers with Outstanding Due'}</span>
            </label>
          </div>
        </div>
      </Card>

      {/* Buyers Table */}
      <Card className="overflow-hidden border border-slate-200 bg-white">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {isBengali ? 'পাইকারি ক্রেতা তালিকা' : 'Wholesale Buyers Directory'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {buyers.length} {isBengali ? 'জন ক্রেতা নথিভুক্ত' : 'buyers cataloged'}
            </p>
          </div>
        </div>

        {loading ? (
          <div className="py-16 text-center text-slate-500">
            <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-2 text-purple-600" />
            <p className="text-xs font-medium">{isBengali ? 'ক্রেতা তালিকা লোড হচ্ছে...' : 'Loading buyers...'}</p>
          </div>
        ) : buyers.length === 0 ? (
          <div className="py-16 text-center text-slate-500">
            <Building2 className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700">
              {isBengali ? 'কোনো ক্রেতা পাওয়া যায়নি' : 'No buyers found'}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              {isBengali ? 'নতুন ক্রেতা যুক্ত করতে উপরের বাটনে ক্লিক করুন।' : 'Click "Add Wholesale Buyer" to register a client.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                  <th className="py-3 px-4">{isBengali ? 'ক্রেতা ID' : 'Buyer ID'}</th>
                  <th className="py-3 px-4">{isBengali ? 'নাম ও ব্যবসা' : 'Name & Business'}</th>
                  <th className="py-3 px-4">{isBengali ? 'মোবাইল ও ঠিকানা' : 'Contact & Destination'}</th>
                  <th className="py-3 px-4 text-right">{isBengali ? 'মোট বিক্রয় (₹)' : 'Total Purchases'}</th>
                  <th className="py-3 px-4 text-right text-emerald-700">{isBengali ? 'মোট আদায় (₹)' : 'Total Paid'}</th>
                  <th className="py-3 px-4 text-right text-rose-700">{isBengali ? 'বাকি পাওনা (₹)' : 'Due Balance'}</th>
                  <th className="py-3 px-4 text-center">{isBengali ? 'স্ট্যাটাস' : 'Status'}</th>
                  <th className="py-3 px-4 text-right">{isBengali ? 'অ্যাকশন' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {buyers.map((b) => (
                  <tr key={b._id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 whitespace-nowrap font-mono font-bold text-purple-700">
                      {b.buyerId}
                    </td>
                    <td className="py-3.5 px-4">
                      <Link
                        to={`/rice/buyers/${b._id}`}
                        className="font-bold text-slate-900 hover:text-purple-700 flex items-center gap-1.5"
                      >
                        <span>{b.name}</span>
                        <ExternalLink className="w-3 h-3 text-slate-400" />
                      </Link>
                      {b.businessName && (
                        <div className="text-[11px] text-slate-600 font-medium">{b.businessName}</div>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-1.5 text-slate-700 font-semibold">
                        <Phone className="w-3 h-3 text-slate-400" />
                        <span>{b.mobileNumber}</span>
                      </div>
                      {b.destinationCity && (
                        <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3 h-3 text-slate-400" />
                          <span>{b.destinationCity}</span>
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap font-bold text-slate-900">
                      ₹{Number(b.totalPurchasesValue || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap font-semibold text-emerald-700">
                      ₹{Number(b.totalPaymentsMade || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap font-bold text-rose-600 font-mono">
                      {b.outstandingDueBalance > 0 ? `₹${Number(b.outstandingDueBalance).toLocaleString('en-IN')}` : '₹0'}
                    </td>
                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        b.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-700'
                      }`}>
                        {b.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          to={`/rice/buyers/${b._id}`}
                          className="px-2.5 py-1 text-[11px] font-bold text-purple-700 hover:bg-purple-50 rounded border border-purple-200"
                        >
                          {isBengali ? '৩৬০° খাতা' : 'Khata'}
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Add Buyer Modal */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title={isBengali ? 'নতুন পাইকারি ক্রেতা নিবন্ধন' : 'Register New Wholesale Buyer'}
      >
        <form onSubmit={handleCreateBuyer} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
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
                placeholder="e.g. Anup Ghosh"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {isBengali ? 'প্রতিষ্ঠানের নাম' : 'Business / Mill Name'}
              </label>
              <Input
                type="text"
                placeholder="e.g. Ghosh Rice Trading Co."
                value={formData.businessName}
                onChange={(e) => setFormData({ ...formData, businessName: e.target.value })}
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
                placeholder="e.g. 9876543210"
                value={formData.mobileNumber}
                onChange={(e) => setFormData({ ...formData, mobileNumber: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {isBengali ? 'গন্তব্য শহর / জেলা' : 'Destination City / District'}
              </label>
              <Input
                type="text"
                placeholder="e.g. Medinipur, Howrah, Bardhaman"
                value={formData.destinationCity}
                onChange={(e) => setFormData({ ...formData, destinationCity: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {isBengali ? 'GSTIN নম্বর (যদি থাকে)' : 'GSTIN (Optional)'}
              </label>
              <Input
                type="text"
                placeholder="19XXXXX..."
                value={formData.gstin}
                onChange={(e) => setFormData({ ...formData, gstin: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {isBengali ? 'ঠিকানা' : 'Address'}
              </label>
              <Input
                type="text"
                placeholder="Full address"
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {isBengali ? 'মন্তব্য' : 'Notes (Optional)'}
            </label>
            <textarea
              rows={2}
              className="w-full p-2.5 border border-slate-300 rounded-lg text-xs text-slate-800"
              placeholder="Credit terms or notes"
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsAddModalOpen(false)}
              disabled={formLoading}
            >
              {isBengali ? 'বাতিল' : 'Cancel'}
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={formLoading}
              className="bg-purple-600 hover:bg-purple-700 text-white font-bold"
            >
              {formLoading ? (isBengali ? 'সংরক্ষণ হচ্ছে...' : 'Saving...') : (isBengali ? 'নিবন্ধন নিশ্চিত করুন' : 'Confirm Registration')}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default BuyersPage;
