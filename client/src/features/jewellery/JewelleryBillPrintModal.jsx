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
import { useAuth } from '../../context/AuthContext';
import Button from '../../components/common/Button';
import { numberToWordsClean } from '../../utils/numberToWords';
import { formatBillDateTime } from '../../utils/dateFormat';

const JewelleryBillPrintModal = ({ isOpen, onClose, bill }) => {
  const { i18n } = useTranslation();
  const { user } = useAuth();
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

      // Ensure all images (arch, model photo, watermark, QR) are finished loading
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
          const root = clonedDoc.getElementById('jewellery-invoice-printable-root');
          if (root) {
            root.style.maxHeight = 'none';
            root.style.overflow = 'visible';
            root.style.padding = '0';
            root.style.display = 'block';
          }
          const inv = clonedDoc.getElementById('computerized-jewellery-invoice');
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
      pdf.save(`MAA_BISHALAXMI_JEWELLERY_${bill.billNumber || 'INVOICE'}.pdf`);
    } catch (err) {
      console.error('PDF generation error:', err);
      alert('Could not download PDF. You can also click Print Bill and choose "Save as PDF".');
    } finally {
      setDownloading(false);
    }
  };

  const { formattedDate, formattedTime } = formatBillDateTime(bill.billDate, bill.createdAt, {
    numericMonth: true
  });

  const items = bill.items || [];
  const isDue = bill.remainingDueAmount && bill.remainingDueAmount > 0;
  const hasOldGold = bill.oldGoldExchange && bill.oldGoldExchange.hasExchange;
  const advanceAdjustedAmt = Number(bill.advanceAdjusted || 0);
  const hasAdvanceAdjusted = advanceAdjustedAmt > 0;
  const billedByName =
    bill.recordedBy?.name ||
    (user?._id && (bill.recordedBy === user._id || bill.recordedBy?._id === user._id) ? user.name : '') ||
    '';

  // Calculate UPI Intent QR URL
  const upiId = '8927797623@slc';
  const upiPayableAmount = Math.round(
    isDue
      ? Number(bill.remainingDueAmount)
      : Math.max(0, Number(bill.finalBillAmount || 0) - advanceAdjustedAmt)
  );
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
${hasAdvanceAdjusted ? `💼 *Advance Adjusted:* -₹${advanceAdjustedAmt.toLocaleString('en-IN')}\n` : ''}💵 *Paid Amount:* ₹${Number(bill.instantPaidAmount || 0).toLocaleString('en-IN')}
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
      {/* BULLETPROOF PRINT STYLING: Ensures ONLY the bill prints and matches 80mm POS or A4 paper */}
      <style>{`
        @media print {
          html, body {
            width: ${printFormat === 'THERMAL' ? '80mm' : 'auto'} !important;
            margin: 0 !important;
            padding: 0 !important;
            background: white !important;
          }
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
            width: ${printFormat === 'THERMAL' ? '76mm' : '100vw'} !important;
            max-width: ${printFormat === 'THERMAL' ? '76mm' : '100vw'} !important;
            height: auto !important;
            margin: 0 !important;
            padding: 0 !important;
            display: block !important;
            background: white !important;
            z-index: 9999999 !important;
          }
          #thermal-jewellery-receipt {
            width: 76mm !important;
            max-width: 76mm !important;
            padding: 2mm !important;
            margin: 0 !important;
            border: none !important;
            box-shadow: none !important;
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
            size: ${printFormat === 'THERMAL' ? '80mm auto' : 'A4 portrait'};
            margin: ${printFormat === 'THERMAL' ? '2mm' : '6mm 8mm'};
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
              style={{
                minHeight: '960px',
                backgroundColor: '#FFFFFF',
                border: '1px solid #8B5A2B',
                padding: '22px',
                boxSizing: 'border-box',
                color: '#0f172a',
                fontFamily: "'Inter', 'Hind Siliguri', sans-serif"
              }}
            >
              {/* Scoped self-contained invoice styles so PDF & Print NEVER lose layout */}
              <style>{`
                #computerized-jewellery-invoice * { box-sizing: border-box; }
                #computerized-jewellery-invoice .inv-header-row { display: flex; flex-direction: row; align-items: center; justify-content: space-between; padding: 8px 10px; width: 100%; }
                #computerized-jewellery-invoice .inv-meta-table { width: 100%; border-collapse: collapse; border: 1px solid #8B5A2B; margin-top: 10px; font-size: 12px; table-layout: fixed; }
                #computerized-jewellery-invoice .inv-meta-table td { border: 1px solid #8B5A2B; padding: 7px 10px; vertical-align: middle; line-height: 1.5; }
                #computerized-jewellery-invoice .inv-items-wrap { margin-top: 10px; border: 1px solid #8B5A2B; position: relative; overflow: hidden; background: #FFFFFF; }
                #computerized-jewellery-invoice .inv-items-table { width: 100%; border-collapse: collapse; font-size: 12px; position: relative; z-index: 2; }
                #computerized-jewellery-invoice .inv-items-table th { border-bottom: 1px solid #8B5A2B; border-right: 1px solid #8B5A2B; padding: 8px 6px; background-color: #FAF6EE; font-weight: 700; color: #0f172a; }
                #computerized-jewellery-invoice .inv-items-table th:last-child { border-right: none; }
                #computerized-jewellery-invoice .inv-items-table td { border-right: 1px solid #8B5A2B; padding: 6px 8px; vertical-align: middle; line-height: 1.45; }
                #computerized-jewellery-invoice .inv-items-table td:last-child { border-right: none; }
                #computerized-jewellery-invoice .inv-words-row { border-left: 1px solid #8B5A2B; border-right: 1px solid #8B5A2B; border-bottom: 1px solid #8B5A2B; padding: 8px 12px; font-size: 12px; background: #FFFFFF; line-height: 1.5; }
                #computerized-jewellery-invoice .inv-footer-table { width: 100%; border-collapse: collapse; table-layout: fixed; margin-top: 28px; }
                #computerized-jewellery-invoice .inv-footer-table td { width: 33.33%; vertical-align: bottom; text-align: center; padding: 8px 12px 4px 12px; }
              `}</style>

              <div style={{ flex: '1 1 auto', display: 'flex', flexDirection: 'column' }}>
                {/* TOP ARCH BANNER (Golden gradient curved arch from template) */}
                <div style={{ width: '100%', height: '44px', marginBottom: '8px', overflow: 'hidden' }}>
                  <img
                    src="/assets/jewellery/header_arch.jpg"
                    alt="Decorative Header"
                    style={{ width: '100%', height: '100%', objectFit: 'fill', display: 'block' }}
                  />
                </div>

                {/* SHOP HEADER */}
                <div className="inv-header-row">
                  <div style={{ flex: 1, textAlign: 'center', paddingRight: '12px' }}>
                    <h1
                      style={{
                        fontFamily: "'Georgia', 'Times New Roman', serif",
                        color: '#7A3E14',
                        letterSpacing: '0.04em',
                        fontSize: '22px',
                        fontWeight: 900,
                        textTransform: 'uppercase',
                        margin: 0,
                        lineHeight: 1.25
                      }}
                    >
                      MAA BISHALAXMI JEWELLERY WORKS
                    </h1>
                    <p style={{ fontSize: '13px', fontWeight: 600, color: '#1e293b', margin: '4px 0 0 0' }}>
                      Prop. Pritam Maity
                    </p>
                    <p style={{ fontSize: '12px', color: '#334155', margin: '2px 0 0 0' }}>
                      Kakdwip (Radhagobinda Bhavan), South 24 Parganas
                    </p>
                    <p style={{ fontSize: '12px', fontWeight: 600, color: '#0f172a', margin: '2px 0 0 0' }}>
                      Mob. 9832104647 / 8927797623
                    </p>
                  </div>

                  {/* Model Photo Frame on the right */}
                  <div
                    style={{
                      width: '92px',
                      height: '106px',
                      flexShrink: 0,
                      border: '1px solid #8B5A2B',
                      backgroundColor: '#fffbeb',
                      overflow: 'hidden'
                    }}
                  >
                    <img
                      src="/assets/jewellery/jewellery_model.jpg"
                      alt="Maa Bishalaxmi Jewellery Works"
                      style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                    />
                  </div>
                </div>

                {/* CUSTOMER & INVOICE META TABLE (2-column guaranteed side-by-side table) */}
                <table className="inv-meta-table">
                  <tbody>
                    <tr>
                      <td style={{ width: '54%' }}>
                        <span style={{ fontWeight: 600, color: '#334155', display: 'inline-block', minWidth: '92px' }}>
                          Name:
                        </span>
                        <span style={{ fontWeight: 700, color: '#0f172a', wordBreak: 'break-word' }}>
                          {bill.customerName || '—'}
                        </span>
                      </td>
                      <td style={{ width: '46%', textAlign: 'center', backgroundColor: '#FAF6EE' }}>
                        <span
                          style={{
                            fontFamily: "'Georgia', 'Times New Roman', serif",
                            color: '#7A3E14',
                            fontWeight: 900,
                            fontSize: '14px',
                            letterSpacing: '0.12em',
                            textTransform: 'uppercase'
                          }}
                        >
                          INVOICE
                        </span>
                      </td>
                    </tr>
                    <tr>
                      <td>
                        <span style={{ fontWeight: 600, color: '#334155', display: 'inline-block', minWidth: '92px' }}>
                          Address:
                        </span>
                        <span style={{ color: '#0f172a', wordBreak: 'break-word' }}>
                          {bill.address || bill.village || '—'}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontWeight: 600, color: '#334155' }}>Invoice No.:</span>
                          <span style={{ fontFamily: 'monospace', fontWeight: 700, color: '#0f172a' }}>{bill.billNumber}</span>
                        </div>
                      </td>
                    </tr>
                    <tr>
                      <td>
                        <span style={{ fontWeight: 600, color: '#334155', display: 'inline-block', minWidth: '92px' }}>
                          Phone Number:
                        </span>
                        <span style={{ fontFamily: 'monospace', color: '#0f172a' }}>
                          {bill.customerMobile || '—'}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontWeight: 600, color: '#334155' }}>Invoice Date:</span>
                          <span style={{ fontWeight: 500, color: '#0f172a' }}>{formattedDate}</span>
                        </div>
                        {billedByName && (
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '3px', paddingTop: '3px', borderTop: '1px dotted #cbd5e1', fontSize: '11px' }}>
                            <span style={{ fontWeight: 600, color: '#475569' }}>Billed By:</span>
                            <span style={{ fontWeight: 700, color: '#0f172a' }}>{billedByName}</span>
                          </div>
                        )}
                      </td>
                    </tr>
                  </tbody>
                </table>

                {/* MAIN ITEMS TABLE WITH WATERMARK BACKGROUND */}
                <div className="inv-items-wrap">
                  {/* Centered Watermark of Gold Bangles */}
                  <div
                    style={{
                      position: 'absolute',
                      inset: 0,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      pointerEvents: 'none',
                      opacity: 0.25,
                      zIndex: 1
                    }}
                  >
                    <img
                      src="/assets/jewellery/bangles_bill_bg.png"
                      alt=""
                      style={{
                        width: '390px',
                        maxWidth: '88%',
                        maxHeight: '92%',
                        objectFit: 'contain'
                      }}
                    />
                  </div>

                  <table className="inv-items-table">
                    <thead>
                      <tr>
                        <th style={{ width: '44px', textAlign: 'center' }}>Sl. No.</th>
                        <th style={{ textAlign: 'center' }}>Description</th>
                        <th style={{ width: '44px', textAlign: 'center' }}>Qty.</th>
                        <th style={{ width: '74px', textAlign: 'center' }}>Weight</th>
                        <th style={{ width: '80px', textAlign: 'center' }}>Rate</th>
                        <th style={{ width: '82px', textAlign: 'center' }}>Making</th>
                        <th style={{ width: '102px', textAlign: 'center' }}>Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {/* Real items */}
                      {items.map((it, idx) => (
                        <tr
                          key={'item-' + idx}
                          style={{ borderBottom: '1px dotted #94a3b8', height: '29px' }}
                        >
                          <td style={{ textAlign: 'center', fontFamily: 'monospace', color: '#334155' }}>
                            {idx + 1}
                          </td>
                          <td>
                            <span style={{ fontWeight: 700, color: '#0f172a' }}>{it.ornamentType}</span>
                            {it.purity && (
                              <span style={{ fontSize: '10px', color: '#64748b', marginLeft: '6px' }}>
                                ({it.purity}
                                {it.hallmarkHUID ? ` - HUID: ${it.hallmarkHUID}` : ''})
                              </span>
                            )}
                          </td>
                          <td style={{ textAlign: 'center', fontFamily: 'monospace', color: '#1e293b' }}>
                            {it.quantity || 1}
                          </td>
                          <td style={{ textAlign: 'right', fontFamily: 'monospace', color: '#0f172a' }}>
                            {Number(it.netWeight || it.grossWeight).toFixed(3)}g
                          </td>
                          <td style={{ textAlign: 'right', fontFamily: 'monospace', color: '#1e293b' }}>
                            ₹{Number(it.metalRatePerGram).toLocaleString('en-IN')}
                          </td>
                          <td style={{ textAlign: 'right', fontFamily: 'monospace', color: '#1e293b' }}>
                            ₹{Number(it.makingChargeAmount || 0).toLocaleString('en-IN')}
                          </td>
                          <td style={{ textAlign: 'right', fontFamily: 'monospace', fontWeight: 700, color: '#0f172a' }}>
                            ₹{Number(it.itemTotal).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                          </td>
                        </tr>
                      ))}

                      {/* Dotted filler rows */}
                      {fillerRows.map((_, fIdx) => (
                        <tr
                          key={'filler-' + fIdx}
                          style={{ borderBottom: '1px dotted #cbd5e1', height: '27px' }}
                        >
                          <td>&nbsp;</td>
                          <td>&nbsp;</td>
                          <td>&nbsp;</td>
                          <td>&nbsp;</td>
                          <td>&nbsp;</td>
                          <td>&nbsp;</td>
                          <td>&nbsp;</td>
                        </tr>
                      ))}

                      {/* Total Row */}
                      <tr style={{ borderTop: '1px solid #8B5A2B', backgroundColor: '#FAF6EE' }}>
                        <td colSpan={4} style={{ fontSize: '10.5px', color: '#475569', padding: '7px 10px' }}>
                          <span style={{ fontWeight: 600 }}>Metal:</span> ₹{Number(bill.totalMetalValue || 0).toLocaleString('en-IN')}
                          {' • '}
                          <span style={{ fontWeight: 600 }}>Making:</span> ₹{Number(bill.totalMakingCharges || 0).toLocaleString('en-IN')}
                          {Number(bill.totalTaxAmount || 0) > 0 && (
                            <>
                              {' • '}
                              <span style={{ fontWeight: 600 }}>GST:</span> ₹{Number(bill.totalTaxAmount).toLocaleString('en-IN')}
                            </>
                          )}
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: 700, color: '#0f172a', fontSize: '12px', padding: '7px 8px' }}>
                          Total
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: 700, color: '#7A3E14', fontSize: '11.5px', fontFamily: 'monospace', padding: '7px 8px' }}>
                          ₹{Number(bill.totalMakingCharges || 0).toLocaleString('en-IN')}
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: 700, color: '#0f172a', fontSize: '13px', fontFamily: 'monospace', padding: '7px 10px' }}>
                          ₹{Number(bill.finalBillAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* RUPEES IN WORDS ROW */}
                <div className="inv-words-row">
                  <span style={{ fontWeight: 600, color: '#334155', marginRight: '8px' }}>
                    Rupees in words:
                  </span>
                  <span
                    style={{
                      fontFamily: "'Georgia', 'Times New Roman', serif",
                      fontStyle: 'italic',
                      fontWeight: 700,
                      color: '#0f172a'
                    }}
                  >
                    {numberToWordsClean(bill.finalBillAmount || 0)}
                  </span>
                </div>

                {/* OLD GOLD / ADVANCE / PAYMENT BREAKDOWN STRIP */}
                {(hasOldGold || hasAdvanceAdjusted || isDue || bill.discountAmount > 0) && (
                  <div
                    style={{
                      marginTop: '10px',
                      padding: '8px 12px',
                      backgroundColor: '#fffbeb',
                      border: '1px solid #fde68a',
                      borderRadius: '4px',
                      fontSize: '11px',
                      color: '#1e293b',
                      display: 'flex',
                      flexWrap: 'wrap',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '8px'
                    }}
                  >
                    {hasOldGold && (
                      <div style={{ fontWeight: 500 }}>
                        <span>🔄 Old Gold Adj: </span>
                        <strong style={{ color: '#065f46', fontFamily: 'monospace' }}>
                          -₹{Number(bill.oldGoldExchange.exchangeValue || 0).toLocaleString('en-IN')}
                        </strong>
                        <span style={{ fontSize: '10px', color: '#64748b', marginLeft: '4px' }}>
                          ({bill.oldGoldExchange.grossWeight}g {bill.oldGoldExchange.description || ''})
                        </span>
                      </div>
                    )}

                    {hasAdvanceAdjusted && (
                      <div style={{ fontWeight: 600, color: '#065f46' }}>
                        <span>Advance Adjusted: </span>
                        <strong style={{ fontFamily: 'monospace' }}>
                          -₹{advanceAdjustedAmt.toLocaleString('en-IN')}
                        </strong>
                      </div>
                    )}

                    {bill.discountAmount > 0 && (
                      <div style={{ fontWeight: 500, color: '#065f46' }}>
                        Discount: <strong>-₹{Number(bill.discountAmount).toLocaleString('en-IN')}</strong>
                      </div>
                    )}

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginLeft: 'auto' }}>
                      <span>
                        Paid: <strong>₹{Number(bill.instantPaidAmount || 0).toLocaleString('en-IN')}</strong> ({bill.paymentMethod})
                      </span>
                      {isDue ? (
                        <span style={{ backgroundColor: '#ffe4e6', color: '#9f1239', padding: '2px 6px', borderRadius: '4px', fontWeight: 700 }}>
                          Due: ₹{Number(bill.remainingDueAmount).toLocaleString('en-IN')}
                        </span>
                      ) : (
                        <span style={{ color: '#047857', fontWeight: 700 }}>
                          ✓ Paid in Full
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* FOOTER SIGNATURES & DYNAMIC UPI QR (3-column guaranteed horizontal table) */}
              <table className="inv-footer-table">
                <tbody>
                  <tr>
                    <td>
                      <div style={{ borderTop: '1.5px solid #0f172a', paddingTop: '6px', margin: '0 10px' }}>
                        <span style={{ fontSize: '12px', fontWeight: 700, color: '#0f172a', display: 'block' }}>
                          Customer Signature
                        </span>
                      </div>
                    </td>

                    <td>
                      <div style={{ display: 'inline-block', textAlign: 'center' }}>
                        <img
                          src={upiQrUrl}
                          crossOrigin="anonymous"
                          alt="Scan & Pay via UPI"
                          style={{
                            width: '66px',
                            height: '66px',
                            border: '1px solid #cbd5e1',
                            padding: '2px',
                            borderRadius: '4px',
                            backgroundColor: '#FFFFFF',
                            margin: '0 auto',
                            display: 'block'
                          }}
                        />
                        <div style={{ fontSize: '8px', fontWeight: 700, color: '#334155', marginTop: '3px', textTransform: 'uppercase', letterSpacing: '0.05em', lineHeight: 1.3 }}>
                          Scan &amp; Pay via UPI
                        </div>
                        <div style={{ fontSize: '8px', fontFamily: 'monospace', color: '#475569', lineHeight: 1.3 }}>
                          {upiId}
                        </div>
                        <div style={{ fontSize: '9px', fontFamily: 'monospace', fontWeight: 900, color: '#0f172a', lineHeight: 1.3 }}>
                          ₹{upiPayableAmount.toLocaleString('en-IN')}
                        </div>
                      </div>
                    </td>

                    <td>
                      {billedByName && (
                        <div style={{ fontSize: '10px', fontWeight: 600, color: '#475569', marginBottom: '2px' }}>
                          Prepared By: <strong style={{ color: '#0f172a' }}>{billedByName}</strong>
                        </div>
                      )}
                      <div style={{ borderTop: '1.5px solid #0f172a', paddingTop: '6px', margin: '0 10px' }}>
                        <span style={{ fontSize: '12px', fontWeight: 700, color: '#0f172a', display: 'block' }}>
                          Authorized Signature
                        </span>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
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
                {(bill.address || bill.village) && (
                  <div className="flex justify-between gap-2">
                    <span className="shrink-0">ADDRESS:</span>
                    <span className="text-right leading-snug break-words">{bill.address || bill.village}</span>
                  </div>
                )}
                {billedByName && (
                  <div className="flex justify-between">
                    <span>BILLED BY:</span>
                    <span className="font-bold">{billedByName}</span>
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
                        <div className="text-[8px] text-slate-700 font-semibold">
                          Making: ₹{Number(it.makingChargeAmount || 0).toLocaleString('en-IN')}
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
                <div className="flex justify-between text-slate-700">
                  <span>METAL VALUE:</span>
                  <span>₹{Number(bill.totalMetalValue || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                </div>
                <div className="flex justify-between text-slate-700">
                  <span>MAKING CHARGE:</span>
                  <span>₹{Number(bill.totalMakingCharges || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                </div>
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

                {hasAdvanceAdjusted && (
                  <div className="flex justify-between text-slate-700">
                    <span>ADVANCE ADJ:</span>
                    <span className="font-bold">-₹{advanceAdjustedAmt.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                  </div>
                )}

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
