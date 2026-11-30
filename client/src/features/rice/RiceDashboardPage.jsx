import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Wheat,
  Users,
  Wallet,
  Scale,
  Boxes,
  Truck,
  TrendingUp,
  ArrowRight,
  PlusCircle,
  FileSpreadsheet,
  AlertCircle,
  Building2,
  RefreshCw,
  CreditCard,
  Package
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { riceService } from '../../services/riceService';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';

const RiceDashboardPage = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const isBengali = i18n.language === 'bn';

  const [loading, setLoading] = useState(true);
  const [metrics, setMetrics] = useState({
    farmerAdvances: 0,
    farmerPayablesDue: 0,
    totalPaddySuppliedQtl: 0,
    availableStockQtl: 0,
    availableStockKg: 0,
    stockValuation: 0,
    wholesaleSalesRevenue: 0,
    buyerDuesReceivable: 0,
    totalDispatchedQtl: 0
  });

  const fetchDashboardMetrics = async () => {
    try {
      setLoading(true);
      const [farmersRes, invRes, salesRes] = await Promise.all([
        riceService.getFarmers({ limit: 1 }),
        riceService.getPaddyInventory(),
        riceService.getPaddySales({ limit: 1 })
      ]);

      const fSum = farmersRes.data?.summary || {};
      const invSum = invRes.data?.summary || {};
      const sSum = salesRes.data?.summary || {};

      setMetrics({
        farmerAdvances: fSum.totalAdvanceSum || 0,
        farmerPayablesDue: fSum.totalPayableSum || 0,
        totalPaddySuppliedQtl: fSum.totalPaddyQuintals || 0,
        availableStockQtl: invSum.totalStockQuintals || 0,
        availableStockKg: invSum.totalStockKg || 0,
        stockValuation: invSum.totalValuation || 0,
        wholesaleSalesRevenue: sSum.totalSalesValue || 0,
        buyerDuesReceivable: sSum.totalDueAmount || 0,
        totalDispatchedQtl: sSum.totalWeightQuintals || 0
      });
    } catch (err) {
      console.error('Failed to load rice dashboard metrics:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardMetrics();
  }, []);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 shadow-2xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-amber-700 uppercase tracking-wider bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
              {isBengali ? 'ধান ব্যবসা পরিচালনা' : 'Module 3: Rice Trading ERP'}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 mt-1 flex items-center gap-2">
            <Wheat className="w-6 h-6 text-amber-600" />
            <span>{isBengali ? 'ধান ও চাল ব্যবসা ড্যাশবোর্ড' : 'Rice Trading Dashboard'}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {isBengali
              ? 'কৃষক থেকে ধান সংগ্রহ, অগ্রিম প্রদান, গুদাম মজুত এবং পাইকারি বিক্রয় ব্যবস্থাপনা'
              : 'Paddy procurement from local farmers, advances, stock tracking, and wholesale buyer distribution'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            onClick={() => navigate('/rice/procurement')}
            variant="primary"
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs"
          >
            <Scale className="w-4 h-4 mr-1.5" />
            <span>{isBengali ? 'ধান ক্রয় এন্ট্রি' : 'New Paddy Purchase'}</span>
          </Button>

          <Button
            onClick={() => navigate('/rice/sales')}
            variant="primary"
            className="bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs"
          >
            <TrendingUp className="w-4 h-4 mr-1.5" />
            <span>{isBengali ? 'পাইকারি বিক্রয়' : 'Wholesale Sale'}</span>
          </Button>

          <Button
            onClick={() => navigate('/rice/advances')}
            variant="outline"
            className="border-slate-300 text-slate-700 hover:bg-slate-50 text-xs"
          >
            <Wallet className="w-4 h-4 mr-1.5 text-amber-600" />
            <span>{isBengali ? 'কৃষক অগ্রিম' : 'Farmer Advance'}</span>
          </Button>
        </div>
      </div>

      {/* 4 Financial & Stock Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* 1. Paddy Stock */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs border-l-4 border-l-emerald-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              {isBengali ? 'বর্তমান ধান মজুত (Stock)' : 'Available Paddy Stock'}
            </span>
            <Boxes className="w-5 h-5 text-emerald-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 mt-2">
            {metrics.availableStockQtl} <span className="text-sm font-semibold text-slate-500">Qtl</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-1 flex justify-between">
            <span>{metrics.availableStockKg.toLocaleString('en-IN')} KG</span>
            <span className="font-semibold text-emerald-700">₹{Number(metrics.stockValuation).toLocaleString('en-IN')}</span>
          </div>
        </div>

        {/* 2. Active Farmer Advance */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs border-l-4 border-l-amber-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              {isBengali ? 'অনবসিত কৃষক অগ্রিম (Asset)' : 'Active Farmer Advances'}
            </span>
            <Wallet className="w-5 h-5 text-amber-500" />
          </div>
          <div className="text-2xl font-black text-amber-600 mt-2">
            ₹{Number(metrics.farmerAdvances).toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {isBengali ? 'চাষীদের দেওয়া পাওনা অগ্রিম অর্থ' : 'Advance capital receivable'}
          </p>
        </div>

        {/* 3. Wholesale Sales Revenue */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs border-l-4 border-l-purple-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              {isBengali ? 'পাইকারি বিক্রয় রাজস্ব' : 'Wholesale Turnover'}
            </span>
            <TrendingUp className="w-5 h-5 text-purple-600" />
          </div>
          <div className="text-2xl font-black text-purple-700 mt-2">
            ₹{Number(metrics.wholesaleSalesRevenue).toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {metrics.totalDispatchedQtl} Qtl {isBengali ? 'মোট প্রেরিত ধান' : 'total dispatched'}
          </p>
        </div>

        {/* 4. Buyer Receivables Due */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs border-l-4 border-l-rose-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              {isBengali ? 'ক্রেতাদের বাকি বকেয়া (Due)' : 'Buyer Receivables Due'}
            </span>
            <CreditCard className="w-5 h-5 text-rose-500" />
          </div>
          <div className="text-2xl font-black text-rose-600 mt-2">
            ₹{Number(metrics.buyerDuesReceivable).toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {isBengali ? 'পাইকারদের কাছ থেকে আদায় বাকি' : 'Pending payment from buyers'}
          </p>
        </div>
      </div>

      {/* Quick Navigation Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div
          onClick={() => navigate('/rice/farmers')}
          className="p-5 bg-white rounded-2xl border border-slate-200 shadow-2xs hover:border-emerald-400 cursor-pointer transition-colors"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm">{isBengali ? 'কৃষক ব্যবস্থাপনা' : 'Farmers Directory'}</h3>
              <p className="text-[11px] text-slate-500">{isBengali ? 'গ্রাম, ফোন ও হিসাব খাতা' : 'Khata & village profiles'}</p>
            </div>
          </div>
        </div>

        <div
          onClick={() => navigate('/rice/procurement')}
          className="p-5 bg-white rounded-2xl border border-slate-200 shadow-2xs hover:border-emerald-400 cursor-pointer transition-colors"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold">
              <Scale className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm">{isBengali ? 'ধান ক্রয় ও রসিদ' : 'Paddy Procurement'}</h3>
              <p className="text-[11px] text-slate-500">{isBengali ? 'ওজন, ছাড় ও ক্রয় চালান' : 'Gross, tare & cash memo'}</p>
            </div>
          </div>
        </div>

        <div
          onClick={() => navigate('/rice/buyers')}
          className="p-5 bg-white rounded-2xl border border-slate-200 shadow-2xs hover:border-purple-400 cursor-pointer transition-colors"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center font-bold">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm">{isBengali ? 'পাইকারি ক্রেতা খাতা' : 'Wholesale Buyers'}</h3>
              <p className="text-[11px] text-slate-500">{isBengali ? 'দূরবর্তী চালকল ও পাইকার' : 'B2B client directory'}</p>
            </div>
          </div>
        </div>

        <div
          onClick={() => navigate('/rice/transport')}
          className="p-5 bg-white rounded-2xl border border-slate-200 shadow-2xs hover:border-blue-400 cursor-pointer transition-colors"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center font-bold">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm">{isBengali ? 'গাড়ি ও লজিস্টিকস' : 'Logistics & Dispatch'}</h3>
              <p className="text-[11px] text-slate-500">{isBengali ? 'লরি নং ও ডেলিভারি' : 'Truck freight & routes'}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RiceDashboardPage;
