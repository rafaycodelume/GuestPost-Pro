export default function MetricBrand({ name }: { name: 'moz' | 'ahrefs' }) {
  const label = name === 'moz' ? 'Moz' : 'Ahrefs';
  return (
    <img
      src={`/brands/${name}.svg`}
      alt={label}
      title={label}
      width={name === 'moz' ? 26 : 16}
      height={name === 'moz' ? 8 : 16}
      className={`inline-block shrink-0 object-contain align-middle ${name === 'moz' ? 'h-2.5 w-[26px]' : 'h-4 w-4'}`}
      decoding="async"
    />
  );
}
