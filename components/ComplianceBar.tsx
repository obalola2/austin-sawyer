import Link from "next/link";

export default function ComplianceBar() {
  return (
    <div className="border-b border-line bg-surface-2 text-center text-[12px] leading-snug text-faint px-4 py-2">
      Educational content only. Results shown are not typical and are not guaranteed.{" "}
      <Link href="/terms" className="link-quiet whitespace-nowrap">
        See disclosure
      </Link>
    </div>
  );
}
