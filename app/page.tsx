import Link from "next/link";
import { PageList } from "@/components/PageList.tsx";
import { requireViewer } from "@/lib/auth.ts";
import { formatDay, today } from "@/lib/format.ts";
import { listPages, upcomingDates } from "@/lib/pages.ts";

export default async function Home() {
  const role = await requireViewer("/");
  const [pages, dates] = await Promise.all([listPages(), upcomingDates()]);
  const pinned = pages.filter((p) => p.pinned);
  const recent = pages.filter((p) => !p.pinned).slice(0, 10);
  const now = today();
  return (
    <div className="wrap">
      <h1>학교 자료실</h1>
      <p className="muted">학교 주요 사항과 문서를 한곳에서 찾아보세요.</p>
      <div className="home">
        <div>
          {pinned.length > 0 && <><h2>고정된 안내</h2><PageList pages={pinned} empty="" /></>}
          <h2>최근 문서</h2>
          <PageList pages={recent}
            empty={pages.length ? "고정된 문서 외에 다른 문서가 없습니다." : role === "editor" ? "아직 문서가 없습니다. 메뉴의 새 문서로 첫 자료를 올려 보세요." : "아직 올라온 문서가 없습니다."} />
        </div>
        <div>
          <h2>다가오는 일정</h2>
          {dates.length ? (
            <ul className="dates">
              {dates.map((d, i) => (
                <li key={i}>
                  <b>{d.date === now ? "오늘" : (d.date.slice(0, 4) !== now.slice(0, 4) ? `${d.date.slice(0, 4)}년 ` : "") + formatDay(d.date)}</b>{" "}{d.label}
                  <Link href={`/pages/${d.id}`}><small>{d.title}</small></Link>
                </li>
              ))}
            </ul>
          ) : <p className="empty">예정된 일정이 없습니다.</p>}
        </div>
      </div>
    </div>
  );
}
