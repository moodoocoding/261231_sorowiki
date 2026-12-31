"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { saveCell } from "@/app/actions.ts";
import { CellDialog, MyClassDialog } from "@/components/CellDialog.tsx";
import { parseBooking, periodOf } from "@/lib/booking.ts";
import { dateOf, shortDay, type Grid } from "@/lib/grid.ts";

const nbsp = (s: string) => s.replace(/(\d)-(?=\d)/g, "$1\u2011");

function Cell({ text }: { text: string }) {
  const b = parseBooking(text);
  const [first, ...rest] = b ? [b.cls, b.topic] : text.split("\n");
  const more = rest.join(" ").replace(/\s+/g, " ").trim();
  return <>{nbsp(first)}{more && <small>{nbsp(more)}</small>}</>;
}

type Editing = { r: number; c: number; old: string; error: string };
type Saved = { value: string; before: string; until: number };
const MINE = "my-class";

/** 한국 시각으로 오늘 날짜와, 자정부터 센 분 */
const clock = () => {
  const iso = new Date(Date.now() + 9 * 3_600_000).toISOString();
  return { date: iso.slice(0, 10), min: Number(iso.slice(11, 13)) * 60 + Number(iso.slice(14, 16)) };
};

/** 칸을 누르면 바로 쓰고, 저장하면 구글 시트에 들어갑니다. booking이면 특별실 신청표로 보여 줍니다. */
export function SheetTable({ grid, today, page, gid, canEdit, booking }: { grid: Grid; today: string; page: number; gid: string; canEdit: boolean; booking: boolean }) {
  const [editing, setEditing] = useState<Editing | null>(null);
  const [saved, setSaved] = useState<Record<string, Saved>>({});
  const [done, setDone] = useState("");
  const [saving, start] = useTransition();
  const [mine, setMine] = useState("");
  const [asking, setAsking] = useState(false);
  const [now, setNow] = useState<{ date: string; min: number } | null>(null);
  useEffect(() => {
    try { setMine(localStorage.getItem(MINE) ?? ""); } catch { /* 저장소가 막힌 브라우저 */ }
    setNow(clock());
    const timer = setInterval(() => setNow(clock()), 30_000);
    return () => clearInterval(timer);
  }, []);
  const remember = (cls: string) => {
    setMine(cls);
    try { if (cls) localStorage.setItem(MINE, cls); else localStorage.removeItem(MINE); } catch { /* 기억하지 못해도 쓸 수 있습니다 */ }
  };

  const dates = grid.head[0].map((h) => dateOf(h, today));
  const days = dates.map((d) => d === today);
  // 주간 표는 휴대전화에서 하루씩 봅니다. 고르기 전에는 오늘, 오늘이 없으면 첫 요일입니다.
  const short = grid.head[0].map((h, i) => shortDay(h, grid.head[1]?.[i]));
  const dated = short.flatMap((d, i) => (d && i > 0 ? [i] : []));
  const weekly = dated.length >= 3 && dated.length <= 7;
  const room = booking && weekly;
  const [pick, setPick] = useState({ gid: "", c: 0 });
  const chosen = pick.gid === gid ? pick.c : days.indexOf(true) > 0 ? days.indexOf(true) : dated[0];
  const hide = (c: number) => (weekly && c > 0 && c !== chosen ? "other" : "");
  const cls = (...names: (string | false | null | undefined)[]) => names.filter(Boolean).join(" ") || undefined;

  // 주간 표가 아니면, 화면이 좁을 때 오늘 요일이 바로 보이게 옆으로 옮깁니다.
  const scroll = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = scroll.current, th = box?.querySelector<HTMLElement>("thead .today"), side = box?.querySelector<HTMLElement>("thead th");
    if (box && th && side) box.scrollLeft = th.offsetLeft - side.offsetWidth;
  }, [gid]);

  const key = (r: number, c: number) => `${gid}:${grid.at[r]}:${grid.cols[c]}`;
  // 구글이 새 내용을 내보내기까지 잠깐 걸리므로, 그동안은 방금 저장한 글을 보여 줍니다.
  const show = (r: number, c: number) => {
    const s = saved[key(r, c)], server = grid.rows[r][c];
    return s && server === s.before && Date.now() < s.until ? s.value : server;
  };
  const day = (c: number) => grid.head.map((h) => h[c]).filter(Boolean).join(" ");
  const label = (r: number) => grid.rows[r][0].split("\n")[0];
  const hours = (r: number) => grid.rows[r][0].split("\n").slice(1).join(" ").replace(/[()]/g, "");
  const periods = grid.rows.map((r) => periodOf(r[0]));

  const past = (r: number, c: number) => Boolean(room && dates[c] && (dates[c]! < today || (now && dates[c] === now.date && periods[r] && periods[r]!.end <= now.min)));
  const free = (c: number) => grid.rows.filter((_, r) => !show(r, c) && !past(r, c)).length;
  const live = (r: number) => Boolean(room && now && dates.includes(now.date) && periods[r] && periods[r]!.start <= now.min && now.min < periods[r]!.end);
  const slots = room ? dated.flatMap((c) => grid.rows.map((_, r) => ({ r, c }))) : [];
  const firstFree = now && slots.find(({ r, c }) => !show(r, c) && !past(r, c));
  const nextOf = (r: number, c: number) => (room && r + 1 < grid.rows.length && !show(r + 1, c) ? `${label(r + 1)} ${hours(r + 1)}`.trim() : "");
  const open = (r: number, c: number) => { setDone(""); setEditing({ r, c, old: show(r, c), error: "" }); };

  const save = (value: string, both: boolean) => start(async () => {
    if (!editing) return;
    const { r, c, old } = editing;
    if (value.trim() === old) return setEditing(null);
    const put = async (row: number, was: string) => {
      const res = await saveCell({ page, gid, row: grid.at[row], col: grid.cols[c], old: was, value })
        .catch(() => ({ error: "인터넷 연결을 확인하고 다시 저장해 주세요." }));
      if (!("error" in res)) setSaved((s) => ({ ...s, [key(row, c)]: { value: res.value, before: grid.rows[row][c], until: Date.now() + 90_000 } }));
      return res;
    };
    const res = await put(r, old);
    if ("error" in res) return setEditing({ ...editing, error: res.error, old: "now" in res && res.now !== undefined ? res.now : old });
    const who = room && value ? parseBooking(value)?.cls : "";
    if (who && !mine) remember(who);
    const at = `${day(c)} ${label(r)}`;
    const second = both ? await put(r + 1, "") : null;
    setDone(second && "error" in second ? `${at}만 신청했어요. ${label(r + 1)}: ${second.error}`
      : !room ? `${at} 칸을 구글 시트에 저장했어요.`
      : value ? `${at}${second ? `, ${label(r + 1)}` : ""} 신청을 저장했어요.` : `${at} 신청을 취소했어요.`);
    setEditing(null);
  });

  return (
    <>
      {room && (
        <div className="room-bar">
          {firstFree && (canEdit
            ? <button type="button" className="btn primary" onClick={() => { setPick({ gid, c: firstFree.c }); open(firstFree.r, firstFree.c); }}>가장 빠른 빈 시간 · {short[firstFree.c]!.name} {label(firstFree.r)}</button>
            : <p>가장 빠른 빈 시간 <b>{short[firstFree.c]!.name} {label(firstFree.r)}</b></p>)}
          <button type="button" className="btn mine-pick" onClick={() => setAsking(true)}>{mine ? <>우리 반 <b>{mine}</b></> : "우리 반 고르기"}</button>
        </div>
      )}
      <p className="saved" role="status">{done}</p>
      {weekly && (
        <div className="day-tabs" role="group" aria-label="요일 고르기">
          {dated.map((c) => {
            const over = dates[c]! < today, n = free(c);
            return <button type="button" key={c} className={cls(over && "over")} aria-pressed={c === chosen} aria-label={`${day(c)}${days[c] ? ", 오늘" : ""}${room && !over ? `, 빈 시간 ${n}개` : ""}`} onClick={() => setPick({ gid, c })}><small>{days[c] ? "오늘" : short[c]!.name || "\u00a0"}</small>{short[c]!.day}{room && <small>{over ? "지남" : n ? `빈 ${n}` : "없음"}</small>}</button>;
          })}
        </div>
      )}
      <div className={cls("scroll", weekly && "weekly", room && "room")} ref={scroll}>
        <table>
          <thead><tr>{grid.head[0].map((c, i) => <th key={i} className={cls(days[i] && "today", hide(i), room && dates[i] && dates[i]! < today && "over")}>{weekly && short[i]
            ? <><span aria-label={day(i)}><small>{short[i]!.name}</small> {short[i]!.day}{days[i] && <i>오늘</i>}</span>{room && dates[i]! >= today && <small className="left">{free(i) ? `빈 시간 ${free(i)}` : "빈 시간 없음"}</small>}</>
            : <>{c}{grid.head[1]?.[i] && <small>{grid.head[1][i]}</small>}</>}</th>)}</tr></thead>
          <tbody>
            {grid.rows.map((row, r) => (
              <tr key={grid.at[r]} className={cls(live(r) && "live")}>{row.map((_, c) => {
                if (c === 0) return <th key={c} scope="row">{room ? <>{label(r)}{live(r) && <i>지금</i>}<small>{hours(r)}</small></> : <Cell text={row[0]} />}</th>;
                const text = show(r, c), who = room && text ? parseBooking(text)?.cls : undefined;
                return (
                  <td key={c} className={cls(text && "on", room && text && !who && "memo", who && who === mine && "mine", days[c] && "today", canEdit && "can", past(r, c) && "past", hide(c))}>
                    {canEdit
                      ? <button type="button" title={text || undefined} aria-label={`${day(c)} ${label(r)}, ${text || "비어 있음"}${who && who === mine ? ", 우리 반" : ""}, ${text ? "보기" : room ? "신청" : "쓰기"}`} onClick={() => open(r, c)}>{text ? <Cell text={text} /> : <span className="plus">+<span> {room ? "신청" : "쓰기"}</span></span>}</button>
                      : <Cell text={text} />}
                  </td>
                );
              })}</tr>
            ))}
          </tbody>
        </table>
      </div>
      {editing && <CellDialog key={key(editing.r, editing.c)} title={`${day(editing.c)} ${label(editing.r)}`} sub={hours(editing.r)} old={editing.old} error={editing.error} saving={saving} booking={room} mine={mine}
        next={nextOf(editing.r, editing.c)} onSave={save} onClose={() => setEditing(null)} />}
      {asking && <MyClassDialog mine={mine} onPick={(c) => { remember(c); setAsking(false); }} onClose={() => setAsking(false)} />}
    </>
  );
}
