import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import {
  Sparkles,
  Plus,
  Printer,
  TrendingUp,
  Wallet,
  Scale,
  ShieldCheck,
  RefreshCw,
  Coins,
  ArrowRight
} from 'lucide-react';
import { jewelleryService } from '../../services/jewelleryService';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import JewelleryBillPrintModal from './JewelleryBillPrintModal';

const JewelleryDashboardPage = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const isBengali = i18n.language === 'bn';

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState({
    rates: null,
    totals: {},
    todayMetrics: {},
    recentBills: []
  });

  const [selectedBillForPrint, setSelectedBillForPrint] = useState(null);

  const fetchDashboard = async () => {
    try {
      setLoading(true);
      const res = await jewelleryService.getDashboardMetrics();
      if (res.success && res.data) {
        setData(res.data);
      }
    } catch (err) {
      console.error('Failed to load jewellery dashboard:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  const rates = data.rates || {};
  const totals = data.totals || {};
  const today = data.todayMetrics || {};
  const recentBills = data.recentBills || [];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Top Welcome & Rate Strip */}
      <div className="bg-gradient-to-r from-amber-900 via-yellow-950 to-stone-900 text-white rounded-2xl p-6 shadow-xl border border-amber-600/40 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 text-yellow-300 border border-yellow-400/40 text-[10px] font-extrabold uppercase tracking-wider">
              {isBengali ? 'মা বিশালাক্ষী জুয়েলারি ওয়ার্কস' : 'Maa Bishalaxmi Jewellery Works'}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-wide mt-1.5 flex items-center gap-2.5">
            <Sparkles className="w-7 h-7 text-yellow-400 shrink-0" />
            <span>{isBengali ? 'জুয়েলারি ড্যাশবোর্ড ও কম্পিউটারাইজড বিলিং' : 'Jewellery ERP & Computerized Billing'}</span>
          </h1>
          <p className="text-xs text-amber-200/80 mt-1">
            {isBengali
              ? 'হলমার্কযুক্ত সোনার ও রূপার অলঙ্কারের দৈনিক দর, কম্পিউটারাইজড বিল জেনারেশন এবং বকেয়া খাতা ট্র্যাকিং'
              : 'Daily metal rates, computerized billing generator, gold weight accounting, and dues ledger'}
          </p>
        </div>

        {/* Quick Rate Ticker & Action */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="bg-black/35 px-4 py-2 rounded-xl border border-yellow-500/30 text-center">
            <span className="text-[10px] text-amber-300 font-bold block uppercase">22K সোনা (916)</span>
            <span className="text-lg font-black font-mono text-yellow-400">₹{Number(rates.goldRate22K || 7480).toLocaleString('en-IN')}/g</span>
          </div>

          <div className="bg-black/35 px-4 py-2 rounded-xl border border-yellow-500/30 text-center">
            <span className="text-[10px] text-amber-300 font-bold block uppercase">রূপা (Silver)</span>
            <span className="text-lg font-black font-mono text-white">₹{Number(rates.silverRate || 98).toLocaleString('en-IN')}/g</span>
          </div>

          <Button
            variant="outline"
            onClick={() => navigate('/jewellery/customers')}
            className="bg-black/35 border-emerald-400/50 text-emerald-200 hover:bg-emerald-950/60 hover:text-white text-xs font-bold"
          >
            {isBengali
              ? `গ্রাহক অগ্রিম: ₹${Number(totals.totalAdvanceBalance || 0).toLocaleString('en-IN')}`
              : `Advance Held: ₹${Number(totals.totalAdvanceBalance || 0).toLocaleString('en-IN')}`}
          </Button>

          <Button
            variant="primary"
            icon={Plus}
            onClick={() => navigate('/jewellery/billing')}
            className="bg-amber-500 hover:bg-amber-600 text-stone-950 font-black text-xs shadow-md"
          >
            {isBengali ? 'নতুন বিল তৈরি' : 'Create Bill'}
          </Button>
        </div>
      </div>

      {/* 4 Main KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Turnover */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs border-l-4 border-l-amber-600 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-slate-500 mb-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                {isBengali ? 'মোট অলঙ্কার বিক্রয়' : 'Total Jewellery Sales'}
              </span>
              <TrendingUp className="w-5 h-5 text-amber-600" />
            </div>
            <div className="text-2xl font-black font-mono text-slate-900 mt-1">
              ₹{Number(totals.totalTurnover || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </div>
          </div>
          <div className="text-[11px] text-slate-500 mt-3 pt-2 border-t border-slate-100 flex justify-between">
            <span>আজকের বিক্রয়: ₹{Number(today.todaySalesRevenue || 0).toLocaleString('en-IN')}</span>
            <span className="font-semibold text-amber-700">{totals.totalBillsCount || 0} টি বিল</span>
          </div>
        </div>

        {/* Gold Weight Sold */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs border-l-4 border-l-yellow-500 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-slate-500 mb-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                {isBengali ? 'বিক্রিত মোট সোনা' : 'Net Gold Weight Sold'}
              </span>
              <Scale className="w-5 h-5 text-yellow-600" />
            </div>
            <div className="text-2xl font-black font-mono text-amber-950 mt-1">
              {Number(totals.totalGoldSoldGrams || 0).toFixed(3)} <span className="text-sm font-semibold text-slate-500">g</span>
            </div>
          </div>
          <div className="text-[11px] text-slate-500 mt-3 pt-2 border-t border-slate-100 flex justify-between">
            <span>রূপা: {Number(totals.totalSilverSoldGrams || 0).toFixed(3)}g</span>
            <span className="font-bold text-yellow-700">916 Hallmark</span>
          </div>
        </div>

        {/* Making Revenue */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs border-l-4 border-l-purple-600 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-slate-500 mb-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                {isBengali ? 'অলঙ্কার তৈরির মজুরি' : 'Making Charges Income'}
              </span>
              <Coins className="w-5 h-5 text-purple-600" />
            </div>
            <div className="text-2xl font-black font-mono text-purple-900 mt-1">
              ₹{Number(totals.totalMakingRevenue || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </div>
          </div>
          <div className="text-[11px] text-slate-500 mt-3 pt-2 border-t border-slate-100 flex justify-between">
            <span>পুরানো সোনা বাদ:</span>
            <span className="font-semibold text-slate-700">₹{Number(totals.totalOldGoldAdjusted || 0).toLocaleString('en-IN')}</span>
          </div>
        </div>

        {/* Due Receivables */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs border-l-4 border-l-rose-500 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-rose-800 mb-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-rose-800">
                {isBengali ? 'গ্রাহক বাকি খাতা (Dues)' : 'Khata Dues Receivable'}
              </span>
              <Wallet className="w-5 h-5 text-rose-600" />
            </div>
            <div className="text-2xl font-black font-mono text-rose-700 mt-1">
              ₹{Number(totals.totalDueOutstanding || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </div>
          </div>
          <div className="text-[11px] text-rose-600 mt-3 pt-2 border-t border-rose-100 flex justify-between items-center">
            <span>আদায়: ₹{Number(totals.totalCollected || 0).toLocaleString('en-IN')}</span>
            <button
              onClick={() => navigate('/jewellery/invoices')}
              className="font-bold underline hover:text-rose-800"
            >
              বাকি খাতা →
            </button>
          </div>
        </div>
      </div>

      {/* Recent Bills Section */}
      <Card
        title={isBengali ? 'সাম্প্রতিক কম্পিউটারাইজড জুয়েলারি বিল' : 'Recent Computerized Jewellery Invoices'}
        subtitle={isBengali ? 'সর্বশেষ প্রস্তুতকৃত অলঙ্কার বিক্রয় বিল' : 'Recently generated bills'}
        action={
          <Button
            size="sm"
            variant="outline"
            onClick={() => navigate('/jewellery/invoices')}
            className="text-xs"
          >
            {isBengali ? 'সকল বিল দেখুন →' : 'View All →'}
          </Button>
        }
      >
        <div className="overflow-x-auto -mx-3.5 sm:mx-0 px-3.5 sm:px-0">
          {recentBills.length === 0 ? (
            <div className="text-center py-8 text-slate-400 text-xs">
              {isBengali ? 'কোনো সাম্প্রতিক বিল নেই।' : 'No bills generated yet.'}
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs min-w-[650px]">
              <thead>
                <tr className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                  <th className="py-2.5 px-3">তারিখ</th>
                  <th className="py-2.5 px-3">বিল নং</th>
                  <th className="py-2.5 px-3">গ্রাহক</th>
                  <th className="py-2.5 px-3">অলঙ্কার</th>
                  <th className="py-2.5 px-3 text-right">নেট সোনা</th>
                  <th className="py-2.5 px-3 text-right">মোট টাকা</th>
                  <th className="py-2.5 px-3 text-right text-rose-700">বাকি দেনা</th>
                  <th className="py-2.5 px-3 text-right">প্রিন্ট</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentBills.map((b) => (
                  <tr key={b._id} className="hover:bg-slate-50">
                    <td className="py-3 px-3 whitespace-nowrap text-slate-600">
                      {new Date(b.billDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap font-mono font-bold text-amber-950">
                      {b.billNumber}
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-bold text-slate-900">{b.customerName}</div>
                      <div className="text-[10px] text-slate-500">{b.address || b.village || '—'}</div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="truncate max-w-[170px] text-slate-800">
                        {b.items?.map((it) => it.ornamentType).join(', ')}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-bold text-amber-900">
                      {Number(b.totalNetGoldWeight || 0).toFixed(3)}g
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-bold text-slate-900">
                      ₹{Number(b.finalBillAmount || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-bold text-rose-700">
                      {b.remainingDueAmount > 0 ? `₹${Number(b.remainingDueAmount).toLocaleString('en-IN')}` : '₹0'}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedBillForPrint(b)}
                        className="p-1.5 text-slate-600 hover:text-amber-800 hover:bg-amber-50 rounded-lg transition-colors"
                        title="Print Computerized Bill"
                      >
                        <Printer className="w-4 h-4 text-amber-700" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>

      {/* Bill Print Modal */}
      {selectedBillForPrint && (
        <JewelleryBillPrintModal
          isOpen={!!selectedBillForPrint}
          onClose={() => setSelectedBillForPrint(null)}
          bill={selectedBillForPrint}
        />
      )}
    </div>
  );
};

export default JewelleryDashboardPage;
