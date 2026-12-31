import { getRole } from "@/lib/auth.ts";
import { query } from "@/lib/db.ts";
import { readChunk, saveChunk } from "@/lib/files.ts";
import { parseId } from "@/lib/format.ts";
import { StorageError } from "@/lib/storage.ts";
import { chunkCount, chunkLength, inlineType } from "@/lib/upload.ts";

type Ctx = { params: Promise<{ id: string }> };
const fail = (error: string, status: number) => Response.json({ error }, { status });

export async function PUT(req: Request, { params }: Ctx) {
  if ((await getRole()) !== "editor") return fail("편집 권한이 필요합니다.", 403);
  const id = parseId((await params).id);
  const idx = Number(new URL(req.url).searchParams.get("chunk") ?? NaN);
  const [file] = id ? await query<{ id: number; size: number; key: string }>("SELECT id, size, key FROM files WHERE id = $1 AND NOT ready", [id]) : [];
  if (!file) return fail("파일을 찾을 수 없습니다.", 404);
  const total = chunkCount(file.size);
  if (!Number.isInteger(idx) || idx < 0 || idx >= total) return fail("잘못된 요청입니다.", 400);
  const expected = chunkLength(file.size, idx);
  if (Number(req.headers.get("content-length") ?? expected) !== expected) return fail("파일 크기가 맞지 않습니다.", 400);
  const data = new Uint8Array(await req.arrayBuffer());
  if (data.length !== expected) return fail("파일 크기가 맞지 않습니다.", 400);
  try {
    await saveChunk(file, idx, data);
  } catch (e) {
    console.error("파일 저장 실패", e);
    return fail(`파일을 저장하지 못했습니다. ${e instanceof StorageError ? e.message : "저장 공간이 찼거나 연결이 끊겼을 수 있습니다."}`, 502);
  }
  const done = await query(
    "UPDATE files SET ready = true WHERE id = $1 AND (SELECT count(*) FROM file_chunks WHERE file_id = $1) = $2 RETURNING id",
    [id, total]);
  return Response.json({ ready: done.length > 0 });
}

export async function GET(req: Request, { params }: Ctx) {
  const role = await getRole();
  if (!role) return fail("로그인이 필요합니다.", 401);
  const id = parseId((await params).id);
  const [file] = id
    ? await query<{ id: number; name: string; size: number; key: string }>(
        // 아직 공개하지 않은 AI 정리함의 파일은 편집자만 볼 수 있습니다.
        `SELECT f.id, f.name, f.size, f.key FROM files f LEFT JOIN pages p ON p.id = f.page_id
         WHERE f.id = $1 AND f.ready AND (p.status = 'published' OR (f.page_id IS NULL AND $2))`, [id, role === "editor"])
    : [];
  if (!file) return fail("파일을 찾을 수 없습니다.", 404);

  const inline = new URL(req.url).searchParams.has("view") ? inlineType(file.name) : undefined;
  const total = chunkCount(file.size);
  let idx = 0;
  const stream = new ReadableStream<Uint8Array>({
    async pull(c) {
      if (idx >= total) return c.close();
      c.enqueue(await readChunk(file, idx++));
    },
  });
  const encoded = encodeURIComponent(file.name).replace(/['()*]/g, (ch) => "%" + ch.charCodeAt(0).toString(16));
  return new Response(stream, {
    headers: {
      "Content-Type": inline ?? "application/octet-stream",
      "Content-Length": String(file.size),
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encoded}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
