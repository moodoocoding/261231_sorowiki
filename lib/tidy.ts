import { BLOCKS, CALLOUTS } from "./callouts.ts";
import type { KeyDate } from "./format.ts";
import { SCHEDULE_MIN } from "./schedule.ts";

const plain = (s: string) => s.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[*_`]/g, "").trim();

/** 화면에서 어수선해 보일 곳을 찾습니다. AI에게 그대로 알려 주고 다시 다듬게 합니다. */
export function findClutter(body: string, dates: KeyDate[]) {
  const found = new Set<string>();
  const lines = body.split("\n");
  const names = [...Object.keys(BLOCKS), ...Object.keys(CALLOUTS)];
  let run = 0;
  for (const line of lines) {
    const text = plain(line.replace(/^[>\s]+/, ""));
    if (/^\|.*\|$/.test(text)) {
      const cells = text.slice(1, -1).split("|").map((c) => c.trim());
      for (const c of cells)
        if (c.length > 45 || c.split(/, |<br ?\/?>/).length > 3) found.add(`표 한 칸에 내용이 몰려 있습니다: "${c.slice(0, 40)}"`);
      if (cells.length > 8) found.add("표의 열이 8개보다 많습니다. 표를 나누거나 행과 열을 바꿉니다.");
    } else if (text.length > 170) found.add(`글이 한 덩어리로 깁니다. 목록이나 부품으로 나눕니다: "${text.slice(0, 40)}"`);
    const box = /^\[!([^\]]+)\]/.exec(text);
    if (box && !names.includes(box[1])) found.add(`없는 부품 이름입니다: ${box[1]}`);
    if (/<\/?[a-z][^>]*>/i.test(text)) found.add("HTML 태그가 있습니다.");
    run = /^ {0,1}(?:[-*]|\d+\.) /.test(line) ? run + 1 : line.trim() && !/^\s/.test(line) ? 0 : run;
    if (run === 13) found.add("목록 하나가 12개를 넘습니다. 소제목이나 표로 묶습니다.");
  }
  if (body.length > 700 && !/^## /m.test(body)) found.add("글이 긴데 소제목이 없습니다.");
  if (dates.length >= SCHEDULE_MIN && dates.filter((d) => mentions(body, d.date)).length > dates.length / 2)
    found.add("일정표에 이미 나오는 날짜를 본문에서 되풀이합니다. 본문에서는 뺍니다.");
  return [...found].slice(0, 12);
}

const mentions = (body: string, iso: string) => {
  const [m, d] = [Number(iso.slice(5, 7)), Number(iso.slice(8))];
  return new RegExp(`(^|\\D)${m}(월 ?|\\. ?|/)${d}(\\D|$)`).test(body);
};

/** 다듬으면서 사라진 숫자(날짜, 금액, 전화번호). 일정표에 있는 날짜는 빠져도 됩니다. */
export function lostNumbers(before: string, after: string, dates: KeyDate[]) {
  const numbers = (s: string) => s.replace(/^\s*(>\s*)*\d+\. /gm, "").replace(/(\d),(?=\d{3})/g, "$1").match(/\d+/g) ?? [];
  const kept = new Set([...numbers(after), ...dates.flatMap((d) => d.date.split("-"))].map(Number));
  return [...new Set(numbers(before))].filter((n) => !kept.has(Number(n)));
}

/** 원본에는 있는데 정리한 글에 없는 금액, 시각, 전화번호. AI가 표를 통째로 빠뜨리는 일을 잡아냅니다. */
export function findMissing(source: string, out: string) {
  const squash = (s: string) => s.replace(/(\d),(?=\d{3})/g, "$1").replace(/(^|\D)0(\d:\d\d)/g, "$1$2");
  const [src, done] = [squash(source), squash(out)];
  const wanted = src.match(/\d{3,}(?= ?원)|\d{1,2}:\d\d|0\d{1,2}-\d{3,4}-\d{4}|(?<=내선 ?(?:번호)? ?)\d{2,4}/g) ?? [];
  return [...new Set(wanted)].filter((w) => !new RegExp(`(^|\\D)${w}(\\D|$)`).test(done)).slice(0, 40);
}
