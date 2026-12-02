import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  TrendingUp,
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
  Truck,
  Scale
} from 'lucide-react';
import { riceService } from '../../services/riceService';
import { useAuth } from '../../context/AuthContext';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Modal from '../../components/common/Modal';
import Badge from '../../components/common/Badge';

const PaddySalesPage = () => {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const isBengali = i18n.language === 'bn';

  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [buyersList, setBuyersList] = useState([]);
  const [inventories, setInventories] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [summary, setSummary] = useState({
    totalSalesValue: 0,
    totalPaidAmount: 0,
    totalDueAmount: 0,
    totalWeightKg: 0,
    totalWeightQuintals: 0
  });

  // New Wholesale Sale Modal
  const [isSaleModalOpen, setIsSaleModalOpen] = useState(false);
  const [selectedBuyerId, setSelectedBuyerId] = useState('');
  const [saleDate, setSaleDate] = useState(new Date().toISOString().split('T')[0]);
  const [variety, setVariety] = useState('General Paddy');
  const [qualityGrade, setQualityGrade] = useState('STANDARD');
  const [inputUnit, setInputUnit] = useState('QUINTAL');
  const [quantitySold, setQuantitySold] = useState('');
  const [saleRatePerUnit, setSaleRatePerUnit] = useState('');
  const [transportMode, setTransportMode] = useState('TRUCK');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [driverName, setDriverName] = useState('');
  const [driverPhone, setDriverPhone] = useState('');
  const [destination, setDestination] = useState('');
  const [transportCost, setTransportCost] = useState('');
  const [transportPaidBy, setTransportPaidBy] = useState('BUYER');
  const [ewayBillNumber, setEwayBillNumber] = useState('');
  const [bagCount, setBagCount] = useState('');
  const [amountPaid, setAmountPaid] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [transactionRef, setTransactionRef] = useState('');
  const [notes, setNotes] = useState('');

  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState('');

  // Print Modal
  const [selectedSaleForPrint, setSelectedSaleForPrint] = useState(null);
  const [printFormat, setPrintFormat] = useState('THERMAL');

  // Pay Due Modal
  const [payDueModalOpen, setPayDueModalOpen] = useState(false);
  const [saleForPayDue, setSaleForPayDue] = useState(null);
  const [payDueAmount, setPayDueAmount] = useState('');
  const [payDueMethod, setPayDueMethod] = useState('CASH');
  const [payDueRef, setPayDueRef] = useState('');
  const [payDueLoading, setPayDueLoading] = useState(false);
  const [payDueError, setPayDueError] = useState('');

  const fetchSales = async () => {
    try {
      setLoading(true);
      const params = {};
      if (statusFilter) params.paymentStatus = statusFilter;
      if (search) params.search = search;

      const res = await riceService.getPaddySales(params);
      if (res.success && res.data) {
        setSales(res.data.sales || []);
        if (res.data.summary) {
          setSummary(res.data.summary);
        }
      }
    } catch (err) {
      console.error('Failed to fetch sales:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchDependencies = async () => {
    try {
      const [buyersRes, invRes] = await Promise.all([
        riceService.getBuyers({ limit: 150 }),
        riceService.getPaddyInventory()
      ]);

      if (buyersRes.success && buyersRes.data) {
        setBuyersList(buyersRes.data.buyers || []);
      }
      if (invRes.success && invRes.data) {
        setInventories(invRes.data.inventories || []);
        if (invRes.data.inventories?.length > 0) {
          setVariety(invRes.data.inventories[0].variety);
        }
      }
    } catch (err) {
      console.error('Failed to load buyers/inventory:', err);
    }
  };

  useEffect(() => {
    fetchSales();
  }, [statusFilter, search]);

  useEffect(() => {
    fetchDependencies();
  }, []);

  // Check available stock for selected variety
  const activeInventory = inventories.find((i) => i.variety === variety);
  const availableStockKg = activeInventory ? activeInventory.currentStockKg : 0;
  const availableStockQtl = activeInventory ? activeInventory.currentStockQuintals : 0;

  // Real-time calculation
  const numQty = Number(quantitySold) || 0;
  const numRate = Number(saleRatePerUnit) || 0;
  const numGrossValue = Number((numQty * numRate).toFixed(2));
  const numPaid = Number(amountPaid) || 0;
  const remainingDue = Math.max(0, Number((numGrossValue - numPaid).toFixed(2)));

  // Validate stock sufficiency
  let requestedKg = numQty;
  if (inputUnit === 'QUINTAL') requestedKg = numQty * 100;
  if (inputUnit === 'TON') requestedKg = numQty * 1000;
  const isStockInsufficient = requestedKg > availableStockKg;

  const handleRecordSale = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!selectedBuyerId) {
      setFormError(isBengali ? 'দয়া করে একজন পাইকারি ক্রেতা বেছে নিন' : 'Please select a buyer');
      return;
    }

    if (numQty <= 0) {
      setFormError(isBengali ? 'বিক্রয় ধানের পরিমাণ শূন্যের বেশি হতে হবে' : 'Quantity sold must be greater than zero');
      return;
    }

    if (isStockInsufficient) {
      setFormError(
        isBengali
          ? `গুদামে যথেষ্ট ধান নেই! প্রয়োজন: ${numQty} ${inputUnit}, বর্তমান মজুত: ${availableStockQtl} কুইন্টাল`
          : `Insufficient stock! Requested: ${numQty} ${inputUnit}, Available: ${availableStockQtl} Qtl`
      );
      return;
    }

    if (numRate <= 0) {
      setFormError(isBengali ? 'বিক্রয় দর দেওয়া আবশ্যক' : 'Sale rate is required');
      return;
    }

    if (numPaid > 0 && paymentMethod !== 'CASH' && !transactionRef.trim()) {
      setFormError(isBengali ? 'অনলাইন/ব্যাংক পেমেন্টের জন্য রেফারেন্স নম্বর আবশ্যক' : 'Transaction Ref is required for Online/Bank mode');
      return;
    }

    try {
      setFormLoading(true);
      const res = await riceService.recordPaddySale({
        buyerId: selectedBuyerId,
        saleDate,
        variety,
        qualityGrade,
        inputUnit,
        quantitySold: numQty,
        saleRatePerUnit: numRate,
        transportMode,
        vehicleNumber,
        driverName,
        driverPhone,
        destination,
        transportCost: Number(transportCost) || 0,
        transportPaidBy,
        ewayBillNumber,
        bagCount: Number(bagCount) || 0,
        amountPaid: numPaid,
        paymentMethod,
        transactionRef,
        notes
      });

      if (res.success) {
        setIsSaleModalOpen(false);
        setSelectedBuyerId('');
        setQuantitySold('');
        setSaleRatePerUnit('');
        setAmountPaid('');
        setTransactionRef('');
        setNotes('');
        await fetchSales();
        await fetchDependencies();
      } else {
        setFormError(res.message || 'Failed to record sale');
      }
    } catch (err) {
      setFormError(err.response?.data?.message || 'Server error while recording sale');
    } finally {
      setFormLoading(false);
    }
  };

  const handlePayDueSubmit = async (e) => {
    e.preventDefault();
    setPayDueError('');

    const val = Number(payDueAmount);
    if (!val || val <= 0) {
      setPayDueError(isBengali ? 'পরিশোধের টাকার পরিমাণ লিখুন' : 'Payment amount is required');
      return;
    }

    if (val > saleForPayDue.remainingDueAmount) {
      setPayDueError(isBengali ? 'টাকার পরিমাণ বকেয়া দেনার চেয়ে বেশি হতে পারে না' : 'Amount cannot exceed remaining due');
      return;
    }

    try {
      setPayDueLoading(true);
      const res = await riceService.paySaleDue(saleForPayDue._id, {
        amount: val,
        paymentMethod: payDueMethod,
        transactionRef: payDueRef
      });

      if (res.success) {
        setPayDueModalOpen(false);
        setSaleForPayDue(null);
        setPayDueAmount('');
        setPayDueRef('');
        await fetchSales();
        await fetchDependencies();
      } else {
        setPayDueError(res.message || 'Payment collection failed');
      }
    } catch (err) {
      setPayDueError(err.response?.data?.message || 'Server error while collecting payment');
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
            <span className="text-xs font-bold text-purple-700 uppercase tracking-wider bg-purple-50 px-2 py-0.5 rounded-md border border-purple-200">
              {isBengali ? 'ধান পাইকারি বিক্রয়' : 'Wholesale Paddy Sales'}
            </span>
            <span className="text-xs font-semibold text-slate-500">
              {isBengali ? 'চালান, পরিবহন ও ইনভয়েস' : 'Dispatches, Freight & Billing'}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 mt-1 flex items-center gap-2">
            <TrendingUp className="w-6 h-6 text-purple-600" />
            {isBengali ? 'ধান পাইকারি বিক্রয় ও চালান রেজিস্টার' : 'Wholesale Paddy Sales & Invoicing'}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {isBengali
              ? 'দূরবর্তী ও স্থানীয় পাইকারদের কাছে ধান বিক্রয়, গাড়ি চালান ও ক্যাশ মেমো'
              : 'Wholesale paddy dispatches, multi-ton logistics, credit terms, and commercial invoices'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={fetchSales}
            disabled={loading}
            className="border-slate-300 text-slate-700"
          >
            <RefreshCw className={`w-4 h-4 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
            {isBengali ? 'রিফ্রেশ' : 'Refresh'}
          </Button>

          <Button
            variant="primary"
            size="sm"
            onClick={() => setIsSaleModalOpen(true)}
            className="bg-purple-600 hover:bg-purple-700 text-white font-bold"
          >
            <Plus className="w-4 h-4 mr-1.5" />
            {isBengali ? 'নতুন পাইকারি বিক্রয় (Sale)' : 'New Wholesale Sale'}
          </Button>
        </div>
      </div>

      {/* 4 Summary Statistics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* 1. Total Sales Value */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs border-l-4 border-l-purple-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              {isBengali ? 'মোট বিক্রয় মূল্য' : 'Gross Sales Turnover'}
            </span>
            <FileText className="w-5 h-5 text-purple-600" />
          </div>
          <div className="text-2xl font-black text-purple-700 mt-2">
            ₹{Number(summary.totalSalesValue || 0).toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {isBengali ? 'পাইকারি ধানের মোট অর্থমূল্য' : 'Total sales billing'}
          </p>
        </div>

        {/* 2. Total Collected Payments */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs border-l-4 border-l-emerald-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              {isBengali ? 'আদায়কৃত টাকা' : 'Payments Collected'}
            </span>
            <Wallet className="w-5 h-5 text-emerald-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 mt-2">
            ₹{Number(summary.totalPaidAmount || 0).toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {isBengali ? 'নগদ ও ব্যাংকে আদায়কৃত' : 'Cash & bank receipts'}
          </p>
        </div>

        {/* 3. Total Outstanding Due Balance */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs border-l-4 border-l-rose-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              {isBengali ? 'বাকি বকেয়া পাওনা' : 'Outstanding Due'}
            </span>
            <CreditCard className="w-5 h-5 text-rose-500" />
          </div>
          <div className="text-2xl font-black text-rose-600 mt-2">
            ₹{Number(summary.totalDueAmount || 0).toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {isBengali ? 'ক্রেতাদের কাছে বাকি রয়েছে' : 'Receivable credit from buyers'}
          </p>
        </div>

        {/* 4. Total Dispatched Quantity */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs border-l-4 border-l-blue-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              {isBengali ? 'মোট বিক্রিত ধান' : 'Total Dispatched'}
            </span>
            <Scale className="w-5 h-5 text-blue-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 mt-2">
            {summary.totalWeightQuintals} <span className="text-sm font-semibold text-slate-500">Qtl</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {summary.totalWeightKg.toLocaleString('en-IN')} KG {isBengali ? 'মোট ওজন' : 'total weight'}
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
              placeholder={isBengali ? 'চালান নং, ক্রেতা, গাড়ি নং বা গন্তব্য দিয়ে খুঁজুন...' : 'Search invoice #, buyer, vehicle or destination...'}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 text-xs"
            />
          </div>

          <div>
            <select
              className="w-full h-10 px-3 border border-slate-300 rounded-lg text-xs bg-white text-slate-700 font-medium"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">{isBengali ? 'সকল পেমেন্ট স্ট্যাটাস' : 'All Payment Statuses'}</option>
              <option value="PAID">{isBengali ? 'পরিশোধিত (Paid)' : 'Paid'}</option>
              <option value="PARTIALLY_PAID">{isBengali ? 'আংশিক পরিশোধ (Partially Paid)' : 'Partially Paid'}</option>
              <option value="DUE">{isBengali ? 'বাকি (Unpaid Due)' : 'Unpaid Due'}</option>
            </select>
          </div>
        </div>
      </Card>

      {/* Sales Table */}
      <Card className="overflow-hidden border border-slate-200 bg-white">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {isBengali ? 'পাইকারি বিক্রয় চালান তালিকা' : 'Wholesale Sales Invoices'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {sales.length} {isBengali ? 'টি চালান নথিভুক্ত' : 'invoices recorded'}
            </p>
          </div>
        </div>

        {loading ? (
          <div className="py-16 text-center text-slate-500">
            <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-2 text-purple-600" />
            <p className="text-xs font-medium">{isBengali ? 'বিক্রয় চালান লোড হচ্ছে...' : 'Loading sales...'}</p>
          </div>
        ) : sales.length === 0 ? (
          <div className="py-16 text-center text-slate-500">
            <TrendingUp className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700">
              {isBengali ? 'কোনো পাইকারি বিক্রয় পাওয়া যায়নি' : 'No wholesale sales recorded yet'}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              {isBengali ? 'নতুন চালান তৈরি করতে উপরের বাটনে ক্লিক করুন।' : 'Click "New Wholesale Sale" to dispatch paddy.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                  <th className="py-3 px-4">{isBengali ? 'তারিখ' : 'Date'}</th>
                  <th className="py-3 px-4">{isBengali ? 'চালান #' : 'Invoice #'}</th>
                  <th className="py-3 px-4">{isBengali ? 'ক্রেতার নাম ও ব্যবসা' : 'Buyer & Business'}</th>
                  <th className="py-3 px-4">{isBengali ? 'গাড়ি ও গন্তব্য' : 'Vehicle & Destination'}</th>
                  <th className="py-3 px-4 text-right">{isBengali ? 'পরিমাণ' : 'Quantity'}</th>
                  <th className="py-3 px-4 text-right">{isBengali ? 'দর (Rate)' : 'Rate'}</th>
                  <th className="py-3 px-4 text-right">{isBengali ? 'মোট মূল্য' : 'Total Value'}</th>
                  <th className="py-3 px-4 text-right text-emerald-700">{isBengali ? 'পরিশোধিত' : 'Paid'}</th>
                  <th className="py-3 px-4 text-right text-rose-700">{isBengali ? 'বাকি' : 'Due'}</th>
                  <th className="py-3 px-4 text-center">{isBengali ? 'স্ট্যাটাস' : 'Status'}</th>
                  <th className="py-3 px-4 text-right">{isBengali ? 'অ্যাকশন' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sales.map((s) => (
                  <tr key={s._id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 whitespace-nowrap text-slate-600 font-medium">
                      {new Date(s.saleDate).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric'
                      })}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap font-mono font-bold text-slate-900">
                      {s.saleNumber}
                    </td>
                    <td className="py-3.5 px-4">
                      <Link
                        to={`/rice/buyers/${s.buyerId?._id || s.buyerId}`}
                        className="font-bold text-slate-900 hover:text-purple-700 flex items-center gap-1.5"
                      >
                        <span>{s.buyerName}</span>
                        <ExternalLink className="w-3 h-3 text-slate-400" />
                      </Link>
                      {s.businessName && <div className="text-[11px] text-slate-500">{s.businessName}</div>}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-800">{s.vehicleNumber || '—'}</div>
                      {s.destination && <div className="text-[11px] text-slate-500">{s.destination}</div>}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap font-bold text-slate-900">
                      {s.quantitySold} {s.inputUnit}
                      <div className="text-[10px] text-slate-500 font-normal">{s.quantitySoldKg} KG</div>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap text-slate-700">
                      ₹{Number(s.saleRatePerUnit || 0).toLocaleString('en-IN')}/{s.inputUnit}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap font-bold text-slate-900">
                      ₹{Number(s.grossSaleValue || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap font-semibold text-emerald-700">
                      ₹{Number(s.amountPaid || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap font-bold text-rose-600 font-mono">
                      {s.remainingDueAmount > 0 ? `₹${Number(s.remainingDueAmount).toLocaleString('en-IN')}` : '₹0'}
                    </td>
                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        s.paymentStatus === 'PAID'
                          ? 'bg-emerald-100 text-emerald-800'
                          : s.paymentStatus === 'PARTIALLY_PAID'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}>
                        {s.paymentStatus}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        {s.remainingDueAmount > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setSaleForPayDue(s);
                              setPayDueAmount(String(s.remainingDueAmount));
                              setPayDueModalOpen(true);
                            }}
                            className="px-2 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-50 rounded border border-rose-200"
                          >
                            {isBengali ? 'বাকি আদায়' : 'Collect'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setSelectedSaleForPrint(s)}
                          className="p-1.5 text-slate-600 hover:text-purple-700 hover:bg-slate-100 rounded-lg transition-colors"
                          title="Print Invoice"
                        >
                          <Printer className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Record Wholesale Sale Modal */}
      <Modal
        isOpen={isSaleModalOpen}
        onClose={() => setIsSaleModalOpen(false)}
        title={isBengali ? 'পাইকারি ধান বিক্রয় ও গাড়ি চালান (Wholesale Dispatch)' : 'Direct Wholesale Paddy Sale'}
      >
        <form onSubmit={handleRecordSale} className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
          {formError && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {/* Buyer Selector */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {isBengali ? 'পাইকারি ক্রেতা নির্বাচন *' : 'Select Buyer *'}
            </label>
            <select
              className="w-full h-10 px-3 border border-slate-300 rounded-lg text-xs bg-white text-slate-800 font-medium"
              value={selectedBuyerId}
              onChange={(e) => {
                setSelectedBuyerId(e.target.value);
                const b = buyersList.find((x) => x._id === e.target.value);
                if (b && b.destinationCity) setDestination(b.destinationCity);
              }}
              required
            >
              <option value="">{isBengali ? '-- ক্রেতা নির্বাচন করুন --' : '-- Choose Buyer --'}</option>
              {buyersList.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.name} {b.businessName ? `(${b.businessName})` : ''} — {b.destinationCity || 'Local'}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {isBengali ? 'বিক্রয়ের তারিখ *' : 'Sale Date *'}
              </label>
              <Input
                type="date"
                required
                value={saleDate}
                onChange={(e) => setSaleDate(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {isBengali ? 'ধানের ভ্যারাইটি *' : 'Paddy Variety *'}
              </label>
              <select
                className="w-full h-10 px-3 border border-slate-300 rounded-lg text-xs bg-white text-slate-800 font-medium"
                value={variety}
                onChange={(e) => setVariety(e.target.value)}
              >
                {inventories.map((i) => (
                  <option key={i._id} value={i.variety}>
                    {i.variety} (মজুত: {i.currentStockQuintals} Qtl)
                  </option>
                ))}
                {inventories.length === 0 && <option value="General Paddy">General Paddy</option>}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {isBengali ? 'মানের গ্রেড' : 'Grade'}
              </label>
              <select
                className="w-full h-10 px-3 border border-slate-300 rounded-lg text-xs bg-white text-slate-800 font-medium"
                value={qualityGrade}
                onChange={(e) => setQualityGrade(e.target.value)}
              >
                <option value="STANDARD">Standard</option>
                <option value="GRADE_A">Grade A (Fine)</option>
                <option value="SUPER">Super / Export</option>
                <option value="FAIR">Fair</option>
              </select>
            </div>
          </div>

          {/* Stock Availability Alert */}
          <div className={`p-3 rounded-xl border text-xs flex justify-between items-center ${
            isStockInsufficient
              ? 'bg-rose-50 border-rose-300 text-rose-800'
              : 'bg-emerald-50 border-emerald-300 text-emerald-900'
          }`}>
            <span>
              {isBengali ? 'গুদামে বর্তমান উপলব্ধ মজুত:' : 'Current Available Stock in Godown:'}
            </span>
            <span className="font-bold font-mono text-sm">
              {availableStockQtl} Qtl ({availableStockKg.toLocaleString('en-IN')} KG)
            </span>
          </div>

          {/* Quantity & Rate */}
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {isBengali ? 'পরিমাপ ইউনিট *' : 'Unit *'}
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
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {isBengali ? 'বিক্রয় পরিমাণ *' : 'Quantity Sold *'}
                </label>
                <Input
                  type="number"
                  min="0.01"
                  step="any"
                  required
                  placeholder="e.g. 100"
                  value={quantitySold}
                  onChange={(e) => setQuantitySold(e.target.value)}
                  className={`font-bold ${isStockInsufficient ? 'border-rose-500' : ''}`}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {isBengali ? `বিক্রয় দর (₹ প্রতি ${inputUnit}) *` : `Sale Rate (₹ per ${inputUnit}) *`}
                </label>
                <Input
                  type="number"
                  min="0.01"
                  step="any"
                  required
                  placeholder="e.g. 2650"
                  value={saleRatePerUnit}
                  onChange={(e) => setSaleRatePerUnit(e.target.value)}
                  className="font-bold"
                />
              </div>
            </div>

            <div className="flex justify-between items-center pt-2 border-t border-slate-200">
              <span className="text-xs font-bold text-slate-600">
                {isBengali ? 'মোট বিক্রয় বিল মূল্য (Gross Value):' : 'Total Gross Invoice Value:'}
              </span>
              <span className="font-black text-purple-900 font-mono text-base">
                ₹{numGrossValue.toLocaleString('en-IN')}
              </span>
            </div>
          </div>

          {/* Long-Haul Logistics & Transport (Section 5.G) */}
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
            <div className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
              <Truck className="w-4 h-4 text-blue-600" />
              {isBengali ? 'পরিবহন ও চালান তথ্য (Logistics & Transport)' : 'Logistics & Dispatch Details'}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  {isBengali ? 'পরিবহন যান' : 'Transport Mode'}
                </label>
                <select
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg text-xs bg-white text-slate-800"
                  value={transportMode}
                  onChange={(e) => setTransportMode(e.target.value)}
                >
                  <option value="TRUCK">Truck (লরি / ট্রাক)</option>
                  <option value="TRACTOR">Tractor (ট্রাক্টর)</option>
                  <option value="PICKUP_VAN">Pickup Van (পিকআপ ভ্যান)</option>
                  <option value="LOCAL_CART">Local Cart</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  {isBengali ? 'গাড়ি নম্বর' : 'Vehicle Number'}
                </label>
                <Input
                  type="text"
                  placeholder="e.g. WB-29-A-1234"
                  value={vehicleNumber}
                  onChange={(e) => setVehicleNumber(e.target.value)}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  {isBengali ? 'গন্তব্য স্থান' : 'Destination'}
                </label>
                <Input
                  type="text"
                  placeholder="e.g. Burdwan Mill Yard"
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  {isBengali ? 'চালকের নাম' : 'Driver Name'}
                </label>
                <Input
                  type="text"
                  placeholder="Driver Name"
                  value={driverName}
                  onChange={(e) => setDriverName(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  {isBengali ? 'চালকের ফোন' : 'Driver Phone'}
                </label>
                <Input
                  type="tel"
                  placeholder="Driver Phone"
                  value={driverPhone}
                  onChange={(e) => setDriverPhone(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  {isBengali ? 'বস্তার সংখ্যা' : 'Bag Count'}
                </label>
                <Input
                  type="number"
                  placeholder="e.g. 150"
                  value={bagCount}
                  onChange={(e) => setBagCount(e.target.value)}
                />
              </div>
            </div>
          </div>

          {/* Payment Details */}
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
            <div className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
              <Wallet className="w-4 h-4 text-emerald-600" />
              {isBengali ? 'পেমেন্ট ও বাকি হিসাব' : 'Payment Collection & Credit Terms'}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  {isBengali ? 'তাত্ক্ষণিক আদায়কৃত টাকা (₹)' : 'Amount Paid Upfront (₹)'}
                </label>
                <Input
                  type="number"
                  min="0"
                  step="any"
                  placeholder="0"
                  value={amountPaid}
                  onChange={(e) => setAmountPaid(e.target.value)}
                  className="font-bold text-slate-900"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  {isBengali ? 'পেমেন্ট মাধ্যম' : 'Payment Method'}
                </label>
                <select
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg text-xs bg-white text-slate-800"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                >
                  <option value="CASH">{isBengali ? 'নগদ ক্যাশ (Cash)' : 'Cash'}</option>
                  <option value="ONLINE">{isBengali ? 'অনলাইন / UPI' : 'Online / UPI'}</option>
                  <option value="BANK_TRANSFER">{isBengali ? 'ব্যাংক ট্রান্সফার' : 'Bank Transfer'}</option>
                  <option value="DUE">{isBengali ? 'সম্পূর্ণ বাকি (Full Credit)' : 'Full Credit'}</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  {isBengali ? 'UTR / রেফারেন্স নং' : 'Ref / UTR No.'}
                </label>
                <Input
                  type="text"
                  placeholder="Ref No."
                  value={transactionRef}
                  onChange={(e) => setTransactionRef(e.target.value)}
                />
              </div>
            </div>

            <div className="flex justify-between items-center pt-2 border-t border-slate-200">
              <span className="text-xs font-bold text-rose-800">
                {isBengali ? 'ক্রেতার কাছে বাকি পাওনা (Due Balance):' : 'Remaining Due to Collect:'}
              </span>
              <span className="font-black text-rose-700 font-mono text-base">
                ₹{remainingDue.toLocaleString('en-IN')}
              </span>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsSaleModalOpen(false)}
              disabled={formLoading}
            >
              {isBengali ? 'বাতিল' : 'Cancel'}
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={formLoading || isStockInsufficient}
              className="bg-purple-600 hover:bg-purple-700 text-white font-bold"
            >
              {formLoading ? (isBengali ? 'সংরক্ষণ হচ্ছে...' : 'Saving...') : (isBengali ? 'বিক্রয় নিশ্চিত করুন' : 'Confirm Wholesale Sale')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Pay Due Modal */}
      {saleForPayDue && (
        <Modal
          isOpen={payDueModalOpen}
          onClose={() => setPayDueModalOpen(false)}
          title={isBengali ? `চালান ${saleForPayDue.saleNumber}-এর বকেয়া আদায়` : `Collect Due for ${saleForPayDue.saleNumber}`}
        >
          <form onSubmit={handlePayDueSubmit} className="space-y-4">
            {payDueError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{payDueError}</span>
              </div>
            )}

            <div className="p-3 bg-rose-50 rounded-xl border border-rose-200 text-xs text-rose-900 flex justify-between items-center">
              <span>{isBengali ? 'চালানের বর্তমান বকেয়া পাওনা:' : 'Current Outstanding Due:'}</span>
              <span className="font-black text-rose-800 font-mono text-base">
                ₹{Number(saleForPayDue.remainingDueAmount).toLocaleString('en-IN')}
              </span>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {isBengali ? 'আদায়কৃত টাকার পরিমাণ (₹) *' : 'Payment Amount (₹) *'}
              </label>
              <Input
                type="number"
                min="1"
                max={saleForPayDue.remainingDueAmount}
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
                className="bg-purple-600 hover:bg-purple-700 text-white font-bold"
              >
                {payDueLoading ? (isBengali ? 'প্রসেসিং...' : 'Processing...') : (isBengali ? 'আদায় নিশ্চিত করুন' : 'Confirm Collection')}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Printable Invoice Modal */}
      {selectedSaleForPrint && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 print:p-0 print:bg-white print:static">
          <div className="relative w-full max-w-3xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden print:shadow-none print:border-none print:max-w-none print:w-full">
            <div className="flex flex-wrap items-center justify-between px-6 py-4 bg-slate-50 border-b border-slate-200 print:hidden gap-3">
              <div className="flex items-center gap-2">
                <Printer className="w-5 h-5 text-purple-600" />
                <h2 className="font-bold text-slate-800 text-sm sm:text-base">
                  {isBengali ? 'পাইকারি বিক্রয় চালান ও ইনভয়েস' : 'Wholesale Paddy Sales Invoice'}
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
                  {isBengali ? 'প্রিন্ট করুন' : 'Print Invoice'}
                </Button>
                <button
                  type="button"
                  onClick={() => setSelectedSaleForPrint(null)}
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
                      পাইকারি ধান বিক্রয় চালান ও ট্যাক্স ইনভয়েস
                    </span>
                    <h1 className="text-2xl font-black text-slate-900 mt-1">মা বিশালাক্ষী এন্টারপ্রাইজ</h1>
                    <h2 className="text-xs font-bold text-slate-700">MA BISHALAXMI ENTERPRISE</h2>
                    <p className="text-[11px] font-medium text-slate-700">বিল্ডিং মেটেরিয়ালস, ধান ও জেনারেল সাপ্লায়ার্স</p>
                    <p className="text-[11px] text-slate-600">স্থান ঃ- রাক্ষসখালী হাইস্কুল বাজার, পাথরপ্রতিমা, দঃ ২৪ পরগণা - ৭৪৩৩৭১</p>
                  </div>
                  <div className="text-right text-xs text-slate-700">
                    <div className="font-bold text-slate-900">ইনভয়েস নং: {selectedSaleForPrint.saleNumber}</div>
                    <div>তারিখ: {new Date(selectedSaleForPrint.saleDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</div>
                    {(selectedSaleForPrint.recordedBy?.name || (user?._id && selectedSaleForPrint.recordedBy === user._id)) && (
                      <div className="text-[11px] font-semibold text-slate-800 mt-0.5">
                        বিল করেছেন (Billed By): {selectedSaleForPrint.recordedBy?.name || user?.name}
                      </div>
                    )}
                    <div className="text-[11px] text-slate-500 mt-1">ফোন: 8348451793 / 9735647486</div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 p-3 bg-slate-50 rounded-lg border border-slate-200 mb-4 text-xs">
                <div>
                  <div className="text-slate-500 font-bold uppercase text-[10px]">ক্রেতার বিবরণ (Buyer Info)</div>
                  <div className="font-bold text-sm text-slate-900 mt-0.5">{selectedSaleForPrint.buyerName}</div>
                  {selectedSaleForPrint.businessName && (
                    <div className="text-slate-700 font-semibold">{selectedSaleForPrint.businessName}</div>
                  )}
                  <div className="text-slate-600">ফোন: <span className="font-semibold text-slate-800">{selectedSaleForPrint.mobileNumber}</span></div>
                </div>
                <div>
                  <div className="text-slate-500 font-bold uppercase text-[10px]">পরিবহন ও ডেলিভারি (Logistics)</div>
                  <div className="text-slate-700 font-semibold">গাড়ি নং: {selectedSaleForPrint.vehicleNumber || '—'}</div>
                  <div className="text-slate-600">গন্তব্য: <span className="font-semibold text-slate-800">{selectedSaleForPrint.destination || '—'}</span></div>
                  {selectedSaleForPrint.driverName && (
                    <div className="text-slate-600">চালক: {selectedSaleForPrint.driverName} ({selectedSaleForPrint.driverPhone})</div>
                  )}
                </div>
              </div>

              <table className="w-full text-left border-collapse border border-slate-300 text-xs mb-4">
                <thead>
                  <tr className="bg-slate-100 text-slate-800 font-bold border-b border-slate-300">
                    <th className="py-2 px-3 border-r border-slate-300">আইটেম বিবরণ</th>
                    <th className="py-2 px-3 border-r border-slate-300 text-right">পরিমাণ</th>
                    <th className="py-2 px-3 border-r border-slate-300 text-right">দর (Rate)</th>
                    <th className="py-2 px-3 text-right">মোট মূল্য (₹)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b border-slate-200">
                    <td className="py-2 px-3 border-r border-slate-200 font-semibold">
                      ধান পাইকারি সরবরাহ ({selectedSaleForPrint.variety} - {selectedSaleForPrint.qualityGrade})
                      {selectedSaleForPrint.bagCount > 0 && <span className="block text-[11px] text-slate-500 font-normal">বস্তা সংখ্যা: {selectedSaleForPrint.bagCount} টি</span>}
                    </td>
                    <td className="py-2 px-3 border-r border-slate-200 text-right font-bold text-slate-900">
                      {selectedSaleForPrint.quantitySold} {selectedSaleForPrint.inputUnit} ({selectedSaleForPrint.quantitySoldKg} KG)
                    </td>
                    <td className="py-2 px-3 border-r border-slate-200 text-right font-mono">
                      ₹{Number(selectedSaleForPrint.saleRatePerUnit || 0).toLocaleString('en-IN')}/{selectedSaleForPrint.inputUnit}
                    </td>
                    <td className="py-2 px-3 text-right font-black font-mono text-slate-900">
                      ₹{Number(selectedSaleForPrint.grossSaleValue || 0).toLocaleString('en-IN')}
                    </td>
                  </tr>
                </tbody>
              </table>

              <div className="flex justify-end mb-6">
                <div className="w-72 bg-slate-50 p-3 rounded border border-slate-300 space-y-1.5 text-xs">
                  <div className="flex justify-between text-slate-800 font-bold">
                    <span>মোট বিক্রয় মূল্য:</span>
                    <span>₹{Number(selectedSaleForPrint.grossSaleValue || 0).toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between text-emerald-700 font-semibold">
                    <span>আদায়কৃত টাকা ({selectedSaleForPrint.paymentMethod}):</span>
                    <span>₹{Number(selectedSaleForPrint.amountPaid || 0).toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between font-black text-rose-700 pt-1 border-t border-slate-300 text-sm">
                    <span>বাকি বকেয়া (Due):</span>
                    <span>₹{Number(selectedSaleForPrint.remainingDueAmount || 0).toLocaleString('en-IN')}</span>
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

export default PaddySalesPage;
