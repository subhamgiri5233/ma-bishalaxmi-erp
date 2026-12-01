import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Printer,
  X,
  Store,
  Calendar,
  User,
  CreditCard,
  Banknote,
  Clock,
  PenTool,
  CheckCircle2,
  FileText,
  MessageCircle
} from 'lucide-react';
import Button from '../../components/common/Button';

const SaleReceiptPrintModal = ({ isOpen, onClose, sale, customerDueBalance = null }) => {
  const { i18n } = useTranslation();
  const isBengali = i18n.language === 'bn';

  // Print format: 'THERMAL' (80mm POS Billing Machine) or 'STANDARD' (A4/A5 Commercial Invoice)
  const [printFormat, setPrintFormat] = useState('THERMAL');

  if (!isOpen || !sale) return null;

  const handlePrint = () => {
    window.print();
  };

  const saleDateObj = new Date(sale.salesDate || sale.createdAt || Date.now());
  const formattedDate = saleDateObj.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
  const formattedTime = saleDateObj.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });

  const items = sale.items && sale.items.length > 0 ? sale.items : [
    {
      categoryName: sale.categoryName || 'Commodity Item',
      quantity: sale.quantity || 1,
      unit: sale.unit || 'Unit',
      sellingRate: sale.sellingRate || sale.totalAmount || 0,
      totalAmount: sale.totalAmount || 0
    }
  ];

  const totalQty = items.reduce((sum, it) => sum + Number(it.quantity || 0), 0);
  const isDueSale = sale.paymentType === 'CREDIT' || (sale.dueAmount && sale.dueAmount > 0);

  // Extract Customer ID
  const customerCode =
    sale.customerCode ||
    sale.customerId?.customerId ||
    sale.customer?.customerId ||
    (typeof sale.customerId === 'object' ? sale.customerId?.customerId : null) ||
    '';

  const upiId = '8927797623@slc';
  const upiPayable = Math.round(isDueSale ? Number(sale.dueAmount) : Number(sale.totalAmount || 0));
  const upiIntent = `upi://pay?pa=${upiId}&pn=Ma%20Bishalaxmi%20Enterprise&am=${upiPayable}&tn=Invoice%20${sale.invoiceNumber}&cu=INR`;
  const upiQrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=110x110&margin=0&data=${encodeURIComponent(upiIntent)}`;

  const handleShareWhatsApp = () => {
    const rawMobile = sale.customerMobile ? String(sale.customerMobile).replace(/\D/g, '') : '';
    const cleanMobile = rawMobile.length >= 10 ? rawMobile.slice(-10) : '';

    const text = `*MA BISHALAXMI ENTERPRISE*
Rakshaskhali High School Bazar, South 24 Parganas
Mob: 8348451793 / 8927797623

Namaskar *${sale.customerName || 'Customer'}*,
Your sales memo has been recorded:

📋 *Invoice No:* ${sale.invoiceNumber}
📅 *Date:* ${formattedDate}
📦 *Items:* ${items.map((i) => `${i.categoryName} (${i.quantity} ${i.unit})`).join(', ')}
💰 *Total Amount:* ₹${Number(sale.totalAmount || 0).toLocaleString('en-IN')}
💵 *Paid Amount:* ₹${Number(sale.amountPaid || 0).toLocaleString('en-IN')}
${isDueSale ? `⚠️ *Remaining Due Balance:* ₹${Number(sale.dueAmount).toLocaleString('en-IN')}` : '✅ *Payment:* Fully Paid'}

_Thank you for doing business with Ma Bishalaxmi Enterprise!_`;

    const encoded = encodeURIComponent(text);
    const targetUrl = cleanMobile ? `https://wa.me/91${cleanMobile}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
    window.open(targetUrl, '_blank');
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 print:p-0 print:bg-white print:static print:overflow-visible">
      <div className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden print:shadow-none print:border-none print:max-w-none print:w-full print:rounded-none">
        
        {/* MODAL CONTROL HEADER (Hidden when printing) */}
        <div className="flex flex-wrap items-center justify-between px-5 py-3.5 bg-slate-50 border-b border-slate-200 print:hidden gap-3">
          <div className="flex items-center gap-2">
            <Printer className="w-5 h-5 text-brand-600" />
            <div>
              <h2 className="font-bold text-slate-800 text-sm">
                {isBengali ? 'বিক্রয় রসিদ প্রিন্ট ভিউ' : 'Sales Receipt & Bill Print'}
              </h2>
              <span className="text-[11px] text-slate-500 font-mono">
                {sale.invoiceNumber}
              </span>
            </div>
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
                <Store className="w-3.5 h-3.5 text-brand-600" />
                <span>{isBengali ? 'বিলিং মেশিন (POS 80mm)' : 'Billing Machine (POS)'}</span>
              </button>
              <button
                type="button"
                onClick={() => setPrintFormat('STANDARD')}
                className={`px-3 py-1.5 rounded-md transition-all flex items-center gap-1 ${
                  printFormat === 'STANDARD'
                    ? 'bg-white text-slate-900 shadow-2xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                title="Full A4 Commercial Invoice"
              >
                <FileText className="w-3.5 h-3.5 text-blue-600" />
                <span>{isBengali ? 'স্ট্যান্ডার্ড A4 ইনভয়েস' : 'Standard A4'}</span>
              </button>
            </div>

            <Button
              type="button"
              variant="outline"
              icon={MessageCircle}
              onClick={handleShareWhatsApp}
              size="sm"
              className="border-emerald-600 text-emerald-800 hover:bg-emerald-50 font-bold hidden sm:inline-flex"
              title="Share invoice with customer on WhatsApp"
            >
              WhatsApp
            </Button>

            <Button
              variant="primary"
              icon={Printer}
              onClick={handlePrint}
              size="sm"
            >
              {isBengali ? 'প্রিন্ট করুন (Print)' : 'Print Bill'}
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

        {/* PRINTABLE CONTAINER */}
        <div className="p-4 sm:p-6 max-h-[82vh] overflow-y-auto print:max-h-none print:overflow-visible print:p-0 bg-slate-100/50 print:bg-white flex justify-center">
          
          {/* ========================================================================= */}
          {/* 1. PROFESSIONAL POS BILLING MACHINE FORMAT (80mm THERMAL RECEIPT)         */}
          {/* ========================================================================= */}
          {printFormat === 'THERMAL' && (
            <div
              id="thermal-bill-receipt"
              className="w-full max-w-[340px] bg-white border border-slate-300 shadow-md p-4 text-slate-900 font-mono text-[12px] leading-tight print:shadow-none print:border-none print:p-2 print:max-w-none print:w-[78mm] print:m-0"
              style={{ fontFamily: "'Courier New', Courier, monospace" }}
            >
              {/* Receipt Header (Matching Authentic Cash Memo) */}
              <div className="pb-2">
                {/* Top Strip: Cash Memo Badge & Phone Numbers */}
                <div className="flex justify-between items-start text-[10px] leading-tight pb-1 border-b border-dashed border-slate-400 mb-1.5">
                  <span className="px-1.5 py-0.5 rounded bg-slate-900 text-white font-bold text-[9px] uppercase tracking-wider">
                    {isDueSale ? 'বাকি মেমো' : 'ক্যাশমেমো'}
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
              </div>

              {/* Bill Meta */}
              <div className="space-y-1 text-[11px]">
                <div className="flex justify-between">
                  <span>BILL NO:</span>
                  <span className="font-bold">{sale.invoiceNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span>DATE:</span>
                  <span>{formattedDate} {formattedTime}</span>
                </div>
                {customerCode && (
                  <div className="flex justify-between">
                    <span>CUSTOMER ID:</span>
                    <span className="font-bold font-mono">{customerCode}</span>
                  </div>
                )}
                <div className="flex justify-between gap-2">
                  <span className="shrink-0">CUST NAME:</span>
                  <span className="font-bold text-right leading-snug break-words">{sale.customerName}</span>
                </div>
                {sale.customerMobile && (
                  <div className="flex justify-between">
                    <span>MOBILE:</span>
                    <span>{sale.customerMobile}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>BILLED BY:</span>
                  <span>{sale.recordedBy?.name || 'Staff'}</span>
                </div>
              </div>

              <div className="border-b-2 border-dashed border-slate-800 my-2"></div>

              {/* Itemized Table */}
              <table className="w-full text-left text-[11px] border-collapse">
                <thead>
                  <tr className="border-b border-dashed border-slate-800">
                    <th className="pb-1 text-left">ITEM</th>
                    <th className="pb-1 text-center">QTY</th>
                    <th className="pb-1 text-right">RATE</th>
                    <th className="pb-1 text-right">TOTAL</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-dashed divide-slate-300">
                  {items.map((it, idx) => (
                    <tr key={idx} className="align-top">
                      <td className="py-1 pr-1 font-bold">
                        <div className="truncate max-w-[120px]">{it.categoryName}</div>
                        <span className="text-[9px] font-normal text-slate-600">({it.unit})</span>
                      </td>
                      <td className="py-1 px-1 text-center whitespace-nowrap">
                        {Number(it.quantity || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="py-1 px-1 text-right whitespace-nowrap">
                        {Number(it.sellingRate || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                      <td className="py-1 pl-1 text-right font-bold whitespace-nowrap">
                        {Number(it.totalAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="border-b-2 border-dashed border-slate-800 my-2"></div>

              {/* Financial Totals */}
              <div className="space-y-1 text-[11px]">
                <div className="flex justify-between">
                  <span>TOTAL ITEMS:</span>
                  <span className="font-bold">{items.length} (Qty: {totalQty})</span>
                </div>
                <div className="flex justify-between text-[12px] font-bold border-t border-dashed border-slate-400 pt-1">
                  <span>GRAND TOTAL:</span>
                  <span>₹{sale.totalAmount?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                </div>
                <div className="flex justify-between text-slate-800">
                  <span>PAID AMOUNT:</span>
                  <span className="font-bold">₹{sale.amountPaid?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                </div>

                {/* Prominent DUE / SETTLED Row */}
                {(sale.dueAmount || 0) > 0 ? (
                  <div className="border-2 border-dashed border-slate-900 p-1.5 rounded my-1.5 bg-slate-50 print:bg-transparent">
                    <div className="flex justify-between font-extrabold text-[12px]">
                      <span>DUE (বাকি টাকা):</span>
                      <span>₹{Number(sale.dueAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                    </div>
                    {sale.dueDate && (
                      <div className="text-[10px] text-slate-700 mt-0.5 flex justify-between">
                        <span>DUE DATE:</span>
                        <span>{new Date(sale.dueDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                      </div>
                    )}
                  </div>
                ) : isDueSale ? (
                  <div className="border border-dashed border-emerald-800 p-1 rounded my-1 text-center font-bold text-[10px] bg-emerald-50 text-emerald-900 print:bg-transparent">
                    *** DUE SETTLED / বাকি পরিশোধিত ***
                  </div>
                ) : null}

                {customerDueBalance !== null && customerDueBalance !== undefined && (
                  <div className="flex justify-between font-bold text-[11px] pt-0.5 border-t border-dashed border-slate-300">
                    <span>TOTAL KHATA DUE:</span>
                    <span>₹{Number(customerDueBalance).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                  </div>
                )}

                <div className="flex justify-between text-[10px] text-slate-600 pt-1">
                  <span>PAYMENT MODE:</span>
                  <span className="font-bold uppercase">
                    {isDueSale ? 'DUE (বাকি বিক্রয়)' : (sale.paymentMethod || 'CASH')}
                  </span>
                </div>

                {sale.onlineDetails?.utrNumber && (
                  <div className="flex justify-between text-[10px] font-mono">
                    <span>UTR NO:</span>
                    <span className="font-bold">{sale.onlineDetails.utrNumber}</span>
                  </div>
                )}
              </div>

              {/* Customer Signature Space */}
              <div className="mt-4 pt-3 border-t border-dashed border-slate-600 text-center">
                {sale.offlineDetails?.signatureData ? (
                  <div className="flex flex-col items-center">
                    <img
                      src={sale.offlineDetails.signatureData}
                      alt="Customer Signature"
                      className="h-10 object-contain my-1"
                    />
                    <span className="text-[9px] uppercase tracking-wider text-slate-700">
                      [ Verified Digital Signature ]
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-col items-center pt-5">
                    <div className="w-40 border-b border-dashed border-slate-800"></div>
                    <span className="text-[9px] uppercase tracking-wider text-slate-700 mt-1">
                      Customer Signature / গ্রাহকের স্বাক্ষর
                    </span>
                  </div>
                )}
              </div>

              {/* Dynamic UPI QR Code */}
              <div className="flex flex-col items-center justify-center my-3 text-center">
                <img
                  src={upiQrUrl}
                  alt="UPI QR"
                  className="w-20 h-20 p-0.5 bg-white border border-slate-700"
                />
                <span className="text-[8px] font-bold mt-1 uppercase tracking-wider">Scan &amp; Pay via UPI: ₹{upiPayable.toLocaleString('en-IN')}</span>
                <span className="text-[8px] font-mono font-semibold text-slate-800">{upiId}</span>
                <span className="text-[7px] text-slate-600">GPay • PhonePe • Paytm • BHIM</span>
              </div>

              {/* Simulated Barcode */}
              <div className="my-3 text-center">
                <div className="tracking-[4px] font-bold text-xs py-1 inline-block border-y border-slate-800">
                  ||||| | |||| || |||||| | |||||
                </div>
                <div className="text-[8px] font-mono tracking-widest text-slate-500 mt-0.5">
                  *{sale.invoiceNumber}*{customerCode ? ` [${customerCode}]` : ''}
                </div>
              </div>

              {/* Thermal Footer */}
              <div className="text-center text-[9px] text-slate-600 space-y-0.5 pt-1 border-t border-dashed border-slate-400">
                <div className="font-bold text-[10px] text-slate-800 uppercase">
                  *** THANK YOU! VISIT AGAIN ***
                </div>
                <div className="font-bold text-[10px] text-slate-800">
                  *** ধন্যবাদ! আবার আসবেন ***
                </div>
                <div>Goods once sold cannot be returned without bill</div>
                <div className="text-[8px] text-slate-400 font-mono mt-1">
                  Generated by Ma Bishalaxmi Enterprise Management ERP
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* 2. STANDARD A4 / A5 COMMERCIAL INVOICE FORMAT                             */}
          {/* ========================================================================= */}
          {printFormat === 'STANDARD' && (
            <div
              id="standard-bill-invoice"
              className="w-full max-w-xl bg-white border border-slate-200 shadow-md p-6 text-slate-800 text-xs print:shadow-none print:border-none print:p-4 print:max-w-none print:w-full"
            >
              {/* Header (Matching Authentic Cash Memo) */}
              <div className="border-b-2 border-slate-900 pb-4">
                {/* Top Strip: Cash Memo Tag & Phone Numbers */}
                <div className="flex justify-between items-center text-xs pb-2 border-b border-slate-200 mb-3">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-slate-900 text-white font-bold text-[11px] uppercase tracking-wider">
                      {isDueSale ? 'বাকি মেমো' : 'ক্যাশমেমো'}
                    </span>
                    <span className="font-mono text-slate-600 font-bold">
                      #{sale.invoiceNumber}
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
                    <span className={`inline-block px-3 py-1 rounded text-xs font-bold uppercase tracking-wider ${
                      isDueSale ? 'bg-rose-100 text-rose-900 border border-rose-300' : 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                    }`}>
                      {isDueSale ? 'DUE INVOICE / বাকি চালান' : 'TAX / CASH INVOICE'}
                    </span>
                    <p className="text-[11px] text-slate-500 font-mono mt-1">
                      {formattedDate} {formattedTime}
                    </p>
                  </div>
                </div>
              </div>

              {/* Customer Particulars */}
              <div className="grid grid-cols-2 gap-4 my-4 p-3 bg-slate-50 rounded-xl border border-slate-200">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">Billed To (Customer):</span>
                  <div className="font-bold text-slate-900 text-sm flex items-center gap-2">
                    <span>{sale.customerName}</span>
                    {customerCode && (
                      <span className="px-1.5 py-0.2 bg-slate-200 text-slate-800 rounded text-[10px] font-mono font-bold">
                        {customerCode}
                      </span>
                    )}
                  </div>
                  {customerCode && (
                    <div className="text-slate-700 font-mono text-xs mt-0.5">
                      <span className="text-slate-500 font-sans font-medium">Customer ID:</span> <span className="font-bold">{customerCode}</span>
                    </div>
                  )}
                  {sale.customerMobile && (
                    <div className="text-slate-600 font-mono mt-0.5">Mobile: {sale.customerMobile}</div>
                  )}
                </div>
                <div className="text-right">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">Billing Information:</span>
                  <div className="text-slate-700">Billed By: <span className="font-bold">{sale.recordedBy?.name || 'Staff'}</span></div>
                  <div className="text-slate-700">Payment: <span className="font-bold uppercase text-brand-700">{isDueSale ? 'DUE (বাকি)' : (sale.paymentMethod || 'CASH')}</span></div>
                </div>
              </div>

              {/* Itemized Table */}
              <table className="w-full text-left text-xs border-collapse border border-slate-200 my-4">
                <thead className="bg-slate-100 text-slate-700 uppercase font-bold">
                  <tr className="border-b border-slate-300">
                    <th className="p-2.5">#</th>
                    <th className="p-2.5">Item Description</th>
                    <th className="p-2.5 text-center">Quantity</th>
                    <th className="p-2.5 text-right">Rate (₹)</th>
                    <th className="p-2.5 text-right">Amount (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {items.map((it, idx) => (
                    <tr key={idx}>
                      <td className="p-2.5 text-slate-400 font-mono">{idx + 1}</td>
                      <td className="p-2.5 font-bold text-slate-900">{it.categoryName}</td>
                      <td className="p-2.5 text-center font-semibold">{Number(it.quantity || 0).toLocaleString('en-IN')} {it.unit}</td>
                      <td className="p-2.5 text-right font-mono">₹{Number(it.sellingRate || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                      <td className="p-2.5 text-right font-bold font-mono">₹{Number(it.totalAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Summary Calculations */}
              <div className="flex justify-end my-4">
                <div className="w-64 space-y-1.5 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal:</span>
                    <span className="font-mono font-bold">₹{sale.totalAmount?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                  </div>
                  <div className="flex justify-between text-slate-900 font-extrabold text-sm border-t border-slate-300 pt-1">
                    <span>Total Amount:</span>
                    <span className="font-mono">₹{sale.totalAmount?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                  </div>
                  <div className="flex justify-between text-emerald-700 font-bold">
                    <span>Amount Paid:</span>
                    <span className="font-mono">₹{sale.amountPaid?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                  </div>
                  {(sale.dueAmount || 0) > 0 ? (
                    <div className="flex justify-between text-rose-700 font-bold text-sm bg-rose-50 p-2 rounded border border-rose-200">
                      <span>Due Balance (বাকি):</span>
                      <span className="font-mono">₹{Number(sale.dueAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                    </div>
                  ) : isDueSale ? (
                    <div className="flex justify-between text-emerald-800 font-bold text-xs bg-emerald-50 p-2 rounded border border-emerald-200">
                      <span>Due Status:</span>
                      <span>{isBengali ? 'বাকি সম্পূর্ণরূপে পরিশোধিত' : 'Due Settled (Fully Paid)'}</span>
                    </div>
                  ) : null}
                </div>
              </div>

              {/* Signatures & Footer */}
              <div className="grid grid-cols-3 gap-4 items-end pt-8 border-t border-slate-200 mt-6">
                <div>
                  {sale.offlineDetails?.signatureData ? (
                    <div>
                      <img src={sale.offlineDetails.signatureData} alt="Signature" className="h-12 object-contain" />
                      <div className="border-t border-slate-300 text-[10px] text-slate-500 mt-1">Customer Digital Signature</div>
                    </div>
                  ) : (
                    <div className="pt-10 border-t border-slate-400 text-center text-[10px] text-slate-500">
                      Customer Signature / গ্রাহকের স্বাক্ষর
                    </div>
                  )}
                </div>

                {/* Center UPI QR Code */}
                <div className="flex flex-col items-center justify-center text-center">
                  <img
                    src={upiQrUrl}
                    alt="UPI Scan & Pay"
                    className="w-16 h-16 border border-slate-200 p-0.5 rounded bg-white shadow-2xs"
                  />
                  <span className="text-[8px] font-bold text-slate-600 mt-0.5 uppercase tracking-wider">UPI Instant Pay</span>
                  <span className="text-[8px] font-mono text-slate-600">{upiId}</span>
                  <span className="text-[9px] font-mono font-black text-slate-900">₹{upiPayable.toLocaleString('en-IN')}</span>
                </div>

                <div className="pt-10 border-t border-slate-400 text-center text-[10px] text-slate-500">
                  Authorized Signatory / Ma Bishalaxmi Enterprise
                </div>
              </div>

              <div className="text-center text-[10px] text-slate-400 mt-6 border-t border-slate-100 pt-2">
                Thank you for your business! • ধন্যবাদ!
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
};

export default SaleReceiptPrintModal;

