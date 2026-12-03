import React, { useState } from 'react';
import {
  Printer,
  Download,
  X,
  Sparkles,
  Store,
  FileText,
  Loader2,
  MessageCircle
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import { useAuth } from '../../context/AuthContext';
import Button from '../../components/common/Button';
import { numberToWordsClean } from '../../utils/numberToWords';
import { formatBillDateTime } from '../../utils/dateFormat';

const JewelleryAdvancePrintModal = ({ isOpen, onClose, advance }) => {
  const { user } = useAuth();
  const [printFormat, setPrintFormat] = useState('COMPUTERIZED');
  const [downloading, setDownloading] = useState(false);

  if (!isOpen || !advance) return null;

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = async () => {
    const element = document.getElementById('computerized-jewellery-advance');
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
          const root = clonedDoc.getElementById('jewellery-advance-printable-root');
          if (root) {
            root.style.maxHeight = 'none';
            root.style.overflow = 'visible';
            root.style.padding = '0';
            root.style.display = 'block';
          }
          const card = clonedDoc.getElementById('computerized-jewellery-advance');
          if (card) {
            card.style.width = '780px';
            card.style.maxWidth = '780px';
            card.style.margin = '0 auto';
            card.style.boxShadow = 'none';
            card.style.backgroundColor = '#FFFFFF';
          }
        }
      });

      const imgData = canvas.toDataURL('image/jpeg', 0.98);
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pageWidth = pdf.internal.pageSize.getWidth();
      const margin = 6;
      const renderW = pageWidth - margin * 2;
      const renderH = (canvas.height * renderW) / canvas.width;

      pdf.addImage(imgData, 'JPEG', margin, margin, renderW, renderH);
      pdf.save(`MAA_BISHALAXMI_ADVANCE_${advance.receiptNumber || 'RECEIPT'}.pdf`);
    } catch (err) {
      console.error('Advance PDF error:', err);
      alert('Could not download PDF. You can click Print and choose "Save as PDF".');
    } finally {
      setDownloading(false);
    }
  };

  const { formattedDate, formattedTime } = formatBillDateTime(advance.advanceDate, advance.createdAt, {
    numericMonth: true
  });

  const collectedByName =
    advance.recordedBy?.name ||
    (user?._id && (advance.recordedBy === user._id || advance.recordedBy?._id === user._id) ? user.name : '') ||
    '';

  const currentAvailableAdvance =
    typeof advance.customerId === 'object' && advance.customerId !== null
      ? Number(advance.customerId.advanceBalance || 0)
      : null;

  const displayAddress = advance.address || advance.customerId?.address || '—';

  const handleShareWhatsApp = () => {
    const rawMobile = advance.customerMobile ? String(advance.customerMobile).replace(/\D/g, '') : '';
    const cleanMobile = rawMobile.length >= 10 ? rawMobile.slice(-10) : '';

    const text = `*MAA BISHALAXMI JEWELLERY WORKS*
Kakdwip, South 24 Parganas • Mob: 9832104647 / 8927797623

Namaskar *${advance.customerName || 'Customer'}*,
Your Advance Booking Receipt has been recorded:

Receipt No: *${advance.receiptNumber}*
Date: ${formattedDate} ${formattedTime}
Advance Received: *₹${Number(advance.amount || 0).toLocaleString('en-IN')}* (${advance.paymentMethod || 'CASH'})
${advance.purpose ? `Purpose: ${advance.purpose}\n` : ''}${currentAvailableAdvance !== null ? `Available Advance Balance: *₹${currentAvailableAdvance.toLocaleString('en-IN')}*\n` : ''}
_This advance amount can be adjusted against your future jewellery purchase._`;

    const encoded = encodeURIComponent(text);
    const targetUrl = cleanMobile ? `https://wa.me/91${cleanMobile}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
    window.open(targetUrl, '_blank');
  };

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
          #jewellery-advance-printable-root,
          #jewellery-advance-printable-root * {
            visibility: visible !important;
          }
          #jewellery-advance-printable-root {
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
          #thermal-jewellery-advance {
            width: 76mm !important;
            max-width: 76mm !important;
            padding: 2mm !important;
            margin: 0 !important;
            border: none !important;
            box-shadow: none !important;
          }
          #computerized-jewellery-advance {
            box-shadow: none !important;
            border: 1px solid #8B5A2B !important;
            width: 100% !important;
            max-width: 100% !important;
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
            margin: ${printFormat === 'THERMAL' ? '2mm' : '8mm'};
          }
        }
      `}</style>

      <div className="relative w-full max-w-4xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden print:shadow-none print:border-none print:max-w-none print:w-full print:rounded-none">
        {/* MODAL CONTROL HEADER */}
        <div className="flex flex-wrap items-center justify-between px-5 py-3.5 bg-slate-50 border-b border-slate-200 print:hidden gap-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-amber-500 text-white flex items-center justify-center font-bold shadow-xs">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-bold text-slate-900 text-sm">
                INDIVIDUAL ADVANCE BILL
              </h2>
              <span className="text-[11px] text-amber-800 font-mono font-bold">
                Advance Bill No: {advance.receiptNumber}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-start sm:justify-end">
            <div className="flex bg-slate-200/80 p-0.5 rounded-lg text-xs font-medium">
              <button
                type="button"
                onClick={() => setPrintFormat('COMPUTERIZED')}
                className={`px-2.5 sm:px-3 py-1.5 rounded-md transition-all flex items-center gap-1.5 ${
                  printFormat === 'COMPUTERIZED'
                    ? 'bg-white text-amber-900 shadow-2xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <FileText className="w-3.5 h-3.5 text-amber-600" />
                <span>A4 Advance Bill</span>
              </button>

              <button
                type="button"
                onClick={() => setPrintFormat('THERMAL')}
                className={`px-2.5 sm:px-3 py-1.5 rounded-md transition-all flex items-center gap-1.5 ${
                  printFormat === 'THERMAL'
                    ? 'bg-white text-slate-900 shadow-2xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Store className="w-3.5 h-3.5 text-slate-500" />
                <span>POS 80mm</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={handleShareWhatsApp}
                className="border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
              >
                <MessageCircle className="w-4 h-4 mr-1 text-emerald-600" />
                WhatsApp
              </Button>

              {printFormat === 'COMPUTERIZED' && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleDownloadPdf}
                  disabled={downloading}
                  className="border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
                >
                  {downloading ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Download className="w-4 h-4 mr-1" />}
                  PDF
                </Button>
              )}

              <Button size="sm" onClick={handlePrint} className="bg-amber-700 hover:bg-amber-800 text-white">
                <Printer className="w-4 h-4 mr-1" />
                Print
              </Button>

              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        {/* PREVIEW AREA */}
        <div
          id="jewellery-advance-printable-root"
          className="p-2.5 sm:p-6 bg-slate-100/70 max-h-[82vh] overflow-y-auto overflow-x-auto print:max-h-none print:overflow-visible print:p-0 print:bg-white flex justify-start sm:justify-center"
        >
          {printFormat === 'COMPUTERIZED' && (
            <div
              id="computerized-jewellery-advance"
              className="w-full min-w-[300px] max-w-[740px] bg-white border border-[#8B5A2B] shadow-xl p-3.5 sm:p-6 text-slate-900 relative"
              style={{
                backgroundColor: '#FFFFFF',
                border: '1px solid #8B5A2B',
                color: '#0f172a',
                fontFamily: "'Inter', 'Hind Siliguri', sans-serif"
              }}
            >
              <div style={{ width: '100%', height: '38px', marginBottom: '8px', overflow: 'hidden' }}>
                <img
                  src="/assets/jewellery/header_arch.jpg"
                  alt="Decorative Header"
                  style={{ width: '100%', height: '100%', objectFit: 'fill', display: 'block' }}
                />
              </div>

              <div className="flex items-center justify-between pb-3 border-b border-[#8B5A2B]">
                <div className="flex-1 text-center pr-3">
                  <h1
                    style={{
                      fontFamily: "'Georgia', 'Times New Roman', serif",
                      color: '#7A3E14',
                      letterSpacing: '0.04em',
                      fontSize: '21px',
                      fontWeight: 900,
                      textTransform: 'uppercase',
                      margin: 0
                    }}
                  >
                    MAA BISHALAXMI JEWELLERY WORKS
                  </h1>
                  <p className="text-xs font-semibold text-slate-800 mt-1">Prop. Pritam Maity</p>
                  <p className="text-xs text-slate-600">Kakdwip (Radhagobinda Bhavan), South 24 Parganas</p>
                  <p className="text-xs font-semibold text-slate-900">Mob. 9832104647 / 8927797623</p>
                </div>
                <div
                  style={{
                    width: '82px',
                    height: '94px',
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

              <div className="text-center my-3 py-1.5 bg-[#FAF6EE] border border-[#8B5A2B]">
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
                  CUSTOMER ADVANCE BOOKING RECEIPT
                </span>
              </div>

              <table className="w-full border-collapse border border-[#8B5A2B] text-xs mb-4">
                <tbody>
                  <tr>
                    <td className="border border-[#8B5A2B] p-2 w-1/2">
                      <span className="font-semibold text-slate-600">Customer Name: </span>
                      <span className="font-bold text-slate-900">{advance.customerName}</span>
                    </td>
                    <td className="border border-[#8B5A2B] p-2 w-1/2">
                      <span className="font-semibold text-slate-600">Receipt No.: </span>
                      <span className="font-mono font-bold text-slate-900">{advance.receiptNumber}</span>
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-[#8B5A2B] p-2">
                      <span className="font-semibold text-slate-600">Address: </span>
                      <span className="text-slate-900">{displayAddress}</span>
                    </td>
                    <td className="border border-[#8B5A2B] p-2">
                      <span className="font-semibold text-slate-600">Date &amp; Time: </span>
                      <span className="text-slate-900">{formattedDate} {formattedTime}</span>
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-[#8B5A2B] p-2">
                      <span className="font-semibold text-slate-600">Mobile: </span>
                      <span className="font-mono text-slate-900">{advance.customerMobile || '—'}</span>
                    </td>
                    <td className="border border-[#8B5A2B] p-2">
                      <span className="font-semibold text-slate-600">Collected By: </span>
                      <span className="font-semibold text-slate-900">{collectedByName || '—'}</span>
                    </td>
                  </tr>
                </tbody>
              </table>

              <div className="relative border border-[#8B5A2B] p-4 bg-white overflow-hidden">
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    pointerEvents: 'none',
                    zIndex: 0
                  }}
                >
                  <img
                    src="/assets/jewellery/bangles_bill_bg.png"
                    alt=""
                    style={{ width: '260px', height: 'auto', opacity: 0.12 }}
                  />
                </div>

                <div className="relative z-10 space-y-2 text-xs">
                  <div className="flex justify-between items-center border-b border-amber-200 pb-2">
                    <span className="font-bold text-slate-700 uppercase">Advance Amount Received:</span>
                    <span className="text-xl font-black font-mono text-emerald-800">
                      ₹{Number(advance.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="text-slate-800">
                    <span className="font-bold">Amount in Words: </span>
                    <span className="font-semibold">
                      {numberToWordsClean(Math.round(Number(advance.amount || 0)))}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-6 pt-1 text-slate-700">
                    <span>
                      <strong>Payment Mode:</strong> {advance.paymentMethod || 'CASH'}
                    </span>
                    {advance.transactionRef && (
                      <span>
                        <strong>Ref / Txn:</strong> <span className="font-mono">{advance.transactionRef}</span>
                      </span>
                    )}
                    {advance.purpose && (
                      <span>
                        <strong>Order / Purpose:</strong> {advance.purpose}
                      </span>
                    )}
                  </div>
                  {advance.notes && (
                    <div className="text-slate-600 pt-1">
                      <strong>Notes:</strong> {advance.notes}
                    </div>
                  )}
                  {currentAvailableAdvance !== null && (
                    <div className="mt-2 pt-2 border-t border-amber-200 flex justify-between items-center text-xs bg-amber-50/70 px-3 py-1.5 rounded">
                      <span className="font-semibold text-amber-900">Current Unredeemed Advance Balance:</span>
                      <span className="font-mono font-black text-amber-900">
                        ₹{currentAvailableAdvance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-10 pt-2 flex justify-between text-xs">
                <div className="w-44 border-t border-slate-800 text-center pt-1.5 font-semibold">
                  Customer Signature
                </div>
                <div className="w-48 text-center">
                  {collectedByName && (
                    <div className="text-[10px] text-slate-600 mb-1">
                      Prepared By: <strong>{collectedByName}</strong>
                    </div>
                  )}
                  <div className="border-t border-slate-800 pt-1.5 font-semibold">
                    Authorized Signature
                  </div>
                </div>
              </div>
            </div>
          )}

          {printFormat === 'THERMAL' && (
            <div
              id="thermal-jewellery-advance"
              className="w-full max-w-[340px] bg-white border border-slate-300 shadow-md p-4 text-slate-900 font-mono text-[11px] leading-tight print:shadow-none print:border-none print:p-2 print:max-w-none print:w-[78mm] print:m-0"
              style={{ fontFamily: "'Courier New', Courier, monospace" }}
            >
              <div className="text-center pb-2 border-b-2 border-dashed border-slate-800">
                <div className="text-xs font-black uppercase">MAA BISHALAXMI JEWELLERY WORKS</div>
                <div className="text-[9px]">Kakdwip (Radhagobinda Bhavan), S24PGS</div>
                <div className="text-[9px] font-bold">Mob: 9832104647 / 8927797623</div>
                <div className="text-[10px] mt-1 font-black uppercase border border-slate-800 py-0.5">
                  *** ADVANCE BOOKING RECEIPT ***
                </div>
              </div>

              <div className="py-2 border-b border-dashed border-slate-800 text-[10px] space-y-1">
                <div className="flex justify-between">
                  <span>RECEIPT NO:</span>
                  <span className="font-bold">{advance.receiptNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span>DATE:</span>
                  <span>{formattedDate} {formattedTime}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>CUSTOMER:</span>
                  <span className="font-bold text-right">{advance.customerName}</span>
                </div>
                {advance.customerMobile && (
                  <div className="flex justify-between">
                    <span>MOBILE:</span>
                    <span>{advance.customerMobile}</span>
                  </div>
                )}
                {displayAddress !== '—' && (
                  <div className="flex justify-between gap-2">
                    <span>ADDRESS:</span>
                    <span className="text-right">{displayAddress}</span>
                  </div>
                )}
                {collectedByName && (
                  <div className="flex justify-between">
                    <span>BILLED BY:</span>
                    <span className="font-bold">{collectedByName}</span>
                  </div>
                )}
              </div>

              <div className="py-2.5 border-b border-dashed border-slate-800 space-y-1">
                <div className="flex justify-between text-xs font-black">
                  <span>ADVANCE PAID:</span>
                  <span>₹{Number(advance.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                </div>
                <div className="flex justify-between text-[10px]">
                  <span>MODE:</span>
                  <span className="font-bold uppercase">{advance.paymentMethod || 'CASH'}</span>
                </div>
                {advance.purpose && (
                  <div className="text-[10px] pt-0.5">
                    <span className="font-bold">ORDER/PURPOSE:</span> {advance.purpose}
                  </div>
                )}
                {currentAvailableAdvance !== null && (
                  <div className="flex justify-between text-[10px] pt-1 border-t border-dotted border-slate-400 font-bold">
                    <span>AVAIL. ADVANCE BAL:</span>
                    <span>₹{currentAvailableAdvance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                  </div>
                )}
              </div>

              <div className="mt-5 pt-3 border-t border-dashed border-slate-600 flex justify-between text-[9px]">
                <div className="w-[45%] border-t border-dotted border-slate-600 text-center pt-1">
                  Customer Sign
                </div>
                <div className="w-[45%] border-t border-dotted border-slate-600 text-center pt-1 font-bold">
                  Authorized Sign
                </div>
              </div>

              <div className="text-center text-[9px] text-slate-600 mt-3 pt-1 border-t border-dashed border-slate-400">
                * Present this slip during final billing *
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default JewelleryAdvancePrintModal;
