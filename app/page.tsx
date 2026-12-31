import Link from "next/link";
import { makeStarterMenu } from "@/app/actions.ts";
import { IntakeBox } from "@/components/IntakeBox.tsx";
import { MenuLink } from "@/components/MenuLink.tsx";
import { SchoolIcon } from "@/components/SchoolIcon.tsx";
import { requireViewer } from "@/lib/auth.ts";
import { categoryOf, columns, type Category } from "@/lib/categories.ts";
import { formatDay, today } from "@/lib/format.ts";
import { aiReady } from "@/lib/organizer.ts";
import { listPages, listTrash, upcomingDates } from "@/lib/pages.ts";
import { siteContact, siteTitle } from "@/lib/site.ts";

export default async function Home() {
  const editor = (await requireViewer("/")) === "editor";
  const [pages, dates] = await Promise.all([listPages(), upcomingDates()]);
  const now = today();
  const untouched = editor && !pages.length && !(await listTrash()).length;

  const group = (c: Category) => {
    const items = pages.filter((p) => categoryOf(p.category).slug === c.slug);
    const notes = c.slug === "school" ? siteContact() : (c.note?.split("\n") ?? []);
    return (
      <section key={c.slug}>
        <h2 style={{ background: c.color }}>
          <span><span aria-hidden="true">{c.icon}</span> {c.name}</span>
          {editor && <Link href={`/category/${c.slug}`} aria-label={`${c.name} 묶음 정리하기`}>정리</Link>}
        </h2>
        {notes.length > 0 && <p className="info">{notes.map((n) => <span key={n}>{n}</span>)}</p>}
        {items.map((p) => <MenuLink key={p.id} page={p} />)}
        {!items.length && <p className="info">아직 안내가 없어요.</p>}
      </section>
    );
  };

  return (
    <div className="wide">
      <div className="title"><SchoolIcon /><h1>{siteTitle()}</h1></div>
      {editor && aiReady() && <IntakeBox />}
      {untouched && (
        <form className="start" action={makeStarterMenu}>
          <span><b>기본 메뉴로 시작할까요?</b> 업무 분장, 학사일정, 특별실 예약 같은 메뉴 이름을 한 번에 만들어요. 내용과 주소는 나중에 채우면 돼요.</span>
          <button className="btn primary">기본 메뉴 만들기</button>
        </form>
      )}
      {dates.length > 0 && (
        <ul className="coming" aria-label="다가오는 일정">
          {dates.slice(0, 4).map((d, i) => (
            <li key={i}>
              <Link href={`/pages/${d.id}`}>
                <b>{d.date === now ? "오늘" : (d.date.slice(0, 4) !== now.slice(0, 4) ? `${d.date.slice(0, 4)}년 ` : "") + formatDay(d.date)}</b>
                {d.label}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="hub">{columns().map((col) => <div className="col" key={col[0].slug}>{col.map(group)}</div>)}</div>
    </div>
  );
}
