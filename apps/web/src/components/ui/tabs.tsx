"use client";

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  label,
}: {
  tabs: { value: T; label: string; count?: number }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="tablist" aria-label={label} className="flex w-fit max-w-full gap-1 overflow-x-auto rounded-2xl border border-garis/70 bg-permukaan/70 p-1 shadow-sm backdrop-blur">
      {tabs.map((t) => {
        const active = t.value === value;
        return (
          <button
            key={t.value}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(t.value)}
            className={`whitespace-nowrap rounded-xl px-3.5 py-1.5 text-sm font-semibold transition-all ${
              active ? "bg-dasar text-white shadow-md dark:bg-arus" : "text-teks-2 hover:bg-buih hover:text-laut"
            }`}
          >
            {t.label}
            {t.count !== undefined && <span className={`ml-1.5 rounded-full px-1.5 text-xs tabular ${active ? "bg-white/15 text-white" : "bg-laut/5 text-teks-2"}`}>{t.count}</span>}
          </button>
        );
      })}
    </div>
  );
}
