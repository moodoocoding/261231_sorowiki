import Link from "next/link";
import { AutoRefresh } from "@/components/AutoRefresh.tsx";
import { today } from "@/lib/format.ts";
import { isDay, orderTabs, type Tab } from "@/lib/grid.ts";
import type { SheetView } from "@/lib/sheet.ts";

function Cell({ text }: { text: string }) {
  // "3-1 단원 이름"처럼 반으로 시작하면 반을 앞세웁니다.
  const [first, ...rest] = text.replace(/^(\d) ?- ?(\d)(?: *[/,]| )\s*(?=\S)/, "$1-$2\n").split("\n");
  return <>{first}{rest.length > 0 && <small>{rest.join(" ").replace(/(\d)-(?=\d)/g, "$1\u2011")}</small>}</>;
}

export function Sheet({ view, link, page }: { view: SheetView | null; link: string; page: number }) {
  const open = <a className="btn" href={view ? link.replace(/[?#].*$/, "") + `#gid=${view.gid}` : link} target="_blank" rel="noopener noreferrer">구글 시트에서 고치기 ↗</a>;
  if (!view) return <div className="wait"><p>구글 시트를 읽지 못했어요. 시트의 공유 설정이 “링크가 있는 모든 사용자”인지 확인해 주세요.</p>{open}</div>;
  const { grid, tabs, gid, current } = view;
  const now = today();
  const days = grid.head[0]?.map((c) => isDay(c, now)) ?? [];
  const { near, all } = orderTabs(tabs, gid, now);
  const links = (list: Tab[]) => list.map((t) => <Link key={t.gid} href={`/pages/${page}?tab=${t.gid}`} aria-current={t.gid === gid ? "page" : undefined} scroll={false}>{t.name}</Link>);
  return (
    <section className="sheet" aria-label={grid.title || "구글 시트"}>
      <AutoRefresh />
      <div className="sheet-bar">
        <h2>{tabs.find((t) => t.gid === gid)?.name ?? grid.title}{current && <em>이번 주</em>}</h2>
        <span className="muted">시트를 고치면 1분 안에 여기에도 바뀌어요</span>
        {open}
      </div>
      {current === false && <p className="muted">이번 주 탭이 아직 없어서 가장 가까운 주를 보여 드려요.</p>}
      {tabs.length > 1 && (
        <nav className="tabs" aria-label="다른 탭">
          <div className="toc">{links(near)}</div>
          {all.length > near.length && <details key={gid}><summary>모든 주 보기</summary><div className="toc">{links(all)}</div></details>}
        </nav>
      )}
      {grid.notes.length > 0 && <div className="box info">{grid.notes.map((n) => <p key={n}>{n}</p>)}</div>}
      {grid.head.length > 0 && (
        <div className="scroll">
          <table>
            <thead><tr>{grid.head[0].map((c, i) => <th key={i} className={days[i] ? "today" : undefined}>{c}{grid.head[1]?.[i] && <small>{grid.head[1][i]}</small>}</th>)}</tr></thead>
            <tbody>
              {grid.rows.map((r, i) => (
                <tr key={i}>{r.map((c, j) => j === 0
                  ? <th key={j} scope="row"><Cell text={c} /></th>
                  : <td key={j} className={[c && "on", days[j] && "today"].filter(Boolean).join(" ") || undefined}><Cell text={c} /></td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
