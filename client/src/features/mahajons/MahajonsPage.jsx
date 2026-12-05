import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Building2,
  Search,
  Wallet,
  Plus,
  Printer,
  Edit2,
  Trash2,
  ShoppingBag,
  X,
  Phone,
  MapPin,
  CheckCircle2,
  RefreshCw,
  IndianRupee,
  AlertTriangle,
  FileText
} from 'lucide-react';
import { mahajonService } from '../../services/mahajonService';
import { useAuth } from '../../context/AuthContext';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import EnterpriseAdvancePrintModal from '../enterprise/EnterpriseAdvancePrintModal';
import EnterpriseAdvanceOverviewStrip from '../enterprise/EnterpriseAdvanceOverviewStrip';
import { formatBillDateTime } from '../../utils/dateFormat';

const MahajonsPage = () => {
  const { i18n } = useTranslation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { hasRole, hasPermission } = useAuth();
  const isBengali = i18n.language === 'bn';

  const canRecord = hasRole('ADMIN') || hasPermission('canRecordPurchases');

  const [activeTab, setActiveTab] = useState(searchParams.get('tab') === 'ADVANCES' ? 'ADVANCES' : 'MAHAJONS'); // 'MAHAJONS' | 'ADVANCES'
  const [advOverviewRefreshKey, setAdvOverviewRefreshKey] = useState(0);
  const [mahajons, setMahajons] = useState([]);
  const [advances, setAdvances] = useState([]);
  const [summary, setSummary] = useState({
    totalAdvanceBalance: 0,
    totalAdvanceGiven: 0,
    totalPayableBalance: 0,
    totalPurchasesAmount: 0
  });
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Print voucher modal
  const [printAdvance, setPrintAdvance] = useState(null);
  const [selectedMahajonForVouchers, setSelectedMahajonForVouchers] = useState(null);

  // Give / Edit Advance Modal
  const [showAdvanceModal, setShowAdvanceModal] = useState(false);
  const [editingAdvanceId, setEditingAdvanceId] = useState(null);
  const [advMode, setAdvMode] = useState('EXISTING'); // 'EXISTING' | 'NEW'
  const [advForm, setAdvForm] = useState({
    mahajonId: '',
    name: '',
    firmName: '',
    mobileNumber: '',
    address: '',
    advanceDate: new Date().toISOString().split('T')[0],
    amount: '',
    paymentMethod: 'CASH',
    transactionRef: '',
    purpose: '',
    notes: ''
  });
  const [submittingAdv, setSubmittingAdv] = useState(false);

  // Add / Edit Mahajon Modal
  const [showMahajonModal, setShowMahajonModal] = useState(false);
  const [editingMahajon, setEditingMahajon] = useState(null);
  const [mahForm, setMahForm] = useState({
    name: '',
    firmName: '',
    mobileNumber: '',
    address: '',
    gstNumber: '',
    notes: ''
  });
  const [submittingMah, setSubmittingMah] = useState(false);

  // Conditional Delete Modals
  const [deletingAdvance, setDeletingAdvance] = useState(null);
  const [forceDeleteAdvance, setForceDeleteAdvance] = useState(false);
  const [deleteAdvanceError, setDeleteAdvanceError] = useState('');
  const [deletingAdvanceLoading, setDeletingAdvanceLoading] = useState(false);

  const [deletingMahajon, setDeletingMahajon] = useState(null);
  const [forceDeleteMahajon, setForceDeleteMahajon] = useState(false);
  const [deleteMahajonError, setDeleteMahajonError] = useState('');
  const [deletingMahajonLoading, setDeletingMahajonLoading] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const [mahRes, advRes] = await Promise.all([
        mahajonService.getMahajons({ search: searchQuery, limit: 500 }),
        mahajonService.getAdvances({ search: searchQuery, limit: 200 })
      ]);
      if (mahRes.success) {
        setMahajons(mahRes.data?.mahajons || []);
        if (mahRes.data?.summary) {
          setSummary(mahRes.data.summary);
        }
      }
      if (advRes.success) {
        setAdvances(advRes.data?.advances || []);
      }
      setAdvOverviewRefreshKey((k) => k + 1);
    } catch (err) {
      console.error('Failed to load mahajons & advances:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(() => {
      loadData();
    }, 250);
    return () => clearTimeout(t);
  }, [searchQuery]);

  const mahajonsWithAdvCount = mahajons.filter((m) => (Number(m.advanceBalance) || 0) > 0).length;

  useEffect(() => {
    const qTab = searchParams.get('tab');
    const qOpenAdv = searchParams.get('openAdvance');
    if (qTab === 'ADVANCES') {
      setActiveTab('ADVANCES');
    }
    if (qOpenAdv === '1') {
      openGiveAdvanceModal(null);
      const next = new URLSearchParams(searchParams);
      next.delete('openAdvance');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams]);

  const openGiveAdvanceModal = (preselectedMahajon = null) => {
    setEditingAdvanceId(null);
    if (preselectedMahajon) {
      setAdvMode('EXISTING');
      setAdvForm({
        mahajonId: preselectedMahajon._id,
        name: preselectedMahajon.name || '',
        firmName: preselectedMahajon.firmName || '',
        mobileNumber: preselectedMahajon.mobileNumber || '',
        address: preselectedMahajon.address || '',
        advanceDate: new Date().toISOString().split('T')[0],
        amount: '',
        paymentMethod: 'CASH',
        transactionRef: '',
        purpose: '',
        notes: ''
      });
    } else {
      setAdvMode(mahajons.length > 0 ? 'EXISTING' : 'NEW');
      setAdvForm({
        mahajonId: '',
        name: '',
        firmName: '',
        mobileNumber: '',
        address: '',
        advanceDate: new Date().toISOString().split('T')[0],
        amount: '',
        paymentMethod: 'CASH',
        transactionRef: '',
        purpose: '',
        notes: ''
      });
    }
    setShowAdvanceModal(true);
  };

  const openEditAdvanceModal = (adv) => {
    setEditingAdvanceId(adv._id);
    setAdvMode('EXISTING');
    setAdvForm({
      mahajonId: adv.mahajonId?._id || adv.mahajonId || '',
      name: adv.mahajonName || '',
      firmName: adv.mahajonId?.firmName || '',
      mobileNumber: adv.mobileNumber || '',
      address: adv.address || '',
      advanceDate: adv.advanceDate ? new Date(adv.advanceDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
      amount: String(adv.amount || ''),
      paymentMethod: adv.paymentMethod || 'CASH',
      transactionRef: adv.transactionRef || '',
      purpose: adv.purpose || '',
      notes: adv.notes || ''
    });
    setShowAdvanceModal(true);
  };

  const handleSaveAdvance = async (e) => {
    e.preventDefault();
    const numAmount = Number(advForm.amount);
    if (!numAmount || numAmount <= 0) {
      alert(isBengali ? 'সঠিক অগ্রিম টাকার পরিমাণ লিখুন।' : 'Please enter a valid advance amount.');
      return;
    }

    try {
      setSubmittingAdv(true);
      if (editingAdvanceId) {
        const res = await mahajonService.updateAdvance(editingAdvanceId, {
          advanceDate: advForm.advanceDate,
          amount: numAmount,
          paymentMethod: advForm.paymentMethod,
          transactionRef: advForm.transactionRef,
          purpose: advForm.purpose,
          notes: advForm.notes,
          address: advForm.address
        });
        if (res.success) {
          setShowAdvanceModal(false);
          setEditingAdvanceId(null);
          loadData();
        }
      } else {
        if (advMode === 'EXISTING' && !advForm.mahajonId) {
          alert(isBengali ? 'একজন মহাজন নির্বাচন করুন।' : 'Please select a Mahajon.');
          return;
        }
        if (advMode === 'NEW' && !advForm.name.trim()) {
          alert(isBengali ? 'মহাজনের নাম লিখুন।' : 'Mahajon name is required.');
          return;
        }
        const res = await mahajonService.recordAdvance({
          mahajonSelectionType: advMode,
          ...advForm,
          amount: numAmount
        });
        if (res.success) {
          setShowAdvanceModal(false);
          setPrintAdvance(res.data?.advance);
          loadData();
        }
      }
    } catch (err) {
      alert(err.message || err.response?.data?.message || 'Error saving Mahajon advance.');
    } finally {
      setSubmittingAdv(false);
    }
  };

  const openMahajonModal = (m = null) => {
    setEditingMahajon(m);
    setMahForm({
      name: m?.name || '',
      firmName: m?.firmName || '',
      mobileNumber: m?.mobileNumber || '',
      address: m?.address || '',
      gstNumber: m?.gstNumber || '',
      notes: m?.notes || ''
    });
    setShowMahajonModal(true);
  };

  const handleSaveMahajon = async (e) => {
    e.preventDefault();
    if (!mahForm.name.trim()) {
      alert(isBengali ? 'মহাজনের নাম লিখুন।' : 'Mahajon name is required.');
      return;
    }
    try {
      setSubmittingMah(true);
      if (editingMahajon) {
        await mahajonService.updateMahajon(editingMahajon._id, mahForm);
      } else {
        await mahajonService.createMahajon(mahForm);
      }
      setShowMahajonModal(false);
      setEditingMahajon(null);
      loadData();
    } catch (err) {
      alert(err.message || err.response?.data?.message || 'Failed to save Mahajon.');
    } finally {
      setSubmittingMah(false);
    }
  };

  return (
    <div className="space-y-6 pb-20">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Building2 className="w-6 h-6 text-emerald-700" />
            {isBengali ? 'মহাজন ও সরবরাহকারী অগ্রিম খাতা' : 'Mahajon Suppliers & Owner Advances'}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {isBengali
              ? 'দোকান থেকে মহাজনকে দেওয়া অগ্রিম টাকা, ভাউচার ও মাল ক্রয়ের সময় অগ্রিম সমন্বয় পরিচালনা করুন।'
              : 'Track advance payments paid by shop owner to Mahajons, print advance vouchers, and adjust them during Purchases.'}
          </p>
        </div>

        {canRecord && (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => openMahajonModal(null)}>
              <Plus className="w-4 h-4 mr-1.5" />
              {isBengali ? 'নতুন মহাজন' : 'Add Mahajon'}
            </Button>
            <Button
              onClick={() => openGiveAdvanceModal(null)}
              className="bg-amber-600 hover:bg-amber-700 text-white shadow-sm"
            >
              <Wallet className="w-4 h-4 mr-1.5" />
              {isBengali ? '+ মহাজনকে অগ্রিম পাঠান (প্রদত্ত)' : '+ Send Advance (You Sent)'}
            </Button>
          </div>
        )}
      </div>

      {/* Advance Flow Summary: You Received vs You Sent */}
      <EnterpriseAdvanceOverviewStrip
        currentSection="MAHAJONS"
        refreshKey={advOverviewRefreshKey}
        onSendAdvanceClick={() => openGiveAdvanceModal(null)}
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card className="p-4 border-l-4 border-l-emerald-600 bg-gradient-to-br from-emerald-50/60 to-white">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-[11px] font-bold uppercase text-emerald-800">
                {isBengali ? 'আপনি পাঠিয়েছেন — সক্রিয় ব্যালেন্স' : 'You Sent Advance (Active)'}
              </p>
              <h3 className="text-lg sm:text-xl font-black text-slate-900 mt-1 font-mono">
                ₹{Number(summary.totalAdvanceBalance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </h3>
              <p className="text-[11px] text-emerald-700 mt-1">
                {mahajonsWithAdvCount} {isBengali ? 'জন মহাজনের কাছে অগ্রিম বাকি' : 'Mahajons hold your advance'}
              </p>
            </div>
            <div className="p-2 bg-emerald-100 rounded-lg text-emerald-700 hidden sm:block">
              <Wallet className="w-5 h-5" />
            </div>
          </div>
        </Card>

        <Card className="p-4 border-l-4 border-l-amber-500 bg-gradient-to-br from-amber-50/50 to-white">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-[11px] font-bold uppercase text-amber-800">
                {isBengali ? 'মোট অগ্রিম আপনি পাঠিয়েছেন' : 'Total Advance You Sent'}
              </p>
              <h3 className="text-lg sm:text-xl font-black text-slate-900 mt-1 font-mono">
                ₹{Number(summary.totalAdvanceGiven || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </h3>
              <p className="text-[11px] text-amber-700 mt-1">
                {advances.length} {isBengali ? 'টি অগ্রিম ভাউচার' : 'advance vouchers'}
              </p>
            </div>
            <div className="p-2 bg-amber-100 rounded-lg text-amber-700 hidden sm:block">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>
        </Card>

        <Card className="p-4 border-l-4 border-l-rose-500">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-[11px] font-bold uppercase text-rose-800">
                {isBengali ? 'মহাজন বাকি (দেনা)' : 'Payable Due to Mahajons'}
              </p>
              <h3 className="text-lg sm:text-xl font-black text-rose-700 mt-1 font-mono">
                ₹{Number(summary.totalPayableBalance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </h3>
              <p className="text-[11px] text-slate-500 mt-1">Credit purchases pending</p>
            </div>
            <div className="p-2 bg-rose-50 rounded-lg text-rose-600 hidden sm:block">
              <IndianRupee className="w-5 h-5" />
            </div>
          </div>
        </Card>

        <Card className="p-4 border-l-4 border-l-indigo-500">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-[11px] font-bold uppercase text-slate-500">
                {isBengali ? 'মোট নথিভুক্ত মহাজন' : 'Registered Mahajons'}
              </p>
              <h3 className="text-lg sm:text-xl font-black text-slate-900 mt-1 font-mono">{mahajons.length}</h3>
              <p className="text-[11px] text-indigo-700 mt-1 font-medium">
                Purchases: ₹{Number(summary.totalPurchasesAmount || 0).toLocaleString('en-IN')}
              </p>
            </div>
            <div className="p-2 bg-indigo-50 rounded-lg text-indigo-600 hidden sm:block">
              <Building2 className="w-5 h-5" />
            </div>
          </div>
        </Card>
      </div>

      {/* Tabs & Search */}
      <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3">
        <div className="flex bg-slate-200/70 p-1 rounded-xl w-fit">
          <button
            type="button"
            onClick={() => setActiveTab('MAHAJONS')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
              activeTab === 'MAHAJONS' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {isBengali ? `মহাজন তালিকা (${mahajons.length})` : `Mahajons (${mahajons.length})`}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('ADVANCES')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
              activeTab === 'ADVANCES' ? 'bg-white text-emerald-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {isBengali ? `আপনি পাঠিয়েছেন — অগ্রিম ভাউচার (${advances.length})` : `You Sent Advances (${advances.length})`}
          </button>
        </div>

        <div className="flex gap-2 w-full sm:w-80">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder={isBengali ? 'নাম, দোকান, ফোন বা ভাউচার খুঁজুন...' : 'Search name, firm, mobile, voucher...'}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>
          <Button variant="outline" size="sm" onClick={loadData}>
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </div>

      {/* TAB 1: MAHAJONS DIRECTORY */}
      {activeTab === 'MAHAJONS' && (
        <Card className="overflow-hidden border-slate-200">
          {/* Mobile View */}
          <div className="lg:hidden divide-y divide-slate-100">
            {loading && mahajons.length === 0 ? (
              <div className="py-10 text-center text-slate-400 text-sm">Loading Mahajons...</div>
            ) : mahajons.length === 0 ? (
              <div className="py-10 text-center text-slate-400 text-sm">
                {isBengali ? 'কোনো মহাজন পাওয়া যায়নি।' : 'No Mahajons registered yet.'}
              </div>
            ) : (
              mahajons.map((m) => {
                const advBal = Number(m.advanceBalance || 0);
                const dueBal = Number(m.payableBalance || 0);
                const mAdvs = advances.filter(
                  (a) => String(a.mahajonId?._id || a.mahajonId) === String(m._id)
                );
                return (
                  <div key={m._id} className="p-3.5 space-y-2.5 bg-white text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-slate-900 text-sm">{m.name}</div>
                        {m.firmName && <div className="text-[11px] font-semibold text-emerald-800">{m.firmName}</div>}
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          <span className="font-mono text-slate-700 font-semibold">{m.mahajonId}</span>
                          {m.mobileNumber && ` • ${m.mobileNumber}`}
                        </div>
                        {m.address && (
                          <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                            <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                            <span>{m.address}</span>
                          </div>
                        )}
                      </div>
                      <div className="text-right shrink-0">
                        {advBal > 0 && (
                          <span className="inline-flex px-2 py-0.5 rounded-full text-[11px] font-black font-mono bg-emerald-100 text-emerald-800 border border-emerald-200">
                            Adv: ₹{advBal.toLocaleString('en-IN')}
                          </span>
                        )}
                        {dueBal > 0 && (
                          <div className="text-[11px] font-bold font-mono text-rose-600 mt-0.5">
                            Due: ₹{dueBal.toLocaleString('en-IN')}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-500 bg-slate-50 px-2.5 py-1.5 rounded-lg">
                      <span>Purchases: <strong className="font-mono text-slate-800">₹{Number(m.totalPurchasesAmount || 0).toLocaleString('en-IN')}</strong></span>
                      <span>Vouchers: <strong className="font-mono text-emerald-800">{mAdvs.length}</strong></span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      <button
                        type="button"
                        onClick={() => setSelectedMahajonForVouchers(m)}
                        className="px-2.5 py-1.5 text-[11px] font-bold bg-teal-50 text-teal-800 border border-teal-200 rounded-lg inline-flex items-center gap-1"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        Vouchers ({mAdvs.length})
                      </button>
                      {canRecord && (
                        <>
                          <button
                            type="button"
                            onClick={() => openGiveAdvanceModal(m)}
                            className="px-2.5 py-1.5 text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-lg inline-flex items-center gap-1"
                          >
                            <Wallet className="w-3.5 h-3.5" />
                            + Advance
                          </button>
                          <button
                            type="button"
                            onClick={() => navigate(`/purchases?mahajonId=${m._id}`)}
                            className="px-2.5 py-1.5 text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-lg inline-flex items-center gap-1"
                          >
                            <ShoppingBag className="w-3.5 h-3.5" />
                            Buy Stock
                          </button>
                        </>
                      )}
                      <div className="ml-auto flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openMahajonModal(m)}
                          className="p-1.5 text-slate-500 hover:text-indigo-700 rounded-lg border border-slate-200"
                          title="Edit Mahajon"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDeletingMahajon(m);
                            setForceDeleteMahajon(false);
                            setDeleteMahajonError('');
                          }}
                          className="p-1.5 text-rose-600 rounded-lg border border-rose-200"
                          title="Delete Mahajon"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Desktop Table */}
          <div className="hidden lg:block overflow-x-auto">
            <table className="w-full min-w-[900px] text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4">{isBengali ? 'মহাজন ও ঠিকানা' : 'Mahajon & Address'}</th>
                  <th className="py-3 px-4">{isBengali ? 'মোবাইল' : 'Phone'}</th>
                  <th className="py-3 px-4 text-right">{isBengali ? 'উপলব্ধ অগ্রিম' : 'Available Advance'}</th>
                  <th className="py-3 px-4 text-right">{isBengali ? 'মোট ক্রয়' : 'Total Purchases'}</th>
                  <th className="py-3 px-4 text-right">{isBengali ? 'বাকি দেনা' : 'Payable Due'}</th>
                  <th className="py-3 px-4 text-center">{isBengali ? 'পদক্ষেপ' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {loading && mahajons.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="py-10 text-center text-slate-400">Loading Mahajons...</td>
                  </tr>
                ) : mahajons.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="py-10 text-center text-slate-400">
                      {isBengali ? 'কোনো মহাজন পাওয়া যায়নি।' : 'No Mahajons registered yet.'}
                    </td>
                  </tr>
                ) : (
                  mahajons.map((m) => {
                    const advBal = Number(m.advanceBalance || 0);
                    const dueBal = Number(m.payableBalance || 0);
                    const mAdvs = advances.filter(
                      (a) => String(a.mahajonId?._id || a.mahajonId) === String(m._id)
                    );
                    return (
                      <tr key={m._id} className="hover:bg-emerald-50/20 transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900">
                            {m.name}
                            {m.firmName && <span className="ml-1.5 text-xs font-semibold text-emerald-700">({m.firmName})</span>}
                          </div>
                          <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                            <span className="font-mono text-emerald-800 font-semibold">{m.mahajonId}</span>
                            {m.address && (
                              <>
                                <span>•</span>
                                <MapPin className="w-3 h-3 text-slate-400 inline shrink-0" />
                                <span>{m.address}</span>
                              </>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-slate-700">
                          {m.mobileNumber ? (
                            <span className="inline-flex items-center gap-1">
                              <Phone className="w-3 h-3 text-slate-400" />
                              {m.mobileNumber}
                            </span>
                          ) : '—'}
                        </td>
                        <td className="py-3 px-4 text-right">
                          {advBal > 0 ? (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-black font-mono bg-emerald-100 text-emerald-800 border border-emerald-200">
                              ₹{advBal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                            </span>
                          ) : (
                            <span className="text-slate-400 font-mono text-xs">₹0</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs text-slate-700">
                          ₹{Number(m.totalPurchasesAmount || 0).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-xs">
                          {dueBal > 0 ? (
                            <span className="text-rose-600">₹{dueBal.toLocaleString('en-IN')}</span>
                          ) : (
                            <span className="text-slate-400">₹0</span>
                          )}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="flex items-center justify-center gap-1.5 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setSelectedMahajonForVouchers(m)}
                              className="px-2.5 py-1 text-[11px] font-bold bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 rounded-md inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                              title="View Individual Advance Vouchers"
                            >
                              <Printer className="w-3 h-3 shrink-0" />
                              <span>Vouchers ({mAdvs.length})</span>
                            </button>
                            {canRecord && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openGiveAdvanceModal(m)}
                                  className="px-2.5 py-1 text-[11px] font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-md inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                                >
                                  <Wallet className="w-3 h-3 shrink-0" />
                                  <span>+ Advance</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => navigate(`/purchases?mahajonId=${m._id}`)}
                                  className="px-2.5 py-1 text-[11px] font-bold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-md inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                                >
                                  <ShoppingBag className="w-3 h-3 shrink-0" />
                                  <span>Buy Stock</span>
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => openMahajonModal(m)}
                              className="p-1.5 text-slate-500 hover:text-indigo-700 hover:bg-indigo-50 rounded shrink-0"
                              title="Edit Mahajon"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setDeletingMahajon(m);
                                setForceDeleteMahajon(false);
                                setDeleteMahajonError('');
                              }}
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded shrink-0"
                              title="Delete Mahajon"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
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
      )}

      {/* TAB 2: INDIVIDUAL MAHAJON ADVANCE VOUCHERS */}
      {activeTab === 'ADVANCES' && (
        <Card className="overflow-hidden border-slate-200">
          {/* Mobile View */}
          <div className="lg:hidden divide-y divide-slate-100">
            {loading && advances.length === 0 ? (
              <div className="py-10 text-center text-slate-400 text-sm">Loading vouchers...</div>
            ) : advances.length === 0 ? (
              <div className="py-10 text-center text-slate-400 text-sm">No advance vouchers paid to Mahajons yet.</div>
            ) : (
              advances.map((adv) => {
                const { formattedDate, formattedTime } = formatBillDateTime(adv.advanceDate, adv.createdAt);
                return (
                  <div key={adv._id} className="p-3.5 space-y-2 bg-white text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-mono font-bold text-amber-800">{adv.voucherNumber}</span>
                        <div className="font-bold text-slate-900 text-sm mt-0.5">{adv.mahajonName}</div>
                        <div className="text-[11px] text-slate-500">
                          {adv.mobileNumber || '—'} • {adv.address || adv.mahajonId?.address || '—'}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-mono font-black text-emerald-700 text-sm">
                          ₹{Number(adv.amount || 0).toLocaleString('en-IN')}
                        </div>
                        <span className="inline-block px-1.5 py-0.5 rounded bg-slate-100 font-bold text-[10px] text-slate-700 uppercase mt-0.5">
                          {adv.paymentMethod}
                        </span>
                      </div>
                    </div>
                    <div className="text-[11px] text-slate-600 flex flex-wrap justify-between gap-1 bg-slate-50 px-2.5 py-1.5 rounded-lg">
                      <span>{adv.purpose || 'Wholesale Supply Advance'}</span>
                      <span className="text-slate-500">{formattedDate} • {formattedTime}</span>
                    </div>
                    <div className="flex items-center gap-1.5 pt-0.5">
                      <button
                        type="button"
                        onClick={() => setPrintAdvance(adv)}
                        className="px-2.5 py-1.5 text-[11px] font-bold bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100 rounded-lg inline-flex items-center gap-1"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        Print Voucher
                      </button>
                      {canRecord && (
                        <button
                          type="button"
                          onClick={() => openEditAdvanceModal(adv)}
                          className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-lg border border-slate-200"
                          title="Edit Voucher"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setDeletingAdvance(adv);
                          setForceDeleteAdvance(false);
                          setDeleteAdvanceError('');
                        }}
                        className="ml-auto p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg border border-rose-200"
                        title="Delete Voucher"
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
            <table className="w-full min-w-[880px] text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4">{isBengali ? 'ভাউচার নং ও তারিখ' : 'Voucher # & Date'}</th>
                  <th className="py-3 px-4">{isBengali ? 'মহাজন ও ঠিকানা' : 'Mahajon & Address'}</th>
                  <th className="py-3 px-4">{isBengali ? 'উদ্দেশ্য' : 'Purpose / Supply'}</th>
                  <th className="py-3 px-4">{isBengali ? 'পেমেন্ট ও স্টাফ' : 'Mode & Staff'}</th>
                  <th className="py-3 px-4 text-right">{isBengali ? 'অগ্রিম টাকা' : 'Amount Paid (₹)'}</th>
                  <th className="py-3 px-4 text-center">{isBengali ? 'পদক্ষেপ' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {loading && advances.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="py-10 text-center text-slate-400">Loading vouchers...</td>
                  </tr>
                ) : advances.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="py-10 text-center text-slate-400">No advance vouchers paid to Mahajons yet.</td>
                  </tr>
                ) : (
                  advances.map((adv) => {
                    const { formattedDate, formattedTime } = formatBillDateTime(adv.advanceDate, adv.createdAt);
                    return (
                      <tr key={adv._id} className="hover:bg-emerald-50/20">
                        <td className="py-3 px-4">
                          <div className="font-mono font-bold text-amber-800 text-xs">{adv.voucherNumber}</div>
                          <div className="text-[11px] text-slate-500">{formattedDate} • {formattedTime}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900">{adv.mahajonName}</div>
                          <div className="text-[11px] text-slate-500">
                            {adv.mobileNumber || '—'} • {adv.address || adv.mahajonId?.address || '—'}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-700">
                          {adv.purpose || <span className="text-slate-400">Wholesale Stock Supply Advance</span>}
                          {adv.notes && <div className="text-[10px] text-slate-400">{adv.notes}</div>}
                        </td>
                        <td className="py-3 px-4 text-xs">
                          <span className="inline-block px-2 py-0.5 rounded bg-slate-100 font-bold text-[10px] text-slate-700 uppercase">
                            {adv.paymentMethod}
                          </span>
                          {adv.recordedBy?.name && (
                            <div className="text-[11px] text-slate-500 mt-0.5">By: {adv.recordedBy.name}</div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-black text-emerald-700">
                          ₹{Number(adv.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="flex items-center justify-center gap-1.5 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setPrintAdvance(adv)}
                              className="px-2 py-1 text-[11px] font-bold bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100 rounded inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                            >
                              <Printer className="w-3.5 h-3.5 shrink-0" />
                              <span>Voucher</span>
                            </button>
                            {canRecord && (
                              <button
                                type="button"
                                onClick={() => openEditAdvanceModal(adv)}
                                className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded shrink-0"
                                title="Edit Voucher"
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setDeletingAdvance(adv);
                                setForceDeleteAdvance(false);
                                setDeleteAdvanceError('');
                              }}
                              className="p-1.5 text-rose-600 hover:bg-rose-50 rounded shrink-0"
                              title="Delete Voucher"
                            >
                              <Trash2 className="w-4 h-4" />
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
      )}

      {/* MODAL 1: GIVE / EDIT ADVANCE TO MAHAJON */}
      {showAdvanceModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg border border-slate-200 overflow-hidden my-auto">
            <div className="flex items-center justify-between px-5 py-4 bg-emerald-50 border-b border-emerald-100">
              <div className="flex items-center gap-2">
                <Wallet className="w-5 h-5 text-emerald-700" />
                <h2 className="font-bold text-slate-900">
                  {editingAdvanceId
                    ? (isBengali ? 'মহাজনের অগ্রিম ভাউচার সংশোধন' : 'Edit Mahajon Advance Voucher')
                    : (isBengali ? 'মহাজনকে অগ্রিম প্রদান করুন' : 'Pay Advance to Mahajon (Shop Owner)')}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowAdvanceModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-emerald-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveAdvance} className="p-5 space-y-4">
              {!editingAdvanceId && (
                <div className="flex gap-2 bg-slate-100 p-1 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setAdvMode('EXISTING')}
                    className={`flex-1 py-1.5 text-xs font-bold rounded-md ${
                      advMode === 'EXISTING' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                    }`}
                  >
                    {isBengali ? 'পুরানো মহাজন' : 'Existing Mahajon'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdvMode('NEW')}
                    className={`flex-1 py-1.5 text-xs font-bold rounded-md ${
                      advMode === 'NEW' ? 'bg-white text-emerald-800 shadow-2xs' : 'text-slate-600'
                    }`}
                  >
                    {isBengali ? '+ নতুন মহাজন' : '+ New Mahajon'}
                  </button>
                </div>
              )}

              {editingAdvanceId ? (
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                  <div className="font-bold text-slate-900">{advForm.name}</div>
                  <div className="text-slate-500">{advForm.mobileNumber} • {advForm.address || '—'}</div>
                </div>
              ) : advMode === 'EXISTING' ? (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {isBengali ? 'মহাজন নির্বাচন করুন *' : 'Select Mahajon *'}
                  </label>
                  <select
                    value={advForm.mahajonId}
                    onChange={(e) => {
                      const m = mahajons.find((x) => x._id === e.target.value);
                      setAdvForm({
                        ...advForm,
                        mahajonId: e.target.value,
                        address: m?.address || ''
                      });
                    }}
                    className="w-full text-sm border border-slate-300 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    required
                  >
                    <option value="">-- Choose Mahajon Supplier --</option>
                    {mahajons.map((m) => (
                      <option key={m._id} value={m._id}>
                        {m.name} {m.firmName ? `(${m.firmName})` : ''} {m.mobileNumber ? `- ${m.mobileNumber}` : ''} [Adv: ₹{Number(m.advanceBalance || 0).toLocaleString('en-IN')}]
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-emerald-50/40 p-3 rounded-xl border border-emerald-100">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Mahajon Name *</label>
                    <Input
                      required
                      placeholder="Full Name"
                      value={advForm.name}
                      onChange={(e) => setAdvForm({ ...advForm, name: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Firm / Depot Name</label>
                    <Input
                      placeholder="e.g. Shree Balaji Cement"
                      value={advForm.firmName}
                      onChange={(e) => setAdvForm({ ...advForm, firmName: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Mobile Number</label>
                    <Input
                      placeholder="10-digit mobile"
                      value={advForm.mobileNumber}
                      onChange={(e) => setAdvForm({ ...advForm, mobileNumber: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Address</label>
                    <Input
                      placeholder="Full Address"
                      value={advForm.address}
                      onChange={(e) => setAdvForm({ ...advForm, address: e.target.value })}
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {isBengali ? 'অগ্রিম টাকার পরিমাণ (₹) *' : 'Advance Amount (₹) *'}
                  </label>
                  <Input
                    type="number"
                    min="1"
                    step="0.01"
                    required
                    placeholder="e.g. 50000"
                    className="font-mono font-bold"
                    value={advForm.amount}
                    onChange={(e) => setAdvForm({ ...advForm, amount: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {isBengali ? 'তারিখ' : 'Date'}
                  </label>
                  <Input
                    type="date"
                    value={advForm.advanceDate}
                    onChange={(e) => setAdvForm({ ...advForm, advanceDate: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Payment Mode</label>
                  <select
                    value={advForm.paymentMethod}
                    onChange={(e) => setAdvForm({ ...advForm, paymentMethod: e.target.value })}
                    className="w-full text-sm border border-slate-300 rounded-lg px-3 py-2 bg-white"
                  >
                    <option value="CASH">Cash (নগদ)</option>
                    <option value="UPI">UPI / GPay / PhonePe</option>
                    <option value="BANK_TRANSFER">Bank Transfer / NEFT / RTGS</option>
                    <option value="CARD">Debit/Credit Card</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Txn / UTR Ref (Optional)</label>
                  <Input
                    placeholder="UPI / Bank Ref..."
                    value={advForm.transactionRef}
                    onChange={(e) => setAdvForm({ ...advForm, transactionRef: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {isBengali ? 'মাল / অর্ডারের বিবরণ' : 'Supply Purpose / Goods Booking'}
                </label>
                <Input
                  placeholder="e.g. 500 Bags Cement & TMT Bar Order Advance"
                  value={advForm.purpose}
                  onChange={(e) => setAdvForm({ ...advForm, purpose: e.target.value })}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Remarks (Optional)</label>
                <Input
                  placeholder="Additional notes..."
                  value={advForm.notes}
                  onChange={(e) => setAdvForm({ ...advForm, notes: e.target.value })}
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <Button type="button" variant="outline" onClick={() => setShowAdvanceModal(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={submittingAdv} className="bg-emerald-700 hover:bg-emerald-800 text-white">
                  {submittingAdv ? 'Saving...' : editingAdvanceId ? 'Update Voucher' : 'Save & Open Voucher'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: ADD / EDIT MAHAJON */}
      {showMahajonModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 bg-slate-50 border-b border-slate-200">
              <h2 className="font-bold text-slate-900">
                {editingMahajon ? 'Edit Mahajon Supplier' : 'Register New Mahajon'}
              </h2>
              <button
                type="button"
                onClick={() => setShowMahajonModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveMahajon} className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Mahajon Name *</label>
                <Input
                  required
                  placeholder="Full Name"
                  value={mahForm.name}
                  onChange={(e) => setMahForm({ ...mahForm, name: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Firm / Trade Name</label>
                  <Input
                    placeholder="Supplier Firm"
                    value={mahForm.firmName}
                    onChange={(e) => setMahForm({ ...mahForm, firmName: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Mobile Number</label>
                  <Input
                    placeholder="10-digit mobile"
                    value={mahForm.mobileNumber}
                    onChange={(e) => setMahForm({ ...mahForm, mobileNumber: e.target.value })}
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Address</label>
                <Input
                  placeholder="Full Address"
                  value={mahForm.address}
                  onChange={(e) => setMahForm({ ...mahForm, address: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">GSTIN (Optional)</label>
                <Input
                  placeholder="GST Number"
                  value={mahForm.gstNumber}
                  onChange={(e) => setMahForm({ ...mahForm, gstNumber: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Notes</label>
                <Input
                  placeholder="Additional notes..."
                  value={mahForm.notes}
                  onChange={(e) => setMahForm({ ...mahForm, notes: e.target.value })}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setShowMahajonModal(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={submittingMah} className="bg-emerald-700 hover:bg-emerald-800 text-white">
                  {submittingMah ? 'Saving...' : editingMahajon ? 'Save Changes' : 'Register Mahajon'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: INDIVIDUAL MAHAJON VOUCHERS */}
      {selectedMahajonForVouchers && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl border border-slate-200 overflow-hidden my-auto">
            <div className="flex items-center justify-between px-5 py-4 bg-emerald-50 border-b border-emerald-100">
              <div>
                <h2 className="font-bold text-slate-900 flex items-center gap-2">
                  <FileText className="w-5 h-5 text-emerald-700" />
                  {selectedMahajonForVouchers.name} — Individual Advance Vouchers
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  {selectedMahajonForVouchers.mahajonId} • {selectedMahajonForVouchers.mobileNumber || '—'} • {selectedMahajonForVouchers.address || '—'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedMahajonForVouchers(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs">
                <div>
                  <span className="text-slate-500 block">Unadjusted Advance</span>
                  <strong className="font-mono text-base text-emerald-700">
                    ₹{Number(selectedMahajonForVouchers.advanceBalance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500 block">Total Advance Given</span>
                  <strong className="font-mono text-base text-slate-800">
                    ₹{Number(selectedMahajonForVouchers.totalAdvanceGiven || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </strong>
                </div>
                <div className="flex items-center justify-end col-span-2 sm:col-span-1">
                  {canRecord && (
                    <Button
                      size="sm"
                      onClick={() => {
                        const m = selectedMahajonForVouchers;
                        setSelectedMahajonForVouchers(null);
                        openGiveAdvanceModal(m);
                      }}
                      className="bg-emerald-700 hover:bg-emerald-800 text-white text-xs"
                    >
                      <Plus className="w-3.5 h-3.5 mr-1" />
                      New Advance
                    </Button>
                  )}
                </div>
              </div>

              {(() => {
                const list = advances.filter(
                  (a) => String(a.mahajonId?._id || a.mahajonId) === String(selectedMahajonForVouchers._id)
                );
                if (list.length === 0) {
                  return <div className="text-center py-8 text-slate-400 text-sm">No advance vouchers recorded for this Mahajon yet.</div>;
                }
                return (
                  <div className="space-y-2.5">
                    {list.map((adv) => {
                      const { formattedDate, formattedTime } = formatBillDateTime(adv.advanceDate, adv.createdAt);
                      return (
                        <div key={adv._id} className="p-3.5 rounded-xl border border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono font-bold text-amber-800 text-xs">{adv.voucherNumber}</span>
                              <span className="text-[11px] text-slate-500">{formattedDate} • {formattedTime}</span>
                              <span className="px-1.5 py-0.5 bg-slate-100 rounded text-[10px] font-bold uppercase text-slate-700">{adv.paymentMethod}</span>
                            </div>
                            <div className="text-xs text-slate-700">
                              {adv.purpose || 'Wholesale Stock Supply Advance'}
                              {adv.recordedBy?.name ? ` • By: ${adv.recordedBy.name}` : ''}
                            </div>
                          </div>
                          <div className="flex items-center justify-between sm:justify-end gap-2">
                            <span className="font-mono font-black text-emerald-700 text-base mr-2">
                              ₹{Number(adv.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                            </span>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setPrintAdvance(adv)}
                              className="border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 text-xs"
                            >
                              <Printer className="w-3.5 h-3.5 mr-1" /> Print
                            </Button>
                            {canRecord && (
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedMahajonForVouchers(null);
                                  openEditAdvanceModal(adv);
                                }}
                                className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded"
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setDeletingAdvance(adv);
                                setForceDeleteAdvance(false);
                                setDeleteAdvanceError('');
                              }}
                              className="p-1.5 text-rose-600 hover:bg-rose-50 rounded"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: CONDITIONAL DELETE ADVANCE VOUCHER */}
      {deletingAdvance && (() => {
        const linkedMah =
          typeof deletingAdvance.mahajonId === 'object' && deletingAdvance.mahajonId !== null
            ? deletingAdvance.mahajonId
            : mahajons.find((m) => String(m._id) === String(deletingAdvance.mahajonId));
        const availBal = Number(linkedMah?.advanceBalance || 0);
        const alreadyUsed = availBal + 0.01 < Number(deletingAdvance.amount || 0);
        const usedAmt = Math.max(0, Number(deletingAdvance.amount || 0) - availBal);

        return (
          <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md border border-slate-200 overflow-hidden">
              <div className="flex items-center justify-between px-5 py-4 bg-rose-50 border-b border-rose-200">
                <h2 className="font-bold text-rose-900 flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-rose-600" />
                  Delete Mahajon Advance Voucher
                </h2>
                <button
                  type="button"
                  onClick={() => !deletingAdvanceLoading && setDeletingAdvance(null)}
                  className="p-1 rounded-lg text-rose-400 hover:text-rose-700"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-5 space-y-4 text-xs">
                {deleteAdvanceError && (
                  <div className="p-3 rounded-lg bg-rose-100 border border-rose-300 text-rose-800 font-semibold">
                    {deleteAdvanceError}
                  </div>
                )}
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Voucher No:</span>
                    <strong className="font-mono text-amber-800">{deletingAdvance.voucherNumber}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Mahajon:</span>
                    <strong className="text-slate-900">{deletingAdvance.mahajonName}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Advance Paid:</span>
                    <strong className="font-mono text-emerald-700">₹{Number(deletingAdvance.amount || 0).toLocaleString('en-IN')}</strong>
                  </div>
                </div>
                {alreadyUsed ? (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 space-y-2">
                    <div className="font-bold">
                      Condition Alert: ₹{usedAmt.toLocaleString('en-IN')} of this advance has already been adjusted in Purchases.
                    </div>
                    <label className="flex items-center gap-2 pt-1 font-bold text-rose-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={forceDeleteAdvance}
                        onChange={(e) => setForceDeleteAdvance(e.target.checked)}
                        className="w-4 h-4 rounded text-rose-600"
                      />
                      <span>Force delete anyway</span>
                    </label>
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900">
                    Condition OK: Deleting will safely deduct ₹{Number(deletingAdvance.amount || 0).toLocaleString('en-IN')} from Mahajon advance balance.
                  </div>
                )}
                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <Button type="button" variant="outline" onClick={() => setDeletingAdvance(null)} disabled={deletingAdvanceLoading}>
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    variant="danger"
                    disabled={deletingAdvanceLoading || (alreadyUsed && !forceDeleteAdvance)}
                    onClick={async () => {
                      try {
                        setDeletingAdvanceLoading(true);
                        setDeleteAdvanceError('');
                        await mahajonService.deleteAdvance(deletingAdvance._id, forceDeleteAdvance);
                        setDeletingAdvance(null);
                        setForceDeleteAdvance(false);
                        loadData();
                      } catch (err) {
                        setDeleteAdvanceError(err.message || err.response?.data?.message || 'Failed to delete voucher.');
                      } finally {
                        setDeletingAdvanceLoading(false);
                      }
                    }}
                  >
                    {deletingAdvanceLoading ? 'Deleting...' : 'Delete Voucher'}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* MODAL 5: CONDITIONAL DELETE MAHAJON */}
      {deletingMahajon && (() => {
        const vouchersCount = advances.filter(
          (a) => String(a.mahajonId?._id || a.mahajonId) === String(deletingMahajon._id)
        ).length;
        const hasConditions =
          (deletingMahajon.advanceBalance || 0) > 0 ||
          (deletingMahajon.payableBalance || 0) > 0 ||
          vouchersCount > 0 ||
          (deletingMahajon.totalPurchasesAmount || 0) > 0;

        return (
          <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md border border-slate-200 overflow-hidden">
              <div className="flex items-center justify-between px-5 py-4 bg-rose-50 border-b border-rose-200">
                <h2 className="font-bold text-rose-900 flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-rose-600" />
                  Delete Mahajon Supplier
                </h2>
                <button
                  type="button"
                  onClick={() => !deletingMahajonLoading && setDeletingMahajon(null)}
                  className="p-1 rounded-lg text-rose-400 hover:text-rose-700"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-5 space-y-4 text-xs">
                {deleteMahajonError && (
                  <div className="p-3 rounded-lg bg-rose-100 border border-rose-300 text-rose-800 font-semibold">
                    {deleteMahajonError}
                  </div>
                )}
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Mahajon:</span>
                    <strong className="text-slate-900">{deletingMahajon.name}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Advance Balance:</span>
                    <strong className="font-mono text-emerald-700">₹{Number(deletingMahajon.advanceBalance || 0).toLocaleString('en-IN')}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Payable Due:</span>
                    <strong className="font-mono text-rose-700">₹{Number(deletingMahajon.payableBalance || 0).toLocaleString('en-IN')}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Advance Vouchers:</span>
                    <strong className="font-mono">{vouchersCount}</strong>
                  </div>
                </div>
                {hasConditions ? (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 space-y-2">
                    <div className="font-bold">Condition Alert: Active balances or voucher history exist.</div>
                    <label className="flex items-center gap-2 pt-1 font-bold text-rose-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={forceDeleteMahajon}
                        onChange={(e) => setForceDeleteMahajon(e.target.checked)}
                        className="w-4 h-4 rounded text-rose-600"
                      />
                      <span>Force delete Mahajon &amp; linked advance vouchers</span>
                    </label>
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900">
                    Condition OK: Clean to delete.
                  </div>
                )}
                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <Button type="button" variant="outline" onClick={() => setDeletingMahajon(null)} disabled={deletingMahajonLoading}>
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    variant="danger"
                    disabled={deletingMahajonLoading || (hasConditions && !forceDeleteMahajon)}
                    onClick={async () => {
                      try {
                        setDeletingMahajonLoading(true);
                        setDeleteMahajonError('');
                        await mahajonService.deleteMahajon(deletingMahajon._id, forceDeleteMahajon);
                        setDeletingMahajon(null);
                        setForceDeleteMahajon(false);
                        if (selectedMahajonForVouchers?._id === deletingMahajon._id) {
                          setSelectedMahajonForVouchers(null);
                        }
                        loadData();
                      } catch (err) {
                        setDeleteMahajonError(err.message || err.response?.data?.message || 'Failed to delete Mahajon.');
                      } finally {
                        setDeletingMahajonLoading(false);
                      }
                    }}
                  >
                    {deletingMahajonLoading ? 'Deleting...' : 'Delete Mahajon'}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* PRINT ADVANCE VOUCHER MODAL */}
      <EnterpriseAdvancePrintModal
        isOpen={Boolean(printAdvance)}
        onClose={() => setPrintAdvance(null)}
        advance={printAdvance}
        mode="MAHAJON"
      />
    </div>
  );
};

export default MahajonsPage;
