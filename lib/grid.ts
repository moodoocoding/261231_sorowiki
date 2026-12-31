// 구글 시트에서 받은 표를 화면에 보여 줄 모양으로 바꿉니다.
export type Tab = { gid: string; name: string };
/** top, at, cols는 머리, 각 줄, 각 칸이 시트에서 몇 번째인지(1부터)입니다. */
export type Grid = { title: string; notes: string[]; head: string[][]; rows: string[][]; top: number; at: number[]; cols: number[] };

export function sheetRef(link: string) {
  const m = /^https:\/\/docs\.google\.com\/spreadsheets\/(?:u\/\d+\/)?d\/([\w-]{20,100})(?=[/?#]|$)/.exec(link);
  return m ? { id: m[1], gid: /[#?&]gid=(\d{1,12})/.exec(link)?.[1] ?? "" } : null;
}

export function parseCsv(text: string) {
  const rows: string[][] = [[]];
  let cell = "", quoted = false;
  const push = () => { rows.at(-1)!.push(cell.replace(/\r/g, "").replace(/[ \t]*\n\s*/g, "\n").trim()); cell = ""; };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') { cell += c; i++; } else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ",") push();
    else if (c === "\n") { push(); rows.push([]); } else cell += c;
  }
  push();
  return rows;
}

const filled = (row: string[]) => row.filter(Boolean).length;

/** 제목, 안내 글, 표를 나눕니다. 칸이 고르게 찬 첫 줄을 표의 머리로 봅니다. */
export function toGrid(raw: string[][]): Grid {
  const width = Math.max(0, ...raw.map((r) => r.length));
  const all = raw.map((r) => Array.from({ length: width }, (_, i) => r[i] ?? ""));
  const most = Math.max(0, ...all.map(filled));
  const at = all.findIndex((r) => filled(r) > 2 && filled(r) >= most * 0.6 && !r.some((c) => c.length > 40 || /[:：]$/.test(c)));
  const above = (at < 0 ? all : all.slice(0, at)).flat().filter(Boolean);
  if (at < 0) return { title: "", notes: above, head: [], rows: [], top: 0, at: [], cols: [] };
  // 첫 칸이 빈 줄이 이어지면(날짜 다음 줄의 요일) 머리를 두 줄로 봅니다.
  const first = (r: string[]) => r.findIndex(Boolean);
  const two = at + 1 < all.length && filled(all[at + 1]) > 2 && filled(all[at + 1]) === filled(all[at]) &&
    first(all[at + 1]) === first(all[at]) && /^[월화수목금토일](요일)?$/.test(all[at + 1][first(all[at + 1])]);
  const head = all.slice(at, at + (two ? 2 : 1)), body = all.slice(at + head.length);
  const from = head[0].findIndex(Boolean), to = head[0].findLastIndex(Boolean);
  const inside = (i: number) => (i >= from && i <= to) || (i < from && body.some((r) => r[i]));
  const outside = body.flatMap((r) => r.filter((c, i) => c && !inside(i)));
  const cut = (r: string[]) => r.filter((_, i) => inside(i));
  const short = above.filter((c) => c.length <= 30 && !c.includes("\n"));
  const title = short[0] && above[0] === short[0] ? short[0] : "";
  // "주 시작일:" 같은 이름표와 그 날짜는 표에 이미 나오므로 뺍니다.
  const notes = [...above.slice(title ? 1 : 0), ...outside].filter((c) => !/[:：]$/.test(c) && !/^20\d\d\. ?\d+\. ?\d+\.?$/.test(c));
  const rows = body.flatMap((r, i) => (filled(cut(r)) ? [{ row: cut(r), at: at + head.length + i + 1 }] : []));
  const cols = Array.from({ length: width }, (_, i) => i + 1).filter((n) => inside(n - 1));
  return { title, notes: [...new Set(notes)], head: head.map(cut), rows: rows.map((r) => r.row), top: at + 1, at: rows.map((r) => r.at), cols };
}

const DAY = 86_400_000;
const time = (iso: string) => Date.parse(`${iso}T00:00:00Z`);

/** "12월 1주" 같은 탭 이름으로 그 주의 월요일을 어림합니다. 연도가 없으면 오늘과 가까운 해로 봅니다. */
export function guessWeek(name: string, today: string) {
  const m = /(?:(20\d\d)년\s*)?(\d{1,2})월\s*(\d)주/.exec(name);
  if (!m) return null;
  const now = time(today), year = Number(today.slice(0, 4));
  const starts = (m[1] ? [Number(m[1])] : [year - 1, year, year + 1]).map((y) => {
    const one = new Date(Date.UTC(y, Number(m[2]) - 1, 1));
    return one.getTime() + ((8 - one.getUTCDay()) % 7) * DAY + (Number(m[3]) - 1) * 7 * DAY;
  });
  return starts.reduce((a, b) => (Math.abs(b - now) < Math.abs(a - now) ? b : a));
}

/** 주간 탭은 날짜 순서로, 지금 탭 앞뒤 두 개씩만 먼저 보여 줍니다. */
export function orderTabs(tabs: Tab[], gid: string, today: string) {
  const week = new Map(tabs.map((t) => [t.gid, guessWeek(t.name, today)]));
  if (tabs.length < 8 || week.get(gid) == null) return { near: tabs, all: [] };
  const all = tabs.filter((t) => week.get(t.gid) != null).sort((a, b) => week.get(a.gid)! - week.get(b.gid)!);
  const at = all.findIndex((t) => t.gid === gid);
  return { near: all.slice(Math.max(0, at - 2), at + 3), all: [...all, ...tabs.filter((t) => week.get(t.gid) == null)] };
}

/** 오늘과 가까운 주간 탭. 이름만으로는 한 주쯤 어긋날 수 있어 몇 개를 골라 안의 날짜로 확인합니다. */
export const nearTabs = (tabs: Tab[], today: string) =>
  tabs.flatMap((t) => { const g = guessWeek(t.name, today); return g === null ? [] : [{ t, d: Math.abs(g - time(today)) }]; })
    .sort((a, b) => a.d - b.d).slice(0, 4).map((x) => x.t);

export function weekStart(raw: string[][]) {
  for (const c of raw.slice(0, 6).flat()) {
    const m = /^(20\d\d)[.\-/] ?(\d{1,2})[.\-/] ?(\d{1,2})\.?$/.exec(c);
    if (m) return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  }
  return null;
}

/** 이번 주가 있으면 이번 주, 없으면 가장 가까운 지난주, 그것도 없으면 다음 주 */
export function pickWeek<T extends { start: number }>(weeks: T[], today: string) {
  const now = time(today);
  const past = weeks.filter((w) => w.start <= now).sort((a, b) => b.start - a.start)[0];
  const week = past ?? [...weeks].sort((a, b) => a.start - b.start)[0];
  return week && { week, current: week.start <= now && now < week.start + 7 * DAY };
}

export const isDay = (cell: string, today: string) => {
  const m = /^(\d{1,2})(?:월 ?|[/.] ?)(\d{1,2})일?\.?$/.exec(cell);
  return Boolean(m) && Number(m![1]) === Number(today.slice(5, 7)) && Number(m![2]) === Number(today.slice(8));
};
