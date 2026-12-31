"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { uploadFile } from "@/lib/client-upload.ts";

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
      try {
        await uploadFile(file, { pageId }, setProgress);
      } catch (e) {
        failed.push(`${file.name}: ${(e as Error).message}`);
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
