import Link from "next/link";
import { categoryName } from "@/lib/categories.ts";
import { formatDateTime } from "@/lib/format.ts";
import type { PageItem } from "@/lib/pages.ts";

export function PageList({ pages, empty }: { pages: PageItem[]; empty: string }) {
  if (!pages.length) return <p className="empty">{empty}</p>;
  return (
    <ul className="list">
      {pages.map((p) => (
        <li key={p.id}>
          <Link className="item" href={`/pages/${p.id}`}>
            <strong>{p.pinned && <span className="pin">고정</span>}{p.title}</strong>
            <small>{categoryName(p.category)}</small>
            {p.summary && <p>{p.summary}</p>}
            <small>{formatDateTime(p.updated_at)}</small>
          </Link>
        </li>
      ))}
    </ul>
  );
}
