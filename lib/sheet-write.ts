import "server-only";
import { randomBytes } from "node:crypto";
import { query } from "./db.ts";
import { isScriptUrl } from "./script.ts";

type Link = { url: string; key: string };
export type Reply = { ok?: boolean; sheet?: string; value?: string; error?: string; now?: string };

export const getScript = async (sheet: string) =>
  (await query<Link>("SELECT url, key FROM sheet_scripts WHERE sheet_id = $1", [sheet]))[0];

/** 연결 화면을 처음 열 때 이 시트만의 열쇠를 만듭니다. */
export async function prepareScript(sheet: string) {
  await query("INSERT INTO sheet_scripts (sheet_id, key) VALUES ($1, $2) ON CONFLICT DO NOTHING", [sheet, randomBytes(24).toString("base64url")]);
  return (await getScript(sheet))!;
}

export const saveScript = (sheet: string, url: string) => query("UPDATE sheet_scripts SET url = $2 WHERE sheet_id = $1", [sheet, url]);
/** 열쇠까지 지워서 예전 코드로는 다시 쓸 수 없게 합니다. */
export const removeScript = (sheet: string) => query("DELETE FROM sheet_scripts WHERE sheet_id = $1", [sheet]);

export async function callScript(link: Link, data: Record<string, unknown>): Promise<Reply> {
  if (!isScriptUrl(link.url)) return { error: "url" };
  try {
    const res = await fetch(link.url, {
      method: "POST", cache: "no-store", signal: AbortSignal.timeout(25_000),
      headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...data, key: link.key }),
    });
    const text = await res.text();
    // 접근 권한이 없거나 코드가 틀리면 구글이 JSON 대신 안내 화면을 보냅니다.
    if (!text.startsWith("{")) { console.error("시트 연결 응답이 이상함", res.status); return { error: "access" }; }
    return JSON.parse(text);
  } catch (e) {
    console.error("시트 연결 실패", e instanceof Error ? e.message : e);
    return { error: "network" };
  }
}
