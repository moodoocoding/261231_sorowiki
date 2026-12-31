"use client";
import { useState, useTransition, type ReactNode } from "react";
import { reloadSheet } from "@/app/actions.ts";

/** 위키 화면 안에서 구글 시트를 바로 고칩니다. 휴대전화에서는 구글이 보기만 허용해서 시트를 새로 엽니다. */
export function SheetEditor({ page, sheet, gid, title, bar, children }: {
  page: number; sheet: string; gid: string; title: string; bar: ReactNode; children: ReactNode;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [closing, startClosing] = useTransition();
  const url = `https://docs.google.com/spreadsheets/d/${sheet}/edit`;

  const close = () => startClosing(async () => {
    // 마지막에 쓴 칸이 구글에 저장될 틈을 준 뒤 새 내용을 받아 옵니다.
    await new Promise((r) => setTimeout(r, 2000));
    await reloadSheet(page);
    setEditing(null);
  });

  return (
    <>
      <div className="sheet-bar">
        {bar}
        {editing === null
          ? <button type="button" className="btn primary on-pc" onClick={() => setEditing(gid)}>여기서 고치기</button>
          : <button type="button" className="btn primary on-pc" disabled={closing} onClick={close}>{closing ? "불러오는 중" : "다 고쳤어요"}</button>}
        <a className="btn primary on-phone" href={`${url}#gid=${gid}`} target="_blank" rel="noopener noreferrer">구글 시트에서 고치기 ↗</a>
      </div>
      {editing === null ? children : (
        <div className="sheet-edit">
          <p>칸을 누르고 쓴 다음 <b>Enter</b>를 누르면 바로 저장돼요. 다른 반이 쓴 칸은 지우지 말아 주세요. <a href={`${url}#gid=${editing}`} target="_blank" rel="noopener noreferrer">화면이 안 나오면 새 창에서 열기</a></p>
          <iframe title={`${title} 고치기`} src={`${url}?rm=minimal&gid=${editing}#gid=${editing}`} />
        </div>
      )}
    </>
  );
}
