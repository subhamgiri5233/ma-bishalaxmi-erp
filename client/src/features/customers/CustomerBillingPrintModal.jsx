import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Printer,
  X,
  Phone,
  MapPin,
  Calendar,
  CheckCircle,
  FileText,
  TrendingUp,
  Receipt,
  Building2,
  RefreshCw
} from 'lucide-react';
import { customerService } from '../../services/customerService';
import Button from '../../components/common/Button';

const CustomerBillingPrintModal = ({ isOpen, onClose, customerId, initialCustomer }) => {
  const { t, i18n } = useTranslation();
  const isBengali = i18n.language === 'bn';

  const [loading, setLoading] = useState(false);
  const [data, setData] = useState(null);
  const [printFormat, setPrintFormat] = useState('THERMAL'); // 'THERMAL' (80mm POS) or 'A4' (Full Statement)

  useEffect(() => {
    if (isOpen && customerId) {
      fetchCustomerDetails(customerId);
    }
  }, [isOpen, customerId]);

  const fetchCustomerDetails = async (id) => {
    try {
      setLoading(true);
      const res = await customerService.getCustomerProfile360(id);
      if (res.success && res.data) {
        setData(res.data);
      }
    } catch (err) {
      console.error('Failed to fetch customer statement data:', err);
    } finally {
      setLoading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  if (!isOpen) return null;

  const customer = data?.customer || initialCustomer;
  const sales = data?.sales || [];
  const payments = data?.payments || [];
  const ledger = data?.ledgerChronological || [];

  // Robust balance calculations matching Customer model schema (totalPurchasesAmount, totalAmountPaid, outstandingBalance)
  const salesTotal = sales.reduce((sum, s) => sum + Number(s.grandTotalAmount ?? s.totalAmount ?? 0), 0);
  const paidTotal = payments.reduce((sum, p) => sum + Number(p.amount ?? p.amountPaid ?? p.credit ?? 0), 0);

  const totalPurchases = Number(
    customer?.totalPurchasesAmount ||
    data?.kpis?.totalPurchasesAmount ||
    initialCustomer?.totalPurchasesAmount ||
    customer?.lifetimeSales ||
    salesTotal ||
    0
  );

  const totalPaid = Number(
    customer?.totalAmountPaid ||
    data?.kpis?.totalAmountPaid ||
    initialCustomer?.totalAmountPaid ||
    customer?.totalPaid ||
    paidTotal ||
    0
  );

  const outstandingDue = Number(
    customer?.outstandingBalance ??
    data?.kpis?.outstandingBalance ??
    initialCustomer?.outstandingBalance ??
    (totalPurchases - totalPaid)
  );

  // Helper to extract line items from any sale format
  const getSaleItems = (s) => {
    if (Array.isArray(s.items) && s.items.length > 0) {
      return s.items.map((it) => ({
        name: it.categoryName || it.category?.name || 'Item',
        quantity: Number(it.quantity || 0),
        unit: it.unit || 'Unit',
        rate: Number(it.sellingRate ?? (it.quantity ? (it.totalAmount / it.quantity) : 0)),
        total: Number(it.totalAmount || 0)
      }));
    }
    if (s.categoryName || s.totalAmount) {
      const q = Number(s.quantity || 1);
      const tot = Number(s.grandTotalAmount || s.totalAmount || 0);
      const r = Number(s.sellingRate ?? (q ? tot / q : tot));
      return [{
        name: s.categoryName || 'Item',
        quantity: q,
        unit: s.unit || 'Unit',
        rate: r,
        total: tot
      }];
    }
    return [];
  };

  // Consolidated breakdown of all commodities bought by this customer
  const itemConsolidationMap = {};
  sales.forEach((s) => {
    const items = getSaleItems(s);
    items.forEach((it) => {
      const key = `${it.name}_${it.unit}`;
      if (!itemConsolidationMap[key]) {
        itemConsolidationMap[key] = {
          name: it.name,
          unit: it.unit,
          quantity: 0,
          totalAmount: 0
        };
      }
      itemConsolidationMap[key].quantity += it.quantity;
      itemConsolidationMap[key].totalAmount += it.total;
    });
  });
  const consolidatedItems = Object.values(itemConsolidationMap);

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 print:p-0 print:bg-white print:static">
      <style>{`
        @media print {
          html, body {
            width: ${printFormat === 'THERMAL' ? '80mm' : 'auto'} !important;
            margin: 0 !important;
            padding: 0 !important;
            background: white !important;
          }
          body * {
            visibility: hidden !important;
          }
          #customer-billing-printable-root,
          #customer-billing-printable-root * {
            visibility: visible !important;
          }
          #customer-billing-printable-root {
            position: fixed !important;
            left: 0 !important;
            top: 0 !important;
            width: ${printFormat === 'THERMAL' ? '76mm' : '100vw'} !important;
            max-width: ${printFormat === 'THERMAL' ? '76mm' : '100vw'} !important;
            height: auto !important;
            margin: 0 !important;
            padding: ${printFormat === 'THERMAL' ? '0' : '6mm 8mm'} !important;
            background: white !important;
            z-index: 9999999 !important;
          }
          .thermal-customer-receipt {
            width: 76mm !important;
            max-width: 76mm !important;
            padding: 2mm !important;
            margin: 0 !important;
            border: none !important;
            box-shadow: none !important;
          }
          .print-hidden,
          .print\\:hidden {
            display: none !important;
            visibility: hidden !important;
          }
          @page {
            size: ${printFormat === 'THERMAL' ? '80mm auto' : 'A4 portrait'};
            margin: ${printFormat === 'THERMAL' ? '2mm' : '6mm 8mm'};
          }
        }
      `}</style>
      <div className="relative w-full max-w-4xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden print:shadow-none print:border-none print:max-w-none print:w-full">
        {/* Modal Action Bar (Hidden when printed) */}
        <div className="flex flex-wrap items-center justify-between px-6 py-4 bg-slate-50 border-b border-slate-200 print:hidden gap-3">
          <div className="flex items-center gap-2">
            <Printer className="w-5 h-5 text-brand-600" />
            <h2 className="font-bold text-slate-800 text-sm sm:text-base">
              {isBengali ? 'গ্রাহক বিলিং ও বাকি খাতা প্রিন্ট' : 'Customer Billing & Due Ledger Print'}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {/* Format Switcher */}
            <div className="flex bg-slate-200/80 p-0.5 rounded-lg text-xs font-medium">
              <button
                type="button"
                onClick={() => setPrintFormat('THERMAL')}
                className={`px-3 py-1.5 rounded-md transition-all flex items-center gap-1 ${
                  printFormat === 'THERMAL'
                    ? 'bg-white text-slate-900 shadow-2xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                title="80mm POS Thermal Receipt Format"
              >
                <Building2 className="w-3.5 h-3.5 text-brand-600" />
                <span>{isBengali ? 'বিলিং মেশিন (POS)' : 'Billing Machine (POS)'}</span>
              </button>
              <button
                type="button"
                onClick={() => setPrintFormat('A4')}
                className={`px-3 py-1.5 rounded-md transition-all flex items-center gap-1 ${
                  printFormat === 'A4'
                    ? 'bg-white text-slate-900 shadow-2xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                title="Full A4 Commercial Statement"
              >
                <FileText className="w-3.5 h-3.5 text-blue-600" />
                <span>{isBengali ? 'A4 স্টেটমেন্ট' : 'A4 Statement'}</span>
              </button>
            </div>

            <Button
              variant="primary"
              icon={Printer}
              onClick={handlePrint}
              disabled={loading || !customer}
              size="sm"
            >
              {isBengali ? 'প্রিন্ট করুন (Print)' : 'Print Now'}
            </Button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Printable Body */}
        <div
          id="customer-billing-printable-root"
          className="p-4 sm:p-6 max-h-[85vh] overflow-y-auto print:max-h-none print:overflow-visible print:p-0 text-slate-800 text-xs"
        >
          {loading && !customer ? (
            <div className="py-20 text-center text-slate-500">
              <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-3 text-brand-600" />
              <p>{isBengali ? 'বিলিং স্টেটমেন্ট প্রস্তুত করা হচ্ছে...' : 'Generating billing statement...'}</p>
            </div>
          ) : printFormat === 'THERMAL' ? (
            /* ========================================================================= */
            /* 1. PROFESSIONAL POS BILLING MACHINE RECEIPT (80mm)                        */
            /* ========================================================================= */
            <div className="flex justify-center print:block">
              <div
                className="thermal-customer-receipt w-full max-w-[340px] bg-white border border-slate-300 shadow-md p-4 text-slate-900 font-mono text-[12px] leading-tight print:shadow-none print:border-none print:p-2 print:max-w-none print:w-[78mm] print:m-0"
                style={{ fontFamily: "'Courier New', Courier, monospace" }}
              >
                {/* Receipt Header (Matching Authentic Cash Memo) */}
                <div className="pb-2">
                  {/* Top Strip: Memo Badge & Phone Numbers */}
                  <div className="flex justify-between items-start text-[10px] leading-tight pb-1 border-b border-dashed border-slate-400 mb-1.5">
                    <span className="px-1.5 py-0.5 rounded bg-slate-900 text-white font-bold text-[9px] uppercase tracking-wider">
                      গ্রাহক বাকি মেমো
                    </span>
                    <div className="text-right text-[10px] font-bold text-slate-800">
                      <div>M - 8348451793</div>
                      <div>9735647486 (পঙ্কজ)</div>
                      <div>8927797623</div>
                    </div>
                  </div>

                  {/* Main Shop Name */}
                  <div className="text-center">
                    <div className="font-black text-base tracking-tight text-slate-900 leading-tight">
                      মা বিশালাক্ষী এন্টারপ্রাইজ
                    </div>
                    <div className="text-[10px] font-extrabold text-slate-800 uppercase tracking-wide">
                      MA BISHALAXMI ENTERPRISE
                    </div>

                    {/* Business Type */}
                    <div className="text-[10px] font-bold text-slate-800 mt-0.5">
                      বিল্ডিং মেটেরিয়ালস, ধান ও জেনারেল সাপ্লায়ার্স
                    </div>

                    {/* Proprietor Line */}
                    <div className="text-[10px] font-bold text-slate-900 mt-1 border-y border-dotted border-slate-400 py-0.5">
                      প্রোঃ- বিপ্লব মাইতি, / পরিঃ- পঙ্কজ মাইতি
                    </div>

                    {/* Address Line */}
                    <div className="text-[9px] text-slate-700 mt-1">
                      স্থান ঃ- রাক্ষসখালী হাইস্কুল বাজার, দঃ ২৪ পরগণা - ৭৪৩৩৭১
                    </div>
                  </div>

                  <div className="border-b-2 border-dashed border-slate-800 my-1.5"></div>
                  <div className="text-center text-[11px] font-bold uppercase tracking-wider">
                    *** CUSTOMER KHATA DUE MEMO ***
                  </div>
                  <div className="text-center text-[10px] font-bold text-slate-800">
                    *** গ্রাহক বাকি খাতা বিবরণী ***
                  </div>
                  <div className="border-b border-dashed border-slate-600 my-1.5"></div>
                </div>

                {/* Customer Info */}
                <div className="space-y-1 text-[11px]">
                  <div className="flex justify-between">
                    <span>DATE:</span>
                    <span>{new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>CUSTOMER ID:</span>
                    <span className="font-bold">{customer?.customerId}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>NAME:</span>
                    <span className="font-bold truncate max-w-[170px]">{customer?.name}</span>
                  </div>
                  {customer?.mobileNumber && (
                    <div className="flex justify-between">
                      <span>MOBILE:</span>
                      <span>{customer.mobileNumber}</span>
                    </div>
                  )}
                  {customer?.address && (
                    <div className="flex justify-between text-[10px] text-slate-600">
                      <span>ADDRESS:</span>
                      <span className="truncate max-w-[160px]">{customer.address}</span>
                    </div>
                  )}
                </div>

                <div className="border-b-2 border-dashed border-slate-800 my-2"></div>

                {/* Account Balance Box */}
                <div className="space-y-1 text-[11px]">
                  <div className="flex justify-between">
                    <span>TOTAL PURCHASES (মোট ক্রয়):</span>
                    <span className="font-bold">₹{totalPurchases.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                  </div>
                  <div className="flex justify-between text-emerald-800">
                    <span>TOTAL PAID (মোট জমা):</span>
                    <span className="font-bold">₹{totalPaid.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                  </div>

                  {/* PROMINENT CURRENT DUE (বাকি) */}
                  <div className="border-2 border-dashed border-slate-900 p-2 rounded my-2 bg-slate-50 print:bg-transparent text-center">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-700">
                      CURRENT OUTSTANDING DUE (বর্তমান বাকি)
                    </div>
                    <div className="text-xl font-black text-rose-700 mt-0.5 font-mono">
                      ₹{outstandingDue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </div>
                  </div>
                </div>

                <div className="border-b-2 border-dashed border-slate-800 my-2"></div>

                {/* PURCHASED ITEMS ITEMIZED LIST (ক্রয়কৃত মালামালের বিবরণ) */}
                <div className="my-2">
                  <div className="text-[10px] font-bold uppercase border-b border-dashed border-slate-800 pb-0.5 mb-1.5 flex justify-between tracking-wider">
                    <span>PURCHASED ITEMS (ক্রয়কৃত পণ্য)</span>
                    <span>AMOUNT</span>
                  </div>

                  {sales.length === 0 ? (
                    <div className="text-center py-2 text-slate-500 text-[10px]">
                      কোনো ক্রয়ের মালামাল নেই (No purchases recorded)
                    </div>
                  ) : (
                    <div className="space-y-2 text-[11px]">
                      {sales.map((s, idx) => {
                        const items = getSaleItems(s);
                        const billTotal = Number(s.grandTotalAmount ?? s.totalAmount ?? 0);
                        const billDue = Number(s.dueAmount ?? (billTotal - (s.amountPaid || 0)));

                        return (
                          <div key={s._id || idx} className="border-b border-dotted border-slate-300 pb-1.5">
                            {/* Bill / Invoice header */}
                            <div className="flex justify-between text-[10px] font-bold text-slate-900 bg-slate-100 print:bg-transparent px-1 py-0.5 rounded">
                              <span className="font-mono">BILL: {s.invoiceNumber}</span>
                              <span className="text-slate-600 font-normal">
                                {new Date(s.salesDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                              </span>
                            </div>

                            {/* Itemized lines */}
                            <div className="mt-1 space-y-1">
                              {items.map((it, itIdx) => (
                                <div key={itIdx} className="pl-1">
                                  <div className="font-bold text-slate-900 text-[11px]">
                                    • {it.name}
                                  </div>
                                  <div className="flex justify-between text-[10px] text-slate-700 pl-2">
                                    <span>
                                      {it.quantity.toLocaleString('en-IN')} {it.unit} @ ₹{Number(it.rate || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </span>
                                    <span className="font-bold font-mono text-slate-900">
                                      ₹{it.total.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                    </span>
                                  </div>
                                </div>
                              ))}
                            </div>

                            {/* Subtotal & Due footer for this invoice */}
                            <div className="flex justify-between text-[9px] mt-1 pt-0.5 border-t border-dashed border-slate-200 text-slate-600 pl-1">
                              <span>Bill: ₹{billTotal.toLocaleString('en-IN')} | Paid: ₹{Number(s.amountPaid || 0).toLocaleString('en-IN')}</span>
                              <span className="font-bold text-rose-700 font-mono">
                                Due: ₹{Number(billDue || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* CONSOLIDATED COMMODITY TOTALS */}
                {consolidatedItems.length > 0 && (
                  <div className="my-2 pt-1 border-t border-dashed border-slate-400">
                    <div className="text-[10px] font-bold uppercase border-b border-dashed border-slate-600 pb-0.5 mb-1 flex justify-between">
                      <span>TOTAL COMMODITIES (মালামালের মোট পরিমাণ)</span>
                      <span>QTY</span>
                    </div>
                    <div className="space-y-0.5 text-[10px]">
                      {consolidatedItems.map((cIt, cIdx) => (
                        <div key={cIdx} className="flex justify-between">
                          <span className="font-medium text-slate-800">{cIt.name}:</span>
                          <span className="font-bold font-mono text-slate-900">
                            {cIt.quantity.toLocaleString('en-IN')} {cIt.unit}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Recent Payments */}
                {payments.length > 0 && (
                  <div className="my-2 pt-1 border-t border-dashed border-slate-400">
                    <div className="text-[10px] font-bold uppercase border-b border-dashed border-slate-600 pb-0.5 mb-1 flex justify-between">
                      <span>RECENT PAYMENTS (সাম্প্রতিক জমা)</span>
                      <span>PAID</span>
                    </div>
                    <div className="space-y-1 text-[10px]">
                      {payments.slice(0, 5).map((p, idx) => {
                        const paymentAmt = Number(p.amount ?? p.amountPaid ?? p.credit ?? 0);
                        return (
                          <div key={idx} className="flex justify-between border-b border-dotted border-slate-200 pb-0.5">
                            <div>
                              <div className="font-bold">{p.receiptNumber}</div>
                              <div className="text-[9px] text-slate-600">
                                {new Date(p.paymentDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })} • {p.paymentMode}
                              </div>
                            </div>
                            <div className="text-right font-bold text-emerald-700 font-mono">
                              ₹{paymentAmt.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Customer Signature Space */}
                <div className="mt-4 pt-3 border-t border-dashed border-slate-600 text-center">
                  <div className="flex flex-col items-center pt-5">
                    <div className="w-40 border-b border-dashed border-slate-800"></div>
                    <span className="text-[9px] uppercase tracking-wider text-slate-700 mt-1">
                      Customer Signature / গ্রাহকের স্বাক্ষর
                    </span>
                  </div>
                </div>

                {/* Barcode & Footer */}
                <div className="my-3 text-center">
                  <div className="tracking-[4px] font-bold text-xs py-1 inline-block border-y border-slate-800">
                    ||||| | |||| || |||||| | |||||
                  </div>
                  <div className="text-[8px] font-mono tracking-widest text-slate-500 mt-0.5">
                    *{customer?.customerId}*
                  </div>
                </div>

                <div className="text-center text-[9px] text-slate-600 space-y-0.5 pt-1 border-t border-dashed border-slate-400">
                  <div className="font-bold text-[10px] text-slate-800 uppercase">
                    *** THANK YOU! VISIT AGAIN ***
                  </div>
                  <div className="font-bold text-[10px] text-slate-800">
                    *** ধন্যবাদ! আবার আসবেন ***
                  </div>
                  <div>Please settle remaining due balance within agreed date</div>
                  <div className="text-[8px] text-slate-400 font-mono mt-1">
                    Generated by Ma Bishalaxmi Enterprise Management ERP
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* ========================================================================= */
            /* 2. FULL A4 STATEMENT FORMAT                                               */
            /* ========================================================================= */
            <div className="space-y-6 printable-statement">
              {/* Business Official Header */}
              <div className="border-b-2 border-slate-900 pb-4">
                {/* Top Strip: Memo Badge & Phone Numbers */}
                <div className="flex justify-between items-center text-xs pb-2 border-b border-slate-200 mb-3">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-slate-900 text-white font-bold text-[11px] uppercase tracking-wider">
                      গ্রাহক বাকি খতিয়ান / KHATA STATEMENT
                    </span>
                    <span className="font-mono text-slate-600 font-bold">
                      #{customer?.customerId}
                    </span>
                  </div>
                  <div className="text-right font-bold text-slate-800 text-[11px] leading-tight">
                    <span>M - 8348451793 / 9735647486 (পঙ্কজ) / 8927797623</span>
                  </div>
                </div>

                {/* Main Heading & Business Details */}
                <div className="flex justify-between items-start">
                  <div>
                    <h1 className="text-2xl font-black tracking-tight text-slate-900 leading-tight">
                      মা বিশালাক্ষী এন্টারপ্রাইজ
                    </h1>
                    <div className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                      MA BISHALAXMI ENTERPRISE
                    </div>
                    <p className="text-xs font-semibold text-slate-700 mt-1">
                      বিল্ডিং মেটেরিয়ালস, ধান ও জেনারেল সাপ্লায়ার্স (Building Materials, Paddy &amp; General Suppliers)
                    </p>
                    <p className="text-[11px] font-bold text-slate-800 mt-0.5">
                      প্রোঃ- বিপ্লব মাইতি, / পরিঃ- পঙ্কজ মাইতি
                    </p>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      স্থান ঃ- রাক্ষসখালী হাইস্কুল বাজার, দঃ ২৪ পরগণা - ৭৪৩৩৭১
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="inline-block px-3 py-1 bg-slate-100 border border-slate-300 rounded font-bold text-slate-800 text-xs uppercase tracking-wider">
                      {isBengali ? 'গ্রাহক বিলিং ও বাকি খতিয়ান' : 'Customer Billing & Due Ledger'}
                    </span>
                    <p className="text-[11px] text-slate-500 mt-1 font-mono">
                      {isBengali ? 'তারিখ:' : 'Date:'} {new Date().toLocaleDateString('en-IN', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </p>
                  </div>
                </div>
              </div>

              {/* Customer Particulars & Khata Balance Summary */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50/80 p-4 rounded-xl border border-slate-200">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                    {isBengali ? 'গ্রাহকের বিবরণ' : 'Customer Particulars'}
                  </span>
                  <div className="text-base font-bold text-slate-900">{customer?.name}</div>
                  <div className="text-xs text-slate-600 mt-0.5">
                    <span className="font-semibold">{isBengali ? 'গ্রাহক আইডি:' : 'Customer ID:'}</span>{' '}
                    <span className="font-mono font-bold text-slate-800">{customer?.customerId}</span>
                  </div>
                  {customer?.mobileNumber && (
                    <div className="text-xs text-slate-600 mt-0.5">
                      <span className="font-semibold">{isBengali ? 'মোবাইল:' : 'Mobile:'}</span> {customer.mobileNumber}
                    </div>
                  )}
                  {customer?.address && (
                    <div className="text-xs text-slate-600 mt-0.5">
                      <span className="font-semibold">{isBengali ? 'ঠিকানা:' : 'Address:'}</span> {customer.address}
                    </div>
                  )}
                </div>

                <div className="flex flex-col justify-center sm:items-end border-t sm:border-t-0 sm:border-l border-slate-200 pt-3 sm:pt-0 sm:pl-4">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                    {isBengali ? 'আর্থিক খাতা সারসংক্ষেপ' : 'Financial Khata Balance'}
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-1 gap-1 text-right text-xs">
                    <div>
                      <span className="text-slate-500">{isBengali ? 'মোট ক্রয় / বিল:' : 'Total Billed:'}</span>{' '}
                      <span className="font-bold text-slate-900 font-mono">₹{totalPurchases.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                    </div>
                    <div>
                      <span className="text-slate-500">{isBengali ? 'মোট পরিশোধ / জমা:' : 'Total Paid:'}</span>{' '}
                      <span className="font-bold text-emerald-700 font-mono">₹{totalPaid.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                    </div>
                  </div>
                  <div className="mt-2.5 px-3 py-1.5 rounded-lg bg-rose-50 border border-rose-300 text-rose-800 text-right">
                    <span className="text-[11px] font-bold uppercase tracking-wide block text-rose-700">
                      {isBengali ? 'বর্তমান বাকি (Due Balance):' : 'Current Due Balance:'}
                    </span>
                    <span className="text-xl font-black text-rose-700 font-mono">
                      ₹{outstandingDue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>
              </div>

              {/* SECTION 1: DETAILED SALES & BILLING INVOICES */}
              <div className="space-y-2">
                <div className="flex items-center justify-between border-b border-slate-200 pb-1">
                  <h3 className="font-bold text-slate-900 text-xs uppercase tracking-wider flex items-center gap-1.5">
                    <TrendingUp className="w-3.5 h-3.5 text-brand-600" />
                    <span>{isBengali ? '১. বিক্রয় বিলিং তালিকা (Sales Invoices)' : '1. Sales & Billing Invoices'}</span>
                  </h3>
                  <span className="text-[11px] text-slate-500">
                    {sales.length} {isBengali ? 'টি ইনভয়েস' : 'Invoices'}
                  </span>
                </div>

                <div className="overflow-x-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200 uppercase text-[10px]">
                      <tr>
                        <th className="py-2 px-2.5">#</th>
                        <th className="py-2 px-2.5">{isBengali ? 'ইনভয়েস নং' : 'Invoice #'}</th>
                        <th className="py-2 px-2.5">{isBengali ? 'তারিখ' : 'Date'}</th>
                        <th className="py-2 px-2.5">{isBengali ? 'আইটেম / ক্যাটাগরি' : 'Items / Category'}</th>
                        <th className="py-2 px-2.5 text-right">{isBengali ? 'পরিমাণ' : 'Qty'}</th>
                        <th className="py-2 px-2.5 text-right">{isBengali ? 'দর' : 'Rate'}</th>
                        <th className="py-2 px-2.5 text-right">{isBengali ? 'মোট বিল' : 'Total Bill'}</th>
                        <th className="py-2 px-2.5 text-right">{isBengali ? 'জমা' : 'Paid'}</th>
                        <th className="py-2 px-2.5 text-right">{isBengali ? 'বাকি' : 'Due'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {sales.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="py-4 text-center text-slate-400">
                            {isBengali ? 'কোনো বিক্রয় বিল রেকর্ড নেই।' : 'No sales bills recorded.'}
                          </td>
                        </tr>
                      ) : (
                        sales.map((s, idx) => {
                          const saleItems = getSaleItems(s);
                          const billTotal = Number(s.grandTotalAmount ?? s.totalAmount ?? 0);
                          const totalQty = saleItems.reduce((acc, it) => acc + it.quantity, 0);

                          return (
                            <tr key={s._id || idx} className="hover:bg-slate-50 align-top">
                              <td className="py-2.5 px-2.5 text-slate-400 font-mono text-[10px]">{idx + 1}</td>
                              <td className="py-2.5 px-2.5 font-mono font-bold text-slate-900">{s.invoiceNumber}</td>
                              <td className="py-2.5 px-2.5 text-slate-600 whitespace-nowrap">
                                {new Date(s.salesDate).toLocaleDateString('en-IN')}
                              </td>
                              <td className="py-2.5 px-2.5">
                                <div className="space-y-1">
                                  {saleItems.map((it, i) => (
                                    <div key={i} className="flex flex-wrap items-center justify-between gap-1.5">
                                      <span className="font-bold text-slate-900">{it.name}</span>
                                      <span className="text-[11px] text-slate-600 font-mono bg-slate-100 px-1.5 py-0.5 rounded">
                                        {it.quantity.toLocaleString('en-IN')} {it.unit} @ ₹{Number(it.rate || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              </td>
                              <td className="py-2.5 px-2.5 text-right font-semibold whitespace-nowrap">{totalQty.toLocaleString('en-IN')}</td>
                              <td className="py-2.5 px-2.5 text-right font-mono whitespace-nowrap">
                                {saleItems.length === 1 ? `₹${Number(saleItems[0].rate || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : 'Various'}
                              </td>
                              <td className="py-2.5 px-2.5 text-right font-bold text-slate-900 whitespace-nowrap">
                                ₹{billTotal.toLocaleString('en-IN')}
                              </td>
                              <td className="py-2.5 px-2.5 text-right font-semibold text-emerald-700 whitespace-nowrap">
                                ₹{(s.amountPaid || 0).toLocaleString('en-IN')}
                              </td>
                              <td className="py-2.5 px-2.5 text-right font-bold text-rose-700 whitespace-nowrap">
                                {(s.dueAmount || 0) > 0 ? `₹${Number(s.dueAmount).toLocaleString('en-IN')}` : '-'}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Consolidated Commodities Summary */}
                {consolidatedItems.length > 0 && (
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 mt-3">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-600 mb-2">
                      {isBengali ? 'মোট ক্রয়কৃত মালামালের সমষ্টি (Consolidated Commodities Purchased)' : 'Consolidated Commodities Purchased Summary'}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {consolidatedItems.map((cIt, i) => (
                        <div key={i} className="bg-white border border-slate-200 rounded p-2 text-center shadow-2xs">
                          <div className="text-[11px] font-bold text-slate-800">{cIt.name}</div>
                          <div className="text-sm font-black text-brand-700 font-mono mt-0.5">
                            {cIt.quantity.toLocaleString('en-IN')} {cIt.unit}
                          </div>
                          <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                            Total: ₹{cIt.totalAmount.toLocaleString('en-IN')}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* SECTION 2: PAYMENT & DUE KHATA RECEIPTS */}
              <div className="space-y-2">
                <div className="flex items-center justify-between border-b border-slate-200 pb-1">
                  <h3 className="font-bold text-slate-900 text-xs uppercase tracking-wider flex items-center gap-1.5">
                    <Receipt className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{isBengali ? '২. পেমেন্ট ও জমা রসিদ (Payment Receipts)' : '2. Payment Receipts Log'}</span>
                  </h3>
                  <span className="text-[11px] text-slate-500">
                    {payments.length} {isBengali ? 'টি জমা রসিদ' : 'Receipts'}
                  </span>
                </div>

                <div className="overflow-x-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200 uppercase text-[10px]">
                      <tr>
                        <th className="py-2 px-2.5">#</th>
                        <th className="py-2 px-2.5">{isBengali ? 'রসিদ নং' : 'Receipt #'}</th>
                        <th className="py-2 px-2.5">{isBengali ? 'তারিখ' : 'Date'}</th>
                        <th className="py-2 px-2.5">{isBengali ? 'পদ্ধতি' : 'Mode'}</th>
                        <th className="py-2 px-2.5">{isBengali ? 'রেফারেন্স / UTR' : 'Ref / UTR'}</th>
                        <th className="py-2 px-2.5">{isBengali ? 'উৎস' : 'Source'}</th>
                        <th className="py-2 px-2.5 text-right">{isBengali ? 'পরিশোধিত অর্থ' : 'Amount Paid'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {payments.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-4 text-center text-slate-400">
                            {isBengali ? 'কোনো পৃথক পেমেন্ট রসিদ নেই।' : 'No standalone payment receipts recorded.'}
                          </td>
                        </tr>
                      ) : (
                        payments.map((p, idx) => (
                          <tr key={p._id} className="hover:bg-slate-50">
                            <td className="py-2 px-2.5 text-slate-400 font-mono text-[10px]">{idx + 1}</td>
                            <td className="py-2 px-2.5 font-mono font-bold text-slate-900">{p.receiptNumber}</td>
                            <td className="py-2 px-2.5 text-slate-600">
                              {new Date(p.paymentDate).toLocaleDateString('en-IN')}
                            </td>
                            <td className="py-2 px-2.5 font-semibold text-slate-800">{p.paymentMode}</td>
                            <td className="py-2 px-2.5 font-mono text-slate-600">{p.utrNumber || '-'}</td>
                            <td className="py-2 px-2.5 text-slate-600">
                              {p.paymentSource === 'SALE_INSTANT'
                                ? (isBengali ? 'বিক্রয়কালীন জমা' : 'At Sale')
                                : (isBengali ? 'বাকি খাতা জমা' : 'Khata Collection')}
                            </td>
                            <td className="py-2 px-2.5 text-right font-bold text-emerald-700">
                              ₹{(p.amount || 0).toLocaleString('en-IN')}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* SECTION 3: CHRONOLOGICAL RUNNING DUE LEDGER */}
              {ledger.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-1">
                    <h3 className="font-bold text-slate-900 text-xs uppercase tracking-wider flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-blue-600" />
                      <span>{isBengali ? '৩. চলমান খতিয়ান বিবরণী (Running Due Ledger)' : '3. Chronological Running Due Ledger'}</span>
                    </h3>
                  </div>

                  <div className="overflow-x-auto border border-slate-200 rounded-lg">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200 uppercase text-[10px]">
                        <tr>
                          <th className="py-2 px-2.5">{isBengali ? 'তারিখ' : 'Date'}</th>
                          <th className="py-2 px-2.5">{isBengali ? 'ভাউচার #' : 'Voucher #'}</th>
                          <th className="py-2 px-2.5">{isBengali ? 'বিবরণ' : 'Description'}</th>
                          <th className="py-2 px-2.5 text-right text-rose-700">{isBengali ? 'ডেবিট (+বাকি)' : 'Debit (+Due)'}</th>
                          <th className="py-2 px-2.5 text-right text-emerald-700">{isBengali ? 'ক্রেডিট (-জমা)' : 'Credit (-Paid)'}</th>
                          <th className="py-2 px-2.5 text-right font-bold">{isBengali ? 'অবশিষ্ট বাকি' : 'Running Balance'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {ledger.map((item, idx) => (
                          <tr key={idx} className="hover:bg-slate-50">
                            <td className="py-2 px-2.5 text-slate-600">
                              {new Date(item.date).toLocaleDateString('en-IN')}
                            </td>
                            <td className="py-2 px-2.5 font-mono font-medium text-slate-800">{item.referenceNumber}</td>
                            <td className="py-2 px-2.5 text-slate-700">{item.description}</td>
                            <td className="py-2 px-2.5 text-right font-bold text-rose-700">
                              {item.debit > 0 ? `₹${item.debit.toLocaleString('en-IN')}` : '-'}
                            </td>
                            <td className="py-2 px-2.5 text-right font-bold text-emerald-700">
                              {item.credit > 0 ? `₹${item.credit.toLocaleString('en-IN')}` : '-'}
                            </td>
                            <td className="py-2 px-2.5 text-right font-black text-slate-900">
                              ₹{item.runningBalance?.toLocaleString('en-IN')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Authorized Signatures & Verification */}
              <div className="pt-8 grid grid-cols-2 gap-8 text-center text-xs">
                <div className="border-t border-slate-400 pt-2">
                  <span className="font-semibold text-slate-700 block">
                    {isBengali ? 'গ্রাহকের স্বাক্ষর (Customer Signature)' : 'Customer Signature'}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    {isBengali ? 'আমি এই বিলিং ও বাকি হিসাবের নির্ভুলতা স্বীকার করছি।' : 'Acknowledged and verified account statement'}
                  </span>
                </div>
                <div className="border-t border-slate-400 pt-2">
                  <span className="font-bold text-slate-900 block uppercase">
                    MA BISHALAXMI ENTERPRISE
                  </span>
                  <span className="text-[10px] text-slate-500">
                    {isBengali ? 'অনুমোদিত স্বাক্ষরকারী / স্বত্বাধিকারী' : 'Authorized Signatory / Proprietor'}
                  </span>
                </div>
              </div>

              {/* Footer Note */}
              <div className="border-t border-slate-100 pt-3 text-center text-[10px] text-slate-400">
                {isBengali
                  ? 'এটি মা বিশালাক্ষী এন্টারপ্রাইজ ইআরপি সিস্টেম দ্বারা প্রস্তুতকৃত গ্রাহক খতিয়ান বিবরণী।'
                  : 'This is a computer-generated billing and khata statement generated by Ma Bishalaxmi Enterprise ERP.'}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default CustomerBillingPrintModal;

