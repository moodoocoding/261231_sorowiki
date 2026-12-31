import Link from "next/link";
import { makeStarterMenu } from "@/app/actions.ts";
import { Fold } from "@/components/Fold.tsx";
import { IntakeBox } from "@/components/IntakeBox.tsx";
import { MenuLink } from "@/components/MenuLink.tsx";
import { SchoolIcon } from "@/components/SchoolIcon.tsx";
import { requireViewer } from "@/lib/auth.ts";
import { categoryOf, columns, type Category } from "@/lib/categories.ts";
import { formatDay, today } from "@/lib/format.ts";
import { aiReady } from "@/lib/organizer.ts";
import { listPages, listTrash, PIN_MAX, upcomingDates, type PageItem } from "@/lib/pages.ts";
import { sheetRef } from "@/lib/grid.ts";
import { daysUntil } from "@/lib/schedule.ts";
import { siteContact, siteTitle } from "@/lib/site.ts";

export default async function Home() {
  const editor = (await requireViewer("/")) === "editor";
  const [pages, dates] = await Promise.all([listPages(), upcomingDates()]);
  const now = today();
  const untouched = editor && !pages.length && !(await listTrash()).length;

  const group = (c: Category) => {
    const items = pages.filter((p) => categoryOf(p.category).slug === c.slug);
    const notes = c.slug === "school" ? siteContact() : (c.note?.split("\n") ?? []);
    const ready = items.filter((p) => !p.empty), blank = items.filter((p) => p.empty);
    return (
      <Fold key={c.slug} name={c.name} count={ready.length ? `${ready.length}개` : "준비 중"} head={
        <h2 style={{ background: c.color }}>
          <span><span aria-hidden="true">{c.icon}</span> {c.name}</span>
          {editor && <Link href={`/category/${c.slug}`} aria-label={`${c.name} 묶음 정리하기`}>정리</Link>}
        </h2>
      }>
        {notes.length > 0 && <p className="info">{notes.map((n) => <span key={n}>{n}</span>)}</p>}
        {ready.map((p) => <MenuLink key={p.id} page={p} />)}
        {editor && blank.map((p) => <MenuLink key={p.id} page={p} soon="채우기" />)}
        {!editor && blank.length > 0 && (
          <details className="blank"><summary>준비 중 {blank.length}개</summary><p>{blank.map((p) => p.title).join(" · ")}</p></details>
        )}
        {!items.length && <p className="info">아직 안내가 없어요.</p>}
      </Fold>
    );
  };

  // 고정한 안내가 없으면 내용이 있는 안내를 앞에서부터 보여 줍니다.
  const usable = pages.filter((p) => !p.empty);
  const quick = (usable.some((p) => p.pinned) ? usable.filter((p) => p.pinned) : usable).slice(0, PIN_MAX);
  const hint = (p: PageItem) => {
    const next = dates.find((d) => d.id === p.id);
    return next ? `다음 일정 ${formatDay(next.date)} ${next.label}` : p.summary || (sheetRef(p.link) ? "구글 시트와 함께 바뀌는 표" : categoryOf(p.category).name);
  };
  const quickCard = (p: PageItem) => {
    const inside = <><i aria-hidden="true">{p.icon || "📄"}</i><b>{p.title}</b><span>{hint(p)}</span></>;
    const style = { background: categoryOf(p.category).color };
    return p.link && !sheetRef(p.link)
      ? <a key={p.id} style={style} href={p.link} target="_blank" rel="noopener noreferrer">{inside}</a>
      : <Link key={p.id} style={style} href={`/pages/${p.id}`}>{inside}</Link>;
  };

  return (
    <div className="wide">
      <div className="title"><SchoolIcon /><h1>{siteTitle()}</h1><p>오늘은 <b>{formatDay(now)}</b></p></div>
      {(quick.length > 0 || dates.length > 0) && (
        <div className="daily">
          {quick.length > 0 && <nav className={quick.length < 3 ? "quick few" : "quick"} aria-label="바로가기">{quick.map(quickCard)}</nav>}
          {dates.length > 0 && (
            <section className="coming">
              <h2>다가오는 일정</h2>
              <ul>
                {dates.slice(0, 4).map((d, i) => (
                  <li key={i}>
                    <Link href={`/pages/${d.id}`}><time dateTime={d.date}>{formatDay(d.date)}</time><b>{d.label}</b><em>{d.date === now ? "오늘" : `${daysUntil(now, d.date)}일 뒤`}</em></Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
      {editor && aiReady() && <IntakeBox />}
      {untouched && (
        <form className="start" action={makeStarterMenu}>
          <span><b>기본 메뉴로 시작할까요?</b> 업무 분장, 학사일정, 특별실 예약 같은 메뉴 이름을 한 번에 만들어요. 내용과 주소는 나중에 채우면 돼요.</span>
          <button className="btn primary">기본 메뉴 만들기</button>
        </form>
      )}
      <div className="hub">{columns().map((col) => <div className="col" key={col[0].slug}>{col.map(group)}</div>)}</div>
    </div>
  );
}
