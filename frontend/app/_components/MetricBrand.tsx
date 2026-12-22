export default function MetricBrand({ name }: { name: 'moz' | 'ahrefs' }) {
  const label = name === 'moz' ? 'Moz' : 'Ahrefs';
  return (
    <img
      src={`/brands/${name}.svg`}
      alt={label}
      title={label}
      width={name === 'moz' ? 22 : 13}
      height={name === 'moz' ? 7 : 13}
      className={`inline-block shrink-0 object-contain align-middle ${name === 'moz' ? 'h-[8px] w-[22px]' : 'h-[13px] w-[13px]'}`}
      decoding="async"
    />
  );
}
