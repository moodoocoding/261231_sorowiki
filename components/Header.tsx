import Link from "next/link";
import { logout } from "@/app/actions.ts";
import { SchoolIcon } from "@/components/SchoolIcon.tsx";

export function Header({ site, editor, review }: { site: string; editor: boolean; review: number }) {
  return (
    <header className="top">
      <Link className="brand" href="/"><SchoolIcon />{site}</Link>
      <form className="find" action="/search" role="search">
        <input name="q" type="search" placeholder="무엇을 찾으세요?" aria-label="안내 찾기" />
      </form>
      <nav aria-label="도구">
        {editor && <><Link className="btn primary" href="/pages/new">새 안내</Link><Link className="tool" href="/inbox">정리함{review > 0 && <em aria-label={`확인할 자료 ${review}개`}>{review}</em>}</Link><Link className="tool" href="/trash">휴지통</Link></>}
        <form action={logout}><button className="tool">로그아웃</button></form>
      </nav>
    </header>
  );
}
