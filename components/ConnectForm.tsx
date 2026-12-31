"use client";
import { useActionState, useState } from "react";
import { connectSheet } from "@/app/actions.ts";

export function CopyCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <>
      <button type="button" className="btn primary" onClick={async () => { await navigator.clipboard.writeText(code); setCopied(true); }}>{copied ? "복사했어요" : "코드 복사하기"}</button>
      <details><summary>코드 보기</summary><textarea className="code" readOnly rows={12} value={code} aria-label="붙여넣을 코드" onFocus={(e) => e.target.select()} /></details>
    </>
  );
}

export function ConnectForm({ page, url }: { page: number; url: string }) {
  const [state, action, pending] = useActionState(connectSheet, null);
  return (
    <form action={action}>
      <input type="hidden" name="id" value={page} />
      <label htmlFor="url">웹 앱 URL</label>
      <input id="url" name="url" type="url" required defaultValue={url} placeholder="https://script.google.com/macros/s/.../exec" autoComplete="off" />
      {state?.error && <p className="error" role="alert">{state.error}</p>}
      <button className="btn primary" disabled={pending}>{pending ? "확인하는 중" : "연결하기"}</button>
    </form>
  );
}
