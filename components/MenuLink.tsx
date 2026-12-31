import Link from "next/link";
import { sheetRef } from "@/lib/grid.ts";
import type { PageItem } from "@/lib/pages.ts";

export function MenuLink({ page, soon = "준비 중" }: { page: PageItem; soon?: string }) {
  const out = page.link && !sheetRef(page.link);
  const inside = (
    <>
      <i aria-hidden="true">{page.icon || "📄"}</i>
      <span>{page.title}</span>
      {out && <em className="out" aria-label="새 창에서 열림">↗</em>}
      {page.fresh && <em className="new">새 글</em>}
      {page.empty && <em className="soon">{soon}</em>}
    </>
  );
  return out
    ? <a className="menu" href={page.link} target="_blank" rel="noopener noreferrer">{inside}</a>
    : <Link className="menu" href={`/pages/${page.id}`}>{inside}</Link>;
}
