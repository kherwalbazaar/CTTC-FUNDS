"use client";

import type { ReactNode } from "react";

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  icon: ReactNode;
  onBack: () => void;
}

export function PageHeader({
  title,
  subtitle = "Group Fund Management",
  icon,
  onBack,
}: PageHeaderProps) {
  return (
    <div className="bg-[#e6f0ff] border-b border-blue-200/80 px-3.5 sm:px-6 py-3">
      <div className="max-w-5xl mx-auto flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to dashboard"
            className="p-1.5 rounded-xl bg-white hover:bg-blue-50 text-[#0a2c7a] border border-blue-200 shadow-2xs transition cursor-pointer shrink-0"
          >
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              viewBox="0 0 24 24"
            >
              <path d="M19 12H5M12 19l-7-7 7-7" />
            </svg>
          </button>

          <span className="w-9 h-9 rounded-xl bg-gradient-to-b from-[#1e73f0] to-[#0846b8] text-white flex items-center justify-center shrink-0 shadow-xs">
            {icon}
          </span>

          <div className="leading-tight truncate">
            <h2 className="text-base sm:text-lg font-normal italic text-[#0a2c7a] tracking-tight truncate">
              {title}
            </h2>
            <div className="text-[11px] font-light text-[#15459e] truncate">
              {subtitle}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
