import Link from "next/link";
export default function NotFound() {
  return <div className="narrow" style={{ padding: 20 }}><h1>찾을 수 없는 화면입니다</h1><p>문서가 지워졌거나 주소가 바뀌었을 수 있습니다.</p><Link className="btn" href="/">홈으로 가기</Link></div>;
}
