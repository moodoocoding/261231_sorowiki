import { getRole } from "@/lib/auth.ts";
import { query } from "@/lib/db.ts";
import { MAX_FILE_SIZE } from "@/lib/upload.ts";
import { getPage } from "@/lib/pages.ts";

export async function POST(req: Request) {
  if ((await getRole()) !== "editor") return Response.json({ error: "편집 권한이 필요합니다." }, { status: 403 });
  const { pageId, name, size } = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  if (typeof name !== "string" || !name.trim() || !Number.isInteger(size) || !Number.isInteger(pageId))
    return Response.json({ error: "잘못된 요청입니다." }, { status: 400 });
  if ((size as number) < 1) return Response.json({ error: "빈 파일은 올릴 수 없습니다." }, { status: 400 });
  if ((size as number) > MAX_FILE_SIZE)
    return Response.json({ error: "파일은 하나에 50MB까지 올릴 수 있습니다." }, { status: 413 });
  if (!(await getPage(pageId as number))) return Response.json({ error: "문서를 찾을 수 없습니다." }, { status: 404 });
  // 도중에 끊긴 업로드가 자리를 차지하지 않도록 정리합니다.
  await query("DELETE FROM files WHERE NOT ready AND created_at < now() - interval '1 day'");
  // macOS에서 올린 한글 파일명이 자모로 풀려 보이지 않게 합칩니다.
  const clean = name.normalize("NFC").replace(/[\u0000-\u001f\u007f/\\]/g, "_").trim().slice(-200);
  const [file] = await query<{ id: number }>(
    "INSERT INTO files (page_id, name, size) VALUES ($1, $2, $3) RETURNING id", [pageId, clean, size]);
  return Response.json(file);
}
