"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { CLASS_COUNT, joinBooking, parseBooking } from "@/lib/booking.ts";

const NONE = "none";

/** 학년을 고르면 그 학년에 있는 반만 나옵니다. */
function ClassSelect({ grade, room, disabled, focus, onChange }: { grade: string; room: string; disabled: boolean; focus: boolean; onChange: (grade: string, room: string) => void }) {
  const count = CLASS_COUNT[Number(grade)] ?? 0;
  const rooms = Array.from({ length: count }, (_, i) => String(i + 1));
  // 시트에 이미 적힌 반은 학급 수를 넘더라도 그대로 보여 줍니다.
  if (room && !rooms.includes(room)) rooms.push(room);
  return (
    <div className="class-pick">
      <select aria-label="학년" autoFocus={focus} value={grade} disabled={disabled} onChange={(e) => onChange(e.target.value, Number(room) <= (CLASS_COUNT[Number(e.target.value)] ?? 0) ? room : "")}>
        <option value="" disabled>학년</option>
        {Object.keys(CLASS_COUNT).map((g) => <option key={g} value={g}>{g}학년</option>)}
        <option value={NONE}>반 없이 쓰기</option>
      </select>
      {grade !== NONE && (
        <select aria-label="반" value={room} disabled={disabled || !grade} onChange={(e) => onChange(grade, e.target.value)}>
          <option value="" disabled>반</option>
          {rooms.map((r) => <option key={r} value={r}>{r}반</option>)}
        </select>
      )}
    </div>
  );
}

type Props = {
  title: string; sub: string; old: string; error: string; saving: boolean;
  /** 누른 칸. 화면이 넓으면 바로 옆에 띄웁니다. */
  anchor: HTMLElement;
  /** 특별실 신청이면 반을 고르고, 아니면 글만 씁니다. */
  booking: boolean; mine: string;
  /** 바로 다음 시간이 비어 있을 때 그 이름 */
  next: string;
  onSave: (value: string, both: boolean) => void; onClose: () => void;
};

export function CellDialog({ title, sub, old, error, saving, anchor, booking, mine, next, onSave, onClose }: Props) {
  const box = useRef<HTMLDialogElement>(null);
  const [was] = useState(old);
  const parsed = parseBooking(was);
  // 반으로 시작하지 않는 글("실무사 부재" 등)은 그대로 고칩니다.
  const plain = !booking || (was !== "" && !parsed);
  const [[grade, room], setCls] = useState<[string, string]>(() => {
    const [g = "", r = ""] = plain ? [NONE] : (parsed?.cls ?? mine).split("-");
    return [g, r];
  });
  const [topic, setTopic] = useState(plain ? was : (parsed?.topic ?? ""));
  const [both, setBoth] = useState(false);
  const [locked, setLocked] = useState(booking && was !== "");
  const [asking, setAsking] = useState(false);

  useEffect(() => { box.current?.showModal(); }, []);
  useLayoutEffect(() => {
    const place = () => {
      const d = box.current;
      if (!d) return;
      if (window.innerWidth <= 640) { d.style.left = d.style.top = ""; return; }
      const at = anchor.getBoundingClientRect(), gap = 8;
      const below = at.bottom + gap, h = d.offsetHeight;
      const top = below + h <= window.innerHeight - gap ? below : at.top - gap - h;
      d.style.left = `${Math.max(gap, Math.min(at.left, window.innerWidth - d.offsetWidth - 24))}px`;
      d.style.top = `${Math.max(gap, Math.min(top, window.innerHeight - h - gap))}px`;
    };
    const frame = requestAnimationFrame(place);
    window.addEventListener("resize", place);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("resize", place); };
  });

  const free = grade === NONE;
  const ready = free ? !booking || was !== "" || topic.trim() !== "" : grade !== "" && room !== "";
  const save = () => { if (ready && !saving) onSave(free ? topic : joinBooking(`${grade}-${room}`, topic), both); };
  return (
    <dialog ref={box} className="cell-edit" aria-labelledby="cell-title" onCancel={(e) => { if (saving) e.preventDefault(); }} onClose={onClose}
      onClick={(e) => { if (e.target === box.current && !saving) onClose(); }}>
      <form className="cell-in" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <h3 id="cell-title">{title} <span>{sub}</span></h3>
        {locked ? (
          <>
            <p className="booked">{parsed && <b>{parsed.cls}</b>}{parsed ? parsed.topic : was}</p>
            {error && <p className="error" role="alert">{error}</p>}
            {asking ? (
              <>
                <p>{parsed ? "이 신청을" : "이 글을"} 삭제할까요? 구글 시트에서도 지워져요.</p>
                <div className="row">
                  <button type="button" className="btn danger" disabled={saving} onClick={() => onSave("", false)}>{saving ? "삭제하는 중" : "삭제하기"}</button>
                  <button type="button" className="btn" autoFocus disabled={saving} onClick={() => setAsking(false)}>그만두기</button>
                </div>
              </>
            ) : (
              <div className="row">
                <button type="button" className="btn" onClick={() => setLocked(false)}>고치기</button>
                <button type="button" className="btn danger" onClick={() => setAsking(true)}>삭제</button>
                <button type="button" className="btn swap" autoFocus onClick={onClose}>닫기</button>
              </div>
            )}
          </>
        ) : (
          <>
            {booking && <ClassSelect grade={grade} room={room} disabled={saving} focus={!grade} onChange={(g, r) => setCls([g, r])} />}
            <textarea aria-label={booking ? "수업 내용" : "내용"} autoFocus={grade !== ""} rows={2} maxLength={480} placeholder={!booking ? "칸에 쓸 내용" : free ? "예: 실험 기구 점검" : "수업 내용 (안 써도 돼요)"} value={topic} disabled={saving}
              onChange={(e) => setTopic(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); save(); } }} />
            {next && !was && !free && <label className="check"><input type="checkbox" checked={both} disabled={saving} onChange={(e) => setBoth(e.target.checked)} />{next}도 이어서 신청</label>}
            {error && <p className="error" role="alert">{error}</p>}
            <div className="row">
              <button className="btn primary" disabled={saving || !ready}>{saving ? "저장하는 중" : booking && !was ? "신청하기" : "저장"}</button>
              <button type="button" className="btn" disabled={saving} onClick={onClose}>닫기</button>
              {!booking && old && was && <button type="button" className="btn danger" disabled={saving} onClick={() => onSave("", false)}>칸 비우기</button>}
            </div>
          </>
        )}
      </form>
    </dialog>
  );
}
