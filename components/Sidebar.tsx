"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { logout } from "@/app/actions.ts";
import { CATEGORIES } from "@/lib/categories.ts";

type Item = { id: number; title: string; category: string };
const SHOWN = 8;

export function Sidebar({ site, editor, pages }: { site: string; editor: boolean; pages: Item[] }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  return (
    <nav className="side" aria-label="문서 메뉴">
      <div className="side-in">
        <div className="side-top">
          <Link className="brand" href="/">{site}</Link>
          <button className="btn menu-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? "메뉴 닫기" : "메뉴"}
          </button>
        </div>
        <div className={open ? "side-body open" : "side-body"}>
          <form action="/search" role="search">
            <input name="q" type="search" placeholder="문서 검색" aria-label="문서 검색" />
          </form>
          {editor && <Link className="btn new" href="/pages/new">새 문서</Link>}
          {CATEGORIES.map((c) => {
            const items = pages.filter((p) => p.category === c.slug);
            return (
              <details key={c.slug} open={items.length > 0}>
                <summary>{c.name}<span>{items.length}</span></summary>
                <ul>
                  {items.slice(0, SHOWN).map((p) => (
                    <li key={p.id}>
                      <Link href={`/pages/${p.id}`} title={p.title}
                        aria-current={path === `/pages/${p.id}` ? "page" : undefined}>{p.title}</Link>
                    </li>
                  ))}
                  <li><Link className="all" href={`/category/${c.slug}`}>{items.length ? "전체 보기" : "문서 없음"}</Link></li>
                </ul>
              </details>
            );
          })}
          <div className="foot">
            {editor ? <Link href="/trash">휴지통</Link> : <span>열람용</span>}
            <form action={logout}><button className="textbtn">로그아웃</button></form>
          </div>
        </div>
      </div>
    </nav>
  );
}
