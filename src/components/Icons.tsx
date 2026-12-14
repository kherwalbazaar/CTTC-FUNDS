import Image from "next/image";
import type { SVGProps } from "react";

export function GroupUsersIcon({
  className = "w-9 h-7 fill-white",
  ...props
}: SVGProps<SVGSVGElement>) {
  return (
    <svg className={className} viewBox="0 0 28 20" aria-hidden="true" {...props}>
      <circle cx="14" cy="6" r="3.5" />
      <path d="M7.5 17.5c0-3.3 2.9-5.8 6.5-5.8s6.5 2.5 6.5 5.8V19h-13v-1.5z" />
      <circle cx="6.5" cy="7.5" r="2.7" />
      <path d="M1.5 17.5c0-2.6 2.2-4.6 5-4.6 1 0 1.9.2 2.7.7-1.4 1.3-2.2 3-2.2 5V19h-5.5v-1.5z" />
      <circle cx="21.5" cy="7.5" r="2.7" />
      <path d="M26.5 17.5c0-2.6-2.2-4.6-5-4.6-1 0-1.9.2-2.7.7 1.4 1.3 2.2 3 2.2 5V19h5.5v-1.5z" />
    </svg>
  );
}

export function CommunityEmblem({
  className = "w-full h-full object-contain",
}: {
  className?: string;
}) {
  return (
    <Image
      src="/icons/cttc-funds-192.png"
      alt="CTTC FUNDS"
      width={64}
      height={64}
      unoptimized
      className={className}
    />
  );
}

export function MoneyBagIcon({
  className = "w-8 h-8 fill-white",
  rupeeColor = "#15803d",
}: {
  className?: string;
  rupeeColor?: string;
}) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M9.5 4h5l1.5 2.5H8L9.5 4zM7 8h10c2.2 0 4 2.8 4 6.5S19.2 21 17 21H7c-2.2 0-4-2.8-4-6.5S4.8 8 7 8z" />
      <text
        x="12"
        y="17"
        textAnchor="middle"
        fill={rupeeColor}
        fontSize="8.5"
        fontWeight="900"
      >
        ₹
      </text>
    </svg>
  );
}

export function CalendarIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M16 2v4M8 2v4M3 10h18" />
    </svg>
  );
}

export function ChevronDownIcon({
  className = "w-3.5 h-3.5",
}: {
  className?: string;
}) {
  return (
    <svg
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.8"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function HamburgerIcon({ className = "w-7 h-7" }: { className?: string }) {
  return (
    <svg
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path d="M4 7h20M4 14h20M4 21h20" />
    </svg>
  );
}

export function TransactionsIcon({
  className = "w-5 h-5",
}: {
  className?: string;
}) {
  return (
    <svg
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <rect x="4" y="3" width="16" height="18" rx="2" />
      <path
        d="M8 8h8M8 12h6M8 16h4M15 16l2 2 3-3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ReportsBarIcon({
  className = "w-5 h-5 fill-current",
}: {
  className?: string;
}) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <rect x="4" y="13" width="3.5" height="7" rx="0.8" />
      <rect x="10.25" y="9" width="3.5" height="11" rx="0.8" />
      <rect x="16.5" y="5" width="3.5" height="15" rx="0.8" />
    </svg>
  );
}

export function LoanWalletIcon({ className = "w-5 h-5" }: { className?: string }) {
  return (
    <svg
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <rect x="3" y="6" width="18" height="13" rx="2.5" />
      <path d="M15 12h6v3h-6a1.5 1.5 0 0 1 0-3z" fill="currentColor" />
      <path d="M6 6l2.5-2.5h7L18 6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function LoanBagHandIcon({
  className = "w-5 h-5 shrink-0",
}: {
  className?: string;
}) {
  return (
    <svg className={className} viewBox="0 0 64 64" aria-hidden="true">
      {/* Green Money Bag */}
      <path
        d="M25.5 5c1.2 1.8 2.8 1.8 4 0 1.3 1.9 3.7 1.9 5 0 1.2 1.8 2.8 1.8 4 0l-2.3 8h-8.4L25.5 5z"
        fill="#359b45"
      />
      <path
        d="M27.8 13h8.4c6.6 3.5 10 9.6 8.5 15.8-1.2 4.9-6.2 7.2-12.7 7.2s-11.5-2.3-12.7-7.2c-1.5-6.2 1.9-12.3 8.5-15.8z"
        fill="#359b45"
      />
      {/* Yellow Ribbon Tie & Tails */}
      <path
        d="M26.5 13.5c3.5 1.2 7.5 1.2 11 0"
        fill="none"
        stroke="#fdd835"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path
        d="M27.2 14c-2.2 2.4-3.7 5.5-4.3 8.8M28.2 14.5c-1.5 4.4-2.1 9.5-1.7 14.5"
        fill="none"
        stroke="#fdd835"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      {/* White Dollar Symbol */}
      <text
        x="32.5"
        y="29"
        textAnchor="middle"
        fill="#ffffff"
        fontSize="14.5"
        fontWeight="800"
        fontFamily="system-ui, sans-serif"
      >
        $
      </text>

      {/* Open Hand */}
      <path
        d="M8 40l6.5-3.8c2.2-1.2 4.8-.9 6.7.7l5.8 4.8 13-6.2c2.2-1 4.8.2 5.3 2.5.4 1.8-.5 3.6-2.2 4.5l-12 6.2c3.2.5 8.5-1.8 13-4.1 2.2-1.1 4.9-.2 5.7 2 .7 1.8-.1 3.8-1.9 4.8L35 58.6c-2.8 1.5-6.1 1.6-9 .2L8 49.5V40z"
        fill="#f7ae3c"
      />
      {/* Subtle Palm Shadow */}
      <path
        d="M19 44.5c3.5 1.8 7.8 2.8 12.2 1.7l11.2-5.6"
        fill="none"
        stroke="#e39424"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      {/* Thumb Nail */}
      <ellipse
        cx="25.2"
        cy="43.8"
        rx="2.3"
        ry="1.7"
        transform="rotate(20 25.2 43.8)"
        fill="#fbd38d"
      />
    </svg>
  );
}

export function SettingsGearIcon({
  className = "w-5 h-5 fill-current",
}: {
  className?: string;
}) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M19.14 12.94c.04-.3.06-.61.06-.94s-.02-.64-.06-.94l2.03-1.58a.5.5 0 0 0 .12-.61l-1.92-3.32a.5.5 0 0 0-.6-.22l-2.39.96a7.03 7.03 0 0 0-1.62-.94l-.36-2.54a.48.48 0 0 0-.48-.41h-3.84a.48.48 0 0 0-.48.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96a.5.5 0 0 0-.6.22L2.74 8.87a.5.5 0 0 0 .12.61l2.03 1.58c-.04.3-.06.62-.06.94s.02.64.06.94l-2.03 1.58a.5.5 0 0 0-.12.61l1.92 3.32c.14.24.43.34.68.24l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.26.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .6-.22l1.92-3.32a.5.5 0 0 0-.12-.61l-2.01-1.58zM12 15.6A3.6 3.6 0 1 1 12 8.4a3.6 3.6 0 0 1 0 7.2z" />
    </svg>
  );
}

export function HandshakeIcon({
  className = "w-4 h-4",
}: {
  className?: string;
}) {
  return (
    <svg
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path d="m11 17 2 2a1 1 0 1 0 3-3" />
      <path d="m14 14 2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4" />
      <path d="m21 3 1 11h-2" />
      <path d="M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3" />
      <path d="M3 4h8" />
    </svg>
  );
}

export function ShieldLockIcon({
  className = "w-4 h-4",
}: {
  className?: string;
}) {
  return (
    <svg
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      <rect x="9" y="11" width="6" height="5" rx="1" />
      <path d="M10 11V9a2 2 0 1 1 4 0v2" />
    </svg>
  );
}

export function PlayStoreIcon({
  className = "w-4 h-4",
}: {
  className?: string;
}) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M3.61 1.814L13.793 12 3.61 22.186a1.75 1.75 0 0 1-.61-1.34V3.154c0-.517.224-.998.61-1.34z"
        fill="#32bbff"
      />
      <path
        d="M17.295 8.498L13.793 12l3.502 3.502 3.95-2.256c.96-.549.96-1.943 0-2.492l-3.95-2.256z"
        fill="#ffce00"
      />
      <path
        d="M3.61 22.186L13.793 12l3.502 3.502-12.56 7.175a1.68 1.68 0 0 1-1.125-.491z"
        fill="#f14336"
      />
      <path
        d="M3.61 1.814c.31-.271.737-.376 1.125-.154l12.56 7.175L13.793 12 3.61 1.814z"
        fill="#00d25b"
      />
    </svg>
  );
}

export function DownloadIcon({
  className = "w-4 h-4",
}: {
  className?: string;
}) {
  return (
    <svg
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        d="M12 3v12m0 0l-4-4m4 4l4-4M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
