import { forwardRef } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "gold";
type Size = "sm" | "md" | "lg";

const variants: Record<Variant, string> = {
  primary: "bg-arus text-white shadow-sm hover:bg-arus-700 hover:shadow-glow disabled:bg-arus/50 disabled:shadow-none",
  secondary: "bg-permukaan text-laut border border-garis shadow-sm hover:border-arus hover:text-arus disabled:text-teks-2/50",
  ghost: "text-teks-2 hover:bg-laut/5 hover:text-laut",
  danger: "bg-rugi text-white hover:bg-[#a83333] disabled:bg-rugi/50",
  gold: "bg-emas text-dasar shadow-sm hover:bg-[#e8a933] hover:shadow-[0_8px_24px_-8px_rgb(242_184_75/0.7)] disabled:bg-emas/50",
};

const sizes: Record<Size, string> = {
  sm: "h-8 px-3 text-sm gap-1.5",
  md: "h-10 px-4 text-sm gap-2",
  lg: "h-12 px-5 text-base gap-2",
};

export function buttonClass(variant: Variant = "primary", size: Size = "md", extra = "") {
  return `inline-flex items-center justify-center rounded-xl font-semibold transition-all duration-150 active:scale-[0.97] disabled:cursor-not-allowed disabled:active:scale-100 ${variants[variant]} ${sizes[size]} ${extra}`;
}

interface Props extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}

/** Tombol menampilkan putaran dan dinonaktifkan saat proses agar tidak terkirim ganda. */
export const Button = forwardRef<HTMLButtonElement, Props>(function Button(
  { variant = "primary", size = "md", loading, disabled, className = "", children, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      className={buttonClass(variant, size, className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
});

export function ButtonLink({
  href,
  variant = "primary",
  size = "md",
  className = "",
  children,
}: {
  href: string;
  variant?: Variant;
  size?: Size;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Link href={href} className={buttonClass(variant, size, className)}>
      {children}
    </Link>
  );
}
