import { PageList } from "@/components/PageList.tsx";
import { requireViewer } from "@/lib/auth.ts";
import { searchPages } from "@/lib/pages.ts";

export const metadata = { title: "검색" };
export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const { q: raw } = await searchParams;
  const q = (Array.isArray(raw) ? raw[0] : raw ?? "").normalize("NFC").trim().slice(0, 100);
  await requireViewer(`/search?q=${encodeURIComponent(q)}`);
  const pages = await searchPages(q);
  return (
    <div className="wrap">
      <h1>문서 검색</h1>
      <form className="row" action="/search">
        <input style={{ flex: "1 1 220px", width: "auto" }} name="q" type="search" key={q} defaultValue={q} aria-label="검색어" />
        <button className="btn primary">검색</button>
      </form>
      {q ? <><h2>‘{q}’ 검색 결과 {pages.length}건</h2>
        <PageList pages={pages} empty="찾는 문서가 없습니다. 낱말을 줄여서 다시 검색해 보세요." /></>
        : <p className="empty">제목, 본문, 태그, 첨부 파일 이름에서 찾습니다.</p>}
    </div>
  );
}
