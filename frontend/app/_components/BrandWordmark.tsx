type BrandWordmarkProps = { className?: string };

export default function BrandWordmark({ className = "" }: BrandWordmarkProps) {
  return (
    <span className={`inline-flex items-baseline gap-1.5 whitespace-nowrap ${className}`} aria-label="GuestPost Pro">
      <span className="font-extrabold tracking-[-0.065em] text-[#26351F]" style={{ fontFamily: "var(--font-plus-jakarta), Inter, sans-serif" }}>GuestPost</span>
      <span className="inline-flex translate-y-[-0.04em] items-center rounded-[5px] bg-[#4F7D32] px-[0.52em] py-[0.34em] font-bold leading-none tracking-[0.12em] text-white" style={{ fontFamily: "var(--font-inter), Inter, sans-serif", fontSize: "0.52em" }}>PRO</span>
    </span>
  );
}
