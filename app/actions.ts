"use server";
import { revalidatePath, updateTag } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE, requireEditor, requireViewer } from "@/lib/auth.ts";
import { findCategory } from "@/lib/categories.ts";
import { query } from "@/lib/db.ts";
import { removeFiles } from "@/lib/files.ts";
import { cleanLink, firstEmoji, formatDateTime, isValidDate, parseTags, safeNext, type KeyDate } from "@/lib/format.ts";
import { createPage, createStarterMenu, getPage, listRevisions, movePage, setPinned, setStatus, updatePage, type PageInput } from "@/lib/pages.ts";
import { sheetRef } from "@/lib/grid.ts";
import { cleanCell, isScriptUrl } from "@/lib/script.ts";
import { readSheet, sheetTag } from "@/lib/sheet.ts";
import { callScript, getScript, prepareScript, removeScript, saveScript } from "@/lib/sheet-write.ts";
import { discardIntake, finishIntake, getIntake, retryIntake } from "@/lib/intakes.ts";
import { UserError } from "@/lib/sources.ts";
import { createToken, readConfig, roleForPassword, SESSION_DAYS } from "@/lib/session.ts";

export type FormState = { error: string } | null;

const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const num = (f: FormData, k: string) => {
  const n = Number(f.get(k));
  if (!Number.isInteger(n) || n < 1) throw new Error("잘못된 요청입니다.");
  return n;
};

export async function login(_: FormState, form: FormData): Promise<FormState> {
  const config = readConfig();
  if (!config) return { error: "비밀번호 설정이 끝나지 않았습니다. 관리자에게 알려 주세요." };
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  await query("DELETE FROM login_failures WHERE at < now() - interval '10 minutes'");
  const [{ n }] = await query<{ n: number }>("SELECT count(*)::int AS n FROM login_failures WHERE ip = $1", [ip]);
  // 학교는 여러 명이 같은 인터넷 주소를 쓰므로 한도를 넉넉히 둡니다.
  if (n >= 30) return { error: "로그인 시도가 너무 많습니다. 10분 뒤에 다시 시도해 주세요." };

  const role = roleForPassword(text(form, "password"), config);
  if (!role) {
    await query("INSERT INTO login_failures (ip) VALUES ($1)", [ip]);
    return { error: "비밀번호가 맞지 않습니다." };
  }
  (await cookies()).set(COOKIE, createToken(role, config), {
    httpOnly: true, sameSite: "lax", path: "/", maxAge: SESSION_DAYS * 86400,
    secure: h.get("x-forwarded-proto") === "https",
  });
  revalidatePath("/", "layout");
  redirect(safeNext(form.get("next")));
}

export async function logout() {
  (await cookies()).delete(COOKIE);
  revalidatePath("/", "layout");
  redirect("/login");
}

const sheetOf = async (id: number) => {
  const ref = sheetRef((await getPage(id))?.link ?? "");
  if (!ref) throw new Error("구글 시트가 연결된 안내가 아닙니다.");
  return ref;
};

const SHEET_ERRORS: Record<string, string> = {
  key: "연결 열쇠가 맞지 않아요. 편집자가 ‘연결 설정’에서 코드를 다시 붙여넣어야 해요.",
  url: "연결 주소가 올바르지 않아요. 편집자가 ‘연결 설정’을 확인해야 해요.",
  access: "구글 시트 연결이 막혔어요. 편집자가 ‘연결 설정’에서 배포 설정을 확인해야 해요.",
  network: "저장됐는지 확인하지 못했어요. 잠시 뒤 표를 확인하고 다시 저장해 주세요.",
  busy: "여러 명이 한꺼번에 쓰고 있어요. 잠시 뒤 다시 저장해 주세요.",
  moved: "그사이 시트의 줄이나 칸이 바뀌었어요. 쓰던 글을 복사하고 새로고침한 뒤 다시 써 주세요.",
  formula: "계산식이 든 칸이라 위키에서는 고칠 수 없어요. 구글 시트에서 고쳐 주세요.",
};

type CellInput = { page: number; gid: string; row: number; col: number; old: string; value: string };

/** 표의 칸 하나를 구글 시트에 저장합니다. 보기용 비밀번호로도 신청할 수 있습니다. */
export async function saveCell(q: CellInput): Promise<{ value: string } | { error: string; now?: string }> {
  await requireViewer();
  if (![q?.page, q?.row, q?.col].every(Number.isInteger) || ![q.gid, q.old, q.value].every((v) => typeof v === "string")) throw new Error("잘못된 요청입니다.");
  const value = cleanCell(q.value);
  if (value.length > 500) return { error: "500자까지 쓸 수 있어요." };
  if (value.startsWith("=")) return { error: "=로 시작하는 글은 쓸 수 없어요." };
  const ref = await sheetOf(q.page);
  const [view, script] = await Promise.all([readSheet(ref, q.gid), getScript(ref.id)]);
  if (!script?.url) return { error: "아직 구글 시트와 연결되지 않았어요." };
  const r = view?.gid === q.gid ? view.grid.at.indexOf(q.row) : -1, c = view?.grid.cols.indexOf(q.col) ?? -1;
  // 화면에 나온 표의 칸만 고칠 수 있습니다. 머리와 첫 칸은 고치지 않습니다.
  if (!view || r < 0 || c < 1) return { error: SHEET_ERRORS.moved };
  const { grid } = view;
  const checks = [
    { row: q.row, col: grid.cols[0], text: grid.rows[r][0] },
    ...grid.head.map((h, i) => ({ row: grid.top + i, col: q.col, text: h[c] })),
  ];
  const res = await callScript(script, { action: "set", gid: q.gid, row: q.row, col: q.col, old: cleanCell(q.old), value, checks });
  updateTag(sheetTag(ref.id));
  if (res.error === "changed") return { error: res.now ? `그사이 다른 사람이 “${res.now}”라고 썼어요. 그래도 바꾸려면 다시 저장을 눌러 주세요.` : "그사이 이 칸이 비워졌어요. 그대로 쓰려면 다시 저장을 눌러 주세요.", now: res.now ?? "" };
  if (!res.ok) return { error: SHEET_ERRORS[res.error ?? ""] ?? SHEET_ERRORS.network };
  revalidatePath(`/pages/${q.page}`);
  return { value: res.value ?? value };
}

export async function connectSheet(_: FormState, form: FormData): Promise<FormState> {
  await requireEditor();
  const id = num(form, "id"), url = text(form, "url").replace(/[?#].*$/, "");
  if (/\/dev$/.test(url)) return { error: "시험용 주소예요. ‘배포 → 새 배포’에서 나온, /exec로 끝나는 주소를 넣어 주세요." };
  if (!isScriptUrl(url)) return { error: "웹 앱 URL을 확인해 주세요. https://script.google.com으로 시작하고 /exec로 끝나요." };
  const ref = await sheetOf(id);
  const { key } = await prepareScript(ref.id);
  const res = await callScript({ url, key }, { action: "ping" });
  if (res.error === "key" || (res.ok && res.sheet !== ref.id)) return { error: "코드가 이 화면의 것과 달라요. 1번부터 코드를 다시 복사해 붙여넣고 새로 배포해 주세요." };
  if (!res.ok) return { error: res.error === "network" ? "구글에서 답이 없어요. 잠시 뒤 다시 눌러 주세요." : "구글이 연결을 막았어요. 배포할 때 ‘액세스 권한이 있는 사용자’가 ‘모든 사용자’인지, 액세스 승인을 마쳤는지 확인해 주세요." };
  await saveScript(ref.id, url);
  revalidatePath("/", "layout");
  redirect(`/pages/${id}`);
}

export async function disconnectSheet(form: FormData) {
  await requireEditor();
  const id = num(form, "id");
  await removeScript((await sheetOf(id)).id);
  revalidatePath("/", "layout");
  redirect(`/pages/${id}`);
}

function readPage(form: FormData): PageInput | string {
  const title = text(form, "title");
  const category = text(form, "category");
  if (!title) return "제목을 입력해 주세요.";
  if (title.length > 200) return "제목은 200자까지 쓸 수 있습니다.";
  if (!findCategory(category)) return "묶음을 골라 주세요.";
  const link = cleanLink(text(form, "link"));
  if (link === null) return "바깥 주소를 확인해 주세요. 예: https://docs.google.com/...";
  const icon = firstEmoji(text(form, "icon"));
  const days = form.getAll("date").map(String);
  const labels = form.getAll("dateLabel").map((l) => String(l).trim().slice(0, 100));
  const dates: KeyDate[] = [];
  for (const [i, date] of days.entries()) {
    if (!date && !labels[i]) continue;
    if (!isValidDate(date) || !labels[i]) return "주요 날짜는 날짜와 내용을 모두 입력해 주세요.";
    dates.push({ date, label: labels[i] });
  }
  dates.sort((a, b) => a.date.localeCompare(b.date));
  const summary = text(form, "summary").slice(0, 500);
  return { title, icon, link, category, summary, body: text(form, "body"), tags: parseTags(text(form, "tags")), dates };
}

export async function savePage(_: FormState, form: FormData): Promise<FormState> {
  await requireEditor();
  const input = readPage(form);
  if (typeof input === "string") return { error: input };
  let id: number;
  if (form.get("intake")) {
    const intakeId = num(form, "intake");
    const intake = await getIntake(intakeId);
    if (intake?.status !== "review") return { error: "이미 처리된 자료예요. AI 정리함에서 확인해 주세요." };
    const pageId = form.get("id") ? num(form, "id") : null;
    try {
      id = await finishIntake(intakeId, { status: "review", attempt: intake.attempt },
        { input, pageId, version: pageId ? num(form, "version") : 0, reasons: [] }, "AI가 정리하고 사람이 확인", form.get("keepFiles") === "on");
    } catch (e) {
      if (e instanceof UserError) return { error: e.message };
      throw e;
    }
  } else if (form.get("id")) {
    id = num(form, "id");
    const saved = await updatePage(id, num(form, "version"), input, text(form, "note").slice(0, 200) || "내용 수정");
    if (!saved)
      return { error: "그사이 다른 사람이 이 안내를 고치거나 지웠습니다. 쓰던 내용을 복사해 두고 새로고침한 뒤 다시 고쳐 주세요." };
  } else {
    id = await createPage(input);
  }
  revalidatePath("/", "layout");
  redirect(`/pages/${id}`);
}

export async function makeStarterMenu() {
  await requireEditor();
  await createStarterMenu();
  revalidatePath("/", "layout");
}

export async function move(form: FormData) {
  await requireEditor();
  await movePage(num(form, "id"), form.get("to") === "up");
  revalidatePath("/", "layout");
}

export async function pinPage(form: FormData) {
  await requireEditor();
  await setPinned(num(form, "id"), form.get("on") === "1");
  revalidatePath("/", "layout");
}

export async function trashPage(form: FormData) {
  await requireEditor();
  await setStatus(num(form, "id"), "trash");
  revalidatePath("/", "layout");
  redirect("/trash");
}

export async function untrashPage(form: FormData) {
  await requireEditor();
  const id = num(form, "id");
  await setStatus(id, "published");
  revalidatePath("/", "layout");
  redirect(`/pages/${id}`);
}

export async function restoreRevision(form: FormData) {
  await requireEditor();
  const id = num(form, "id");
  const version = num(form, "version");
  const page = await getPage(id);
  const rev = (await listRevisions(id)).find((r) => r.version === version);
  if (!page || !rev) throw new Error("안내를 찾을 수 없습니다.");
  const { title, icon, link, category, summary, body, tags, dates } = rev;
  const saved = await updatePage(id, page.version, { title, icon, link, category, summary, body, tags, dates },
    `${formatDateTime(rev.created_at)} 내용으로 되돌림`);
  if (!saved) throw new Error("다른 사람이 동시에 고쳤습니다. 다시 시도해 주세요.");
  revalidatePath("/", "layout");
  redirect(`/pages/${id}`);
}

export async function deleteFile(form: FormData) {
  await requireEditor();
  await removeFiles([num(form, "fileId")]);
  revalidatePath("/", "layout");
}

export async function redoIntake(form: FormData) {
  await requireEditor();
  await retryIntake(num(form, "id"));
  revalidatePath("/", "layout");
  redirect("/inbox");
}

export async function dropIntake(form: FormData) {
  await requireEditor();
  await discardIntake(num(form, "id"));
  revalidatePath("/", "layout");
  redirect("/inbox");
}
