import { getRole } from "@/lib/auth.ts";
import { query } from "@/lib/db.ts";
import { parseId } from "@/lib/format.ts";
import { chunkCount, chunkLength, inlineType } from "@/lib/upload.ts";

type Ctx = { params: Promise<{ id: string }> };
const fail = (error: string, status: number) => Response.json({ error }, { status });

export async function PUT(req: Request, { params }: Ctx) {
  if ((await getRole()) !== "editor") return fail("편집 권한이 필요합니다.", 403);
  const id = parseId((await params).id);
  const idx = Number(new URL(req.url).searchParams.get("chunk") ?? NaN);
  const [file] = id ? await query<{ size: number }>("SELECT size FROM files WHERE id = $1 AND NOT ready", [id]) : [];
  if (!file) return fail("파일을 찾을 수 없습니다.", 404);
  const total = chunkCount(file.size);
  if (!Number.isInteger(idx) || idx < 0 || idx >= total) return fail("잘못된 요청입니다.", 400);
  const expected = chunkLength(file.size, idx);
  if (Number(req.headers.get("content-length") ?? expected) !== expected) return fail("파일 크기가 맞지 않습니다.", 400);
  const data = new Uint8Array(await req.arrayBuffer());
  if (data.length !== expected) return fail("파일 크기가 맞지 않습니다.", 400);
  await query(
    "INSERT INTO file_chunks (file_id, idx, data) VALUES ($1, $2, $3) ON CONFLICT (file_id, idx) DO UPDATE SET data = excluded.data",
    [id, idx, data]);
  const done = await query(
    "UPDATE files SET ready = true WHERE id = $1 AND (SELECT count(*) FROM file_chunks WHERE file_id = $1) = $2 RETURNING id",
    [id, total]);
  return Response.json({ ready: done.length > 0 });
}

export async function GET(req: Request, { params }: Ctx) {
  if (!(await getRole())) return fail("로그인이 필요합니다.", 401);
  const id = parseId((await params).id);
  const [file] = id
    ? await query<{ name: string; size: number }>(
        `SELECT f.name, f.size FROM files f JOIN pages p ON p.id = f.page_id
         WHERE f.id = $1 AND f.ready AND p.status = 'published'`, [id])
    : [];
  if (!file) return fail("파일을 찾을 수 없습니다.", 404);

  const inline = new URL(req.url).searchParams.has("view") ? inlineType(file.name) : undefined;
  const total = chunkCount(file.size);
  let idx = 0;
  const stream = new ReadableStream<Uint8Array>({
    async pull(c) {
      if (idx >= total) return c.close();
      const [row] = await query<{ data: Uint8Array }>(
        "SELECT data FROM file_chunks WHERE file_id = $1 AND idx = $2", [id, idx++]);
      if (!row) return c.error(new Error("파일 조각이 없습니다."));
      c.enqueue(new Uint8Array(row.data));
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
