import Link from "next/link";

/** "QuantFarming" — "Farming" carries the gold premium accent. */
export default function Wordmark({ className = "" }: { className?: string }) {
  return (
    <Link
      href="/"
      aria-label="QuantFarming home"
      className={`font-display text-[22px] font-bold tracking-tight text-text focus-ring rounded-md ${className}`}
    >
      Quant<span className="text-gold">Farming</span>
    </Link>
  );
}
