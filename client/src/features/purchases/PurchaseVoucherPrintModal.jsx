import React, { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Printer,
  X,
  Store,
  FileText,
  Calendar,
  Building2,
  Tag,
  Hash,
  Clock,
  CheckCircle2,
  GripHorizontal,
  RotateCcw
} from 'lucide-react';
import Button from '../../components/common/Button';
import { formatBillDateTime } from '../../utils/dateFormat';

const PurchaseVoucherPrintModal = ({ isOpen, onClose, purchase }) => {
  const { i18n } = useTranslation();
  const isBengali = i18n.language === 'bn';

  // Format: 'THERMAL' (80mm POS Billing Machine) or 'STANDARD' (A4 Commercial Purchase Invoice)
  const [printFormat, setPrintFormat] = useState('THERMAL');

  // Draggable Modal state
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef({ mouseX: 0, mouseY: 0, startX: 0, startY: 0 });

  useEffect(() => {
    if (!isOpen) {
      setPosition({ x: 0, y: 0 });
      setIsDragging(false);
    }
  }, [isOpen]);

  // Drag interaction listeners
  useEffect(() => {
    if (!isDragging) return;

    const originalUserSelect = document.body.style.userSelect;
    document.body.style.userSelect = 'none';

    const handleMouseMove = (e) => {
      const deltaX = e.clientX - dragStartRef.current.mouseX;
      const deltaY = e.clientY - dragStartRef.current.mouseY;

      const newX = dragStartRef.current.startX + deltaX;
      const newY = dragStartRef.current.startY + deltaY;

      const maxDistanceX = Math.max(80, (window.innerWidth / 2) - 80);
      const maxDistanceY = Math.max(80, (window.innerHeight / 2) - 60);
      const clampedX = Math.max(-maxDistanceX, Math.min(maxDistanceX, newX));
      const clampedY = Math.max(-maxDistanceY, Math.min(maxDistanceY, newY));

      setPosition({ x: clampedX, y: clampedY });
    };

    const handleTouchMove = (e) => {
      const touch = e.touches[0];
      if (!touch) return;
      const deltaX = touch.clientX - dragStartRef.current.mouseX;
      const deltaY = touch.clientY - dragStartRef.current.mouseY;

      const newX = dragStartRef.current.startX + deltaX;
      const newY = dragStartRef.current.startY + deltaY;

      const maxDistanceX = Math.max(80, (window.innerWidth / 2) - 80);
      const maxDistanceY = Math.max(80, (window.innerHeight / 2) - 60);
      const clampedX = Math.max(-maxDistanceX, Math.min(maxDistanceX, newX));
      const clampedY = Math.max(-maxDistanceY, Math.min(maxDistanceY, newY));

      setPosition({ x: clampedX, y: clampedY });
    };

    const handleEnd = () => {
      setIsDragging(false);
      document.body.style.userSelect = originalUserSelect;
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleEnd);
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('touchend', handleEnd);

    return () => {
      document.body.style.userSelect = originalUserSelect;
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleEnd);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleEnd);
    };
  }, [isDragging]);

  const handleMouseDown = (e) => {
    if (e.button !== 0) return;
    if (e.target.closest('button') || e.target.closest('input') || e.target.closest('a') || e.target.closest('select')) {
      return;
    }
    e.preventDefault();
    setIsDragging(true);
    dragStartRef.current = {
      mouseX: e.clientX,
      mouseY: e.clientY,
      startX: position.x,
      startY: position.y
    };
  };

  const handleTouchStart = (e) => {
    if (e.target.closest('button') || e.target.closest('input') || e.target.closest('a') || e.target.closest('select')) {
      return;
    }
    const touch = e.touches[0];
    if (!touch) return;
    setIsDragging(true);
    dragStartRef.current = {
      mouseX: touch.clientX,
      mouseY: touch.clientY,
      startX: position.x,
      startY: position.y
    };
  };

  const handleResetPosition = (e) => {
    e.stopPropagation();
    setPosition({ x: 0, y: 0 });
  };

  if (!isOpen || !purchase) return null;

  const handlePrint = () => {
    window.print();
  };

  const { formattedDate, formattedTime } = formatBillDateTime(purchase.purchaseDate, purchase.createdAt);

  // Support item array or single category
  const items = purchase.items && purchase.items.length > 0 ? purchase.items : [
    {
      categoryName: purchase.categoryName || purchase.categoryId?.name || 'Commodity Item',
      code: purchase.categoryId?.code || '',
      quantity: Number(purchase.quantity || 1),
      unit: purchase.unit || purchase.categoryId?.unit || 'Unit',
      unitRate: Number(purchase.unitRate || (purchase.quantity ? purchase.totalAmount / purchase.quantity : 0)),
      totalAmount: Number(purchase.totalAmount || 0)
    }
  ];

  const totalAmount = Number(purchase.totalAmount || items.reduce((sum, it) => sum + (it.totalAmount || 0), 0));
  const totalQty = items.reduce((sum, it) => sum + (it.quantity || 0), 0);
  const primaryUnit = items[0]?.unit || 'Unit';
  const primaryRate = items[0]?.unitRate?.toFixed(2) || '0.00';
  const isMoved = position.x !== 0 || position.y !== 0;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 print:p-0 print:bg-white print:static print:overflow-visible">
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
          #purchase-modal-drag-wrap {
            transform: none !important;
          }
          #purchase-voucher-printable-root,
          #purchase-voucher-printable-root * {
            visibility: visible !important;
          }
          #purchase-voucher-printable-root {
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
          #thermal-purchase-voucher {
            width: 76mm !important;
            max-width: 76mm !important;
            padding: 2mm !important;
            margin: 0 !important;
            border: none !important;
            box-shadow: none !important;
          }
          #standard-purchase-voucher {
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
            margin: ${printFormat === 'THERMAL' ? '2mm' : '6mm 8mm'};
          }
        }
      `}</style>
      {/* Draggable Modal Container */}
      <div
        id="purchase-modal-drag-wrap"
        style={{
          transform: `translate3d(${position.x}px, ${position.y}px, 0)`,
          transition: isDragging ? 'none' : 'transform 0.05s ease-out'
        }}
        className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden print:shadow-none print:border-none print:max-w-none print:w-full print:rounded-none"
      >
        {/* MODAL CONTROL HEADER (Draggable Handle, Hidden when printing) */}
        <div
          onMouseDown={handleMouseDown}
          onTouchStart={handleTouchStart}
          onDoubleClick={handleResetPosition}
          className={`flex flex-wrap items-center justify-between px-5 py-3.5 border-b border-slate-200 print:hidden gap-3 select-none ${isDragging ? 'cursor-grabbing bg-slate-100' : 'cursor-grab bg-slate-50'
            }`}
          title="Click and hold to drag window (Double-click to center)"
        >
          <div className="flex items-center gap-2">
            <GripHorizontal className="w-4 h-4 text-slate-400 shrink-0" />
            <Printer className="w-5 h-5 text-emerald-600 shrink-0" />
            <div>
              <h2 className="font-bold text-slate-800 text-sm">
                {isBengali ? 'ক্রয় ইনভয়েস প্রিন্ট' : 'Purchase Invoice Print'}
              </h2>
              <span className="text-[11px] text-slate-500 font-mono">
                {purchase.purchaseNumber}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Format Switcher */}
            <div className="flex bg-slate-200/80 p-0.5 rounded-lg text-xs font-medium">
              <button
                type="button"
                onClick={() => setPrintFormat('THERMAL')}
                className={`px-3 py-1.5 rounded-md flex items-center gap-1 ${printFormat === 'THERMAL'
                  ? 'bg-white text-slate-900 shadow-2xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
                  }`}
                title="80mm POS Thermal Receipt Format"
              >
                <Store className="w-3.5 h-3.5 text-emerald-600" />
                <span>{isBengali ? 'বিলিং মেশিন (POS 80mm)' : 'Billing Machine (POS)'}</span>
              </button>
              <button
                type="button"
                onClick={() => setPrintFormat('STANDARD')}
                className={`px-3 py-1.5 rounded-md flex items-center gap-1 ${printFormat === 'STANDARD'
                  ? 'bg-white text-slate-900 shadow-2xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
                  }`}
                title="Full A4 Commercial Purchase Invoice"
              >
                <FileText className="w-3.5 h-3.5 text-blue-600" />
                <span>{isBengali ? 'স্ট্যান্ডার্ড A4 ইনভয়েস' : 'Standard A4'}</span>
              </button>
            </div>

            <Button
              variant="primary"
              icon={Printer}
              onClick={handlePrint}
              size="sm"
            >
              {isBengali ? 'প্রিন্ট করুন (Print)' : 'Print Invoice'}
            </Button>

            {isMoved && (
              <button
                type="button"
                onClick={handleResetPosition}
                className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg"
                title="Reset window position to center"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg"
              aria-label="Close modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* PRINTABLE CONTAINER */}
        <div
          id="purchase-voucher-printable-root"
          className="p-4 sm:p-6 max-h-[82vh] overflow-y-auto print:max-h-none print:overflow-visible print:p-0 bg-slate-100/50 print:bg-white flex justify-center"
        >

          {/* ========================================================================= */}
          {/* 1. PROFESSIONAL POS BILLING MACHINE FORMAT (80mm THERMAL RECEIPT)         */}
          {/* ========================================================================= */}
          {printFormat === 'THERMAL' && (
            <div
              id="thermal-purchase-voucher"
              className="w-full max-w-[340px] bg-white border border-slate-300 shadow-md p-4 text-slate-900 font-mono text-[12px] leading-tight print:shadow-none print:border-none print:p-2 print:max-w-none print:w-[78mm] print:m-0"
              style={{ fontFamily: "'Courier New', Courier, monospace" }}
            >
              {/* Receipt Header (Matching Authentic Cash Memo) */}
              <div className="pb-2">
                {/* Top Strip: Inward Memo Tag & Phone Numbers */}
                <div className="flex justify-between items-start text-[10px] leading-tight pb-1 border-b border-dashed border-slate-400 mb-1.5">
                  <span className="px-1.5 py-0.5 rounded bg-emerald-900 text-white font-bold text-[9px] uppercase tracking-wider">
                    ক্রয় চালান / ইনভয়েস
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

              {/* Invoice Meta */}
              <div className="space-y-1 text-[11px]">
                <div className="flex justify-between">
                  <span>PURCHASE NO:</span>
                  <span className="font-bold">{purchase.purchaseNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span>INVOICE REF #:</span>
                  <span className="font-bold">{purchase.invoiceRefNumber || 'N/A'}</span>
                </div>
                <div className="flex justify-between">
                  <span>DATE &amp; TIME:</span>
                  <span>{formattedDate} {formattedTime}</span>
                </div>
                <div className="flex justify-between">
                  <span>SUPPLIER:</span>
                  <span className="font-bold truncate max-w-[170px]">
                    {purchase.supplierName || 'General Supplier / Local Procurement'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>RECEIVED BY:</span>
                  <span>{purchase.recordedBy?.name || 'Store Staff'}</span>
                </div>
                <div className="flex justify-between">
                  <span>STOCK STATUS:</span>
                  <span className="font-bold text-emerald-800">VERIFIED &amp; STOCKED</span>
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
                      <td className="py-1 px-1 text-center whitespace-nowrap font-bold">
                        {Number(it.quantity || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="py-1 px-1 text-right whitespace-nowrap">
                        ₹{Number(it.unitRate || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                      <td className="py-1 pl-1 text-right font-bold whitespace-nowrap">
                        ₹{Number(it.totalAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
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
                  <span className="font-bold">{items.length} (Qty: {Number(totalQty || 0).toLocaleString('en-IN')} {primaryUnit})</span>
                </div>
                <div className="flex justify-between text-xs font-bold pt-1 border-t border-dashed border-slate-400">
                  <span>GRAND TOTAL COST:</span>
                  <span className="font-extrabold text-sm">₹{totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                </div>
                {Number(purchase.advanceAdjusted || 0) > 0 && (
                  <div className="flex justify-between text-[11px] font-bold text-amber-800">
                    <span>MAHAJON ADV ADJUSTED:</span>
                    <span>-₹{Number(purchase.advanceAdjusted).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                  </div>
                )}
                {(purchase.mahajonId || Number(purchase.advanceAdjusted || 0) > 0 || Number(purchase.dueToMahajon || 0) > 0) && (
                  <>
                    <div className="flex justify-between text-[11px]">
                      <span>PAID ({purchase.paymentMode || 'CASH'}):</span>
                      <span className="font-bold">₹{Number(purchase.paidAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                    </div>
                    {Number(purchase.dueToMahajon || 0) > 0 && (
                      <div className="flex justify-between text-[11px] font-bold text-rose-700">
                        <span>DUE TO MAHAJON:</span>
                        <span>₹{Number(purchase.dueToMahajon).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                      </div>
                    )}
                  </>
                )}
                <div className="flex justify-between text-[10px] text-slate-600 pt-1">
                  <span>UNIT INWARD RATE:</span>
                  <span>₹{Number(primaryRate || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} / {primaryUnit}</span>
                </div>
              </div>

              {/* Notes */}
              {purchase.notes && (
                <div className="mt-2 pt-1 border-t border-dashed border-slate-400 text-[10px] text-slate-600">
                  <span>NOTE: {purchase.notes}</span>
                </div>
              )}

              {/* Signatures */}
              <div className="mt-6 pt-6 border-t border-dashed border-slate-600 flex justify-between text-[9px] text-center">
                <div className="border-t border-dotted border-slate-500 pt-1 w-[45%]">
                  Supplier / Transporter
                </div>
                <div className="border-t border-dotted border-slate-500 pt-1 w-[45%]">
                  Store Inward Sign
                </div>
              </div>

              {/* Barcode Simulation */}
              <div className="my-3 text-center">
                <div className="tracking-[2px] font-bold text-[10px] whitespace-nowrap py-1 inline-block border-y border-slate-800">
                  ||||| | |||| || |||||| | |||||
                </div>
                <div className="text-[8px] font-mono tracking-widest text-slate-500 mt-0.5">
                  *{purchase.purchaseNumber}*{purchase.invoiceRefNumber ? ` [REF: ${purchase.invoiceRefNumber}]` : ''}
                </div>
              </div>

              {/* Footer */}
              <div className="text-center text-[9px] text-slate-600 space-y-0.5 pt-1 border-t border-dashed border-slate-400">
                <div className="font-bold text-[10px] text-slate-800 uppercase">
                  *** GOODS RECEIVED IN GOOD CONDITION ***
                </div>
                <div className="font-bold text-[10px] text-slate-800">
                  *** ধন্যবাদ! পণ্য সঠিক অবস্থায় গৃহীত হয়েছে ***
                </div>
                <div className="text-[8px] text-slate-400 font-mono mt-1">
                  Generated by Ma Bishalaxmi Enterprise Management ERP
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* 2. STANDARD A4 COMMERCIAL PURCHASE INVOICE FORMAT                         */}
          {/* ========================================================================= */}
          {printFormat === 'STANDARD' && (
            <div
              id="standard-purchase-voucher"
              className="w-full max-w-xl bg-white border border-slate-200 shadow-md p-6 text-slate-800 text-xs print:shadow-none print:border-none print:p-4 print:max-w-none print:w-full"
            >
              {/* Header (Matching Authentic Cash Memo) */}
              <div className="border-b-2 border-slate-900 pb-4">
                {/* Top Strip: Memo Badge & Phone Numbers */}
                <div className="flex justify-between items-center text-xs pb-2 border-b border-slate-200 mb-3">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-800 text-white font-bold text-[11px] uppercase tracking-wider">
                      ক্রয় চালান / PURCHASE INVOICE
                    </span>
                    <span className="font-mono text-slate-600 font-bold">
                      #{purchase.purchaseNumber}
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
                    <span className="inline-block px-3 py-1 rounded text-xs font-bold uppercase tracking-wider bg-emerald-100 text-emerald-900 border border-emerald-300">
                      PURCHASE INVOICE / ক্রয় চালান
                    </span>
                    <p className="text-[11px] text-slate-500 font-mono mt-1">
                      Ref: <strong>{purchase.invoiceRefNumber || 'N/A'}</strong>
                    </p>
                    <p className="text-[11px] text-slate-500 font-mono">
                      {formattedDate} {formattedTime}
                    </p>
                  </div>
                </div>
              </div>

              {/* Supplier & Inward Details Box */}
              <div className="grid grid-cols-2 gap-4 my-4 p-3 bg-slate-50 rounded-xl border border-slate-200">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">
                    Supplier / Consignor Details:
                  </span>
                  <div className="font-bold text-slate-900 text-sm">
                    {purchase.supplierName || 'General Supplier / Local Procurement'}
                  </div>
                  <div className="text-slate-600 font-mono text-xs mt-0.5">
                    Supplier Bill Ref: <strong className="text-slate-800">{purchase.invoiceRefNumber || 'N/A'}</strong>
                  </div>
                  <div className="text-slate-500 text-[11px] mt-0.5">
                    Procurement: Direct Yard Inward
                  </div>
                </div>

                <div className="text-right">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">
                    Inward Verification:
                  </span>
                  <div className="text-slate-700">
                    Received By: <span className="font-bold text-slate-900">{purchase.recordedBy?.name || 'Store Staff'}</span>
                  </div>
                  <div className="text-slate-700">
                    Status: <span className="font-bold text-emerald-700 uppercase">COMPLETED &amp; STOCKED</span>
                  </div>
                  <div className="text-slate-500 text-[11px] mt-0.5">
                    Inventory: WAC Updated
                  </div>
                </div>
              </div>

              {/* Items Table */}
              <table className="w-full text-left text-xs border-collapse border border-slate-200 my-4">
                <thead className="bg-slate-100 text-slate-700 uppercase font-bold">
                  <tr className="border-b border-slate-300">
                    <th className="p-2.5">#</th>
                    <th className="p-2.5">Category / Item Description</th>
                    <th className="p-2.5 text-center">Unit</th>
                    <th className="p-2.5 text-right">Inward Qty</th>
                    <th className="p-2.5 text-right">Unit Rate (₹)</th>
                    <th className="p-2.5 text-right">Total Amount (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {items.map((it, idx) => (
                    <tr key={idx}>
                      <td className="p-2.5 text-slate-400 font-mono text-center">{idx + 1}</td>
                      <td className="p-2.5 font-bold text-slate-900">
                        <div>{it.categoryName}</div>
                        {it.code && <div className="text-[10px] font-normal text-slate-400 font-mono">Code: {it.code}</div>}
                      </td>
                      <td className="p-2.5 text-center text-slate-600">{it.unit}</td>
                      <td className="p-2.5 text-right font-bold text-slate-900">{Number(it.quantity || 0).toLocaleString('en-IN')}</td>
                      <td className="p-2.5 text-right font-mono">₹{Number(it.unitRate || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                      <td className="p-2.5 text-right font-bold font-mono text-slate-900">
                        ₹{Number(it.totalAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Summary Calculations */}
              <div className="grid grid-cols-2 gap-4 my-4 items-start">
                <div className="text-xs text-slate-600 space-y-1">
                  {purchase.notes && (
                    <div className="bg-slate-50 p-2 rounded border border-slate-200">
                      <strong className="text-slate-700">Remarks:</strong> {purchase.notes}
                    </div>
                  )}
                  <p className="text-[10px] text-slate-400">
                    * This purchase inward invoice automatically updates physical store stock and moving average valuation (WAC).
                  </p>
                </div>

                <div className="flex justify-end">
                  <div className="w-64 space-y-1.5 text-xs">
                    <div className="flex justify-between text-slate-600">
                      <span>Total Quantity:</span>
                      <span className="font-bold text-slate-900">{Number(totalQty || 0).toLocaleString('en-IN')} {primaryUnit}</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>Average Cost Rate:</span>
                      <span className="font-mono">₹{Number(primaryRate || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} / {primaryUnit}</span>
                    </div>
                    <div className="flex justify-between text-slate-900 font-extrabold text-sm border-t border-slate-300 pt-1.5 bg-emerald-50 p-2 rounded border border-emerald-200">
                      <span>Total Purchase Cost:</span>
                      <span className="font-mono text-emerald-800">
                        ₹{totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                    {Number(purchase.advanceAdjusted || 0) > 0 && (
                      <div className="flex justify-between text-amber-800 font-bold">
                        <span>Mahajon Advance Adjusted:</span>
                        <span className="font-mono">-₹{Number(purchase.advanceAdjusted).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                      </div>
                    )}
                    {(purchase.mahajonId || Number(purchase.advanceAdjusted || 0) > 0 || Number(purchase.dueToMahajon || 0) > 0) && (
                      <>
                        <div className="flex justify-between text-emerald-700 font-semibold">
                          <span>Paid ({purchase.paymentMode || 'CASH'}):</span>
                          <span className="font-mono">₹{Number(purchase.paidAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                        </div>
                        {Number(purchase.dueToMahajon || 0) > 0 && (
                          <div className="flex justify-between text-rose-700 font-bold">
                            <span>Due to Mahajon:</span>
                            <span className="font-mono">₹{Number(purchase.dueToMahajon).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Signatures & Footer */}
              <div className="grid grid-cols-2 gap-8 pt-8 border-t border-slate-200 mt-6">
                <div className="pt-8 border-t border-slate-400 text-center text-[10px] text-slate-600">
                  Supplier / Delivery Representative
                </div>
                <div className="pt-8 border-t border-slate-400 text-center text-[10px] text-slate-600">
                  Authorized Signatory / Ma Bishalaxmi Enterprise
                </div>
              </div>

              <div className="text-center text-[10px] text-slate-400 mt-6 border-t border-slate-100 pt-2">
                Thank you for your business! • ধন্যবাদ! • Ma Bishalaxmi Enterprise Management ERP
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
};

export default PurchaseVoucherPrintModal;
