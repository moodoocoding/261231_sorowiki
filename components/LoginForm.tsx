"use client";
import { useActionState } from "react";
import { login } from "@/app/actions.ts";

export function LoginForm({ site, next, needEditor }: { site: string; next: string; needEditor: boolean }) {
  const [state, action, pending] = useActionState(login, null);
  return (
    <form action={action}>
      <h1>{site}</h1>
      <p className="muted">{needEditor ? "이 화면은 편집용 비밀번호가 필요합니다." : "학교에서 안내받은 비밀번호를 입력해 주세요."}</p>
      <input type="hidden" name="next" value={next} />
      <label htmlFor="password">비밀번호</label>
      <input id="password" name="password" type="password" autoComplete="current-password" required autoFocus />
      {state?.error && <p className="error" role="alert">{state.error}</p>}
      <button className="btn primary" disabled={pending}>{pending ? "확인하는 중" : "들어가기"}</button>
    </form>
  );
}
