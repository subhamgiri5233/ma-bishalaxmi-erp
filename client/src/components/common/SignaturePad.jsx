import React, { useRef, useState, useEffect } from 'react';
import { Eraser, Check, RotateCcw, PenTool } from 'lucide-react';
import { useTranslation } from 'react-i18next';

const SignaturePad = ({ onSave, initialData = '', height = 180, disabled = false }) => {
  const { t, i18n } = useTranslation();
  const canvasRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasSignature, setHasSignature] = useState(Boolean(initialData));
  const [history, setHistory] = useState([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Set internal resolution matching display size
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width || 400;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#0f172a'; // Slate-900

    if (initialData) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0);
        setHasSignature(true);
      };
      img.src = initialData;
    }
  }, [height, initialData]);

  const saveStateToHistory = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setHistory((prev) => [...prev, canvas.toDataURL()]);
  };

  const getCoordinates = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();

    if (e.touches && e.touches.length > 0) {
      return {
        x: e.touches[0].clientX - rect.left,
        y: e.touches[0].clientY - rect.top
      };
    }

    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    };
  };

  const startDrawing = (e) => {
    if (disabled) return;
    e.preventDefault();
    saveStateToHistory();

    const { x, y } = getCoordinates(e);
    const ctx = canvasRef.current.getContext('2d');
    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
  };

  const draw = (e) => {
    if (!isDrawing || disabled) return;
    e.preventDefault();

    const { x, y } = getCoordinates(e);
    const ctx = canvasRef.current.getContext('2d');
    ctx.lineTo(x, y);
    ctx.stroke();
    setHasSignature(true);
  };

  const stopDrawing = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    const canvas = canvasRef.current;
    if (canvas && onSave) {
      onSave(canvas.toDataURL('image/png'));
    }
  };

  const clearSignature = () => {
    if (disabled) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasSignature(false);
    setHistory([]);
    if (onSave) onSave('');
  };

  const undoSignature = () => {
    if (disabled || history.length === 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const lastState = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (lastState) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0);
        if (onSave) onSave(canvas.toDataURL('image/png'));
      };
      img.src = lastState;
    } else {
      setHasSignature(false);
      if (onSave) onSave('');
    }
  };

  return (
    <div className="w-full">
      <div className="relative border-2 border-dashed border-slate-300 rounded-xl bg-slate-50 overflow-hidden shadow-inner touch-none">
        <canvas
          ref={canvasRef}
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}
          onTouchStart={startDrawing}
          onTouchMove={draw}
          onTouchEnd={stopDrawing}
          className="w-full cursor-crosshair bg-white"
          style={{ height: `${height}px` }}
        />

        {/* Signing Guide Line */}
        <div className="absolute bottom-6 left-6 right-6 border-b border-slate-200 pointer-events-none flex justify-between text-[11px] text-slate-400">
          <span>{i18n.language === 'bn' ? 'গ্রাহকের স্বাক্ষর করুন (টাচ / মাউস)' : 'Customer Signature (Sign via Touch / Mouse)'}</span>
          <PenTool className="w-3.5 h-3.5 opacity-50" />
        </div>

        {/* Status Indicator */}
        {hasSignature && (
          <div className="absolute top-2 right-2 bg-emerald-100 text-emerald-800 text-[10px] font-semibold px-2 py-0.5 rounded-full flex items-center gap-1">
            <Check className="w-3 h-3" />
            <span>{i18n.language === 'bn' ? 'স্বাক্ষর গৃহীত' : 'Captured'}</span>
          </div>
        )}
      </div>

      {/* Action Controls */}
      <div className="flex items-center justify-between mt-2">
        <div className="text-xs text-slate-500">
          {hasSignature
            ? (i18n.language === 'bn' ? 'ডিজিটাল স্বাক্ষর সংরক্ষিত' : 'Signature recorded digitally')
            : (i18n.language === 'bn' ? 'টাচস্ক্রিন বা মাউস দিয়ে স্বাক্ষর করুন' : 'Draw with touch or mouse')}
        </div>
        <div className="flex gap-2">
          {history.length > 0 && (
            <button
              type="button"
              onClick={undoSignature}
              disabled={disabled}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{i18n.language === 'bn' ? 'পূর্বাবস্থায়' : 'Undo'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={clearSignature}
            disabled={disabled}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-rose-600 bg-white border border-rose-200 rounded-lg hover:bg-rose-50 transition-colors"
          >
            <Eraser className="w-3.5 h-3.5" />
            <span>{i18n.language === 'bn' ? 'মুছুন' : 'Clear'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default SignaturePad;

