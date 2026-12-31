import Link from "next/link";
import { AutoRefresh } from "@/components/AutoRefresh.tsx";
import { SheetTable } from "@/components/SheetTable.tsx";
import { today } from "@/lib/format.ts";
import { isDay, orderTabs, sheetRef, type Tab } from "@/lib/grid.ts";
import type { SheetView } from "@/lib/sheet.ts";

export function Sheet({ view, link, page, editor, connected, verb }: { view: SheetView | null; link: string; page: number; editor: boolean; connected: boolean; verb: string }) {
  const ref = sheetRef(link);
  if (!view || !ref) return <div className="wait"><p>구글 시트를 읽지 못했어요. 시트의 공유 설정이 “링크가 있는 모든 사용자”인지 확인해 주세요.</p><a className="btn" href={link} target="_blank" rel="noopener noreferrer">구글 시트 열기 ↗</a></div>;
  const { grid, tabs, gid, current } = view;
  const now = today();
  const days = grid.head[0]?.map((c) => isDay(c, now)) ?? [];
  const { near, all } = orderTabs(tabs, gid, now);
  const links = (list: Tab[]) => list.map((t) => <Link key={t.gid} href={`/pages/${page}?tab=${t.gid}`} aria-current={t.gid === gid ? "page" : undefined} scroll={false}>{t.name}</Link>);
  const name = tabs.find((t) => t.gid === gid)?.name ?? grid.title;
  return (
    <section className="sheet" aria-label={grid.title || "구글 시트"}>
      <AutoRefresh />
      <div className="sheet-bar">
        <h2>{name}{current && <em>이번 주</em>}</h2>
        <span className="muted">{connected ? "칸을 누르고 쓰면 구글 시트에도 바로 저장돼요" : "시트를 고치면 1분 안에 여기에도 바뀌어요"}</span>
        {editor && <Link className={connected ? "btn" : "btn primary"} href={`/pages/${page}/connect`}>{connected ? "연결 설정" : "여기서 바로 고치기 켜기"}</Link>}
        <a className="btn" href={`https://docs.google.com/spreadsheets/d/${ref.id}/edit#gid=${gid}`} target="_blank" rel="noopener noreferrer">구글 시트 열기 ↗</a>
      </div>
      {current === false && <p className="muted">이번 주 탭이 아직 없어서 가장 가까운 주를 보여 드려요.</p>}
      {tabs.length > 1 && (
        <nav className="tabs" aria-label="다른 탭">
          <div className="toc">{links(near)}</div>
          {all.length > near.length && <details key={gid}><summary>모든 주 보기</summary><div className="toc">{links(all)}</div></details>}
        </nav>
      )}
      {grid.notes.length > 0 && <div className="box info">{grid.notes.map((n) => <p key={n}>{n}</p>)}</div>}
      {grid.head.length > 0 && <SheetTable grid={grid} days={days} page={page} gid={gid} canEdit={connected} verb={verb} />}
    </section>
  );
}
