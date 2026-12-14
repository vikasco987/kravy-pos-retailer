"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

interface MobileBottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
  maxWidthClass?: string;
  zIndexClass?: string;
  mobileFullScreen?: boolean;
  asForm?: boolean;
  onSubmit?: (e: React.FormEvent) => void;
}

export function MobileBottomSheet({
  open,
  onClose,
  title,
  subtitle,
  icon,
  footer,
  children,
  maxWidthClass = "md:max-w-[680px]",
  zIndexClass = "z-[9999]",
  mobileFullScreen = false,
  asForm = false,
  onSubmit,
}: MobileBottomSheetProps) {
  const [dragY, setDragY] = useState(0);
  const startYRef = useRef<number | null>(null);

  useEffect(() => {
    if (!open) {
      setDragY(0);
      return;
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  if (!open || typeof document === "undefined") return null;

  const handleTouchStart = (e: React.TouchEvent) => {
    startYRef.current = e.touches[0].clientY;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (startYRef.current === null) return;
    const delta = e.touches[0].clientY - startYRef.current;
    if (delta > 0) {
      setDragY(delta);
    }
  };

  const handleTouchEnd = () => {
    if (dragY > 90) {
      onClose();
    }
    setDragY(0);
    startYRef.current = null;
  };

  const ContainerTag = asForm ? "form" : "div";

  return createPortal(
    <div
      className={`fixed inset-0 ${zIndexClass} bg-black/50 backdrop-blur-xs flex items-end md:items-center justify-center p-0 md:p-4 transition-opacity duration-200`}
      onClick={onClose}
    >
      <ContainerTag
        {...(asForm ? { onSubmit } : {})}
        onClick={(e: React.MouseEvent) => e.stopPropagation()}
        style={{
          transform: dragY > 0 ? `translateY(${dragY}px)` : undefined,
          transition: dragY > 0 ? "none" : "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
        className={`bg-white w-full ${maxWidthClass} ${
          mobileFullScreen
            ? "h-[100dvh] max-h-[100dvh] rounded-none border-0 md:h-auto md:max-h-[90vh] md:rounded-2xl md:border md:border-slate-200"
            : "rounded-t-3xl md:rounded-2xl max-h-[92dvh] md:max-h-[90vh] border border-slate-200"
        } flex flex-col shadow-2xl overflow-hidden`}
      >
        {/* Mobile Drag Handle */}
        {!mobileFullScreen && (
          <div
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            className="md:hidden flex justify-center pt-2.5 pb-1 cursor-grab active:cursor-grabbing shrink-0"
          >
            <div className="w-10 h-1.5 rounded-full bg-slate-300" />
          </div>
        )}

        {/* Sticky Header */}
        <div
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          className="px-5 md:px-6 py-3.5 md:py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70 shrink-0"
        >
          <div className="flex items-center gap-3 min-w-0">
            {icon && <div className="shrink-0">{icon}</div>}
            <div className="min-w-0">
              <div className="text-base font-black text-slate-900 truncate">{title}</div>
              {subtitle && <div className="text-xs text-slate-500 truncate">{subtitle}</div>}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-5 md:p-6 space-y-5 overflow-y-auto flex-1 overscroll-contain">
          {children}
        </div>

        {/* Sticky Footer */}
        {footer && (
          <div className="px-5 md:px-6 py-3.5 md:py-4 border-t border-slate-100 bg-slate-50/90 flex items-center justify-end gap-2.5 shrink-0 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
            {footer}
          </div>
        )}
      </ContainerTag>
    </div>,
    document.body
  );
}
