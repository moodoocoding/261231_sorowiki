import { CHUNK_SIZE, chunkCount } from "./upload.ts";

export async function call(url: string, method: string, body?: Blob | object) {
  const json = body && !(body instanceof Blob);
  let res: Response;
  try {
    res = await fetch(url, { method, body: json ? JSON.stringify(body) : (body as Blob | undefined), headers: json ? { "Content-Type": "application/json" } : {} });
  } catch {
    throw new Error("인터넷 연결을 확인해 주세요.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "올리지 못했습니다. 다시 시도해 주세요.");
  return data;
}

export async function uploadFile(file: File, owner: { pageId: number } | { intakeId: number }, onProgress: (text: string) => void) {
  onProgress(`${file.name} 올리는 중 0%`);
  const { id } = await call("/api/files", "POST", { ...owner, name: file.name, size: file.size });
  const total = chunkCount(file.size);
  for (let i = 0; i < total; i++) {
    await call(`/api/files/${id}?chunk=${i}`, "PUT", file.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE));
    onProgress(`${file.name} 올리는 중 ${Math.round(((i + 1) / total) * 100)}%`);
  }
}
