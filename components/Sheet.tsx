import Link from "next/link";
import { AutoRefresh } from "@/components/AutoRefresh.tsx";
import { Menu } from "@/components/Menu.tsx";
import { SheetTable } from "@/components/SheetTable.tsx";
import { today } from "@/lib/format.ts";
import { isDay, sheetRef, sortTabs, type Tab } from "@/lib/grid.ts";
import type { SheetView } from "@/lib/sheet.ts";

export function Sheet({ view, link, page, editor, connected, booking, color, title, menu }: { title: React.ReactNode; menu: React.ReactNode; view: SheetView | null; link: string; page: number; editor: boolean; connected: boolean; booking: boolean; color: string }) {
  if (!view) return <><div className="sheet-bar">{title}<div className="side">{menu}</div></div><div className="wait"><p>구글 시트를 읽지 못했어요. 시트의 공유 설정이 “링크가 있는 모든 사용자”인지 확인해 주세요.</p><a className="btn" href={link} target="_blank" rel="noopener noreferrer">구글 시트 열기 ↗</a></div></>;
  const { grid, tabs, gid, current } = view;
  const now = today();
  const days = grid.head[0]?.map((c) => isDay(c, now)) ?? [];
  const { weeks, others } = sortTabs(tabs, now);
  const at = weeks.findIndex((t) => t.gid === gid);
  const thisWeek = current || days.some(Boolean);
  const name = tabs.find((t) => t.gid === gid)?.name ?? grid.title;
  const go = (t: Tab) => `/pages/${page}?tab=${t.gid}`;
  const step = (t: Tab | undefined, mark: string, what: string) => t
    ? <Link className="step" href={go(t)} scroll={false} aria-label={`${what}, ${t.name}`}>{mark}</Link>
    : <span className="step" aria-hidden="true">{mark}</span>;
  const bar = (
    <>
      {title}
      <div className="week-nav">
        {at >= 0 && step(weeks[at - 1], "‹", "앞 주")}
        {tabs.length > 1
          ? <Menu className="week" label={<h2>{name}</h2>}>{[...weeks, ...others].map((t) => <Link key={t.gid} href={go(t)} scroll={false} aria-current={t.gid === gid ? "page" : undefined}>{t.name}</Link>)}</Menu>
          : <h2>{name}</h2>}
        {at >= 0 && step(weeks[at + 1], "›", "다음 주")}
        {thisWeek ? <em>이번 주</em> : at >= 0 && current === null && <Link className="back" href={`/pages/${page}`} scroll={false}>이번 주로</Link>}
      </div>
      {editor && !connected && <Link className="btn primary" href={`/pages/${page}/connect`}>여기서 바로 고치기 켜기</Link>}
    </>
  );
  return (
    <section className="sheet" aria-label={grid.title || "구글 시트"} style={{ "--tint": color } as React.CSSProperties}>
      <AutoRefresh />
      {grid.head.length > 0
        ? <SheetTable bar={bar} menu={menu} grid={grid} today={now} page={page} gid={gid} canEdit={connected} booking={booking} />
        : <div className="sheet-bar">{bar}<div className="side">{menu}</div></div>}
      {current === false && <p className="muted">이번 주 탭이 아직 없어서 가장 가까운 주를 보여 드려요.</p>}
      {grid.notes.length > 0 && <div className="notes">{grid.notes.map((n) => <p key={n}>{n}</p>)}</div>}
    </section>
  );
}

/** 자주 쓰지 않는 단추를 모아 둔 메뉴 */
export function SheetMenu({ link, gid, page, editor, connected, children }: { link: string; gid?: string; page: number; editor: boolean; connected: boolean; children: React.ReactNode }) {
  const ref = sheetRef(link)!;
  return (
    <Menu className="dots" label={<span aria-hidden="true">⋯</span>} name="더 보기">
      <a href={`https://docs.google.com/spreadsheets/d/${ref.id}/edit#gid=${gid ?? ref.gid}`} target="_blank" rel="noopener noreferrer">구글 시트 열기 ↗</a>
      {editor && connected && <Link href={`/pages/${page}/connect`}>연결 설정</Link>}
      {children}
    </Menu>
  );
}
