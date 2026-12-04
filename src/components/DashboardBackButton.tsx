'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { ChevronLeft } from 'lucide-react';

interface DashboardBackButtonProps {
  fallbackHref?: string;
  className?: string;
  title?: string;
}

export default function DashboardBackButton({
  fallbackHref = '/dashboard',
  className = '',
  title = 'Go back',
}: DashboardBackButtonProps) {
  const router = useRouter();

  const handleBack = () => {
    if (typeof window !== 'undefined' && window.history.length > 1) {
      router.back();
    } else {
      router.push(fallbackHref);
    }
  };

  return (
    <button
      type="button"
      onClick={handleBack}
      aria-label={title}
      title={title}
      className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-[var(--kravy-surface)] border border-[var(--kravy-border)] flex items-center justify-center text-[var(--kravy-text-primary)] hover:bg-[var(--kravy-bg-2)] hover:border-[#625BFA]/40 active:scale-95 transition-all shadow-sm shrink-0 ${className}`}
    >
      <ChevronLeft size={22} className="text-[var(--kravy-text-primary)]" />
    </button>
  );
}
