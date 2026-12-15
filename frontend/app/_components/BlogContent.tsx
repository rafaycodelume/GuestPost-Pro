import type { ReactNode } from "react";

function inlineText(value: string, prefix: string): ReactNode[] {
  const pattern = /(\*\*[^*]+\*\*|\[[^\]]+\]\((?:https?:\/\/|\/)[^\s)]+\))/g;
  return value.split(pattern).filter(Boolean).map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**")) return <strong key={`${prefix}-${index}`}>{part.slice(2, -2)}</strong>;
    const link = part.match(/^\[([^\]]+)\]\(((?:https?:\/\/|\/)[^\s)]+)\)$/);
    if (link) return <a key={`${prefix}-${index}`} href={link[2]} className="font-semibold text-[#3D6428] underline underline-offset-4" target={link[2].startsWith("http") ? "_blank" : undefined} rel={link[2].startsWith("http") ? "noopener noreferrer" : undefined}>{link[1]}</a>;
    return part;
  });
}

export default function BlogContent({ content }: { content: string }) {
  const lines = content.replace(/\r/g, "").split("\n");
  const blocks: ReactNode[] = [];
  let paragraph: string[] = [];
  const flushParagraph = () => {
    if (!paragraph.length) return;
    const value = paragraph.join(" ");
    blocks.push(<p key={`p-${blocks.length}`} className="my-5 text-[16px] leading-8 text-[#46523F]">{inlineText(value, `p-${blocks.length}`)}</p>);
    paragraph = [];
  };

  lines.forEach((line, index) => {
    const trimmed = line.trim();
    if (!trimmed) { flushParagraph(); return; }
    const image = trimmed.match(/^!\[([^\]]*)\]\(((?:https:\/\/|\/)[^\s)]+)\)$/);
    const heading = trimmed.match(/^(#{1,3})\s+(.+)$/);
    const quote = trimmed.match(/^>\s+(.+)$/);
    const listItem = trimmed.match(/^[-*]\s+(.+)$/);
    if (image) {
      flushParagraph();
      blocks.push(<figure key={`img-${index}`} className="my-8 overflow-hidden rounded-2xl border border-[#E7E8D9] bg-[#F7F8F3]"><img src={image[2]} alt={image[1]} loading="lazy" className="max-h-[560px] w-full object-cover" />{image[1] && <figcaption className="px-4 py-2.5 text-center text-xs text-[#6D775F]">{image[1]}</figcaption>}</figure>);
    } else if (heading) {
      flushParagraph();
      const level = heading[1].length;
      const className = level === 1 ? "mt-10 text-3xl font-semibold tracking-tight" : level === 2 ? "mt-9 text-2xl font-semibold tracking-tight" : "mt-7 text-xl font-semibold tracking-tight";
      blocks.push(<h2 key={`h-${index}`} className={className}>{inlineText(heading[2], `h-${index}`)}</h2>);
    } else if (quote) {
      flushParagraph();
      blocks.push(<blockquote key={`q-${index}`} className="my-6 border-l-4 border-[#4F7D32] bg-[#F4F8F0] px-5 py-3 text-[16px] italic leading-7 text-[#46523F]">{inlineText(quote[1], `q-${index}`)}</blockquote>);
    } else if (listItem) {
      flushParagraph();
      blocks.push(<ul key={`li-${index}`} className="my-2 list-disc pl-6 text-[16px] leading-8 text-[#46523F]"><li>{inlineText(listItem[1], `li-${index}`)}</li></ul>);
    } else {
      paragraph.push(trimmed);
    }
  });
  flushParagraph();
  return <div className="blog-content">{blocks}</div>;
}
