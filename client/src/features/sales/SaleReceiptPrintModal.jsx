import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Printer,
  Download,
  Loader2,
  X,
  Store,
  PenTool,
  FileText,
  MessageCircle
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import { useAuth } from '../../context/AuthContext';
import Button from '../../components/common/Button';
import { numberToWordsClean } from '../../utils/numberToWords';
import { formatBillDateTime } from '../../utils/dateFormat';

const SaleReceiptPrintModal = ({ isOpen, onClose, sale, customerDueBalance = null }) => {
  const { i18n } = useTranslation();
  const { user } = useAuth();
  const isBengali = i18n.language === 'bn';

  // Print format: 'THERMAL' (80mm POS Billing Machine) or 'STANDARD' (A4 Commercial Invoice)
  const [printFormat, setPrintFormat] = useState('THERMAL');
  const [downloading, setDownloading] = useState(false);

  if (!isOpen || !sale) return null;

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = async () => {
    const element = document.getElementById('standard-bill-invoice');
    if (!element) return;
    try {
      setDownloading(true);
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }

      const imgs = Array.from(element.querySelectorAll('img'));
      await Promise.all(
        imgs.map((img) => {
          if (img.complete) return Promise.resolve();
          return new Promise((resolve) => {
            img.onload = resolve;
            img.onerror = resolve;
          });
        })
      );

      const canvas = await html2canvas(element, {
        scale: 2.2,
        useCORS: true,
        logging: false,
        backgroundColor: '#FFFFFF',
        scrollX: 0,
        scrollY: 0,
        windowWidth: 1024,
        onclone: (clonedDoc) => {
          const root = clonedDoc.getElementById('enterprise-sale-printable-root');
          if (root) {
            root.style.maxHeight = 'none';
            root.style.overflow = 'visible';
            root.style.padding = '0';
            root.style.display = 'block';
          }
          const inv = clonedDoc.getElementById('standard-bill-invoice');
          if (inv) {
            inv.style.width = '780px';
            inv.style.maxWidth = '780px';
            inv.style.minHeight = '1040px';
            inv.style.margin = '0 auto';
            inv.style.boxShadow = 'none';
            inv.style.backgroundColor = '#FFFFFF';
          }
        }
      });

      const imgData = canvas.toDataURL('image/jpeg', 0.98);
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 5;
      const maxW = pageWidth - margin * 2;
      const maxH = pageHeight - margin * 2;
      const ratio = Math.min(maxW / canvas.width, maxH / canvas.height);
      const renderW = canvas.width * ratio;
      const renderH = canvas.height * ratio;
      const offsetX = (pageWidth - renderW) / 2;

      pdf.addImage(imgData, 'JPEG', offsetX, margin, renderW, renderH);
      pdf.save(`MA_BISHALAXMI_ENTERPRISE_${sale.invoiceNumber || 'INVOICE'}.pdf`);
    } catch (err) {
      console.error('Enterprise PDF download error:', err);
      alert('Could not download PDF. You can also click Print Bill and choose "Save as PDF".');
    } finally {
      setDownloading(false);
    }
  };

  const { formattedDate, formattedTime } = formatBillDateTime(sale.salesDate, sale.createdAt);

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
  const billedByName =
    sale.recordedBy?.name ||
    (user?._id && (sale.recordedBy === user._id || sale.recordedBy?._id === user._id) ? user.name : '') ||
    'Staff';

  // Extract Customer ID
  const customerCode =
    sale.customerCode ||
    sale.customerId?.customerId ||
    sale.customer?.customerId ||
    (typeof sale.customerId === 'object' ? sale.customerId?.customerId : null) ||
    '';

  const upiId = '8927797623@slc';
  const advAdjusted = Number(sale.advanceAdjusted || 0);
  const upiPayable = Math.round(isDueSale ? Number(sale.dueAmount) : Math.max(0, Number(sale.totalAmount || 0) - advAdjusted));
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
${advAdjusted > 0 ? `🏦 *Advance Adjusted:* -₹${advAdjusted.toLocaleString('en-IN')}\n` : ''}💵 *Paid Amount:* ₹${Number(sale.amountPaid || 0).toLocaleString('en-IN')}
${isDueSale ? `⚠️ *Remaining Due Balance:* ₹${Number(sale.dueAmount).toLocaleString('en-IN')}` : '✅ *Payment:* Fully Paid'}

_Thank you for doing business with Ma Bishalaxmi Enterprise!_`;

    const encoded = encodeURIComponent(text);
    const targetUrl = cleanMobile ? `https://wa.me/91${cleanMobile}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
    window.open(targetUrl, '_blank');
  };

  const a4FillerCount = Math.max(0, 9 - items.length);
  const a4FillerRows = Array.from({ length: a4FillerCount });

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 print:p-0 print:bg-white print:static print:overflow-visible">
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
          #enterprise-sale-printable-root,
          #enterprise-sale-printable-root * {
            visibility: visible !important;
          }
          #enterprise-sale-printable-root {
            position: fixed !important;
            left: 0 !important;
            top: 0 !important;
            width: ${printFormat === 'THERMAL' ? '76mm' : '100vw'} !important;
            max-width: ${printFormat === 'THERMAL' ? '76mm' : '100vw'} !important;
            height: auto !important;
            margin: 0 !important;
            padding: 0 !important;
            display: block !important;
            background: white !important;
            z-index: 9999999 !important;
          }
          #thermal-bill-receipt {
            width: 76mm !important;
            max-width: 76mm !important;
            padding: 2mm !important;
            margin: 0 !important;
            border: none !important;
            box-shadow: none !important;
          }
          #standard-bill-invoice {
            box-shadow: none !important;
            width: 100% !important;
            max-width: 100% !important;
            min-height: 274mm !important;
            display: flex !important;
            flex-direction: column !important;
            justify-content: space-between !important;
            padding: 6mm 8mm !important;
            margin: 0 auto !important;
            box-sizing: border-box !important;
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

      <div className={`relative w-full ${printFormat === 'STANDARD' ? 'max-w-4xl' : 'max-w-2xl'} bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden print:shadow-none print:border-none print:max-w-none print:w-full print:rounded-none`}>
        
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

          <div className="flex flex-wrap items-center gap-2">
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

            {printFormat === 'STANDARD' && (
              <Button
                type="button"
                variant="outline"
                icon={downloading ? Loader2 : Download}
                onClick={handleDownloadPdf}
                disabled={downloading}
                size="sm"
                className="border-emerald-700 text-emerald-900 hover:bg-emerald-50 font-bold"
              >
                {downloading ? 'Downloading...' : 'Download A4 PDF'}
              </Button>
            )}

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
        <div
          id="enterprise-sale-printable-root"
          className="p-4 sm:p-6 max-h-[84vh] overflow-y-auto print:max-h-none print:overflow-visible print:p-0 bg-slate-100/50 print:bg-white flex justify-center"
        >
          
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
                  <span className="font-bold">{billedByName}</span>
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
                {advAdjusted > 0 && (
                  <div className="flex justify-between text-amber-800 font-semibold">
                    <span>ADVANCE ADJUSTED:</span>
                    <span>-₹{advAdjusted.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                  </div>
                )}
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
                <div className="tracking-[2px] font-bold text-[10px] whitespace-nowrap py-1 inline-block border-y border-slate-800">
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
          {/* 2. STANDARD A4 COMMERCIAL INVOICE / CASH MEMO FORMAT                      */}
          {/* ========================================================================= */}
          {printFormat === 'STANDARD' && (
            <div
              id="standard-bill-invoice"
              className="w-full max-w-[780px] bg-white border-2 border-[#0f5132] shadow-xl p-6 text-slate-900 text-xs print:shadow-none print:max-w-none print:w-full flex flex-col justify-between"
              style={{
                minHeight: '980px',
                backgroundColor: '#FFFFFF',
                fontFamily: "'Inter', 'Hind Siliguri', sans-serif",
                boxSizing: 'border-box'
              }}
            >
              <style>{`
                #standard-bill-invoice * { box-sizing: border-box; }
                #standard-bill-invoice .ent-meta-table { width: 100%; border-collapse: collapse; border: 1px solid #0f5132; margin-top: 10px; font-size: 12px; table-layout: fixed; }
                #standard-bill-invoice .ent-meta-table td { border: 1px solid #0f5132; padding: 6px 10px; vertical-align: middle; line-height: 1.45; }
                #standard-bill-invoice .ent-items-table { width: 100%; border-collapse: collapse; border: 1px solid #0f5132; margin-top: 12px; font-size: 12px; }
                #standard-bill-invoice .ent-items-table th { background-color: #ecfdf5; color: #064e3b; border-bottom: 1.5px solid #0f5132; border-right: 1px solid #0f5132; padding: 8px 8px; font-weight: 800; text-transform: uppercase; font-size: 11px; }
                #standard-bill-invoice .ent-items-table th:last-child { border-right: none; }
                #standard-bill-invoice .ent-items-table td { border-right: 1px solid #0f5132; padding: 7px 8px; vertical-align: middle; }
                #standard-bill-invoice .ent-items-table td:last-child { border-right: none; }
              `}</style>

              <div>
                {/* Top Decorative Strip */}
                <div
                  style={{
                    background: 'linear-gradient(90deg, #064e3b 0%, #0f766e 50%, #064e3b 100%)',
                    color: '#FFFFFF',
                    padding: '6px 14px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    fontSize: '11px',
                    fontWeight: 700,
                    letterSpacing: '0.04em'
                  }}
                >
                  <span>{isDueSale ? 'বাকি মেমো • DUE INVOICE' : 'ক্যাশমেমো • CASH MEMO / TAX INVOICE'}</span>
                  <span>Mob: 8348451793 / 9735647486 (পঙ্কজ) / 8927797623</span>
                </div>

                {/* Main Shop Branding */}
                <div
                  style={{
                    borderBottom: '2px solid #0f5132',
                    padding: '12px 10px 10px 10px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '12px',
                    backgroundColor: '#f8fafc'
                  }}
                >
                  <div style={{ flex: 1 }}>
                    <h1
                      style={{
                        fontSize: '25px',
                        fontWeight: 900,
                        color: '#064e3b',
                        margin: 0,
                        lineHeight: 1.2
                      }}
                    >
                      মা বিশালাক্ষী এন্টারপ্রাইজ
                    </h1>
                    <div
                      style={{
                        fontSize: '13px',
                        fontWeight: 800,
                        color: '#0f172a',
                        letterSpacing: '0.08em',
                        marginTop: '2px'
                      }}
                    >
                      MA BISHALAXMI ENTERPRISE
                    </div>
                    <p style={{ fontSize: '11.5px', fontWeight: 600, color: '#334155', margin: '4px 0 0 0' }}>
                      বিল্ডিং মেটেরিয়ালস, ধান ও জেনারেল সাপ্লায়ার্স (Building Materials, Paddy &amp; General Suppliers)
                    </p>
                    <p style={{ fontSize: '11px', fontWeight: 700, color: '#0f172a', margin: '2px 0 0 0' }}>
                      প্রোঃ- বিপ্লব মাইতি / পরিঃ- পঙ্কজ মাইতি • স্থানঃ রাক্ষসখালী হাইস্কুল বাজার, দঃ ২৪ পরগণা - ৭৪৩৩৭১
                    </p>
                  </div>

                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <div
                      style={{
                        display: 'inline-block',
                        padding: '5px 12px',
                        borderRadius: '4px',
                        fontSize: '11px',
                        fontWeight: 800,
                        textTransform: 'uppercase',
                        letterSpacing: '0.06em',
                        backgroundColor: isDueSale ? '#ffe4e6' : '#d1fae5',
                        color: isDueSale ? '#9f1239' : '#065f46',
                        border: `1px solid ${isDueSale ? '#fda4af' : '#6ee7b7'}`
                      }}
                    >
                      {(sale.dueAmount || 0) > 0
                        ? 'DUE INVOICE / বাকি'
                        : isDueSale
                        ? 'DUE SETTLED'
                        : 'PAID INVOICE'}
                    </div>
                    <div style={{ fontSize: '11px', fontFamily: 'monospace', color: '#475569', marginTop: '5px' }}>
                      {formattedDate} • {formattedTime}
                    </div>
                  </div>
                </div>

                {/* Bordered 2-Column Customer & Invoice Details Grid */}
                <table className="ent-meta-table">
                  <tbody>
                    <tr>
                      <td style={{ width: '56%' }}>
                        <span style={{ fontWeight: 600, color: '#475569', display: 'inline-block', minWidth: '100px' }}>
                          Customer Name:
                        </span>
                        <span style={{ fontWeight: 800, color: '#0f172a', fontSize: '13px' }}>
                          {sale.customerName}
                        </span>
                        {customerCode && (
                          <span
                            style={{
                              marginLeft: '8px',
                              padding: '1px 6px',
                              backgroundColor: '#e2e8f0',
                              borderRadius: '4px',
                              fontSize: '10px',
                              fontFamily: 'monospace',
                              fontWeight: 700
                            }}
                          >
                            {customerCode}
                          </span>
                        )}
                      </td>
                      <td style={{ width: '44%', backgroundColor: '#ecfdf5', textAlign: 'center' }}>
                        <span
                          style={{
                            fontWeight: 900,
                            color: '#064e3b',
                            fontSize: '13px',
                            letterSpacing: '0.1em',
                            textTransform: 'uppercase'
                          }}
                        >
                          {isDueSale ? 'CREDIT / DUE INVOICE' : 'TAX / CASH INVOICE'}
                        </span>
                      </td>
                    </tr>
                    <tr>
                      <td>
                        <span style={{ fontWeight: 600, color: '#475569', display: 'inline-block', minWidth: '100px' }}>
                          Mobile Number:
                        </span>
                        <span style={{ fontFamily: 'monospace', fontWeight: 600, color: '#0f172a' }}>
                          {sale.customerMobile || '—'}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontWeight: 600, color: '#475569' }}>Invoice No.:</span>
                          <span style={{ fontFamily: 'monospace', fontWeight: 800, color: '#0f172a' }}>{sale.invoiceNumber}</span>
                        </div>
                      </td>
                    </tr>
                    <tr>
                      <td>
                        <span style={{ fontWeight: 600, color: '#475569', display: 'inline-block', minWidth: '100px' }}>
                          Billed By:
                        </span>
                        <span style={{ fontWeight: 700, color: '#0f172a' }}>
                          {billedByName}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontWeight: 600, color: '#475569' }}>Payment Mode:</span>
                          <span style={{ fontWeight: 800, color: '#065f46', textTransform: 'uppercase' }}>
                            {isDueSale ? 'CREDIT (বাকি)' : (sale.paymentMethod || 'CASH')}
                            {sale.onlineDetails?.utrNumber ? ` • UTR: ${sale.onlineDetails.utrNumber}` : ''}
                          </span>
                        </div>
                      </td>
                    </tr>
                  </tbody>
                </table>

                {/* Formal Bordered Particulars Table (Minimum 9 rows for crisp A4 appearance) */}
                <table className="ent-items-table">
                  <thead>
                    <tr>
                      <th style={{ width: '46px', textAlign: 'center' }}>Sl.</th>
                      <th style={{ textAlign: 'left' }}>Item / Particulars Description</th>
                      <th style={{ width: '125px', textAlign: 'center' }}>Qty &amp; Unit</th>
                      <th style={{ width: '105px', textAlign: 'right' }}>Rate (₹)</th>
                      <th style={{ width: '125px', textAlign: 'right' }}>Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((it, idx) => (
                      <tr key={idx} style={{ borderBottom: '1px dotted #94a3b8', height: '31px' }}>
                        <td style={{ textAlign: 'center', fontFamily: 'monospace', color: '#475569' }}>{idx + 1}</td>
                        <td style={{ fontWeight: 700, color: '#0f172a' }}>
                          <span>{it.categoryName}</span>
                          {it.baseQuantity && it.baseUnit && it.unit !== it.baseUnit && (
                            <span style={{ fontSize: '10px', color: '#475569', fontWeight: 500, marginLeft: '6px' }}>
                              (Stock eq: {Number(it.baseQuantity).toLocaleString('en-IN')} {it.baseUnit})
                            </span>
                          )}
                        </td>
                        <td style={{ textAlign: 'center', fontWeight: 700, color: '#0f172a' }}>
                          {Number(it.quantity || 0).toLocaleString('en-IN')} {it.unit}
                        </td>
                        <td style={{ textAlign: 'right', fontFamily: 'monospace', color: '#1e293b' }}>
                          ₹{Number(it.sellingRate || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td style={{ textAlign: 'right', fontFamily: 'monospace', fontWeight: 800, color: '#0f172a' }}>
                          ₹{Number(it.totalAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                      </tr>
                    ))}

                    {a4FillerRows.map((_, fIdx) => (
                      <tr key={'fill-' + fIdx} style={{ borderBottom: '1px dotted #cbd5e1', height: '28px' }}>
                        <td>&nbsp;</td>
                        <td>&nbsp;</td>
                        <td>&nbsp;</td>
                        <td>&nbsp;</td>
                        <td>&nbsp;</td>
                      </tr>
                    ))}

                    {/* Grand Total Row inside Table */}
                    <tr style={{ borderTop: '1.5px solid #0f5132', backgroundColor: '#ecfdf5' }}>
                      <td colSpan={2} style={{ fontWeight: 700, color: '#064e3b' }}>
                        Total Items: {items.length} (Total Qty: {Number(totalQty || 0).toLocaleString('en-IN')})
                      </td>
                      <td colSpan={2} style={{ textAlign: 'right', fontWeight: 800, fontSize: '13px', color: '#064e3b' }}>
                        GRAND TOTAL
                      </td>
                      <td style={{ textAlign: 'right', fontFamily: 'monospace', fontWeight: 900, fontSize: '14px', color: '#064e3b' }}>
                        ₹{Number(sale.totalAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                    </tr>
                  </tbody>
                </table>

                {/* Rupees in Words */}
                <div
                  style={{
                    borderLeft: '1px solid #0f5132',
                    borderRight: '1px solid #0f5132',
                    borderBottom: '1px solid #0f5132',
                    padding: '8px 12px',
                    backgroundColor: '#FFFFFF',
                    fontSize: '12px'
                  }}
                >
                  <span style={{ fontWeight: 600, color: '#475569', marginRight: '8px' }}>Rupees in words:</span>
                  <span style={{ fontWeight: 800, fontStyle: 'italic', color: '#0f172a' }}>
                    {numberToWordsClean(sale.totalAmount || 0)}
                  </span>
                </div>

                {/* Payment Summary & Notes Row */}
                <div
                  style={{
                    marginTop: '12px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: '16px'
                  }}
                >
                  <div style={{ flex: 1, fontSize: '11px', color: '#475569' }}>
                    {sale.notes && (
                      <div
                        style={{
                          padding: '8px 10px',
                          backgroundColor: '#f8fafc',
                          border: '1px solid #cbd5e1',
                          borderRadius: '6px',
                          marginBottom: '6px'
                        }}
                      >
                        <strong style={{ color: '#0f172a' }}>Remarks / Note:</strong> {sale.notes}
                      </div>
                    )}
                    <div style={{ lineHeight: 1.5 }}>
                      <div>1. Goods once sold will not be taken back without original invoice.</div>
                      <div>2. All disputes subject to South 24 Parganas Jurisdiction only.</div>
                    </div>
                  </div>

                  <div
                    style={{
                      width: '270px',
                      border: '1px solid #0f5132',
                      borderRadius: '6px',
                      padding: '10px 12px',
                      backgroundColor: '#f8fafc',
                      fontSize: '12px'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '5px' }}>
                      <span style={{ color: '#475569', fontWeight: 600 }}>Bill Subtotal:</span>
                      <span style={{ fontFamily: 'monospace', fontWeight: 700 }}>
                        ₹{Number(sale.totalAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                    {advAdjusted > 0 && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '5px', color: '#b45309', fontWeight: 700 }}>
                        <span>Advance Adjusted:</span>
                        <span style={{ fontFamily: 'monospace' }}>
                          -₹{advAdjusted.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                    )}
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '5px', color: '#047857', fontWeight: 700 }}>
                      <span>Amount Paid:</span>
                      <span style={{ fontFamily: 'monospace' }}>
                        ₹{Number(sale.amountPaid || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                    {(sale.dueAmount || 0) > 0 ? (
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          backgroundColor: '#ffe4e6',
                          color: '#9f1239',
                          padding: '5px 8px',
                          borderRadius: '4px',
                          border: '1px solid #fecdd3',
                          fontWeight: 800,
                          marginTop: '4px'
                        }}
                      >
                        <span>Invoice Due (বাকি):</span>
                        <span style={{ fontFamily: 'monospace' }}>
                          ₹{Number(sale.dueAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                    ) : isDueSale ? (
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          backgroundColor: '#d1fae5',
                          color: '#065f46',
                          padding: '5px 8px',
                          borderRadius: '4px',
                          fontWeight: 800,
                          marginTop: '4px'
                        }}
                      >
                        <span>Due Status:</span>
                        <span>{isBengali ? 'বাকি পরিশোধিত' : 'Settled'}</span>
                      </div>
                    ) : null}
                    {customerDueBalance !== null && customerDueBalance !== undefined && (
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          borderTop: '1px dashed #94a3b8',
                          paddingTop: '6px',
                          marginTop: '6px',
                          fontWeight: 800,
                          color: '#0f172a'
                        }}
                      >
                        <span>Total Khata Due:</span>
                        <span style={{ fontFamily: 'monospace' }}>
                          ₹{Number(customerDueBalance).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Bottom 3-Column Signatures & UPI QR Code */}
              <div style={{ marginTop: '28px', borderTop: '1.5px solid #cbd5e1', paddingTop: '16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: '16px' }}>
                  <div style={{ width: '32%', textAlign: 'center' }}>
                    {sale.offlineDetails?.signatureData ? (
                      <div>
                        <img
                          src={sale.offlineDetails.signatureData}
                          alt="Customer Signature"
                          style={{ height: '48px', margin: '0 auto 4px auto', objectFit: 'contain' }}
                        />
                        <div style={{ borderTop: '1.5px solid #0f172a', paddingTop: '5px', fontWeight: 700, fontSize: '11px' }}>
                          Customer Signature
                        </div>
                      </div>
                    ) : (
                      <div style={{ paddingTop: '42px', borderTop: '1.5px solid #0f172a', fontWeight: 700, fontSize: '11px', color: '#334155' }}>
                        Customer Signature / গ্রাহকের স্বাক্ষর
                      </div>
                    )}
                  </div>

                  <div style={{ width: '32%', textAlign: 'center' }}>
                    <img
                      src={upiQrUrl}
                      crossOrigin="anonymous"
                      alt="UPI Scan & Pay"
                      style={{
                        width: '68px',
                        height: '68px',
                        border: '1px solid #cbd5e1',
                        padding: '2px',
                        borderRadius: '4px',
                        backgroundColor: '#FFFFFF',
                        margin: '0 auto',
                        display: 'block'
                      }}
                    />
                    <div style={{ fontSize: '8px', fontWeight: 800, color: '#334155', marginTop: '3px', textTransform: 'uppercase' }}>
                      Scan &amp; Pay via UPI
                    </div>
                    <div style={{ fontSize: '8.5px', fontFamily: 'monospace', color: '#475569' }}>{upiId}</div>
                    <div style={{ fontSize: '9.5px', fontFamily: 'monospace', fontWeight: 900, color: '#0f172a' }}>
                      ₹{upiPayable.toLocaleString('en-IN')}
                    </div>
                  </div>

                  <div style={{ width: '32%', textAlign: 'center' }}>
                    <div style={{ fontSize: '10px', fontWeight: 700, color: '#064e3b', marginBottom: '4px' }}>
                      For Ma Bishalaxmi Enterprise
                    </div>
                    <div style={{ fontSize: '9.5px', fontWeight: 600, color: '#475569', marginBottom: '20px' }}>
                      Billed By: <strong style={{ color: '#0f172a' }}>{billedByName}</strong>
                    </div>
                    <div style={{ borderTop: '1.5px solid #0f172a', paddingTop: '5px', fontWeight: 700, fontSize: '11px', color: '#0f172a' }}>
                      Authorized Signatory
                    </div>
                  </div>
                </div>

                <div style={{ textAlign: 'center', fontSize: '10px', color: '#64748b', marginTop: '14px', paddingTop: '8px', borderTop: '1px solid #e2e8f0' }}>
                  Thank you for doing business with Ma Bishalaxmi Enterprise • ধন্যবাদ! আবার আসবেন।
                </div>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
};

export default SaleReceiptPrintModal;

