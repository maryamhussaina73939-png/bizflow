import { productVisual } from "../lib/visual";
import { cn } from "../lib/utils";

export default function ProductTile({ name, className = "h-12 w-12 text-2xl" }: { name: string; className?: string }) {
  const v = productVisual(name);
  return <div aria-hidden className={cn("grid shrink-0 place-items-center rounded-xl", className)} style={{ background: `linear-gradient(135deg, ${v.from}, ${v.to})` }}>{v.emoji}</div>;
}
