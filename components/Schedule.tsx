import { Months } from "@/components/Months.tsx";
import { formatDay, today, type KeyDate } from "@/lib/format.ts";
import { byMonth, daysUntil, toEvents, type Event } from "@/lib/schedule.ts";

const COLORS = ["#dbe7fb", "#fde3cf", "#d8f0dd", "#fbdde3", "#e6defa", "#fdf0c4"];
const weekday = (iso: string) => new Intl.DateTimeFormat("ko-KR", { timeZone: "UTC", weekday: "short" }).format(new Date(`${iso}T00:00:00Z`));
const day = (iso: string) => Number(iso.slice(8));

function until(e: Event) {
  const same = e.end?.slice(0, 7) === e.start.slice(0, 7);
  return e.end && `${same ? `${day(e.end)}일` : `${Number(e.end.slice(5, 7))}월 ${day(e.end)}일`}(${weekday(e.end)})까지`;
}

export function Schedule({ dates }: { dates: KeyDate[] }) {
  const now = today();
  const events = toEvents(dates);
  const next = events.filter((e) => (e.end ?? e.start) >= now && !e.off).slice(0, 3);
  const months = byMonth(events);
  const first = (months.find(([m]) => m >= now.slice(0, 7)) ?? months.at(-1)!)[0];
  return (
    <section className="schedule" aria-label="일정표">
      {next.length > 0 && (
        <ul className="next" aria-label="다음 일정">
          {next.map((e, i) => (
            <li key={i}>
              <em>{e.start <= now ? (e.start === now ? "오늘" : "진행 중") : `${daysUntil(now, e.start)}일 남음`}</em>
              <b>{e.label}</b>
              <span>{formatDay(e.start)}{e.end && `부터 ${until(e)}`}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="key"><span>학교 행사</span><span className="off">쉬는 날</span></p>
      <Months first={first} months={months.map(([month, list], i) => ({
        key: month, name: `${Number(month.slice(5))}월`, past: month < first,
        view: (
          <>
            <h2 style={{ background: COLORS[Number(month.slice(5)) % COLORS.length] }}>{Number(month.slice(5))}월<small className={i > 0 && months[i - 1][0].slice(0, 4) === month.slice(0, 4) ? "same" : undefined}>{month.slice(0, 4)}년</small></h2>
            <ul>
              {list.map((e, j) => (
                <li key={j} className={e.off ? "off" : undefined}>
                  <time dateTime={e.start}><b>{day(e.start)}</b>{weekday(e.start)}</time>
                  <span>{e.label}{e.end && <small>{until(e)}</small>}</span>
                </li>
              ))}
            </ul>
          </>
        ),
      }))} />
    </section>
  );
}

/** 날짜가 몇 개뿐일 때 */
export function DateCards({ dates }: { dates: KeyDate[] }) {
  const now = today();
  return (
    <ul className="dates" aria-label="주요 날짜">
      {toEvents(dates).map((e, i, all) => (
        <li key={i} className={(e.end ?? e.start) < now ? "past" : undefined}>
          <b>{e.start.slice(0, 4) !== (all[i - 1]?.start ?? now).slice(0, 4) && `${e.start.slice(0, 4)}년 `}{formatDay(e.start)}{e.end && ` ~ ${formatDay(e.end)}`}</b>
          <span>{e.label}</span>
        </li>
      ))}
    </ul>
  );
}
