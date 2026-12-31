import Link from "next/link";
import { dropIntake, redoIntake } from "@/app/actions.ts";
import { ConfirmButton } from "@/components/ConfirmButton.tsx";
import { IntakeBox } from "@/components/IntakeBox.tsx";
import { IntakePoll } from "@/components/IntakePoll.tsx";
import { requireEditor } from "@/lib/auth.ts";
import { storageUsage } from "@/lib/files.ts";
import { formatDateTime, formatSize } from "@/lib/format.ts";
import { listIntakes, type IntakeItem } from "@/lib/intakes.ts";
import { aiReady } from "@/lib/organizer.ts";

export const metadata = { title: "AI 정리함" };
const LABEL = { uploading: "", waiting: "차례를 기다려요", working: "AI가 읽고 정리하는 중", review: "확인이 필요해요", failed: "정리하지 못했어요", done: "정리했어요" };

export default async function Page() {
  await requireEditor("/inbox");
  const [items, usage] = await Promise.all([listIntakes(), storageUsage()]);
  const active = items.some((i) => i.status === "waiting" || i.status === "working");
  const full = usage.limit > 0 && usage.used > usage.limit * 0.8;

  const row = (i: IntakeItem) => (
    <li key={i.id}>
      <div className="intake">
        <span className={`state ${i.status}`}>{LABEL[i.status]}</span>
        <b>{i.status === "done" && i.page_title ? <Link href={`/pages/${i.page_id}`}>{i.page_title}</Link> : i.draft?.input.title ?? i.files[0]}</b>
        <small>{i.files.join(", ")} · {formatDateTime(i.created_at)}</small>
        {i.status === "failed" && <p>{i.error}</p>}
        {i.status === "review" && <p>{i.draft?.reasons[0]}{(i.draft?.reasons.length ?? 0) > 1 && ` 외 ${i.draft!.reasons.length - 1}가지`}</p>}
      </div>
      <div className="row">
        {i.status === "review" && <Link className="btn primary small" href={`/inbox/${i.id}`}>확인하기</Link>}
        {i.status === "failed" && <form action={redoIntake}><input type="hidden" name="id" value={i.id} /><button className="btn small">다시 시도</button></form>}
        {(i.status === "failed" || i.status === "waiting") && (
          <form action={dropIntake}><input type="hidden" name="id" value={i.id} />
            <ConfirmButton className="btn small danger" message="이 자료를 지울까요? 올린 파일도 함께 지워지고 되돌릴 수 없습니다.">지우기</ConfirmButton></form>
        )}
      </div>
    </li>
  );

  return (
    <div className="narrow">
      <div className="crumb"><Link href="/">홈</Link><b>AI 정리함</b></div>
      <h1>AI 정리함</h1>
      {aiReady() ? <IntakeBox /> : <p className="wait">AI가 아직 연결되지 않았어요. 관리자가 연결하면 자료를 맡길 수 있어요.</p>}
      {active && <IntakePoll />}
      {items.length ? <ul className="rows" aria-live="polite">{items.map(row)}</ul> : <p className="empty">아직 맡긴 자료가 없어요.</p>}
      <p className={full ? "error" : "muted"}>
        파일 {usage.count}개, {formatSize(usage.used)} 사용{usage.limit > 0 && ` (전체 ${formatSize(usage.limit)})`}{full && ". 저장 공간이 얼마 남지 않았어요."}
      </p>
    </div>
  );
}
