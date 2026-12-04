"use client";

import { Menu, X } from "lucide-react";

interface NavbarProps {
  isMobile?: boolean;
  onMenuToggle?: () => void;
  sidebarOpen?: boolean;
  profile?: any;
}

export default function Navbar({ onMenuToggle, sidebarOpen = false }: NavbarProps) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onMenuToggle?.();
      }}
      className="fixed top-3 left-3 z-50 bg-white/95 backdrop-blur-sm border border-slate-200 rounded-[10px] w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center cursor-pointer text-slate-800 hover:bg-slate-100 transition-all active:scale-95 shadow-md"
      aria-label="Toggle menu"
    >
      {sidebarOpen ? <X className="w-5 h-5 sm:w-6 sm:h-6" /> : <Menu className="w-5 h-5 sm:w-6 sm:h-6" />}
    </button>
  );
}
