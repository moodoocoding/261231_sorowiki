"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { saveCell } from "@/app/actions.ts";
import { shortDay, type Grid } from "@/lib/grid.ts";

function Cell({ text }: { text: string }) {
  // "3-1 단원 이름"처럼 반으로 시작하면 반을 앞세웁니다.
  const [first, ...rest] = text.replace(/^(\d) ?- ?(\d)(?: *[/,]| )\s*(?=\S)/, "$1-$2\n").split("\n");
  return <>{first}{rest.length > 0 && <small>{rest.join(" ").replace(/(\d)-(?=\d)/g, "$1\u2011")}</small>}</>;
}

type Editing = { r: number; c: number; old: string; value: string; error: string };
type Saved = { value: string; before: string; until: number };

/** 칸을 누르면 바로 쓰고, 저장하면 구글 시트에 들어갑니다. */
export function SheetTable({ grid, days, page, gid, canEdit, verb }: { grid: Grid; days: boolean[]; page: number; gid: string; canEdit: boolean; verb: string }) {
  const [editing, setEditing] = useState<Editing | null>(null);
  const [saved, setSaved] = useState<Record<string, Saved>>({});
  const [done, setDone] = useState("");
  const [saving, start] = useTransition();
  const dialog = useRef<HTMLDialogElement>(null);
  const open = editing !== null;
  useEffect(() => { if (open) dialog.current?.showModal(); }, [open]);

  // 주간 표는 휴대전화에서 하루씩 봅니다. 고르기 전에는 오늘, 오늘이 없으면 첫 요일입니다.
  const short = grid.head[0].map((h, i) => shortDay(h, grid.head[1]?.[i]));
  const dated = short.flatMap((d, i) => (d && i > 0 ? [i] : []));
  const weekly = dated.length >= 3 && dated.length <= 7;
  const [pick, setPick] = useState({ gid: "", c: 0 });
  const chosen = pick.gid === gid ? pick.c : days.indexOf(true) > 0 ? days.indexOf(true) : dated[0];
  const hide = (c: number) => (weekly && c > 0 && c !== chosen ? "other" : "");
  const cls = (...names: (string | false)[]) => names.filter(Boolean).join(" ") || undefined;

  // 주간 표가 아니면, 화면이 좁을 때 오늘 요일이 바로 보이게 옆으로 옮깁니다.
  const scroll = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = scroll.current, th = box?.querySelector<HTMLElement>("thead .today"), side = box?.querySelector<HTMLElement>("thead th");
    if (box && th && side) box.scrollLeft = th.offsetLeft - side.offsetWidth;
  }, [gid]);

  const key = (r: number, c: number) => `${gid}:${grid.at[r]}:${grid.cols[c]}`;
  // 구글이 새 내용을 내보내기까지 잠깐 걸리므로, 그동안은 방금 저장한 글을 보여 줍니다.
  const show = (r: number, c: number) => {
    const s = saved[key(r, c)], server = grid.rows[r][c];
    return s && server === s.before && Date.now() < s.until ? s.value : server;
  };
  const day = (c: number) => grid.head.map((h) => h[c]).filter(Boolean).join(" ");
  const label = (r: number) => grid.rows[r][0].split("\n")[0];

  const save = (value: string) => start(async () => {
    if (!editing) return;
    const { r, c, old } = editing;
    if (value.trim() === old) return setEditing(null);
    const res = await saveCell({ page, gid, row: grid.at[r], col: grid.cols[c], old, value })
      .catch(() => ({ error: "인터넷 연결을 확인하고 다시 저장해 주세요." }));
    if ("error" in res) return setEditing({ ...editing, value, error: res.error, old: "now" in res && res.now !== undefined ? res.now : old });
    setSaved((s) => ({ ...s, [key(r, c)]: { value: res.value, before: grid.rows[r][c], until: Date.now() + 90_000 } }));
    setDone(`${day(c)} ${label(r)} 칸을 구글 시트에 저장했어요.`);
    setEditing(null);
  });

  return (
    <>
      <p className="saved" role="status">{done}</p>
      {weekly && (
        <div className="day-tabs" role="group" aria-label="요일 고르기">
          {dated.map((c) => <button type="button" key={c} aria-pressed={c === chosen} aria-label={day(c)} onClick={() => setPick({ gid, c })}><small>{short[c]!.name || "\u00a0"}</small>{short[c]!.day}{days[c] && <i>오늘</i>}</button>)}
        </div>
      )}
      <div className={weekly ? "scroll weekly" : "scroll"} ref={scroll}>
        <table>
          <thead><tr>{grid.head[0].map((c, i) => <th key={i} className={cls(days[i] && "today", hide(i))}>{weekly && short[i]
            ? <span aria-label={day(i)}><small>{short[i]!.name}</small> {short[i]!.day}{days[i] && <i>오늘</i>}</span>
            : <>{c}{grid.head[1]?.[i] && <small>{grid.head[1][i]}</small>}</>}</th>)}</tr></thead>
          <tbody>
            {grid.rows.map((row, r) => (
              <tr key={grid.at[r]}>{row.map((_, c) => {
                if (c === 0) return <th key={c} scope="row"><Cell text={row[0]} /></th>;
                const text = show(r, c);
                return (
                  <td key={c} className={cls(text && "on", days[c] && "today", canEdit && "can", hide(c))}>
                    {canEdit
                      ? <button type="button" aria-label={`${day(c)} ${label(r)}, ${text || "비어 있음"}, 고치기`} onClick={() => { setDone(""); setEditing({ r, c, old: text, value: text, error: "" }); }}>{text ? <Cell text={text} /> : <span className="plus">+<span> {verb}</span></span>}</button>
                      : <Cell text={text} />}
                  </td>
                );
              })}</tr>
            ))}
          </tbody>
        </table>
      </div>
      {editing && (
        <dialog ref={dialog} className="cell-edit" aria-labelledby="cell-title" onCancel={(e) => { if (saving) e.preventDefault(); }} onClose={() => setEditing(null)}>
          <form onSubmit={(e) => { e.preventDefault(); save(editing.value); }}>
            <h3 id="cell-title">{day(editing.c)} <span>{label(editing.r)}</span></h3>
            <textarea autoFocus rows={3} maxLength={500} aria-label="칸에 쓸 내용" placeholder="예: 3-1 물의 상태 변화" value={editing.value} disabled={saving}
              onChange={(e) => setEditing({ ...editing, value: e.target.value })}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); save(editing.value); } }} />
            {editing.error ? <p className="error" role="alert">{editing.error}</p>
              : editing.old && <p className="muted">이미 적힌 칸이에요. 다른 반이 쓴 내용이면 바꾸지 말아 주세요.</p>}
            <div className="row">
              <button className="btn primary" disabled={saving}>{saving ? "저장하는 중" : "저장"}</button>
              <button type="button" className="btn" disabled={saving} onClick={() => setEditing(null)}>취소</button>
              {editing.old && <button type="button" className="btn danger" disabled={saving} onClick={() => save("")}>칸 비우기</button>}
            </div>
          </form>
        </dialog>
      )}
    </>
  );
}
