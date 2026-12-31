import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteFile, pinPage, trashPage } from "@/app/actions.ts";
import { ConfirmButton } from "@/components/ConfirmButton.tsx";
import { Markdown } from "@/components/Markdown.tsx";
import { Sheet, SheetMenu } from "@/components/Sheet.tsx";
import { DateCards, Schedule } from "@/components/Schedule.tsx";
import { Uploader } from "@/components/Uploader.tsx";
import { getRole, requireViewer } from "@/lib/auth.ts";
import { categoryOf } from "@/lib/categories.ts";
import { formatDateTime, formatSize, linkWikiTitles, parseId } from "@/lib/format.ts";
import { getPage, listFiles, listPages, PIN_MAX } from "@/lib/pages.ts";
import { SCHEDULE_MIN } from "@/lib/schedule.ts";
import { sheetRef } from "@/lib/grid.ts";
import { readSheet } from "@/lib/sheet.ts";
import { getScript } from "@/lib/sheet-write.ts";
import { inlineType } from "@/lib/upload.ts";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string | string[] }> };

export async function generateMetadata({ params }: Props) {
  const id = parseId((await params).id);
  return { title: id && (await getRole()) ? (await getPage(id))?.title : undefined };
}

export default async function Page({ params, searchParams }: Props) {
  const id = parseId((await params).id);
  if (!id) notFound();
  const editor = (await requireViewer(`/pages/${id}`)) === "editor";
  const [page, files, all] = await Promise.all([getPage(id), listFiles(id), listPages()]);
  if (!page) notFound();
  const category = categoryOf(page.category);
  const siblings = all.filter((p) => p.id !== id && !p.link && categoryOf(p.category).slug === category.slug);
  const empty = !page.body && !page.link && !page.summary && !page.dates.length && !files.length;
  const ref = sheetRef(page.link);
  const { tab } = await searchParams;
  const [view, script] = ref ? await Promise.all([readSheet(ref, typeof tab === "string" ? tab : undefined), getScript(ref.id)]) : [null];
  const pinned = all.some((p) => p.id === id && p.pinned), full = !pinned && all.filter((p) => p.pinned).length >= PIN_MAX;
  const tools = editor && (
    <>
      {!empty && (
        <form action={pinPage}>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="on" value={pinned ? "0" : "1"} />
          <button className="btn" disabled={full}>{pinned ? "첫 화면에서 내리기" : full ? `첫 화면 바로가기 ${PIN_MAX}개가 다 찼어요` : "첫 화면에 고정"}</button>
        </form>
      )}
      <form action={trashPage}>
        <input type="hidden" name="id" value={id} />
        <ConfirmButton className="btn danger" message="이 안내를 휴지통으로 옮길까요?">지우기</ConfirmButton>
      </form>
    </>
  );
  const calendar = page.dates.length >= SCHEDULE_MIN;
  const title = <h1><span aria-hidden="true">{page.icon || "📄"}</span> {page.title}</h1>;
  const menu = ref && (
    <SheetMenu link={page.link} gid={view?.gid} page={id} editor={editor} connected={Boolean(script?.url)}>
      <Link href={`/category/${category.slug}`}>{category.name} 모두 보기</Link>
      <Link href={`/pages/${id}/history`}>수정 이력</Link>
      {editor && <Link href={`/pages/${id}/edit`}>안내 고치기</Link>}
      {tools}
    </SheetMenu>
  );
  return (
    <article className={calendar || ref ? "wide" : "narrow"}>
      {!ref && <div className="crumb"><Link href="/">홈</Link><Link className="tag" style={{ background: category.color }} href={`/category/${category.slug}`}><span aria-hidden="true">{category.icon}</span> {category.name}</Link><b>{page.title}</b></div>}
      {!ref && title}
      {!ref && <div className="meta">
        <span>{formatDateTime(page.updated_at)} 수정</span>
        <Link href={`/pages/${id}/history`}>수정 이력</Link>
      </div>}
      {editor && !ref && (
        <div className="row toolbar">
          <Link className="btn primary" href={`/pages/${id}/edit`}>고치기</Link>
          {tools}
        </div>
      )}
      {page.link && !ref && <p><a className="btn primary" href={page.link} target="_blank" rel="noopener noreferrer">바깥 페이지 열기 ↗</a></p>}
      {empty && <p className="wait">{editor ? "아직 내용이 없어요. 고치기를 눌러 글을 쓰거나, 구글 시트 같은 바깥 주소를 넣어 주세요." : "아직 준비 중인 안내예요."}</p>}
      {page.summary && !ref && <p className="lead">{page.summary}</p>}
      {ref && <Sheet view={view} link={page.link} page={id} editor={editor} connected={Boolean(script?.url)} booking={category.slug === "rooms"} color={category.color} title={title} menu={menu} />}
      {ref && page.summary && <p className="notes">{page.summary}</p>}
      {calendar && <Schedule dates={page.dates} />}
      {page.dates.length > 0 && !calendar && (
        <DateCards dates={page.dates} />
      )}
      {page.body && <Markdown toc>{linkWikiTitles(page.body, all)}</Markdown>}
      {page.tags.length > 0 && (
        <div className="tags">{page.tags.map((t) => <Link key={t} href={`/search?q=${encodeURIComponent(t)}`}>{t}</Link>)}</div>
      )}
      {(files.length > 0 || (editor && !ref)) && <h2>첨부 파일</h2>}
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
      {editor && (ref && !files.length ? <details className="attach"><summary>파일 붙이기</summary><Uploader pageId={id} /></details> : <Uploader pageId={id} />)}
      {!ref && siblings.length > 0 && (
        <>
          <h2>같은 묶음의 다른 안내</h2>
          <div className="siblings">{siblings.map((p) => <Link key={p.id} href={`/pages/${p.id}`}>{p.icon || "📄"} {p.title}</Link>)}</div>
        </>
      )}
    </article>
  );
}
