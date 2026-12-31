import Link from "next/link";
import { notFound } from "next/navigation";
import { restoreRevision } from "@/app/actions.ts";
import { ConfirmButton } from "@/components/ConfirmButton.tsx";
import { Markdown } from "@/components/Markdown.tsx";
import { requireViewer } from "@/lib/auth.ts";
import { formatDateTime, parseId } from "@/lib/format.ts";
import { getPage, listRevisions } from "@/lib/pages.ts";

export const metadata = { title: "수정 이력" };
export default async function Page({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ v?: string }>;
}) {
  const id = parseId((await params).id);
  if (!id) notFound();
  const editor = (await requireViewer(`/pages/${id}/history`)) === "editor";
  const [page, revisions, { v }] = await Promise.all([getPage(id), listRevisions(id), searchParams]);
  if (!page) notFound();
  const shown = revisions.find((r) => String(r.version) === v);
  return (
    <div className="narrow">
      <Link href={`/pages/${id}`}>안내로 돌아가기</Link>
      <h1>{page.title} 수정 이력</h1>
      <ul className="files">
        {revisions.map((r) => (
          <li key={r.id}>
            <Link className="name" href={`?v=${r.version}#shown`}>{r.note}</Link>
            <span className="muted">{formatDateTime(r.created_at)}</span>
            {r.version === page.version ? <span className="muted">현재 내용</span> : editor && (
              <form action={restoreRevision}>
                <input type="hidden" name="id" value={id} /><input type="hidden" name="version" value={r.version} />
                <ConfirmButton className="btn" message="이때의 내용으로 되돌릴까요? 지금 내용도 이력에 남습니다.">되돌리기</ConfirmButton>
              </form>
            )}
          </li>
        ))}
      </ul>
      {shown && (
        <section id="shown">
          <h2>{formatDateTime(shown.created_at)}의 내용: {shown.title}</h2>
          {shown.link && <p>바깥 주소: {shown.link}</p>}
          {shown.summary && <p className="lead">{shown.summary}</p>}
          <Markdown>{shown.body}</Markdown>
        </section>
      )}
    </div>
  );
}
