import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Printer,
  Download,
  X,
  Sparkles,
  Store,
  FileText,
  CheckCircle2,
  Loader2,
  Share2,
  MessageCircle,
  QrCode
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import Button from '../../components/common/Button';
import { numberToWordsClean } from '../../utils/numberToWords';

const JewelleryBillPrintModal = ({ isOpen, onClose, bill }) => {
  const { i18n } = useTranslation();
  const isBengali = i18n.language === 'bn';

  // Format: 'COMPUTERIZED' (Standard English commercial invoice matching Image 2) or 'THERMAL' (80mm POS slip)
  const [printFormat, setPrintFormat] = useState('COMPUTERIZED');
  const [downloading, setDownloading] = useState(false);

  if (!isOpen || !bill) return null;

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = async () => {
    const element = document.getElementById('computerized-jewellery-invoice');
    if (!element) return;
    try {
      setDownloading(true);
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }

      const canvas = await html2canvas(element, {
        scale: 2.2,
        useCORS: true,
        logging: false,
        backgroundColor: '#FFFFFF',
        scrollX: 0,
        scrollY: 0,
        windowWidth: 1024,
        onclone: (clonedDoc) => {
          const root = clonedDoc.getElementById('jewellery-invoice-printable-root');
          if (root) {
            root.style.maxHeight = 'none';
            root.style.overflow = 'visible';
            root.style.padding = '0';
            root.style.display = 'block';
          }
          const inv = clonedDoc.getElementById('computerized-jewellery-invoice');
          if (inv) {
            inv.style.width = '794px';
            inv.style.maxWidth = '794px';
            inv.style.minHeight = '1060px';
            inv.style.margin = '0 auto';
            inv.style.boxShadow = 'none';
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
      pdf.save(`MAA_BISHALAXMI_JEWELLERY_${bill.billNumber || 'INVOICE'}.pdf`);
    } catch (err) {
      console.error('PDF generation error:', err);
      alert('Could not download PDF. You can also click Print Bill and choose "Save as PDF".');
    } finally {
      setDownloading(false);
    }
  };

  const billDateObj = new Date(bill.billDate || bill.createdAt || Date.now());
  const formattedDate = billDateObj.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  });
  const formattedTime = billDateObj.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });

  const items = bill.items || [];
  const isDue = bill.remainingDueAmount && bill.remainingDueAmount > 0;
  const hasOldGold = bill.oldGoldExchange && bill.oldGoldExchange.hasExchange;

  // Calculate UPI Intent QR URL
  const upiId = '8927797623@slc';
  const upiPayableAmount = Math.round(isDue ? Number(bill.remainingDueAmount) : Number(bill.finalBillAmount || 0));
  const upiIntent = `upi://pay?pa=${upiId}&pn=Maa%20Bishalaxmi%20Jewellery&am=${upiPayableAmount}&tn=Bill%20${bill.billNumber}&cu=INR`;
  const upiQrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=110x110&margin=0&data=${encodeURIComponent(upiIntent)}`;

  const handleShareWhatsApp = () => {
    const rawMobile = bill.customerMobile ? String(bill.customerMobile).replace(/\D/g, '') : '';
    const cleanMobile = rawMobile.length >= 10 ? rawMobile.slice(-10) : '';

    const text = `*MAA BISHALAXMI JEWELLERY WORKS*
Kakdwip, South 24 Parganas • Mob: 9832104647 / 8927797623

Namaskar *${bill.customerName || 'Customer'}*,
Your computerized jewellery bill has been generated:

📋 *Bill No:* ${bill.billNumber}
📅 *Date:* ${formattedDate}
💍 *Ornaments:* ${items.map((i) => i.ornamentType).join(', ')}
⚖️ *Total Net Gold:* ${Number(bill.totalNetGoldWeight || 0).toFixed(3)}g
💰 *Total Bill:* ₹${Number(bill.finalBillAmount || 0).toLocaleString('en-IN')}
💵 *Paid Amount:* ₹${Number(bill.instantPaidAmount || 0).toLocaleString('en-IN')}
${isDue ? `⚠️ *Remaining Due Balance:* ₹${Number(bill.remainingDueAmount).toLocaleString('en-IN')}` : '✅ *Payment Status:* Paid in Full'}

_Thank you for choosing Maa Bishalaxmi Jewellery Works!_`;

    const encoded = encodeURIComponent(text);
    const targetUrl = cleanMobile ? `https://wa.me/91${cleanMobile}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
    window.open(targetUrl, '_blank');
  };

  // Fill up to 10 rows so invoice + signatures + UPI QR fit gracefully inside 1 A4 page
  const fillerRowCount = Math.max(0, 10 - items.length);
  const fillerRows = Array.from({ length: fillerRowCount });

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 print:p-0 print:bg-white print:static print:overflow-visible">
      {/* BULLETPROOF PRINT STYLING: Ensures ONLY the bill prints and background page NEVER leaks */}
      <style>{`
        @media print {
          /* Hide EVERYTHING in the DOM by default */
          body * {
            visibility: hidden !important;
          }
          /* Expose only the invoice root container and its children */
          #jewellery-invoice-printable-root,
          #jewellery-invoice-printable-root * {
            visibility: visible !important;
          }
          #jewellery-invoice-printable-root {
            position: fixed !important;
            left: 0 !important;
            top: 0 !important;
            width: 100vw !important;
            height: auto !important;
            margin: 0 !important;
            padding: 0 !important;
            background: white !important;
            z-index: 9999999 !important;
          }
          #computerized-jewellery-invoice {
            box-shadow: none !important;
            border: 1px solid #8B5A2B !important;
            width: 100% !important;
            max-width: 100% !important;
            min-height: 275mm !important;
            display: flex !important;
            flex-direction: column !important;
            justify-content: space-between !important;
            padding: 5mm 8mm !important;
            margin: 0 auto !important;
            box-sizing: border-box !important;
          }
          .print-hidden,
          .print\\:hidden {
            display: none !important;
            visibility: hidden !important;
          }
          @page {
            size: A4 portrait;
            margin: 6mm 8mm;
          }
        }
      `}</style>

      <div className="relative w-full max-w-4xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden print:shadow-none print:border-none print:max-w-none print:w-full print:rounded-none">
        
        {/* ========================================================================= */}
        {/* MODAL CONTROL HEADER (Hidden on print)                                    */}
        {/* ========================================================================= */}
        <div className="flex flex-wrap items-center justify-between px-5 py-3.5 bg-slate-50 border-b border-slate-200 print:hidden gap-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-amber-500 text-white flex items-center justify-center font-bold shadow-xs">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-bold text-slate-900 text-sm">
                MAA BISHALAXMI JEWELLERY WORKS
              </h2>
              <span className="text-[11px] text-amber-800 font-mono font-bold">
                Invoice No: {bill.billNumber}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Format Switcher */}
            <div className="flex bg-slate-200/80 p-0.5 rounded-lg text-xs font-medium">
              <button
                type="button"
                onClick={() => setPrintFormat('COMPUTERIZED')}
                className={`px-3 py-1.5 rounded-md transition-all flex items-center gap-1.5 ${
                  printFormat === 'COMPUTERIZED'
                    ? 'bg-white text-amber-900 shadow-2xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                title="Exact Computerized Invoice Format"
              >
                <FileText className="w-3.5 h-3.5 text-amber-600" />
                <span>Computerized Bill (Standard)</span>
              </button>

              <button
                type="button"
                onClick={() => setPrintFormat('THERMAL')}
                className={`px-3 py-1.5 rounded-md transition-all flex items-center gap-1.5 ${
                  printFormat === 'THERMAL'
                    ? 'bg-white text-amber-900 shadow-2xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                title="80mm POS Thermal Slip Format"
              >
                <Store className="w-3.5 h-3.5 text-slate-700" />
                <span>POS 80mm Slip</span>
              </button>
            </div>

            {/* WHATSAPP SHARE BUTTON */}
            <Button
              type="button"
              variant="outline"
              icon={MessageCircle}
              onClick={handleShareWhatsApp}
              size="sm"
              className="border-emerald-600 text-emerald-800 hover:bg-emerald-50 font-bold hidden sm:inline-flex"
              title="Send bill details to customer on WhatsApp"
            >
              WhatsApp
            </Button>

            {/* DOWNLOAD PDF BUTTON */}
            {printFormat === 'COMPUTERIZED' && (
              <Button
                variant="outline"
                icon={downloading ? Loader2 : Download}
                onClick={handleDownloadPdf}
                disabled={downloading}
                size="sm"
                className="border-amber-600 text-amber-900 hover:bg-amber-50 font-bold"
              >
                {downloading ? 'Downloading...' : 'Download PDF'}
              </Button>
            )}

            {/* PRINT BUTTON */}
            <Button
              variant="primary"
              icon={Printer}
              onClick={handlePrint}
              size="sm"
              className="bg-amber-600 hover:bg-amber-700 text-white font-bold"
            >
              Print Bill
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

        {/* ========================================================================= */}
        {/* PRINTABLE CONTAINER (Protected with unique ID for print isolation)        */}
        {/* ========================================================================= */}
        <div
          id="jewellery-invoice-printable-root"
          className="p-4 sm:p-8 max-h-[85vh] overflow-y-auto print:max-h-none print:overflow-visible print:p-0 bg-slate-100/50 print:bg-white flex justify-center"
        >

          {/* ========================================================================= */}
          {/* FORMAT 1: COMPUTERIZED INVOICE (EXACT REPLICA OF USER UPLOADED FORMAT)   */}
          {/* ========================================================================= */}
          {printFormat === 'COMPUTERIZED' && (
            <div
              id="computerized-jewellery-invoice"
              className="w-full max-w-[740px] bg-white border border-[#8B5A2B] shadow-xl p-5 sm:p-6 text-slate-900 font-sans print:shadow-none print:border print:border-[#8B5A2B] print:p-2 print:max-w-none print:w-full relative flex flex-col justify-between"
              style={{ minHeight: '940px' }}
            >
              <div className="flex-1 flex flex-col">
                {/* TOP ARCH BANNER (Golden gradient curved arch from template) */}
                <div className="w-full h-11 mb-2 overflow-hidden flex justify-center">
                  <img
                    src="/assets/jewellery/header_arch.jpg"
                    alt="Decorative Header"
                    className="w-full h-full object-fill"
                  />
                </div>

                {/* SHOP HEADER (Clean layout without dashed border, matching computerized invoice) */}
                <div
                  className="py-2 px-2 sm:px-3 relative flex items-center justify-between"
                >
                {/* Shop Details with Proper Spelling */}
                <div className="flex-1 text-center pr-3">
                  <h1
                    className="text-xl sm:text-2xl font-black tracking-wide uppercase"
                    style={{
                      fontFamily: "'Georgia', 'Times New Roman', serif",
                      color: '#7A3E14',
                      letterSpacing: '0.04em'
                    }}
                  >
                    MAA BISHALAXMI JEWELLERY WORKS
                  </h1>
                  <p className="text-xs sm:text-sm font-semibold text-slate-800 mt-1">
                    Prop. Pritam Maity
                  </p>
                  <p className="text-xs text-slate-700 mt-0.5">
                    Kakdwip (Radhagobinda Bhavan), South 24 Parganas
                  </p>
                  <p className="text-xs font-semibold text-slate-900 mt-0.5">
                    Mob. 9832104647 / 8927797623
                  </p>
                </div>

                {/* Model Photo Frame on the right */}
                <div className="w-[85px] sm:w-[95px] h-[100px] sm:h-[110px] flex-shrink-0 border border-[#8B5A2B] shadow-2xs rounded-xs overflow-hidden bg-amber-50">
                  <img
                    src="/assets/jewellery/jewellery_model.jpg"
                    alt="Maa Bishalaxmi Jewellery Works"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>

              {/* CUSTOMER & INVOICE META BOX (2-column bordered container) */}
              <div className="mt-3 border border-[#8B5A2B] grid grid-cols-2 divide-x divide-[#8B5A2B] text-xs">
                {/* Left: Customer Info */}
                <div className="divide-y divide-[#8B5A2B]">
                  <div className="px-3 py-2 flex items-baseline gap-2">
                    <span className="font-semibold text-slate-700 w-24 flex-shrink-0">Name:</span>
                    <span className="font-bold text-slate-900 leading-relaxed break-words min-w-0 flex-1">{bill.customerName || '—'}</span>
                  </div>
                  <div className="px-3 py-2 flex items-baseline gap-2">
                    <span className="font-semibold text-slate-700 w-24 flex-shrink-0">Address:</span>
                    <span className="text-slate-900 leading-relaxed break-words min-w-0 flex-1">{bill.village || '—'}</span>
                  </div>
                  <div className="px-3 py-2 flex items-baseline gap-2">
                    <span className="font-semibold text-slate-700 w-24 flex-shrink-0">Phone Number:</span>
                    <span className="font-mono text-slate-900 leading-relaxed">{bill.customerMobile || '—'}</span>
                  </div>
                </div>

                {/* Right: Invoice Info */}
                <div className="divide-y divide-[#8B5A2B]">
                  <div className="px-3 py-1 text-center">
                    <span
                      className="font-black text-sm uppercase tracking-widest"
                      style={{
                        fontFamily: "'Georgia', 'Times New Roman', serif",
                        color: '#7A3E14'
                      }}
                    >
                      INVOICE
                    </span>
                  </div>
                  <div className="px-3 py-1.5 flex items-center justify-between">
                    <span className="font-semibold text-slate-700">Invoice No.:</span>
                    <span className="font-mono font-bold text-slate-900">{bill.billNumber}</span>
                  </div>
                  <div className="px-3 py-1.5 flex items-center justify-between">
                    <span className="font-semibold text-slate-700">Invoice Date:</span>
                    <span className="font-medium text-slate-900">{formattedDate}</span>
                  </div>
                </div>
              </div>

              {/* MAIN ITEMS TABLE WITH WATERMARK BACKGROUND (Matching Image 2) */}
              <div className="mt-2.5 border border-[#8B5A2B] relative overflow-hidden bg-white">
                {/* Centered Subtle Watermark of Gold Bangles */}
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-25">
                  <img
                    src="/assets/jewellery/bangles_watermark.png"
                    alt=""
                    className="w-80 max-w-[85%] object-contain"
                  />
                </div>

                <table className="w-full border-collapse text-xs relative z-10">
                  <thead>
                    <tr className="border-b border-[#8B5A2B] text-slate-900 font-bold bg-[#FAF6EE]">
                      <th className="w-12 py-2 text-center border-r border-[#8B5A2B]">Sl. No.</th>
                      <th className="py-2 px-3 text-center border-r border-[#8B5A2B]">Description</th>
                      <th className="w-14 py-2 text-center border-r border-[#8B5A2B]">Qty.</th>
                      <th className="w-20 py-2 text-center border-r border-[#8B5A2B]">Weight</th>
                      <th className="w-24 py-2 text-center border-r border-[#8B5A2B]">Rate</th>
                      <th className="w-28 py-2 text-center">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {/* Real items */}
                    {items.map((it, idx) => (
                      <tr
                        key={'item-' + idx}
                        style={{ borderBottom: '1px dotted #94a3b8' }}
                        className="h-7 hover:bg-amber-50/20"
                      >
                        <td className="text-center font-mono text-slate-700 border-r border-[#8B5A2B]">
                          {idx + 1}
                        </td>
                        <td className="px-3 py-1 border-r border-[#8B5A2B]">
                          <span className="font-bold text-slate-900">{it.ornamentType}</span>
                          {it.purity && (
                            <span className="text-[10px] text-slate-500 ml-1.5 font-normal">
                              ({it.purity}
                              {it.hallmarkHUID ? ` - HUID: ${it.hallmarkHUID}` : ''})
                            </span>
                          )}
                        </td>
                        <td className="text-center font-mono text-slate-800 border-r border-[#8B5A2B]">
                          {it.quantity || 1}
                        </td>
                        <td className="text-right px-2 font-mono text-slate-900 border-r border-[#8B5A2B]">
                          {Number(it.netWeight || it.grossWeight).toFixed(3)}g
                        </td>
                        <td className="text-right px-2 font-mono text-slate-800 border-r border-[#8B5A2B]">
                          ₹{Number(it.metalRatePerGram).toLocaleString('en-IN')}
                        </td>
                        <td className="text-right px-3 font-mono font-bold text-slate-900">
                          ₹{Number(it.itemTotal).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                      </tr>
                    ))}

                    {/* Dotted filler rows so invoice layout is filled down like real template */}
                    {fillerRows.map((_, fIdx) => (
                      <tr
                        key={'filler-' + fIdx}
                        style={{ borderBottom: '1px dotted #cbd5e1' }}
                        className="h-7"
                      >
                        <td className="border-r border-[#8B5A2B]">&nbsp;</td>
                        <td className="border-r border-[#8B5A2B]">&nbsp;</td>
                        <td className="border-r border-[#8B5A2B]">&nbsp;</td>
                        <td className="border-r border-[#8B5A2B]">&nbsp;</td>
                        <td className="border-r border-[#8B5A2B]">&nbsp;</td>
                        <td>&nbsp;</td>
                      </tr>
                    ))}

                    {/* Total Row matching template */}
                    <tr className="border-t border-[#8B5A2B] bg-[#FAF6EE]">
                      <td colSpan={4} className="border-r border-[#8B5A2B] py-1.5 px-3"></td>
                      <td className="border-r border-[#8B5A2B] py-1.5 px-2 text-center font-bold text-slate-900 text-sm">
                        Total
                      </td>
                      <td className="py-1.5 px-3 text-right font-bold text-slate-900 text-sm font-mono">
                        ₹{Number(bill.finalBillAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* RUPEES IN WORDS ROW (Matching template underneath table) */}
              <div className="border-x border-b border-[#8B5A2B] px-3 py-2 text-xs flex items-center bg-white">
                <span className="font-semibold text-slate-700 mr-2 whitespace-nowrap">
                  Rupees in words:
                </span>
                <span
                  className="italic font-bold text-slate-900 tracking-wide"
                  style={{ fontFamily: "'Georgia', 'Times New Roman', serif" }}
                >
                  {numberToWordsClean(bill.finalBillAmount || 0)}
                </span>
              </div>

              {/* OLD GOLD / PAYMENT BREAKDOWN STRIP */}
              {(hasOldGold || isDue || bill.discountAmount > 0) && (
                <div className="mt-2.5 px-3 py-2 bg-amber-50/60 border border-amber-200 rounded text-[11px] text-slate-800 flex flex-wrap justify-between items-center gap-2">
                  {hasOldGold && (
                    <div className="flex items-center gap-1 font-medium">
                      <span>🔄 Old Gold Adj:</span>
                      <strong className="text-emerald-800 font-mono">
                        -₹{Number(bill.oldGoldExchange.exchangeValue || 0).toLocaleString('en-IN')}
                      </strong>
                      <span className="text-[10px] text-slate-500">
                        ({bill.oldGoldExchange.grossWeight}g {bill.oldGoldExchange.description || ''})
                      </span>
                    </div>
                  )}

                  {bill.discountAmount > 0 && (
                    <div className="font-medium text-emerald-800">
                      Discount: <strong>-₹{Number(bill.discountAmount).toLocaleString('en-IN')}</strong>
                    </div>
                  )}

                  <div className="flex items-center gap-2 ml-auto">
                    <span>
                      Paid: <strong>₹{Number(bill.instantPaidAmount || 0).toLocaleString('en-IN')}</strong> ({bill.paymentMethod})
                    </span>
                    {isDue ? (
                      <span className="bg-rose-100 text-rose-800 px-1.5 py-0.5 rounded font-bold">
                        Due: ₹{Number(bill.remainingDueAmount).toLocaleString('en-IN')}
                      </span>
                    ) : (
                      <span className="text-emerald-700 font-bold flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" /> Paid in Full
                      </span>
                    )}
                  </div>
                </div>
              )}
              </div>

              {/* FOOTER SIGNATURES & DYNAMIC UPI QR */}
              <div className="grid grid-cols-3 items-end gap-4 pt-10 pb-3 px-4 mt-2">
                <div className="text-center px-2">
                  <div className="border-t-2 border-slate-900 pt-1.5">
                    <span className="text-xs font-bold text-slate-900 block">Customer Signature</span>
                  </div>
                </div>

                {/* Dynamic UPI Scan & Pay QR Code */}
                <div className="flex flex-col items-center justify-center text-center">
                  <img
                    src={upiQrUrl}
                    crossOrigin="anonymous"
                    alt="Scan & Pay via UPI"
                    className="w-16 h-16 border border-slate-300 p-0.5 rounded bg-white shadow-2xs"
                  />
                  <span className="text-[8px] font-bold text-slate-700 mt-1 uppercase tracking-wider leading-tight">Scan &amp; Pay via UPI</span>
                  <span className="text-[8px] font-mono text-slate-600 leading-tight">{upiId}</span>
                  <span className="text-[9px] font-mono font-black text-slate-900 leading-tight">₹{upiPayableAmount.toLocaleString('en-IN')}</span>
                </div>

                <div className="text-center px-2">
                  <div className="border-t-2 border-slate-900 pt-1.5">
                    <span className="text-xs font-bold text-slate-900 block">Authorized Signature</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* FORMAT 2: THERMAL 80mm POS COUNTER SLIP FORMAT                            */}
          {/* ========================================================================= */}
          {printFormat === 'THERMAL' && (
            <div
              id="thermal-jewellery-receipt"
              className="w-full max-w-[340px] bg-white border border-slate-300 shadow-md p-4 text-slate-900 font-mono text-[11px] leading-tight print:shadow-none print:border-none print:p-2 print:max-w-none print:w-[78mm] print:m-0"
              style={{ fontFamily: "'Courier New', Courier, monospace" }}
            >
              <div className="text-center pb-2 border-b-2 border-dashed border-slate-800">
                <div className="text-xs font-black uppercase mt-0.5">
                  MAA BISHALAXMI JEWELLERY WORKS
                </div>
                <div className="text-[9px]">Kakdwip (Radhagobinda Bhavan), South 24 Parganas</div>
                <div className="text-[9px] font-bold">Mob: 9832104647 / 8927797623</div>
                <div className="text-[9px] mt-0.5 font-bold uppercase">
                  *** 916 HALLMARK JEWELLERY ***
                </div>
              </div>

              <div className="py-2 border-b border-dashed border-slate-800 text-[10px] space-y-0.5">
                <div className="flex justify-between">
                  <span>BILL NO:</span>
                  <span className="font-bold">{bill.billNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span>DATE:</span>
                  <span>{formattedDate} {formattedTime}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="shrink-0">CUSTOMER:</span>
                  <span className="font-bold text-right leading-snug break-words">{bill.customerName || 'Walk-in'}</span>
                </div>
                {bill.customerMobile && (
                  <div className="flex justify-between">
                    <span>MOBILE:</span>
                    <span>{bill.customerMobile}</span>
                  </div>
                )}
              </div>

              {/* Items Table */}
              <table className="w-full text-left text-[10px] my-2 border-collapse">
                <thead>
                  <tr className="border-b border-dashed border-slate-800">
                    <th className="pb-1 text-left">ITEM</th>
                    <th className="pb-1 text-right">NET WT</th>
                    <th className="pb-1 text-right">RATE</th>
                    <th className="pb-1 text-right">TOTAL</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-dashed divide-slate-300">
                  {items.map((it, idx) => (
                    <tr key={idx} className="align-top">
                      <td className="py-1 pr-1 font-bold">
                        <div className="truncate max-w-[120px]">{it.ornamentType}</div>
                        <div className="text-[8px] text-slate-600 font-normal">
                          {it.purity} {it.hallmarkHUID ? `[${it.hallmarkHUID}]` : ''}
                        </div>
                      </td>
                      <td className="py-1 text-right whitespace-nowrap">{Number(it.netWeight).toFixed(3)}g</td>
                      <td className="py-1 text-right whitespace-nowrap">₹{Number(it.metalRatePerGram || 0).toLocaleString('en-IN')}</td>
                      <td className="py-1 text-right font-bold whitespace-nowrap">₹{Number(it.itemTotal || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="border-b-2 border-dashed border-slate-800 my-1.5"></div>

              {/* Totals */}
              <div className="space-y-1 text-[11px]">
                <div className="flex justify-between">
                  <span>GROSS VALUE:</span>
                  <span className="font-bold">₹{Number(bill.grossBillAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                </div>

                {hasOldGold && (
                  <div className="flex justify-between text-slate-700">
                    <span>OLD GOLD ADJ:</span>
                    <span className="font-bold">-₹{Number(bill.oldGoldExchange.exchangeValue || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                  </div>
                )}

                {bill.discountAmount > 0 && (
                  <div className="flex justify-between text-slate-700">
                    <span>DISCOUNT:</span>
                    <span className="font-bold">-₹{Number(bill.discountAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                  </div>
                )}

                <div className="flex justify-between text-xs font-black border-t border-dashed border-slate-800 pt-1">
                  <span>FINAL TOTAL:</span>
                  <span>₹{Number(bill.finalBillAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                </div>

                <div className="flex justify-between">
                  <span>PAID AMOUNT:</span>
                  <span className="font-bold">₹{Number(bill.instantPaidAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                </div>

                {isDue ? (
                  <div className="border border-dashed border-slate-900 p-1 rounded my-1 flex justify-between font-bold text-rose-800">
                    <span>DUE:</span>
                    <span>₹{Number(bill.remainingDueAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                  </div>
                ) : (
                  <div className="text-center font-bold text-[10px] text-slate-800 py-0.5">
                    *** FULLY PAID ***
                  </div>
                )}

                <div className="flex justify-between text-[10px] text-slate-600 pt-0.5">
                  <span>MODE:</span>
                  <span className="font-bold uppercase">{bill.paymentMethod}</span>
                </div>
              </div>

              {/* Signatures */}
              <div className="mt-5 pt-3 border-t border-dashed border-slate-600 flex justify-between text-[9px]">
                <div className="w-[45%] border-t border-dotted border-slate-600 text-center pt-1">
                  Customer Sign
                </div>
                <div className="w-[45%] border-t border-dotted border-slate-600 text-center pt-1 font-bold">
                  Authorized Sign
                </div>
              </div>

              {/* Dynamic UPI QR Code for Thermal Slip */}
              <div className="flex flex-col items-center justify-center my-3 text-center">
                <img
                  src={upiQrUrl}
                  alt="UPI QR"
                  className="w-20 h-20 p-0.5 bg-white border border-slate-700"
                />
                <span className="text-[8px] font-bold mt-1 uppercase tracking-wider">Scan &amp; Pay via UPI: ₹{upiPayableAmount.toLocaleString('en-IN')}</span>
                <span className="text-[8px] font-mono font-semibold text-slate-800">{upiId}</span>
                <span className="text-[7px] text-slate-600">GPay • PhonePe • Paytm • BHIM</span>
              </div>

              <div className="text-center text-[9px] text-slate-600 mt-3 pt-1 border-t border-dashed border-slate-400">
                *** THANK YOU! VISIT AGAIN ***
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
};

export default JewelleryBillPrintModal;
