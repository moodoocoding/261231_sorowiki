import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteFile, togglePin, trashPage } from "@/app/actions.ts";
import { ConfirmButton } from "@/components/ConfirmButton.tsx";
import { Markdown } from "@/components/Markdown.tsx";
import { Uploader } from "@/components/Uploader.tsx";
import { getRole, requireViewer } from "@/lib/auth.ts";
import { categoryName } from "@/lib/categories.ts";
import { formatDateTime, formatDay, formatSize, linkWikiTitles, parseId } from "@/lib/format.ts";
import { getPage, listFiles, listPages } from "@/lib/pages.ts";
import { inlineType } from "@/lib/upload.ts";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props) {
  const id = parseId((await params).id);
  return { title: id && (await getRole()) ? (await getPage(id))?.title : undefined };
}

export default async function Page({ params }: Props) {
  const id = parseId((await params).id);
  if (!id) notFound();
  const editor = (await requireViewer(`/pages/${id}`)) === "editor";
  const [page, files, all] = await Promise.all([getPage(id), listFiles(id), listPages()]);
  if (!page) notFound();
  return (
    <article className="narrow">
      <Link href={`/category/${page.category}`}>{categoryName(page.category)}</Link>
      <h1>{page.pinned && <span className="pin">고정</span>}{page.title}</h1>
      <div className="meta">
        <span>{formatDateTime(page.updated_at)} 수정</span>
        <Link href={`/pages/${id}/history`}>수정 이력</Link>
      </div>
      {editor && (
        <div className="row toolbar">
          <Link className="btn primary" href={`/pages/${id}/edit`}>고치기</Link>
          <form action={togglePin}>
            <input type="hidden" name="id" value={id} /><input type="hidden" name="pinned" value={String(!page.pinned)} />
            <button className="btn">{page.pinned ? "고정 풀기" : "홈에 고정"}</button>
          </form>
          <form action={trashPage}>
            <input type="hidden" name="id" value={id} />
            <ConfirmButton className="btn danger" message="이 문서를 휴지통으로 옮길까요?">지우기</ConfirmButton>
          </form>
        </div>
      )}
      {page.summary && <p className="lead">{page.summary}</p>}
      {page.dates.length > 0 && (
        <ul className="dates">
          {page.dates.map((d, i) => <li key={i}><b>{d.date.slice(0, 4)}년 {formatDay(d.date)}</b> {d.label}</li>)}
        </ul>
      )}
      {page.body && <Markdown>{linkWikiTitles(page.body, all)}</Markdown>}
      {page.tags.length > 0 && (
        <div className="tags">{page.tags.map((t) => <Link key={t} href={`/search?q=${encodeURIComponent(t)}`}>{t}</Link>)}</div>
      )}
      {(files.length > 0 || editor) && <h2>첨부 파일</h2>}
      {files.length > 0 && (
        <ul className="files">
          {files.map((f) => (
            <li key={f.id}>
              <a className="name" href={`/api/files/${f.id}`}>{f.name}</a>
              <span className="muted">{formatSize(f.size)}</span>
              {inlineType(f.name) && <a href={`/api/files/${f.id}?view`} target="_blank" rel="noreferrer">바로 보기</a>}
              {editor && (
                <form action={deleteFile}>
                  <input type="hidden" name="fileId" value={f.id} />
                  <ConfirmButton className="textbtn" message={`‘${f.name}’ 파일을 지울까요? 첨부 파일은 되돌릴 수 없습니다.`}>지우기</ConfirmButton>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
      {editor && <Uploader pageId={id} />}
    </article>
  );
}
