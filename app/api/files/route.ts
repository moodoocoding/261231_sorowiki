import { getRole } from "@/lib/auth.ts";
import { query } from "@/lib/db.ts";
import { cleanStale } from "@/lib/files.ts";
import { getIntake } from "@/lib/intakes.ts";
import { MAX_FILE_SIZE } from "@/lib/upload.ts";
import { getPage } from "@/lib/pages.ts";

export async function POST(req: Request) {
  if ((await getRole()) !== "editor") return Response.json({ error: "편집 권한이 필요합니다." }, { status: 403 });
  const { pageId = null, intakeId = null, name, size } = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  if (typeof name !== "string" || !name.trim() || !Number.isInteger(size) || Number.isInteger(pageId) === Number.isInteger(intakeId))
    return Response.json({ error: "잘못된 요청입니다." }, { status: 400 });
  if ((size as number) < 1) return Response.json({ error: "빈 파일은 올릴 수 없습니다." }, { status: 400 });
  if ((size as number) > MAX_FILE_SIZE)
    return Response.json({ error: "파일은 하나에 50MB까지 올릴 수 있습니다." }, { status: 413 });
  const found = pageId ? await getPage(pageId as number) : (await getIntake(intakeId as number))?.status === "uploading";
  if (!found) return Response.json({ error: "안내를 찾을 수 없습니다." }, { status: 404 });
  await cleanStale();
  // macOS에서 올린 한글 파일명이 자모로 풀려 보이지 않게 합칩니다.
  const clean = name.normalize("NFC").replace(/[\u0000-\u001f\u007f/\\]/g, "_").trim().slice(-200);
  const [file] = await query<{ id: number }>(
    "INSERT INTO files (page_id, intake_id, name, size) VALUES ($1, $2, $3, $4) RETURNING id", [pageId, intakeId, clean, size]);
  return Response.json(file);
}
