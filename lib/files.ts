import "server-only";
import { query } from "./db.ts";
import { deleteObject, getObject, hasObjectStorage, putObject } from "./storage.ts";
import { chunkCount } from "./upload.ts";

export type StoredFile = { id: number; name: string; size: number; key: string };
const objectKey = (key: string, idx: number) => `files/${key}/${idx}`;

/** 조각 하나를 저장합니다. 파일 저장소를 쓰면 DB에는 조각이 있다는 표시만 남깁니다. */
export async function saveChunk(file: { id: number; key: string }, idx: number, data: Uint8Array<ArrayBuffer>) {
  const external = hasObjectStorage();
  if (external) await putObject(objectKey(file.key, idx), data);
  await query(
    "INSERT INTO file_chunks (file_id, idx, data) VALUES ($1, $2, $3) ON CONFLICT (file_id, idx) DO UPDATE SET data = excluded.data",
    [file.id, idx, external ? null : data]);
}

export async function readChunk(file: { id: number; key: string }, idx: number) {
  const [row] = await query<{ data: Uint8Array | null }>(
    "SELECT data FROM file_chunks WHERE file_id = $1 AND idx = $2", [file.id, idx]);
  if (!row) throw new Error("파일 조각이 없습니다.");
  return row.data ? new Uint8Array(row.data) : getObject(objectKey(file.key, idx));
}

export async function readFile(file: StoredFile) {
  const parts = [];
  for (let i = 0; i < chunkCount(file.size); i++) parts.push(await readChunk(file, i));
  return Buffer.concat(parts);
}

/** 저장소의 파일을 먼저 지우고 기록을 지웁니다. 도중에 실패하면 기록이 남아 다시 지울 수 있습니다. */
export async function removeFiles(ids: number[]) {
  for (const id of ids) {
    const chunks = await query<{ key: string; idx: number }>(
      "SELECT f.key, c.idx FROM files f JOIN file_chunks c ON c.file_id = f.id WHERE f.id = $1 AND c.data IS NULL", [id]);
    for (const c of chunks) await deleteObject(objectKey(c.key, c.idx));
    await query("DELETE FROM files WHERE id = $1", [id]);
  }
}

/** 도중에 끊긴 업로드를 정리합니다. */
export async function cleanStale() {
  try {
    const files = await query<{ id: number }>(
      `SELECT f.id FROM files f LEFT JOIN intakes i ON i.id = f.intake_id
       WHERE f.created_at < now() - interval '1 day' AND (NOT f.ready OR i.status IN ('uploading', 'done')) LIMIT 50`);
    await removeFiles(files.map((f) => f.id));
    await query(`DELETE FROM intakes WHERE status = 'uploading' AND created_at < now() - interval '1 day'
      AND NOT EXISTS (SELECT 1 FROM files WHERE intake_id = intakes.id)`);
  } catch (e) {
    console.error("끊긴 업로드 정리 실패", e);
  }
}

export async function storageUsage() {
  const [row] = await query<{ used: string; n: number }>("SELECT coalesce(sum(size), 0)::text AS used, count(*)::int AS n FROM files WHERE ready");
  const limit = Number(process.env.STORAGE_LIMIT_GB) || (hasObjectStorage() ? 5 : 0);
  return { used: Number(row.used), count: row.n, limit: limit * 1024 ** 3 };
}
