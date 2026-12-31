"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { call, uploadFile } from "@/lib/client-upload.ts";
import { formatSize } from "@/lib/format.ts";
import { MAX_FILE_SIZE, sourceKind } from "@/lib/upload.ts";

export function IntakeBox() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [text, setText] = useState("");
  const [writing, setWriting] = useState(false);
  const [hint, setHint] = useState("");
  const [together, setTogether] = useState(false);
  const [over, setOver] = useState(false);
  const [progress, setProgress] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const busy = !!progress;

  function add(list: File[]) {
    if (busy || !list.length) return;
    const bad: string[] = [];
    const good = list.filter((f) => {
      const why = !sourceKind(f.name) ? "AI가 읽지 못하는 형식이에요. 안내 문서에 직접 첨부해 주세요."
        : f.size > MAX_FILE_SIZE ? "하나에 50MB까지 올릴 수 있어요." : !f.size ? "빈 파일이에요." : "";
      if (why) bad.push(`${f.name}: ${why}`);
      return !why;
    });
    setErrors(bad);
    setFiles([...files, ...good]);
    if (input.current) input.current.value = "";
  }

  async function send() {
    const all = text.trim() ? [...files, new File([text], "붙여넣은 글.txt", { type: "text/plain" })] : files;
    const failed: string[] = [];
    const left: File[] = [];
    setErrors([]);
    for (const group of together ? [all] : all.map((f) => [f])) {
      try {
        setProgress("보내는 중");
        const { id } = await call("/api/intakes", "POST", { hint });
        for (const file of group) await uploadFile(file, { intakeId: id }, setProgress);
        await call(`/api/intakes/${id}`, "PUT");
      } catch (e) {
        failed.push(`${group.map((f) => f.name).join(", ")}: ${(e as Error).message}`);
        left.push(...group.filter((f) => files.includes(f)));
      }
    }
    setProgress("");
    setErrors(failed);
    setFiles(left);
    if (failed.length) return router.refresh();
    setText(""); setHint(""); setWriting(false);
    router.push("/inbox");
    router.refresh();
  }

  const ready = files.length > 0 || text.trim().length > 0;
  return (
    <section className={over ? "put over" : "put"} aria-label="AI에게 자료 맡기기"
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false); }}
      onDrop={(e) => { e.preventDefault(); setOver(false); add([...e.dataTransfer.files]); }}>
      <div className="put-head">
        <span><b>자료를 여기에 놓으면 AI가 정리해 넣어요</b>한글, 워드, 엑셀, PDF, 사진을 읽고 알맞은 묶음에 안내를 만들어요.</span>
        <div className="row">
          <button className={ready ? "btn" : "btn primary"} disabled={busy} onClick={() => input.current?.click()}>파일 고르기</button>
          <button className="btn" disabled={busy} aria-expanded={writing} onClick={() => setWriting(!writing)}>글 붙여넣기</button>
        </div>
      </div>
      <input ref={input} type="file" multiple hidden aria-label="맡길 파일" onChange={(e) => add([...(e.target.files ?? [])])} />
      {writing && <textarea rows={6} aria-label="붙여넣을 글" placeholder="쪽지나 공지 내용을 붙여넣으세요" value={text} disabled={busy} onChange={(e) => setText(e.target.value)} />}
      {files.length > 0 && (
        <ul className="files">
          {files.map((f, i) => (
            <li key={i}><span className="name">{f.name}</span><span className="muted">{formatSize(f.size)}</span>
              <button className="textbtn" disabled={busy} aria-label={`${f.name} 빼기`} onClick={() => setFiles(files.filter((_, j) => j !== i))}>빼기</button></li>
          ))}
        </ul>
      )}
      {ready && (
        <div className="put-send">
          <input aria-label="AI에게 남길 말" placeholder="AI에게 남길 말 (선택) 예: 현장체험학습 안내에 합쳐 줘" value={hint} maxLength={500} disabled={busy} onChange={(e) => setHint(e.target.value)} />
          {files.length + (text.trim() ? 1 : 0) > 1 && (
            <label className="check"><input type="checkbox" checked={together} disabled={busy} onChange={(e) => setTogether(e.target.checked)} />모두 묶어 안내 하나로 만들기 (공문과 붙임)</label>
          )}
          <p className="hint">자료는 외부 AI 서비스로 보내져요. 학생 명단, 상담 기록, 비밀번호가 든 자료는 넣지 마세요.</p>
          <button className="btn primary" disabled={busy} onClick={send}>{busy ? "보내는 중" : "AI에게 맡기기"}</button>
        </div>
      )}
      <span className="muted" role="status">{progress}</span>
      {errors.map((e) => <p key={e} className="error" role="alert">{e}</p>)}
    </section>
  );
}
