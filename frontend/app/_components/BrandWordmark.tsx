type BrandWordmarkProps = { className?: string };

export default function BrandWordmark({ className = "" }: BrandWordmarkProps) {
  return (
    <span className={`inline-flex items-baseline whitespace-nowrap ${className}`} aria-label="Guest Postings">
      <span className="font-extrabold tracking-[-0.065em] text-[#26351F]" style={{ fontFamily: "var(--font-plus-jakarta), Inter, sans-serif" }}>Guest Postings</span>
    </span>
  );
}
