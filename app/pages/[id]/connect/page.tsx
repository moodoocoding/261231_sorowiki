import Link from "next/link";
import { notFound } from "next/navigation";
import { disconnectSheet } from "@/app/actions.ts";
import { ConfirmButton } from "@/components/ConfirmButton.tsx";
import { ConnectForm, CopyCode } from "@/components/ConnectForm.tsx";
import { requireEditor } from "@/lib/auth.ts";
import { parseId } from "@/lib/format.ts";
import { sheetRef } from "@/lib/grid.ts";
import { getPage } from "@/lib/pages.ts";
import { scriptCode } from "@/lib/script.ts";
import { prepareScript } from "@/lib/sheet-write.ts";

export const metadata = { title: "구글 시트 연결" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const id = parseId((await params).id);
  if (!id) notFound();
  await requireEditor(`/pages/${id}/connect`);
  const page = await getPage(id);
  const ref = page && sheetRef(page.link);
  if (!page || !ref) notFound();
  const { url, key } = await prepareScript(ref.id);
  return (
    <div className="narrow connect">
      <div className="crumb"><Link href="/">홈</Link><Link href={`/pages/${id}`}>{page.title}</Link><b>구글 시트 연결</b></div>
      <h1>구글 시트 연결</h1>
      <p className="lead">한 번만 해 두면 위키에서 칸을 눌러 쓴 내용이 구글 시트에 바로 저장돼요. 시트를 고칠 수 있는 구글 계정으로, 컴퓨터에서 해 주세요.</p>
      {url && <div className="box tip"><p>지금 연결되어 있어요.</p></div>}
      <ol className="steps">
        <li><h2>코드 복사</h2><CopyCode code={scriptCode(ref.id, key)} /></li>
        <li><h2>시트에 붙여넣기</h2>
          <p><a href={`https://docs.google.com/spreadsheets/d/${ref.id}/edit`} target="_blank" rel="noopener noreferrer">구글 시트 열기 ↗</a>에서 <b>확장 프로그램 → Apps Script</b>를 눌러요. 적혀 있던 글을 모두 지우고 복사한 코드를 붙여넣은 뒤 저장(디스크 그림)을 눌러요.</p>
          <p className="muted">이미 다른 코드가 길게 있으면 지우지 말고, 왼쪽 파일 옆 +를 눌러 새 스크립트에 붙여넣어 주세요.</p></li>
        <li><h2>배포하기</h2>
          <p>오른쪽 위 <b>배포 → 새 배포</b>를 누르고, 톱니바퀴에서 <b>웹 앱</b>을 골라 이렇게 맞춰요.</p>
          <ul><li>다음 사용자 인증 정보로 실행: <b>나</b></li><li>액세스 권한이 있는 사용자: <b>모든 사용자</b></li></ul>
          <p><b>배포</b>를 누르고 <b>액세스 승인</b>에서 내 계정을 골라요. “확인하지 않은 앱”이라고 나오면 내가 방금 붙여넣은 코드라서 나오는 안내예요. <b>고급 → 이동</b>을 누르고 허용해요.</p></li>
        <li><h2>주소 넣기</h2><p>마지막에 나온 <b>웹 앱 URL</b>을 복사해 여기에 넣어요.</p><ConnectForm page={id} url={url} /></li>
      </ol>
      {url && (
        <form action={disconnectSheet}>
          <input type="hidden" name="id" value={id} />
          <ConfirmButton className="btn danger" message="연결을 끊을까요? 다시 연결하려면 새 코드를 붙여넣어야 해요.">연결 끊기</ConfirmButton>
        </form>
      )}
    </div>
  );
}
