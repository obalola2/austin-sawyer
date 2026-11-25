import Link from "next/link";

/** "QuantFarming" in the cream theme: serif, green, "Farming" in gold. */
export default function CreamWordmark() {
  return (
    <Link href="/" aria-label="QuantFarming" className="d-wordmark">
      Quant<span>Farming</span>
    </Link>
  );
}
