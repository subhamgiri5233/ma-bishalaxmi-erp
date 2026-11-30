import React, { useEffect, useState, useRef } from 'react';
import { X, GripHorizontal, RotateCcw } from 'lucide-react';

const Modal = ({ isOpen, onClose, title, subtitle, children, maxWidth = 'max-w-lg' }) => {
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef({ mouseX: 0, mouseY: 0, startX: 0, startY: 0 });

  // Reset window position whenever modal opens or closes
  useEffect(() => {
    if (!isOpen) {
      setPosition({ x: 0, y: 0 });
      setIsDragging(false);
    }
  }, [isOpen]);

  // Handle ESC key to close
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  // Drag interaction listeners (Mouse & Touch)
  useEffect(() => {
    if (!isDragging) return;

    const originalUserSelect = document.body.style.userSelect;
    document.body.style.userSelect = 'none';

    const handleMouseMove = (e) => {
      const deltaX = e.clientX - dragStartRef.current.mouseX;
      const deltaY = e.clientY - dragStartRef.current.mouseY;

      const newX = dragStartRef.current.startX + deltaX;
      const newY = dragStartRef.current.startY + deltaY;

      // Keep header visible within screen bounds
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
    // Only drag with left mouse button
    if (e.button !== 0) return;
    // Don't drag if clicking buttons, inputs, links, or form controls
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

  if (!isOpen) return null;

  const isMoved = position.x !== 0 || position.y !== 0;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex min-h-full items-center justify-center p-2.5 sm:p-4 text-center">
        {/* Backdrop (Lightened so background content is legible when modal is dragged aside) */}
        <div
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity"
          onClick={onClose}
        />

        {/* Draggable Modal Window Container */}
        <div
          style={{
            transform: typeof window !== 'undefined' && window.innerWidth >= 640
              ? `translate3d(${position.x}px, ${position.y}px, 0)`
              : 'none',
            transition: isDragging ? 'none' : 'transform 0.05s ease-out'
          }}
          className={`relative overflow-hidden rounded-2xl bg-white text-left shadow-2xl w-full ${maxWidth} my-2 sm:my-8 max-h-[94vh] flex flex-col`}
        >
          {/* Draggable Title Bar / Header */}
          <div
            onMouseDown={handleMouseDown}
            onTouchStart={handleTouchStart}
            onDoubleClick={handleResetPosition}
            className={`flex items-center justify-between border-b border-slate-100 px-4 sm:px-6 py-3.5 sm:py-4 select-none shrink-0 ${
              isDragging ? 'cursor-grabbing bg-slate-50' : 'cursor-grab bg-white'
            }`}
            title="Click and hold to move window (Double-click to center)"
          >
            <div className="flex items-center gap-2.5 min-w-0 pr-2">
              <GripHorizontal className="w-4 h-4 text-slate-400 shrink-0 hidden sm:block" />
              <div className="min-w-0 truncate">
                {title && <h3 className="text-sm sm:text-base font-semibold text-slate-800 truncate">{title}</h3>}
                {subtitle && <p className="text-xs text-slate-500 mt-0.5 truncate">{subtitle}</p>}
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {isMoved && (
                <button
                  type="button"
                  onClick={handleResetPosition}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 focus:outline-none hidden sm:block"
                  title="Reset window position to center"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 focus:outline-none"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Modal Form / Body */}
          <div className="px-4 sm:px-6 py-4 sm:py-5 overflow-y-auto">{children}</div>
        </div>
      </div>
    </div>
  );
};

export default Modal;

