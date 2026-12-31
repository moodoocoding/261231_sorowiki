"use client";
import Link from "next/link";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { savePage } from "@/app/actions.ts";
import { Markdown } from "@/components/Markdown.tsx";
import { BLOCKS, CALLOUTS } from "@/lib/callouts.ts";
import { CATEGORIES } from "@/lib/categories.ts";
import type { KeyDate } from "@/lib/format.ts";

export type Draft = {
  id?: number; version?: number;
  /** AI 정리함에서 확인 중인 자료 번호 */
  intake?: number;
  title: string; icon: string; link: string; category: string; summary: string; body: string; tags: string[]; dates: KeyDate[];
};
type Tool = { label: string; before: string; after?: string; line?: boolean; sample: string };
const TOOLS: Tool[] = [
  { label: "제목", before: "## ", line: true, sample: "소제목" },
  { label: "굵게", before: "**", after: "**", sample: "강조할 내용" },
  { label: "목록", before: "- ", line: true, sample: "항목" },
  { label: "표", before: "\n| 구분 | 내용 |\n| --- | --- |\n| ", after: " |  |\n", sample: "항목" },
  { label: "링크", before: "[", after: "](https://)", sample: "링크 이름" },
];
/** 가끔 쓰는 것은 "더 넣기"에 모아 둡니다. */
const MORE: { name: string; tools: Tool[] }[] = [
  { name: "글", tools: [
    { label: "단계", before: "1. ", line: true, sample: "할 일" },
    { label: "안내 연결", before: "[[", after: "]]", sample: "안내 제목" },
  ] },
  { name: "묶어서 보여 주기", tools: Object.keys(BLOCKS).map((name) => ({ label: name, before: `\n> [!${name}]\n> - **`, after: "** 내용\n\n", sample: name === "문답" ? "질문" : "이름" })) },
  { name: "색깔 상자", tools: Object.keys(CALLOUTS).map((name) => ({ label: `${name} 상자`, before: `\n> [!${name}]\n> `, after: "\n\n", sample: "내용" })) },
];

export function PageForm({ draft }: { draft: Draft }) {
  const [state, action, pending] = useActionState(savePage, null);
  const [body, setBody] = useState(draft.body);
  const [preview, setPreview] = useState(false);
  const [more, setMore] = useState(false);
  const [dates, setDates] = useState(() => draft.dates.map((d, key) => ({ ...d, key })));
  const nextKey = useRef(draft.dates.length);
  const area = useRef<HTMLTextAreaElement>(null);
  const dirty = useRef(false);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty.current) e.preventDefault(); };
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, []);

  function insert(t: Tool) {
    const el = area.current!;
    const { selectionStart: s, selectionEnd: e } = el;
    const picked = body.slice(s, e) || t.sample;
    const lead = t.line && s > 0 && body[s - 1] !== "\n" ? "\n" : "";
    const middle = t.line ? picked.split("\n").join(`\n${t.before}`) : picked;
    const start = s + lead.length + t.before.length;
    setBody(body.slice(0, s) + lead + t.before + middle + (t.after ?? "") + body.slice(e));
    dirty.current = true;
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(start, start + middle.length); });
  }

  const tool = (t: Tool) => <button type="button" className="btn" key={t.label} disabled={preview} onClick={() => insert(t)}>{t.label}</button>;

  return (
    // action 속성 대신 onSubmit을 써야 저장에 실패해도 입력한 내용이 지워지지 않습니다.
    <form className="form" onChange={() => { dirty.current = true; }}
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}>
      {draft.id && <><input type="hidden" name="id" value={draft.id} /><input type="hidden" name="version" value={draft.version} /></>}
      {draft.intake && <input type="hidden" name="intake" value={draft.intake} />}
      <div className="name-row">
        <div><label htmlFor="icon">그림</label><input id="icon" name="icon" defaultValue={draft.icon} placeholder="📄" maxLength={16} /></div>
        <div><label htmlFor="title">제목</label><input id="title" name="title" defaultValue={draft.title} required maxLength={200} /></div>
      </div>
      <div className="two">
        <div>
          <label htmlFor="category">묶음</label>
          <select id="category" name="category" defaultValue={draft.category} required>
            <option value="" disabled>묶음 고르기</option>
            {CATEGORIES.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
          </select>
        </div>
        <div><label htmlFor="tags">태그</label><input id="tags" name="tags" defaultValue={draft.tags.join(", ")} placeholder="쉼표로 구분 (예: 복무, 출장)" /></div>
      </div>
      <div>
        <label htmlFor="link">바깥 주소</label>
        <input id="link" name="link" inputMode="url" defaultValue={draft.link} placeholder="https://docs.google.com/..." />
        <p className="hint">구글 시트 주소를 넣으면 시트 내용이 위키 화면에 그대로 나오고, 시트를 고치면 함께 바뀌어요. 다른 사이트 주소는 첫 화면에서 누를 때 바로 열려요. 글로 된 안내라면 비워 두세요.</p>
      </div>
      <div><label htmlFor="summary">한 줄 요약</label><input id="summary" name="summary" defaultValue={draft.summary} maxLength={500} placeholder="제목 아래와 검색 결과에 보여요" /></div>
      <fieldset>
        <legend>주요 날짜</legend>
        {dates.map((d) => (
          <div className="date-row" key={d.key}>
            <input type="date" name="date" defaultValue={d.date} aria-label="날짜" />
            <input name="dateLabel" defaultValue={d.label} placeholder="예: 신청 마감" aria-label="날짜 내용" maxLength={100} />
            <button type="button" className="textbtn" onClick={() => { dirty.current = true; setDates(dates.filter((x) => x.key !== d.key)); }}>빼기</button>
          </div>
        ))}
        <button type="button" className="btn" onClick={() => setDates([...dates, { date: "", label: "", key: nextKey.current++ }])}>날짜 추가</button>
        <p className="hint">첫 화면 위쪽에 다가오는 일정으로 보여요.</p>
      </fieldset>
      <div>
        <label htmlFor="body">본문</label>
        <div className="tools">
          {TOOLS.map(tool)}
          <button type="button" className="btn" aria-expanded={more} disabled={preview} onClick={() => setMore(!more)}>더 넣기 {more ? "▴" : "▾"}</button>
          <button type="button" className="btn look" aria-pressed={preview} onClick={() => setPreview(!preview)}>미리보기</button>
        </div>
        {more && !preview && (
          <div className="more">
            {MORE.map((g) => <div key={g.name} role="group" aria-label={g.name}><span>{g.name}</span><div className="tools">{g.tools.map(tool)}</div></div>)}
          </div>
        )}
        {preview && <div className="preview"><Markdown>{body || "내용이 없습니다."}</Markdown></div>}
        <textarea id="body" name="body" ref={area} rows={18} hidden={preview} value={body} onChange={(e) => setBody(e.target.value)} />
      </div>
      {draft.id && !draft.intake && <div><label htmlFor="note">고친 내용</label><input id="note" name="note" maxLength={200} placeholder="예: 신청 기간 변경 (선택)" /></div>}
      {draft.intake && <label className="check"><input type="checkbox" name="keepFiles" />원본 파일도 안내에 붙이기 (붙이지 않으면 위키에서 지워져요)</label>}
      {state?.error && <p className="error" role="alert">{state.error}</p>}
      <div className="row">
        <button className="btn primary" disabled={pending} onClick={() => { dirty.current = false; }}>{pending ? "저장하는 중" : draft.intake ? "확인했어요, 올리기" : "저장"}</button>
        <Link className="btn" href={draft.intake ? "/inbox" : draft.id ? `/pages/${draft.id}` : "/"}>취소</Link>
        {!draft.id && !draft.intake && <span className="muted">첨부 파일은 저장한 뒤에 올릴 수 있어요.</span>}
      </div>
    </form>
  );
}
