import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Users,
  Plus,
  Search,
  Phone,
  ArrowRight,
  RefreshCw,
  Wallet,
  Scale,
  MapPin,
  FileText,
  CreditCard,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { riceService } from '../../services/riceService';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Modal from '../../components/common/Modal';
import Badge from '../../components/common/Badge';

const FarmersPage = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const isBengali = i18n.language === 'bn';

  const [farmers, setFarmers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [villageFilter, setVillageFilter] = useState('');
  const [hasAdvanceOnly, setHasAdvanceOnly] = useState(false);
  const [summary, setSummary] = useState({
    totalAdvanceSum: 0,
    totalPayableSum: 0,
    totalPaddyKgSum: 0,
    totalPaddyQuintals: 0,
    totalProcurementValueSum: 0
  });

  // Add Farmer Modal
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    mobileNumber: '',
    village: '',
    address: '',
    reference: '',
    bankName: '',
    accountNumber: '',
    ifsc: '',
    upiId: '',
    notes: ''
  });
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState('');

  // Quick Advance Modal
  const [advanceModalOpen, setAdvanceModalOpen] = useState(false);
  const [selectedFarmerForAdvance, setSelectedFarmerForAdvance] = useState(null);
  const [advanceAmount, setAdvanceAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [transactionRef, setTransactionRef] = useState('');
  const [advanceNotes, setAdvanceNotes] = useState('');
  const [advanceLoading, setAdvanceLoading] = useState(false);
  const [advanceError, setAdvanceError] = useState('');

  const fetchFarmers = async () => {
    try {
      setLoading(true);
      const params = {};
      if (search) params.search = search;
      if (villageFilter) params.village = villageFilter;
      if (hasAdvanceOnly) params.hasAdvance = true;

      const res = await riceService.getFarmers(params);
      if (res.success && res.data) {
        setFarmers(res.data.farmers || []);
        if (res.data.summary) {
          setSummary(res.data.summary);
        }
      }
    } catch (err) {
      console.error('Failed to fetch farmers:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFarmers();
  }, [search, villageFilter, hasAdvanceOnly]);

  const handleCreateFarmer = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!formData.name.trim()) {
      setFormError(isBengali ? 'কৃষকের নাম আবশ্যক' : 'Farmer name is required');
      return;
    }
    if (!formData.mobileNumber.trim()) {
      setFormError(isBengali ? 'মোবাইল নম্বর আবশ্যক' : 'Mobile number is required');
      return;
    }
    if (!formData.village.trim()) {
      setFormError(isBengali ? 'গ্রামের নাম আবশ্যক' : 'Village is required');
      return;
    }

    try {
      setFormLoading(true);
      const payload = {
        name: formData.name.trim(),
        mobileNumber: formData.mobileNumber.trim(),
        village: formData.village.trim(),
        address: formData.address.trim(),
        reference: formData.reference.trim(),
        bankDetails: {
          bankName: formData.bankName.trim(),
          accountNumber: formData.accountNumber.trim(),
          ifsc: formData.ifsc.trim(),
          upiId: formData.upiId.trim()
        },
        notes: formData.notes.trim()
      };

      const res = await riceService.createFarmer(payload);
      if (res.success) {
        setIsAddModalOpen(false);
        setFormData({
          name: '',
          mobileNumber: '',
          village: '',
          address: '',
          reference: '',
          bankName: '',
          accountNumber: '',
          ifsc: '',
          upiId: '',
          notes: ''
        });
        fetchFarmers();
      }
    } catch (err) {
      setFormError(err.message || 'Failed to create farmer');
    } finally {
      setFormLoading(false);
    }
  };

  const handleOpenAdvanceModal = (farmer, e) => {
    if (e) e.stopPropagation();
    setSelectedFarmerForAdvance(farmer);
    setAdvanceAmount('');
    setPaymentMethod('CASH');
    setTransactionRef('');
    setAdvanceNotes('');
    setAdvanceError('');
    setAdvanceModalOpen(true);
  };

  const handleDisburseAdvance = async (e) => {
    e.preventDefault();
    if (!selectedFarmerForAdvance) return;
    setAdvanceError('');

    const numAmt = Number(advanceAmount);
    if (!numAmt || numAmt <= 0) {
      setAdvanceError(isBengali ? 'সঠিক অগ্রিমের পরিমাণ লিখুন' : 'Please enter a valid advance amount');
      return;
    }

    if (paymentMethod !== 'CASH' && !transactionRef.trim()) {
      setAdvanceError(isBengali ? 'অনলাইন বা ব্যাংক ট্রান্সফারের UTR/রেফারেন্স আবশ্যক' : 'UTR/Reference number is required');
      return;
    }

    try {
      setAdvanceLoading(true);
      const res = await riceService.disburseAdvance({
        farmerId: selectedFarmerForAdvance._id,
        amount: numAmt,
        paymentMethod,
        transactionRef: transactionRef.trim(),
        notes: advanceNotes.trim()
      });

      if (res.success) {
        setAdvanceModalOpen(false);
        fetchFarmers();
      }
    } catch (err) {
      setAdvanceError(err.message || 'Failed to disburse advance');
    } finally {
      setAdvanceLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Users className="w-6 h-6 text-amber-600" />
            <span>{isBengali ? 'কৃষক তালিকা ও অগ্রিম খাতা' : 'Farmer Registry & Accounts'}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {isBengali
              ? 'ধান সরবরাহকারী স্থানীয় কৃষকদের খতিয়ান, ফসল-পূর্ববর্তী অগ্রিম ও বকেয়া হিসাব'
              : 'Directory of local paddy suppliers, pre-harvest cash advances, and khata balances'}
          </p>
        </div>

        <Button
          onClick={() => setIsAddModalOpen(true)}
          variant="primary"
          icon={Plus}
          className="!bg-amber-600 hover:!bg-amber-700 !text-white"
        >
          {isBengali ? 'নতুন কৃষক যুক্ত করুন' : 'Add New Farmer'}
        </Button>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4 border-l-4 border-l-amber-500">
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            {isBengali ? 'মোট নিবন্ধিত কৃষক' : 'Total Registered Farmers'}
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1">{farmers.length}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Village Network</div>
        </Card>

        <Card className="p-4 border-l-4 border-l-cyan-500">
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            {isBengali ? 'বর্তমান কৃষক অগ্রিম ব্যালেন্স' : 'Active Farmer Advances'}
          </div>
          <div className="text-2xl font-bold text-cyan-700 mt-1">
            ₹{summary.totalAdvanceSum.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </div>
          <div className="text-[11px] text-cyan-600 mt-0.5">Pre-Harvest Capital</div>
        </Card>

        <Card className="p-4 border-l-4 border-l-emerald-500">
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            {isBengali ? 'মোট ধান সরবরাহ' : 'Total Paddy Supplied'}
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1">
            {summary.totalPaddyQuintals} Qtl
          </div>
          <div className="text-[11px] text-emerald-600 mt-0.5">
            {summary.totalPaddyKgSum.toLocaleString('en-IN')} KG
          </div>
        </Card>

        <Card className="p-4 border-l-4 border-l-rose-500">
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            {isBengali ? 'কৃষকদের মোট পাওনা (Payable)' : 'Total Farmer Payables'}
          </div>
          <div className="text-2xl font-bold text-rose-600 mt-1">
            ₹{summary.totalPayableSum.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </div>
          <div className="text-[11px] text-rose-500 mt-0.5">Net Owed to Farmers</div>
        </Card>
      </div>

      {/* Filter and Search Bar */}
      <Card className="p-4">
        <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
          <div className="flex-1 w-full flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder={isBengali ? 'কৃষকের নাম, মোবাইল বা আইডি খুঁজুন...' : 'Search farmer by name, mobile, ID...'}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
              />
            </div>

            <input
              type="text"
              placeholder={isBengali ? 'গ্রাম দিয়ে ফিল্টার...' : 'Filter by village...'}
              value={villageFilter}
              onChange={(e) => setVillageFilter(e.target.value)}
              className="px-3 py-2 border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 sm:w-44"
            />
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto">
            <button
              type="button"
              onClick={() => setHasAdvanceOnly(!hasAdvanceOnly)}
              className={`px-3 py-2 rounded-xl text-xs font-bold border transition-colors ${
                hasAdvanceOnly
                  ? 'bg-amber-50 border-amber-300 text-amber-800'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {isBengali ? 'শুধুমাত্র অগ্রিমযুক্ত' : 'Has Advance'}
            </button>
            <Button onClick={fetchFarmers} variant="outline" icon={RefreshCw} size="sm">
              {isBengali ? 'রিফ্রেশ' : 'Refresh'}
            </Button>
          </div>
        </div>
      </Card>

      {/* Farmers Data Table */}
      <Card className="overflow-hidden border border-slate-200/90 shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-slate-50/80 text-slate-600 border-b border-slate-200 font-semibold uppercase text-[11px] tracking-wider">
              <tr>
                <th className="py-3 px-4">FARMER ID</th>
                <th className="py-3 px-4">NAME &amp; VILLAGE</th>
                <th className="py-3 px-4">MOBILE</th>
                <th className="py-3 px-4">PADDY SUPPLIED</th>
                <th className="py-3 px-4">ADVANCE BALANCE</th>
                <th className="py-3 px-4">PAYABLE DUE</th>
                <th className="py-3 px-4 text-right">ACTIONS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-amber-600" />
                    <span>Loading farmers directory...</span>
                  </td>
                </tr>
              ) : farmers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <Users className="w-10 h-10 mx-auto mb-2 text-slate-300" />
                    <p>{isBengali ? 'কোনো কৃষক পাওয়া যায়নি' : 'No farmers found matching your criteria.'}</p>
                  </td>
                </tr>
              ) : (
                farmers.map((farmer) => (
                  <tr
                    key={farmer._id}
                    onClick={() => navigate(`/rice/farmers/${farmer._id}`)}
                    className="hover:bg-amber-50/40 transition-colors cursor-pointer group"
                  >
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-900">
                      {farmer.farmerId}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900 group-hover:text-amber-700">
                        {farmer.name}
                      </div>
                      <div className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                        <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                        <span>{farmer.village}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-slate-600">
                      {farmer.mobileNumber}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900">
                        {(farmer.totalPaddySuppliedKg / 100).toFixed(2)} Qtl
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {farmer.totalPaddySuppliedKg?.toLocaleString('en-IN')} KG
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      {farmer.currentAdvanceBalance > 0 ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
                          <Wallet className="w-3 h-3" />
                          <span>₹{farmer.currentAdvanceBalance?.toLocaleString('en-IN')}</span>
                        </span>
                      ) : (
                        <span className="text-slate-400 font-medium text-xs">₹0.00</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      {farmer.outstandingPayableBalance > 0 ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
                          ₹{farmer.outstandingPayableBalance?.toLocaleString('en-IN')}
                        </span>
                      ) : (
                        <span className="text-emerald-700 font-medium text-xs flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          <span>{isBengali ? 'হিসাব পরিষ্কার' : 'Clear'}</span>
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          onClick={(e) => handleOpenAdvanceModal(farmer, e)}
                          variant="outline"
                          size="sm"
                          className="!py-1 !px-2 text-amber-700 border-amber-200 hover:bg-amber-50"
                          title="Disburse Advance to Farmer"
                        >
                          <Wallet className="w-3.5 h-3.5 mr-1" />
                          <span>{isBengali ? 'অগ্রিম' : 'Advance'}</span>
                        </Button>
                        <Button
                          onClick={() => navigate(`/rice/farmers/${farmer._id}`)}
                          variant="ghost"
                          size="sm"
                          className="!py-1 !px-2 text-slate-600 hover:text-slate-900"
                          title="View 360° Farmer Ledger"
                        >
                          <span>{isBengali ? 'খতিয়ান' : 'Ledger'}</span>
                          <ArrowRight className="w-3.5 h-3.5 ml-1" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Modal: Add New Farmer */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title={isBengali ? 'নতুন ধান সরবরাহকারী কৃষক নিবন্ধন' : 'Register New Farmer'}
      >
        <form onSubmit={handleCreateFarmer} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label={isBengali ? 'কৃষকের নাম *' : 'Farmer Full Name *'}
              placeholder="e.g. রমেশ দাস"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
            />
            <Input
              label={isBengali ? 'মোবাইল নম্বর *' : 'Mobile Number *'}
              placeholder="e.g. 9876543210"
              value={formData.mobileNumber}
              onChange={(e) => setFormData({ ...formData, mobileNumber: e.target.value })}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label={isBengali ? 'গ্রামের নাম *' : 'Village Name *'}
              placeholder="e.g. রাক্ষসখালী"
              value={formData.village}
              onChange={(e) => setFormData({ ...formData, village: e.target.value })}
              required
            />
            <Input
              label={isBengali ? 'রেফারেন্স / পরিচিতি' : 'Reference / Contact Person'}
              placeholder="e.g. বরুণ মাইতি"
              value={formData.reference}
              onChange={(e) => setFormData({ ...formData, reference: e.target.value })}
            />
          </div>

          <Input
            label={isBengali ? 'সম্পূর্ণ ঠিকানা' : 'Full Address'}
            placeholder="Post Office, Block, Police Station..."
            value={formData.address}
            onChange={(e) => setFormData({ ...formData, address: e.target.value })}
          />

          <div className="border-t border-slate-200 pt-3">
            <h4 className="font-semibold text-xs text-slate-700 uppercase tracking-wider mb-2">
              {isBengali ? 'ব্যাংক বা UPI বিবরণ (ঐচ্ছিক)' : 'Bank / UPI Details (Optional)'}
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Bank Name"
                placeholder="e.g. SBI, PNB, Bangiya Gramin"
                value={formData.bankName}
                onChange={(e) => setFormData({ ...formData, bankName: e.target.value })}
              />
              <Input
                label="Account Number"
                placeholder="e.g. 30894451240"
                value={formData.accountNumber}
                onChange={(e) => setFormData({ ...formData, accountNumber: e.target.value })}
              />
              <Input
                label="IFSC Code"
                placeholder="e.g. SBIN0001234"
                value={formData.ifsc}
                onChange={(e) => setFormData({ ...formData, ifsc: e.target.value })}
              />
              <Input
                label="UPI ID"
                placeholder="e.g. ramesh@upi"
                value={formData.upiId}
                onChange={(e) => setFormData({ ...formData, upiId: e.target.value })}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setIsAddModalOpen(false)}>
              {isBengali ? 'বাতিল' : 'Cancel'}
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={formLoading}
              className="!bg-amber-600 hover:!bg-amber-700 !text-white"
            >
              {formLoading ? 'সংরক্ষণ করা হচ্ছে...' : isBengali ? 'কৃষক সংরক্ষণ করুন' : 'Save Farmer'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Quick Disburse Advance */}
      <Modal
        isOpen={advanceModalOpen}
        onClose={() => setAdvanceModalOpen(false)}
        title={`${isBengali ? 'কৃষককে অগ্রিম প্রদান' : 'Disburse Advance to Farmer'} — ${selectedFarmerForAdvance?.name || ''}`}
      >
        <form onSubmit={handleDisburseAdvance} className="space-y-4">
          {advanceError && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{advanceError}</span>
            </div>
          )}

          <div className="p-3 rounded-xl bg-amber-50/80 border border-amber-200/80 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-600">Farmer:</span>
              <strong className="text-slate-900">{selectedFarmerForAdvance?.name} ({selectedFarmerForAdvance?.village})</strong>
            </div>
            <div className="flex justify-between mt-1">
              <span className="text-slate-600">Current Advance Balance:</span>
              <span className="font-bold text-amber-800">
                ₹{selectedFarmerForAdvance?.currentAdvanceBalance?.toLocaleString('en-IN') || '0.00'}
              </span>
            </div>
          </div>

          <Input
            label={isBengali ? 'অগ্রিমের পরিমাণ (₹) *' : 'Advance Amount (₹) *'}
            type="number"
            min="1"
            placeholder="e.g. 10000"
            value={advanceAmount}
            onChange={(e) => setAdvanceAmount(e.target.value)}
            required
            autoFocus
          />

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {isBengali ? 'পেমেন্ট মাধ্যম *' : 'Payment Method *'}
            </label>
            <div className="grid grid-cols-3 gap-2">
              {['CASH', 'ONLINE', 'BANK_TRANSFER'].map((method) => (
                <button
                  key={method}
                  type="button"
                  onClick={() => setPaymentMethod(method)}
                  className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all ${
                    paymentMethod === method
                      ? 'bg-amber-600 border-amber-600 text-white shadow-2xs'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {method === 'CASH' ? 'Cash নগদ' : method === 'ONLINE' ? 'UPI / Online' : 'Bank Trf'}
                </button>
              ))}
            </div>
          </div>

          {paymentMethod !== 'CASH' && (
            <Input
              label={isBengali ? 'লেনদেন রেফারেন্স / UTR নম্বর *' : 'Transaction Reference / UTR Number *'}
              placeholder="Enter 12-digit UTR or Cheque/Ref number"
              value={transactionRef}
              onChange={(e) => setTransactionRef(e.target.value)}
              required
            />
          )}

          <Input
            label={isBengali ? 'মন্তব্য (ঐচ্ছিক)' : 'Notes / Remarks (Optional)'}
            placeholder="e.g. আমন ধানের অগ্রিম"
            value={advanceNotes}
            onChange={(e) => setAdvanceNotes(e.target.value)}
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setAdvanceModalOpen(false)}>
              {isBengali ? 'বাতিল' : 'Cancel'}
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={advanceLoading}
              className="!bg-amber-600 hover:!bg-amber-700 !text-white"
            >
              {advanceLoading ? 'রেকর্ড করা হচ্ছে...' : isBengali ? 'অগ্রিম নিশ্চিত করুন' : 'Confirm Advance'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default FarmersPage;
