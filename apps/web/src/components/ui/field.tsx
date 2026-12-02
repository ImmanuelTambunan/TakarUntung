import { forwardRef, useId } from "react";

interface FieldProps {
  label: string;
  error?: string;
  help?: React.ReactNode;
  children: (props: { id: string; "aria-invalid"?: boolean; "aria-describedby"?: string }) => React.ReactNode;
  className?: string;
}

/** Label terhubung ke input; galat tampil di bawah kolom (Bab VI). */
export function Field({ label, error, help, children, className = "" }: FieldProps) {
  const id = useId();
  const descId = `${id}-desc`;
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className="text-sm font-medium text-laut">
        {label}
      </label>
      {children({ id, "aria-invalid": error ? true : undefined, "aria-describedby": error || help ? descId : undefined })}
      {error ? (
        <p id={descId} className="text-sm text-rugi">
          {error}
        </p>
      ) : help ? (
        <p id={descId} className="text-xs text-teks-2">
          {help}
        </p>
      ) : null}
    </div>
  );
}

const inputBase =
  "h-11 w-full rounded-xl border bg-white px-3 text-base text-teks shadow-[inset_0_1px_2px_rgb(11_42_67/0.04)] placeholder:text-teks-2/60 transition-all hover:border-teks-2/40 focus:outline-none focus:ring-4 focus:ring-arus/15 disabled:bg-buih aria-[invalid=true]:border-rugi aria-[invalid=true]:focus:ring-rugi/20";

export const Input = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement> & { suffix?: string; prefix?: string }>(
  function Input({ className = "", suffix, prefix, ...rest }, ref) {
    if (!suffix && !prefix) return <input ref={ref} className={`${inputBase} border-garis focus:border-arus ${className}`} {...rest} />;
    return (
      <div className="relative">
        {prefix && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-teks-2">{prefix}</span>}
        <input
          ref={ref}
          className={`${inputBase} tabular border-garis focus:border-arus ${prefix ? "pl-10" : ""} ${suffix ? (suffix.length > 2 ? "pr-14" : "pr-9") : ""} ${className}`}
          {...rest}
        />
        {suffix && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-teks-2">{suffix}</span>}
      </div>
    );
  },
);

export const Select = forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(function Select(
  { className = "", children, ...rest },
  ref,
) {
  return (
    <select ref={ref} className={`${inputBase} border-garis pr-8 focus:border-arus ${className}`} {...rest}>
      {children}
    </select>
  );
});

/** Mengubah isian teks menjadi angka; string kosong menjadi undefined. */
export function toNum(v: string): number | undefined {
  if (v.trim() === "") return undefined;
  const n = Number(v.replace(",", "."));
  return Number.isFinite(n) ? n : undefined;
}
