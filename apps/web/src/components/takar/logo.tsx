/** Logo TakarUntung: takaran (gelas ukur) dengan garis emas laba. Dibuat sendiri. */
export function Logo({ className = "h-8 w-8", inverted = false }: { className?: string; inverted?: boolean }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect x="1" y="1" width="30" height="30" rx="9" fill={inverted ? "#133A59" : "#0B2A43"} />
      <path d="M10 8 h12 l-1.6 16.2 a2 2 0 0 1 -2 1.8 h-4.8 a2 2 0 0 1 -2 -1.8 Z" fill="none" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
      <path d="M11.3 17 h9.4 l-0.8 7.2 a1 1 0 0 1 -1 0.8 h-5.8 a1 1 0 0 1 -1 -0.8 Z" fill="#0E7C86" />
      <path d="M11 14 h10" stroke="#F2B84B" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M13 10.8 h2 M13 20 h1.6" stroke="#CFEDEF" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

export function Wordmark({ inverted = false }: { inverted?: boolean }) {
  return (
    <span className="flex items-center gap-2">
      <Logo inverted={inverted} />
      <span className={`font-display text-lg font-bold tracking-tight ${inverted ? "text-white" : "text-laut"}`}>
        Takar<span className={inverted ? "text-[#7FD3D9]" : "text-arus"}>Untung</span>
      </span>
    </span>
  );
}
