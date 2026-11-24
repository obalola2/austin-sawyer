import Link from "next/link";

/** "QuantFarming" in the demo theme: serif, green, "Farming" in gold. */
export default function DemoWordmark() {
  return (
    <Link href="/demo" aria-label="QuantFarming" className="d-wordmark">
      Quant<span>Farming</span>
    </Link>
  );
}
