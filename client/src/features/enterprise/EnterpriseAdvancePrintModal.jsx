import React, { useState } from 'react';
import {
  Printer,
  Download,
  X,
  Store,
  FileText,
  Loader2,
  MessageCircle,
  Wallet
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import { useAuth } from '../../context/AuthContext';
import Button from '../../components/common/Button';
import { numberToWordsClean } from '../../utils/numberToWords';
import { formatBillDateTime } from '../../utils/dateFormat';

/**
 * Shared printable/PDF voucher for both:
 *  - mode="CUSTOMER": Advance received from Enterprise Customer (EADV-...)
 *  - mode="MAHAJON":  Advance paid by Shop Owner to Mahajon (MADV-...)
 */
const EnterpriseAdvancePrintModal = ({ isOpen, onClose, advance, mode = 'CUSTOMER' }) => {
  const { user } = useAuth();
  const [printFormat, setPrintFormat] = useState('COMPUTERIZED');
  const [downloading, setDownloading] = useState(false);

  if (!isOpen || !advance) return null;

  const isMahajon = mode === 'MAHAJON';
  const docNumber = isMahajon ? advance.voucherNumber : advance.receiptNumber;
  const partyObj = isMahajon ? advance.mahajonId : advance.customerId;
  const partyName = isMahajon ? advance.mahajonName : advance.customerName;
  const partyMobile = isMahajon ? advance.mobileNumber : advance.customerMobile;
  const partyAddress = advance.address || partyObj?.address || '—';
  const currentAvailBalance =
    typeof partyObj === 'object' && partyObj !== null ? Number(partyObj.advanceBalance || 0) : null;

  const { formattedDate, formattedTime } = formatBillDateTime(advance.advanceDate, advance.createdAt, {
    numericMonth: true
  });

  const recordedByName =
    advance.recordedBy?.name ||
    (user?._id && (advance.recordedBy === user._id || advance.recordedBy?._id === user._id) ? user.name : '') ||
    '';

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = async () => {
    const element = document.getElementById('computerized-enterprise-advance');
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
          const root = clonedDoc.getElementById('enterprise-advance-printable-root');
          if (root) {
            root.style.maxHeight = 'none';
            root.style.overflow = 'visible';
            root.style.padding = '0';
            root.style.display = 'block';
          }
          const card = clonedDoc.getElementById('computerized-enterprise-advance');
          if (card) {
            card.style.width = '780px';
            card.style.maxWidth = '780px';
            card.style.margin = '0 auto';
            card.style.boxShadow = 'none';
          }
        }
      });

      const imgData = canvas.toDataURL('image/jpeg', 0.98);
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pageWidth = pdf.internal.pageSize.getWidth();
      const margin = 8;
      const renderW = pageWidth - margin * 2;
      const renderH = (canvas.height * renderW) / canvas.width;

      pdf.addImage(imgData, 'JPEG', margin, margin, renderW, renderH);
      pdf.save(`MA_BISHALAXMI_ENTERPRISE_${docNumber || 'ADVANCE'}.pdf`);
    } catch (err) {
      console.error('Enterprise Advance PDF error:', err);
      alert('Could not download PDF. You can click Print and choose "Save as PDF".');
    } finally {
      setDownloading(false);
    }
  };

  const handleShareWhatsApp = () => {
    const rawMobile = partyMobile ? String(partyMobile).replace(/\D/g, '') : '';
    const cleanMobile = rawMobile.length >= 10 ? rawMobile.slice(-10) : '';

    const text = isMahajon
      ? `*MA BISHALAXMI ENTERPRISE*
Kakdwip (Rakshaskhali High School Bazar) • Mob: 8348451793 / 9735647486

Namaskar *${partyName || 'Mahajon'}*,
We have recorded an Advance Payment given to you:

Voucher No: *${docNumber}*
Date: ${formattedDate} ${formattedTime}
Advance Paid: *₹${Number(advance.amount || 0).toLocaleString('en-IN')}* (${advance.paymentMethod || 'CASH'})
${advance.purpose ? `Purpose: ${advance.purpose}\n` : ''}${currentAvailBalance !== null ? `Unadjusted Advance Balance: *₹${currentAvailBalance.toLocaleString('en-IN')}*\n` : ''}
_This advance will be adjusted against our upcoming stock purchases._`
      : `*MA BISHALAXMI ENTERPRISE*
Building Materials, Paddy & General Suppliers • Mob: 8348451793 / 9735647486

Namaskar *${partyName || 'Customer'}*,
Your Advance Deposit Receipt has been recorded:

Receipt No: *${docNumber}*
Date: ${formattedDate} ${formattedTime}
Advance Received: *₹${Number(advance.amount || 0).toLocaleString('en-IN')}* (${advance.paymentMethod || 'CASH'})
${advance.purpose ? `Purpose: ${advance.purpose}\n` : ''}${currentAvailBalance !== null ? `Available Advance Balance: *₹${currentAvailBalance.toLocaleString('en-IN')}*\n` : ''}
_This advance amount can be adjusted against your future purchases._`;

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
          #enterprise-advance-printable-root,
          #enterprise-advance-printable-root * {
            visibility: visible !important;
          }
          #enterprise-advance-printable-root {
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
          #thermal-enterprise-advance {
            width: 76mm !important;
            max-width: 76mm !important;
            padding: 2mm !important;
            margin: 0 !important;
            border: none !important;
            box-shadow: none !important;
          }
          #computerized-enterprise-advance {
            box-shadow: none !important;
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
        <div className="flex flex-wrap items-center justify-between px-4 sm:px-5 py-3.5 bg-slate-50 border-b border-slate-200 print:hidden gap-3">
          <div className="flex items-center gap-2">
            <div className={`w-8 h-8 rounded-lg text-white flex items-center justify-center font-bold shadow-xs ${isMahajon ? 'bg-amber-600' : 'bg-emerald-700'}`}>
              <Wallet className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-bold text-slate-900 text-sm">
                {isMahajon ? 'YOU SENT ADVANCE — MAHAJON VOUCHER' : 'YOU RECEIVED ADVANCE — CUSTOMER RECEIPT'}
              </h2>
              <span className="text-[11px] text-slate-700 font-mono font-bold">
                {isMahajon ? 'Voucher No:' : 'Receipt No:'} {docNumber}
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
                    ? 'bg-white text-emerald-900 shadow-2xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <FileText className="w-3.5 h-3.5 text-emerald-600" />
                <span>A4 Voucher</span>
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
                  className="border-slate-300 bg-white text-slate-800 hover:bg-slate-100"
                >
                  {downloading ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Download className="w-4 h-4 mr-1" />}
                  PDF
                </Button>
              )}

              <Button size="sm" onClick={handlePrint} className="bg-emerald-700 hover:bg-emerald-800 text-white">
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
          id="enterprise-advance-printable-root"
          className="p-2.5 sm:p-6 bg-slate-100/70 max-h-[82vh] overflow-y-auto overflow-x-auto print:max-h-none print:overflow-visible print:p-0 print:bg-white flex justify-start sm:justify-center"
        >
          {printFormat === 'COMPUTERIZED' && (
            <div
              id="computerized-enterprise-advance"
              className="w-full min-w-[300px] max-w-[740px] bg-white border-2 border-emerald-900 shadow-xl p-4 sm:p-7 text-slate-900"
              style={{ fontFamily: "'Inter', 'Hind Siliguri', sans-serif" }}
            >
              <div className="text-center pb-3 border-b-2 border-emerald-800">
                <div className="text-[11px] font-bold text-slate-700">
                  মা বিশালাক্ষী এন্টারপ্রাইজ • Building Materials, Paddy &amp; General Suppliers
                </div>
                <h1 className="text-2xl font-black text-emerald-950 tracking-wide uppercase mt-0.5">
                  MA BISHALAXMI ENTERPRISE
                </h1>
                <p className="text-xs font-semibold text-slate-700 mt-0.5">
                  Prop. Biplab Maity / Mgr. Pankaj Maity • Mob: 8348451793 / 9735647486 / 8927797623
                </p>
                <p className="text-xs text-slate-600">Rakshaskhali High School Bazar, South 24 Parganas - 743371</p>
              </div>

              <div className={`text-center my-3 py-1.5 border ${isMahajon ? 'bg-amber-50 border-amber-700 text-amber-950' : 'bg-emerald-50 border-emerald-800 text-emerald-950'}`}>
                <span className="font-black text-sm tracking-widest uppercase">
                  {isMahajon
                    ? 'YOU SENT ADVANCE • MAHAJON PAYMENT VOUCHER'
                    : 'YOU RECEIVED ADVANCE • CUSTOMER DEPOSIT RECEIPT'}
                </span>
              </div>

              <table className="w-full border-collapse border border-slate-700 text-xs mb-4">
                <tbody>
                  <tr>
                    <td className="border border-slate-700 p-2 w-1/2">
                      <span className="font-semibold text-slate-600">
                        {isMahajon ? 'Mahajon Name: ' : 'Customer Name: '}
                      </span>
                      <span className="font-bold text-slate-900">{partyName}</span>
                    </td>
                    <td className="border border-slate-700 p-2 w-1/2">
                      <span className="font-semibold text-slate-600">
                        {isMahajon ? 'Voucher No.: ' : 'Receipt No.: '}
                      </span>
                      <span className="font-mono font-bold text-slate-900">{docNumber}</span>
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-slate-700 p-2">
                      <span className="font-semibold text-slate-600">Address: </span>
                      <span className="text-slate-900">{partyAddress}</span>
                    </td>
                    <td className="border border-slate-700 p-2">
                      <span className="font-semibold text-slate-600">Date &amp; Time: </span>
                      <span className="text-slate-900">{formattedDate} {formattedTime}</span>
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-slate-700 p-2">
                      <span className="font-semibold text-slate-600">Mobile: </span>
                      <span className="font-mono text-slate-900">{partyMobile || '—'}</span>
                    </td>
                    <td className="border border-slate-700 p-2">
                      <span className="font-semibold text-slate-600">
                        {isMahajon ? 'Paid By (Staff/Owner): ' : 'Received By: '}
                      </span>
                      <span className="font-semibold text-slate-900">{recordedByName || '—'}</span>
                    </td>
                  </tr>
                </tbody>
              </table>

              <div className="border border-slate-700 p-4 bg-slate-50/40 space-y-2 text-xs">
                <div className="flex justify-between items-center border-b border-slate-300 pb-2">
                  <span className="font-bold text-slate-700 uppercase">
                    {isMahajon ? 'You Sent Advance (To Mahajon):' : 'You Received Advance (From Customer):'}
                  </span>
                  <span className={`text-xl font-black font-mono ${isMahajon ? 'text-amber-800' : 'text-emerald-800'}`}>
                    ₹{Number(advance.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="text-slate-800">
                  <span className="font-bold">Amount in Words: </span>
                  <span className="font-semibold">{numberToWordsClean(Math.round(Number(advance.amount || 0)))}</span>
                </div>
                <div className="flex flex-wrap gap-6 pt-1 text-slate-700">
                  <span><strong>Payment Mode:</strong> {advance.paymentMethod || 'CASH'}</span>
                  {advance.transactionRef && (
                    <span><strong>Ref / UTR:</strong> <span className="font-mono">{advance.transactionRef}</span></span>
                  )}
                  {advance.purpose && (
                    <span><strong>Purpose:</strong> {advance.purpose}</span>
                  )}
                </div>
                {advance.notes && (
                  <div className="text-slate-600 pt-1"><strong>Notes:</strong> {advance.notes}</div>
                )}
                {currentAvailBalance !== null && (
                  <div className="mt-2 pt-2 border-t border-slate-300 flex justify-between items-center text-xs bg-white px-3 py-1.5 rounded border">
                    <span className="font-semibold text-slate-800">
                      {isMahajon ? 'Current Advance Held by Mahajon:' : 'Current Unredeemed Customer Advance:'}
                    </span>
                    <span className="font-mono font-black text-emerald-800">
                      ₹{currentAvailBalance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                )}
              </div>

              <div className="mt-10 pt-2 flex justify-between text-xs">
                <div className="w-44 border-t border-slate-800 text-center pt-1.5 font-semibold">
                  {isMahajon ? 'Mahajon / Supplier Sign' : 'Customer Signature'}
                </div>
                <div className="w-48 text-center">
                  {recordedByName && (
                    <div className="text-[10px] text-slate-600 mb-1">
                      Recorded By: <strong>{recordedByName}</strong>
                    </div>
                  )}
                  <div className="border-t border-slate-800 pt-1.5 font-semibold">
                    Ma Bishalaxmi Enterprise
                  </div>
                </div>
              </div>
            </div>
          )}

          {printFormat === 'THERMAL' && (
            <div
              id="thermal-enterprise-advance"
              className="w-full max-w-[340px] bg-white border border-slate-300 shadow-md p-4 text-slate-900 font-mono text-[11px] leading-tight print:shadow-none print:border-none print:p-2 print:max-w-none print:w-[78mm] print:m-0"
              style={{ fontFamily: "'Courier New', Courier, monospace" }}
            >
              <div className="text-center pb-2 border-b-2 border-dashed border-slate-800">
                <div className="text-xs font-black uppercase">MA BISHALAXMI ENTERPRISE</div>
                <div className="text-[9px]">Rakshaskhali High School Bazar, S24PGS</div>
                <div className="text-[9px] font-bold">Mob: 8348451793 / 9735647486</div>
                <div className="text-[10px] mt-1 font-black uppercase border border-slate-800 py-0.5">
                  {isMahajon ? '*** YOU SENT ADVANCE (MAHAJON) ***' : '*** YOU RECEIVED ADVANCE (CUSTOMER) ***'}
                </div>
              </div>

              <div className="py-2 border-b border-dashed border-slate-800 text-[10px] space-y-1">
                <div className="flex justify-between">
                  <span>{isMahajon ? 'VOUCHER NO:' : 'RECEIPT NO:'}</span>
                  <span className="font-bold">{docNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span>DATE:</span>
                  <span>{formattedDate} {formattedTime}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>{isMahajon ? 'MAHAJON:' : 'CUSTOMER:'}</span>
                  <span className="font-bold text-right">{partyName}</span>
                </div>
                {partyMobile && (
                  <div className="flex justify-between">
                    <span>MOBILE:</span>
                    <span>{partyMobile}</span>
                  </div>
                )}
                {partyAddress !== '—' && (
                  <div className="flex justify-between gap-2">
                    <span>ADDRESS:</span>
                    <span className="text-right">{partyAddress}</span>
                  </div>
                )}
                {recordedByName && (
                  <div className="flex justify-between">
                    <span>BY:</span>
                    <span className="font-bold">{recordedByName}</span>
                  </div>
                )}
              </div>

              <div className="py-2.5 border-b border-dashed border-slate-800 space-y-1">
                <div className="flex justify-between text-xs font-black">
                  <span>{isMahajon ? 'YOU SENT ADV:' : 'YOU RCVD ADV:'}</span>
                  <span>₹{Number(advance.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                </div>
                <div className="flex justify-between text-[10px]">
                  <span>MODE:</span>
                  <span className="font-bold uppercase">{advance.paymentMethod || 'CASH'}</span>
                </div>
                {advance.purpose && (
                  <div className="text-[10px] pt-0.5">
                    <span className="font-bold">PURPOSE:</span> {advance.purpose}
                  </div>
                )}
                {currentAvailBalance !== null && (
                  <div className="flex justify-between text-[10px] pt-1 border-t border-dotted border-slate-400 font-bold">
                    <span>AVAIL ADVANCE BAL:</span>
                    <span>₹{currentAvailBalance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                  </div>
                )}
              </div>

              <div className="mt-5 pt-3 border-t border-dashed border-slate-600 flex justify-between text-[9px]">
                <div className="w-[45%] border-t border-dotted border-slate-600 text-center pt-1">
                  {isMahajon ? 'Mahajon Sign' : 'Customer Sign'}
                </div>
                <div className="w-[45%] border-t border-dotted border-slate-600 text-center pt-1 font-bold">
                  Authorized Sign
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default EnterpriseAdvancePrintModal;
