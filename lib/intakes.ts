import "server-only";
import { query, tx } from "./db.ts";
import { removeFiles, type StoredFile } from "./files.ts";
import { firstEmoji, isValidDate, parseTags } from "./format.ts";
import { merge, organize, tidy } from "./organizer.ts";
import { createPage, getPage, listPages, updatePage, type PageInput } from "./pages.ts";
import { screen } from "./privacy.ts";
import { readSources, UserError } from "./sources.ts";
import { findClutter, findMissing, lostNumbers } from "./tidy.ts";

/** AI가 만든 초안. pageId가 있으면 그 안내의 version을 고칩니다. */
export type IntakeDraft = { input: PageInput; pageId: number | null; version: number; reasons: string[] };
export type Intake = {
  id: number; status: "uploading" | "waiting" | "working" | "review" | "done" | "failed";
  hint: string; error: string; draft: IntakeDraft | null; page_id: number | null; attempt: number; created_at: Date;
};
export type IntakeItem = Intake & { files: string[]; page_title: string | null };

const JOB_SECONDS = 230;
const STALE = "started_at < now() - interval '6 minutes'";

export const createIntake = async (hint: string) =>
  (await query<{ id: number }>("INSERT INTO intakes (hint) VALUES ($1) RETURNING id", [hint]))[0];

/** 파일을 모두 올린 뒤 대기열에 넣습니다. */
export const submitIntake = async (id: number) =>
  (await query(
    `UPDATE intakes SET status = 'waiting' WHERE id = $1 AND status = 'uploading'
       AND EXISTS (SELECT 1 FROM files WHERE intake_id = $1) AND NOT EXISTS (SELECT 1 FROM files WHERE intake_id = $1 AND NOT ready)
     RETURNING id`, [id])).length > 0;

export const listIntakes = () =>
  query<IntakeItem>(
    `SELECT i.*, p.title AS page_title,
       CASE WHEN i.status = 'done' THEN i.names ELSE coalesce((SELECT jsonb_agg(f.name ORDER BY f.id) FROM files f WHERE f.intake_id = i.id), '[]') END AS files
     FROM intakes i LEFT JOIN pages p ON p.id = i.page_id AND p.status = 'published'
     WHERE i.status <> 'uploading' ORDER BY (i.status = 'done'), i.id DESC LIMIT 60`);

export const countReview = async () =>
  (await query<{ n: number }>("SELECT count(*)::int AS n FROM intakes WHERE status IN ('review', 'failed')"))[0].n;

export const getIntake = async (id: number) => (await query<Intake>("SELECT * FROM intakes WHERE id = $1", [id]))[0];
export const intakeFiles = (id: number) =>
  query<StoredFile>("SELECT id, name, size, key FROM files WHERE intake_id = $1 AND ready ORDER BY id", [id]);

export const retryIntake = (id: number) =>
  query("UPDATE intakes SET status = 'waiting', error = '', draft = NULL, attempt = 0 WHERE id = $1 AND status IN ('failed', 'review')", [id]);

export async function discardIntake(id: number) {
  // 정리 중인 자료는 지우지 않습니다. 먼저 상태를 바꿔 그사이 정리가 시작되지 않게 합니다.
  const [row] = await query(
    `UPDATE intakes SET status = 'failed', error = '지우는 중' WHERE id = $1 AND status IN ('waiting', 'failed', 'review') RETURNING id`, [id]);
  if (!row) return;
  await removeFiles((await intakeFiles(id)).map((f) => f.id));
  await query("DELETE FROM intakes WHERE id = $1", [id]);
}

/** 한 번에 하나씩만 정리합니다. 같은 주제의 자료가 겹쳐 안내가 두 개 생기지 않게 합니다. */
const claim = () =>
  tx(async (q) => {
    await q("LOCK TABLE intakes IN SHARE ROW EXCLUSIVE MODE");
    await q(`UPDATE intakes SET status = CASE WHEN attempt >= 2 THEN 'failed' ELSE 'waiting' END,
      error = '정리하다가 멈췄어요. 다시 시도해 주세요.' WHERE status = 'working' AND ${STALE}`);
    const [busy] = await q("SELECT 1 FROM intakes WHERE status = 'working'");
    if (busy) return;
    const [job] = await q<Intake>(
      `UPDATE intakes SET status = 'working', error = '', started_at = now(), attempt = attempt + 1
       WHERE id = (SELECT id FROM intakes WHERE status = 'waiting' ORDER BY id LIMIT 1) RETURNING *`);
    return job;
  });

/** 안내를 저장하고 원본을 붙인 뒤 자료를 끝냅니다. 중간에 실패하면 모두 되돌립니다. */
export async function finishIntake(id: number, from: { status: "working" | "review"; attempt: number }, draft: IntakeDraft, note: string, keepFiles: boolean) {
  const pageId = await tx(async (q) => {
    const [mine] = await q("SELECT 1 FROM intakes WHERE id = $1 AND status = $2 AND attempt = $3 FOR UPDATE", [id, from.status, from.attempt]);
    if (!mine) throw new UserError("이미 처리된 자료예요. 새로고침해 주세요.");
    let page = draft.pageId;
    if (page === null) page = await createPage(draft.input, note, q);
    else if (!(await updatePage(page, draft.version, draft.input, note, q)))
      throw new UserError("정리하는 사이 다른 사람이 그 안내를 고쳤어요. 다시 시도해 주세요.");
    await q(`UPDATE intakes SET status = 'done', draft = NULL, page_id = $2,
      names = coalesce((SELECT jsonb_agg(name ORDER BY id) FROM files WHERE intake_id = $1), '[]') WHERE id = $1`, [id, page]);
    if (keepFiles) await q("UPDATE files SET page_id = $2, intake_id = NULL WHERE intake_id = $1 AND ready", [id, page]);
    return page;
  });
  if (!keepFiles) await removeFiles((await intakeFiles(id)).map((f) => f.id));
  return pageId;
}

const noteFor = (files: { name: string }[]) =>
  `AI가 ‘${files[0].name}’${files.length > 1 ? ` 외 ${files.length - 1}개` : ""}(으)로 정리`.slice(0, 200);

async function work(job: Intake) {
  const signal = AbortSignal.timeout(JOB_SECONDS * 1000);
  const files = await intakeFiles(job.id);
  const [{ blocks, reasons }, pages] = await Promise.all([readSources(files), listPages()]);
  const hint = screen(job.hint).text;
  const out = await organize(blocks, hint, pages, signal);

  // AI가 고른 번호가 실제로 글을 넣을 수 있는 안내인지 확인합니다.
  const item = pages.find((p) => p.id === out.page_id && !p.link);
  const target = item && (await getPage(item.id));
  const result = target && !item.empty ? await merge(blocks, hint, target, signal) : out;

  const clean = (s: string) => s.trim().replace(/^# .*\n+/, "");
  let body = clean(result.body);
  const clutter = findClutter(body, result.dates);
  const source = blocks.map((b) => (b.type === "input_text" ? b.text : "")).join("\n");
  const missing = findMissing(source, `${result.summary}\n${body}`);
  if (clutter.length || missing.length) {
    // 다듬기에 실패하거나 숫자가 사라지면 처음 글을 그대로 씁니다.
    const next = await tidy(blocks, { summary: result.summary, body, dates: result.dates }, clutter, missing, signal).then(clean, (e) => { console.error("다듬기 실패", job.id, e); return ""; });
    if (next && findClutter(next, result.dates).length + findMissing(source, `${result.summary}\n${next}`).length < clutter.length + missing.length && !lostNumbers(body, next, result.dates).length) body = next;
  }
  const input: PageInput = {
    title: target?.title ?? (out.title.trim().slice(0, 200) || files[0].name),
    icon: target?.icon || firstEmoji(out.icon),
    link: "",
    category: target?.category ?? out.category,
    summary: result.summary.trim().slice(0, 500),
    body,
    tags: parseTags(result.tags.join(",")),
    dates: result.dates.filter((d) => isValidDate(d.date) && d.label.trim())
      .map((d) => ({ date: d.date, label: d.label.trim().slice(0, 100) })).sort((a, b) => a.date.localeCompare(b.date)),
  };
  if (!body) throw new UserError("AI가 자료에서 정리할 내용을 찾지 못했어요.");
  for (const p of [...out.privacy, ...(result === out ? [] : result.privacy)]) reasons.push(`공개하면 안 되는 내용일 수 있어요: ${p}`);
  for (const f of screen([input.title, input.summary, body].join("\n")).found) reasons.push(`정리한 글에 ${f}로 보이는 내용이 있어요.`);
  for (const u of result.unclear) reasons.push(`확인해 주세요: ${u}`);

  const draft: IntakeDraft = { input, pageId: target?.id ?? null, version: target?.version ?? 0, reasons: [...new Set(reasons)] };
  if (draft.reasons.length)
    await query("UPDATE intakes SET status = 'review', draft = $3::jsonb WHERE id = $1 AND status = 'working' AND attempt = $2",
      [job.id, job.attempt, JSON.stringify(draft)]);
  else await finishIntake(job.id, { status: "working", attempt: job.attempt }, draft, noteFor(files), true);
}

export async function runIntakes() {
  const began = Date.now();
  // 서버 한 번의 실행 시간(5분)을 넘지 않도록, 앞의 일이 빨리 끝났을 때만 이어서 합니다.
  while (Date.now() - began < 50_000) {
    const job = await claim();
    if (!job) return;
    try {
      await work(job);
    } catch (e) {
      if (!(e instanceof UserError)) console.error("자료 정리 실패", job.id, e);
      await query("UPDATE intakes SET status = 'failed', error = $3 WHERE id = $1 AND status = 'working' AND attempt = $2",
        [job.id, job.attempt, e instanceof UserError ? e.message : "정리하지 못했어요. 다시 시도해 주세요."]);
    }
  }
}
