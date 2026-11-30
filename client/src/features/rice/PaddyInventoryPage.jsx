import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Package,
  Scale,
  TrendingUp,
  RefreshCw,
  AlertCircle,
  Plus,
  ArrowDownRight,
  ArrowUpRight,
  Calendar,
  FileText,
  SlidersHorizontal,
  Building2
} from 'lucide-react';
import { riceService } from '../../services/riceService';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Modal from '../../components/common/Modal';
import Badge from '../../components/common/Badge';

const PaddyInventoryPage = () => {
  const { t, i18n } = useTranslation();
  const isBengali = i18n.language === 'bn';

  const [loading, setLoading] = useState(true);
  const [inventories, setInventories] = useState([]);
  const [movements, setMovements] = useState([]);
  const [summary, setSummary] = useState({
    totalStockKg: 0,
    totalStockQuintals: 0,
    totalStockTons: 0,
    totalValuation: 0,
    totalPurchasedKg: 0,
    totalPurchasedQuintals: 0,
    totalSoldKg: 0,
    totalSoldQuintals: 0
  });

  // Stock Adjustment Modal
  const [isAdjustModalOpen, setIsAdjustModalOpen] = useState(false);
  const [adjustVariety, setAdjustVariety] = useState('General Paddy');
  const [adjustDirection, setAdjustDirection] = useState('DECREASE'); // 'INCREASE' or 'DECREASE'
  const [adjustUnit, setAdjustUnit] = useState('QUINTAL');
  const [adjustQuantity, setAdjustQuantity] = useState('');
  const [adjustReason, setAdjustReason] = useState('Moisture shrinkage / Transit loss');
  const [adjustNotes, setAdjustNotes] = useState('');
  const [adjustLoading, setAdjustLoading] = useState(false);
  const [adjustError, setAdjustError] = useState('');

  const fetchInventory = async () => {
    try {
      setLoading(true);
      const res = await riceService.getPaddyInventory();
      if (res.success && res.data) {
        setInventories(res.data.inventories || []);
        setMovements(res.data.movements || []);
        if (res.data.summary) {
          setSummary(res.data.summary);
        }
      }
    } catch (err) {
      console.error('Failed to fetch paddy inventory:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInventory();
  }, []);

  const handleAdjustSubmit = async (e) => {
    e.preventDefault();
    setAdjustError('');

    const q = Number(adjustQuantity);
    if (!q || q <= 0) {
      setAdjustError(isBengali ? 'সঠিক পরিমাণ লিখুন' : 'Quantity must be greater than zero');
      return;
    }

    let qtyKg = adjustUnit === 'QUINTAL' ? q * 100 : (adjustUnit === 'TON' ? q * 1000 : q);
    if (adjustDirection === 'DECREASE') {
      qtyKg = -Math.abs(qtyKg);
    } else {
      qtyKg = Math.abs(qtyKg);
    }

    try {
      setAdjustLoading(true);
      const res = await riceService.adjustPaddyStock({
        variety: adjustVariety,
        quantityKgChanged: qtyKg,
        reason: adjustReason,
        notes: adjustNotes
      });

      if (res.success) {
        setIsAdjustModalOpen(false);
        setAdjustQuantity('');
        setAdjustNotes('');
        await fetchInventory();
      } else {
        setAdjustError(res.message || 'Failed to adjust stock');
      }
    } catch (err) {
      setAdjustError(err.response?.data?.message || 'Server error while adjusting stock');
    } finally {
      setAdjustLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 shadow-2xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-emerald-700 uppercase tracking-wider bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
              {isBengali ? 'ধান মজুত ও স্টক' : 'Paddy Inventory'}
            </span>
            <span className="text-xs font-semibold text-slate-500">
              {isBengali ? 'গুদাম ও লাইভ ব্যালেন্স ট্র্যাকিং' : 'Real-time Godown Balance'}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 mt-1 flex items-center gap-2">
            <Package className="w-6 h-6 text-emerald-600" />
            {isBengali ? 'ধানের মোট মজুত ও স্টক মূল্যায়ন' : 'Paddy Inventory Balance & Valuation'}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {isBengali
              ? 'কুইন্টাল, কেজি এবং টনে ধানের মজুত এবং মুভিং গড় ক্রয়মূল্য (WAC)'
              : 'Multi-unit paddy stock tracking in KG, Quintal, and Ton with Moving Weighted Average Cost'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={fetchInventory}
            disabled={loading}
            className="border-slate-300 text-slate-700"
          >
            <RefreshCw className={`w-4 h-4 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
            {isBengali ? 'রিফ্রেশ' : 'Refresh'}
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsAdjustModalOpen(true)}
            className="border-slate-300 text-slate-700 hover:bg-slate-50"
          >
            <SlidersHorizontal className="w-4 h-4 mr-1.5 text-amber-600" />
            {isBengali ? 'স্টক সংশোধন (Adjust)' : 'Stock Adjustment'}
          </Button>
        </div>
      </div>

      {/* 4 Summary Statistics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* 1. Total Current Stock */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs border-l-4 border-l-emerald-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              {isBengali ? 'বর্তমান ধানের মজুত' : 'Available Stock'}
            </span>
            <Package className="w-5 h-5 text-emerald-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 mt-2">
            {summary.totalStockQuintals} <span className="text-sm font-semibold text-slate-500">Qtl</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-1 flex justify-between">
            <span>{summary.totalStockKg.toLocaleString('en-IN')} KG</span>
            <span>{summary.totalStockTons} Tons</span>
          </div>
        </div>

        {/* 2. Total Financial Valuation */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs border-l-4 border-l-blue-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              {isBengali ? 'মোট মজুতের আর্থিক মূল্য' : 'Stock Valuation'}
            </span>
            <TrendingUp className="w-5 h-5 text-blue-600" />
          </div>
          <div className="text-2xl font-black text-blue-700 mt-2">
            ₹{Number(summary.totalValuation || 0).toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {isBengali ? 'মুভিং গড় ক্রয়ের ভিত্তিতে' : 'Based on Moving WAC'}
          </p>
        </div>

        {/* 3. Total Paddy Procured */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs border-l-4 border-l-purple-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              {isBengali ? 'মোট সংগৃহীত ধান' : 'Cumulative Procured'}
            </span>
            <Scale className="w-5 h-5 text-purple-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 mt-2">
            {summary.totalPurchasedQuintals} <span className="text-sm font-semibold text-slate-500">Qtl</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {summary.totalPurchasedKg.toLocaleString('en-IN')} KG {isBengali ? 'মোট সংগ্রহ' : 'total procurement'}
          </p>
        </div>

        {/* 4. Total Paddy Sold */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs border-l-4 border-l-amber-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              {isBengali ? 'মোট বিক্রিত ধান' : 'Cumulative Sold'}
            </span>
            <ArrowUpRight className="w-5 h-5 text-amber-500" />
          </div>
          <div className="text-2xl font-black text-slate-900 mt-2">
            {summary.totalSoldQuintals} <span className="text-sm font-semibold text-slate-500">Qtl</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {summary.totalSoldKg.toLocaleString('en-IN')} KG {isBengali ? 'পাইকারি বিক্রয়' : 'wholesale dispatches'}
          </p>
        </div>
      </div>

      {/* Varieties Stock Table */}
      <Card className="overflow-hidden border border-slate-200 bg-white">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {isBengali ? 'ধানের ভ্যারাইটি অনুযায়ী বর্তমান মজুত' : 'Paddy Stock by Variety'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isBengali ? 'লাইভ স্টক ও প্রতি কুইন্টাল গড় ক্রয়দর' : 'Available stock quantities and average unit costs'}
            </p>
          </div>
        </div>

        {inventories.length === 0 ? (
          <div className="py-16 text-center text-slate-500">
            <Package className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700">
              {isBengali ? 'কোনো ধানের স্টক রেকর্ড পাওয়া যায়নি' : 'No paddy stock cataloged yet'}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              {isBengali ? 'প্রথম ধান ক্রয়ের পর স্বয়ংক্রিয়ভাবে স্টক এখানে তৈরি হবে।' : 'Stock records will appear here after the first paddy purchase.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                  <th className="py-3 px-4">{isBengali ? 'ভ্যারাইটি / নাম' : 'Variety'}</th>
                  <th className="py-3 px-4">{isBengali ? 'গ্রেড' : 'Grade'}</th>
                  <th className="py-3 px-4 text-right">{isBengali ? 'মজুত (কুইন্টাল)' : 'Stock (Qtl)'}</th>
                  <th className="py-3 px-4 text-right">{isBengali ? 'মজুত (কেজি)' : 'Stock (KG)'}</th>
                  <th className="py-3 px-4 text-right">{isBengali ? 'মজুত (টন)' : 'Stock (Ton)'}</th>
                  <th className="py-3 px-4 text-right">{isBengali ? 'গড় দর (₹/Qtl)' : 'Avg Rate/Qtl'}</th>
                  <th className="py-3 px-4 text-right">{isBengali ? 'মোট মূল্যায়ন (₹)' : 'Stock Valuation'}</th>
                  <th className="py-3 px-4 text-center">{isBengali ? 'স্ট্যাটাস' : 'Status'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {inventories.map((inv) => (
                  <tr key={inv._id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 font-bold text-slate-900">
                      {inv.variety}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600">
                      {inv.qualityGrade}
                    </td>
                    <td className="py-3.5 px-4 text-right font-black font-mono text-emerald-800 text-sm">
                      {inv.currentStockQuintals} Qtl
                    </td>
                    <td className="py-3.5 px-4 text-right font-semibold text-slate-700">
                      {inv.currentStockKg.toLocaleString('en-IN')} KG
                    </td>
                    <td className="py-3.5 px-4 text-right text-slate-600">
                      {inv.currentStockTons} T
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-slate-800">
                      ₹{Number(inv.averageCostPerQuintal || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-4 text-right font-black font-mono text-slate-900">
                      ₹{Number(inv.totalValuation || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        inv.currentStockKg > 0
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}>
                        {inv.currentStockKg > 0 ? (isBengali ? 'মজুত আছে' : 'In Stock') : (isBengali ? 'শূন্য স্টক' : 'Out of Stock')}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Stock Movement Ledger Table */}
      <Card className="overflow-hidden border border-slate-200 bg-white">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {isBengali ? 'ধানের স্টক মুভমেন্ট লেজার' : 'Paddy Stock Movement Ledger'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isBengali ? 'ধান আগমন, নির্গমন ও সমন্বয় হিসাবের খতিয়ান' : 'Chronological movement audit log of procurements, sales, and adjustments'}
            </p>
          </div>
        </div>

        {movements.length === 0 ? (
          <div className="py-12 text-center text-slate-500 text-xs">
            {isBengali ? 'কোনো মুভমেন্ট লগ পাওয়া যায়নি' : 'No movements recorded yet'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                  <th className="py-3 px-4">{isBengali ? 'তারিখ' : 'Date'}</th>
                  <th className="py-3 px-4">{isBengali ? 'ভাউচার #' : 'Voucher #'}</th>
                  <th className="py-3 px-4">{isBengali ? 'ভ্যারাইটি' : 'Variety'}</th>
                  <th className="py-3 px-4">{isBengali ? 'ধরন' : 'Type'}</th>
                  <th className="py-3 px-4 text-right">{isBengali ? 'পরিবর্তিত ওজন' : 'Qty Changed'}</th>
                  <th className="py-3 px-4 text-right">{isBengali ? 'পূর্বের স্টক' : 'Prev Stock'}</th>
                  <th className="py-3 px-4 text-right font-bold text-slate-900">{isBengali ? 'নতুন স্টক' : 'New Stock'}</th>
                  <th className="py-3 px-4">{isBengali ? 'মন্তব্য' : 'Notes'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {movements.map((mov) => {
                  const isIncoming = mov.quantityChangedKg > 0;
                  return (
                    <tr key={mov._id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 whitespace-nowrap text-slate-600 font-medium">
                        {new Date(mov.movementDate).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric'
                        })}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap font-mono font-bold text-slate-900">
                        {mov.referenceNumber}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap font-medium text-slate-800">
                        {mov.variety}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          mov.movementType === 'PROCUREMENT'
                            ? 'bg-emerald-100 text-emerald-800'
                            : mov.movementType === 'WHOLESALE_SALE'
                            ? 'bg-purple-100 text-purple-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}>
                          {mov.movementType}
                        </span>
                      </td>
                      <td className={`py-3 px-4 text-right whitespace-nowrap font-bold ${
                        isIncoming ? 'text-emerald-700' : 'text-rose-700'
                      }`}>
                        {isIncoming ? `+${mov.quantityChangedQuintals} Qtl` : `${mov.quantityChangedQuintals} Qtl`}
                        <div className="text-[10px] font-normal text-slate-500">
                          {isIncoming ? `+${mov.quantityChangedKg} KG` : `${mov.quantityChangedKg} KG`}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap text-slate-600">
                        {(mov.previousStockKg / 100).toFixed(2)} Qtl
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap font-bold font-mono text-slate-900">
                        {(mov.newStockKg / 100).toFixed(2)} Qtl
                      </td>
                      <td className="py-3 px-4 text-slate-600 max-w-xs truncate">
                        {mov.notes || '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Stock Adjustment Modal */}
      <Modal
        isOpen={isAdjustModalOpen}
        onClose={() => setIsAdjustModalOpen(false)}
        title={isBengali ? 'ধানের স্টক সংশোধন (Stock Adjustment)' : 'Record Paddy Stock Adjustment'}
      >
        <form onSubmit={handleAdjustSubmit} className="space-y-4">
          {adjustError && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{adjustError}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {isBengali ? 'ধানের ভ্যারাইটি' : 'Variety'}
            </label>
            <select
              className="w-full h-10 px-3 border border-slate-300 rounded-lg text-xs bg-white text-slate-800 font-medium"
              value={adjustVariety}
              onChange={(e) => setAdjustVariety(e.target.value)}
            >
              {inventories.map((i) => (
                <option key={i._id} value={i.variety}>
                  {i.variety} (Current: {i.currentStockQuintals} Qtl)
                </option>
              ))}
              {inventories.length === 0 && <option value="General Paddy">General Paddy</option>}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {isBengali ? 'সংশোধনের দিক' : 'Adjustment Direction'}
              </label>
              <select
                className="w-full h-10 px-3 border border-slate-300 rounded-lg text-xs bg-white text-slate-800 font-bold"
                value={adjustDirection}
                onChange={(e) => setAdjustDirection(e.target.value)}
              >
                <option value="DECREASE">{isBengali ? 'ঘাটতি / হ্রাস (Decrease Stock)' : 'Deduct (Loss/Shrinkage)'}</option>
                <option value="INCREASE">{isBengali ? 'বৃদ্ধি / যোগ (Increase Stock)' : 'Add (Surplus Found)'}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {isBengali ? 'পরিমাপ ইউনিট' : 'Unit'}
              </label>
              <select
                className="w-full h-10 px-3 border border-slate-300 rounded-lg text-xs bg-white text-slate-800 font-medium"
                value={adjustUnit}
                onChange={(e) => setAdjustUnit(e.target.value)}
              >
                <option value="QUINTAL">Quintal (কুইন্টাল)</option>
                <option value="KG">Kilogram (কেজি)</option>
                <option value="TON">Metric Ton (টন)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {isBengali ? 'সংশোধনের পরিমাণ *' : 'Quantity to Adjust *'}
            </label>
            <Input
              type="number"
              min="0.01"
              step="any"
              required
              placeholder="e.g. 2.5"
              value={adjustQuantity}
              onChange={(e) => setAdjustQuantity(e.target.value)}
              className="text-base font-bold"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {isBengali ? 'সংশোধনের কারণ *' : 'Reason *'}
            </label>
            <Input
              type="text"
              required
              placeholder="e.g. Moisture shrinkage, transit spillage, godown recount"
              value={adjustReason}
              onChange={(e) => setAdjustReason(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {isBengali ? 'অতিরিক্ত মন্তব্য' : 'Notes (Optional)'}
            </label>
            <textarea
              rows={2}
              className="w-full p-2.5 border border-slate-300 rounded-lg text-xs text-slate-800"
              placeholder="Audit reference or details"
              value={adjustNotes}
              onChange={(e) => setAdjustNotes(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsAdjustModalOpen(false)}
              disabled={adjustLoading}
            >
              {isBengali ? 'বাতিল' : 'Cancel'}
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={adjustLoading}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
            >
              {adjustLoading ? (isBengali ? 'সংরক্ষণ হচ্ছে...' : 'Saving...') : (isBengali ? 'সংশোধন নিশ্চিত করুন' : 'Confirm Adjustment')}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default PaddyInventoryPage;
