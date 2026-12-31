"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return <div className="narrow" style={{ padding: 20 }}><h1>화면을 불러오지 못했습니다</h1><p>잠시 뒤 다시 시도해 주세요. 계속되면 관리자에게 알려 주세요.</p><button className="btn" onClick={reset}>다시 시도</button></div>;
}
