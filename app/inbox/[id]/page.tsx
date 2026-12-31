import Link from "next/link";
import { redirect } from "next/navigation";
import { dropIntake, redoIntake } from "@/app/actions.ts";
import { ConfirmButton } from "@/components/ConfirmButton.tsx";
import { DateCards, Schedule } from "@/components/Schedule.tsx";
import { Markdown } from "@/components/Markdown.tsx";
import { PageForm } from "@/components/PageForm.tsx";
import { requireEditor } from "@/lib/auth.ts";
import { categoryOf } from "@/lib/categories.ts";
import { formatSize, parseId } from "@/lib/format.ts";
import { getIntake, intakeFiles } from "@/lib/intakes.ts";
import { SCHEDULE_MIN } from "@/lib/schedule.ts";
import { inlineType } from "@/lib/upload.ts";

export const metadata = { title: "정리한 내용 확인" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const id = parseId((await params).id);
  await requireEditor(`/inbox/${id ?? ""}`);
  const intake = id ? await getIntake(id) : undefined;
  if (!id || intake?.status !== "review" || !intake.draft) redirect("/inbox");
  const { input, pageId, version, reasons } = intake.draft;
  const files = await intakeFiles(id);
  return (
    <div className="narrow">
      <div className="crumb"><Link href="/">홈</Link><Link href="/inbox">AI 정리함</Link><b>확인하기</b></div>
      <h1>{input.title}</h1>
      <p className="muted">{pageId ? "이미 있는 안내를 고칩니다." : `‘${categoryOf(input.category).name}’ 묶음에 새 안내로 넣습니다.`} 올리기 전에는 다른 사람에게 보이지 않아요.</p>
      <div className="box warn"><p className="box-name">올리기 전에 확인해 주세요</p><ul>{reasons.map((r) => <li key={r}>{r}</li>)}</ul></div>
      <h2>올린 자료</h2>
      <ul className="files">
        {files.map((f) => (
          <li key={f.id}><a className="name" href={`/api/files/${f.id}`}>{f.name}</a><span className="muted">{formatSize(f.size)}</span>
            {inlineType(f.name) && <a href={`/api/files/${f.id}?view`} target="_blank" rel="noreferrer">바로 보기</a>}</li>
        ))}
      </ul>
      <h2>정리한 내용</h2>
      <p className="lead">{input.summary}</p>
      {input.dates.length >= SCHEDULE_MIN ? <Schedule dates={input.dates} /> : input.dates.length > 0 && <DateCards dates={input.dates} />}
      <Markdown>{input.body}</Markdown>
      <h2>고치고 올리기</h2>
      <PageForm draft={{ ...input, id: pageId ?? undefined, version, intake: id }} />
      <div className="row toolbar">
        <form action={redoIntake}><input type="hidden" name="id" value={id} /><button className="btn">AI가 다시 정리하기</button></form>
        <form action={dropIntake}><input type="hidden" name="id" value={id} />
          <ConfirmButton className="btn danger" message="이 자료를 지울까요? 올린 파일도 함께 지워지고 되돌릴 수 없습니다.">자료 지우기</ConfirmButton></form>
      </div>
    </div>
  );
}
