import type { KeyDate } from "./format.ts";

export type Event = { start: string; end?: string; label: string; off: boolean };

// 날짜가 이보다 많으면 월별 일정표로 보여 줍니다.
export const SCHEDULE_MIN = 9;

const OFF = /휴일|휴업|연휴|방학(?!식)|개교기념일|삼일절|노동절|근로자의 ?날|어린이날|부처님|석가탄신|현충일|제헌절|광복절|개천절|한글날|성탄절|크리스마스|신정|설날|추석/;
const PART = /\s*(시작|종료|끝|마지막 ?날|(\d+)일차)(?=\s*(\([^)]*\))?$)/;
const nextDay = (iso: string) => new Date(Date.parse(`${iso}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

/** "○○ 시작"과 "○○ 종료", 이어지는 "○○ 1일차, 2일차"를 기간 하나로 합칩니다. 짝이 없으면 그대로 둡니다. */
export function toEvents(dates: KeyDate[]): Event[] {
  const events: Event[] = [];
  const open = new Map<string, { event: Event; days: boolean }>();
  for (const { date, label } of [...dates].sort((a, b) => a.date.localeCompare(b.date))) {
    const part = PART.exec(label);
    const name = part ? label.replace(PART, "").trim() : label;
    const day = part?.[2] ? Number(part[2]) : 0;
    const begins = part?.[1] === "시작" || day === 1;
    const from = part && !begins ? open.get(name) : undefined;
    if (from && from.days === day > 0 && (!day || nextDay(from.event.end ?? from.event.start) === date)) {
      from.event.end = date;
      from.event.label = name;
      if (!day) open.delete(name);
      continue;
    }
    const event: Event = { start: date, label, off: OFF.test(label) };
    events.push(event);
    if (begins && name) open.set(name, { event, days: day > 0 });
  }
  return events;
}

/** 시작하는 달(YYYY-MM)별로 묶습니다. */
export function byMonth(events: Event[]) {
  const months = new Map<string, Event[]>();
  for (const e of events) months.set(e.start.slice(0, 7), [...(months.get(e.start.slice(0, 7)) ?? []), e]);
  return [...months];
}

export const daysUntil = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
