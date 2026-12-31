"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { CHUNK_SIZE, chunkCount } from "@/lib/upload.ts";

async function call(url: string, init: RequestInit) {
  const res = await fetch(url, init);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "올리지 못했습니다. 다시 시도해 주세요.");
  return data;
}

export function Uploader({ pageId }: { pageId: number }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [progress, setProgress] = useState("");
  const [errors, setErrors] = useState<string[]>([]);

  async function upload(files: File[]) {
    if (progress || !files.length) return;
    const failed: string[] = [];
    setErrors([]);
    for (const file of files) {
      setProgress(`${file.name} 올리는 중 0%`);
      try {
        const { id } = await call("/api/files", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pageId, name: file.name, size: file.size }),
        });
        const total = chunkCount(file.size);
        for (let i = 0; i < total; i++) {
          await call(`/api/files/${id}?chunk=${i}`, { method: "PUT", body: file.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE) });
          setProgress(`${file.name} 올리는 중 ${Math.round(((i + 1) / total) * 100)}%`);
        }
      } catch (e) {
        failed.push(`${file.name}: ${e instanceof TypeError ? "인터넷 연결을 확인해 주세요." : (e as Error).message}`);
      }
    }
    setProgress("");
    setErrors(failed);
    if (input.current) input.current.value = "";
    router.refresh();
  }

  return (
    <div className={over ? "drop over" : "drop"}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); upload([...e.dataTransfer.files]); }}>
      <div className="row">
        <button className="btn" disabled={!!progress} onClick={() => input.current?.click()}>파일 고르기</button>
        <span className="muted" role="status">{progress || "또는 이곳에 파일을 끌어다 놓으세요 (하나에 50MB까지)"}</span>
      </div>
      <input ref={input} type="file" multiple hidden aria-label="첨부 파일" onChange={(e) => upload([...(e.target.files ?? [])])} />
      {errors.map((e) => <p key={e} className="error" role="alert">{e}</p>)}
    </div>
  );
}
