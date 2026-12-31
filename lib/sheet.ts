import "server-only";
import { today } from "./format.ts";
import { nearTabs, parseCsv, pickWeek, toGrid, weekStart, type Grid, type Tab } from "./grid.ts";

export type SheetView = { grid: Grid; tabs: Tab[]; gid: string; current: boolean | null };

export const sheetTag = (id: string) => `sheet:${id}`;

const get = async (id: string, path: string, type: string) => {
  // 30초 안에 여러 명이 열면 한 번만 받아 옵니다.
  const res = await fetch(`https://docs.google.com/spreadsheets/d/${id}/${path}`, { next: { revalidate: 30, tags: [sheetTag(id)] }, signal: AbortSignal.timeout(10_000) });
  // 비공개 시트는 로그인 화면(HTML)으로 넘어갑니다.
  if (!res.ok || !res.headers.get("content-type")?.startsWith(type) || new URL(res.url).hostname === "accounts.google.com") throw new Error(`시트 응답 ${res.status}`);
  const text = await res.text();
  if (text.length > 3_000_000) throw new Error("시트가 너무 큼");
  return text;
};

const readTabs = async (id: string): Promise<Tab[]> => {
  const html = await get(id, "htmlview", "text/html").catch(() => "");
  return [...html.matchAll(/items\.push\(\{name: ("(?:[^"\\]|\\.)*"), pageUrl: "[^"]*", gid: "(\d+)"/g)].map((m) => {
    try { return { name: String(JSON.parse(m[1].replace(/\\x([0-9a-f]{2})/gi, "\\u00$1"))), gid: m[2] }; } catch { return { name: m[2], gid: m[2] }; }
  });
};

/** 공개된 구글 시트를 읽습니다. 주마다 탭이 나뉜 시트는 이번 주 탭을 찾아 엽니다. 읽지 못하면 null */
export async function readSheet(ref: { id: string; gid: string }, wanted?: string): Promise<SheetView | null> {
  const now = today();
  const read = async (gid: string) =>
    parseCsv(await get(ref.id, `export?format=csv${gid && `&gid=${gid}`}`, "text/csv"));
  try {
    const tabs = await readTabs(ref.id);
    const chosen = tabs.find((t) => t.gid === wanted);
    if (!chosen) {
      const weeks = (await Promise.all(nearTabs(tabs, now).map(async (t) => {
        const raw = await read(t.gid).catch(() => null);
        const start = raw && weekStart(raw);
        return raw && start ? [{ gid: t.gid, raw, start }] : [];
      }))).flat();
      const pick = pickWeek(weeks, now);
      if (pick) return { grid: toGrid(pick.week.raw), tabs, gid: pick.week.gid, current: pick.current };
    }
    const gid = chosen?.gid ?? (ref.gid || tabs[0]?.gid || "");
    return { grid: toGrid(await read(gid)), tabs, gid, current: null };
  } catch (e) {
    console.error("구글 시트를 읽지 못함", e instanceof Error ? e.message : e);
    return null;
  }
}
