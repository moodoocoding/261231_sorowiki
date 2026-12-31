"use client";
import { useEffect, useRef, useState } from "react";
import { joinBooking, parseBooking } from "@/lib/booking.ts";

const GRADES = ["1", "2", "3", "4", "5", "6"], ROOMS = ["1", "2", "3", "4", "5", "6", "7", "8"];

function Chips({ name, unit, list, value, onPick }: { name: string; unit: string; list: string[]; value: string; onPick: (v: string) => void }) {
  return <div className={`chips n${list.length}`} role="group" aria-label={name}>{list.map((x) => <button type="button" key={x} aria-pressed={x === value} aria-label={`${x}${unit}`} onClick={() => onPick(x)}>{x}<small>{unit}</small></button>)}</div>;
}

export function ClassPicker({ value, onChange }: { value: string; onChange: (cls: string) => void }) {
  const [grade, room] = value.split("-");
  return (
    <div className="class-pick">
      <Chips name="학년" unit="학년" list={GRADES} value={grade ?? ""} onPick={(g) => onChange(`${g}-${room ?? ""}`)} />
      <Chips name="반" unit="반" list={ROOMS} value={room ?? ""} onPick={(r) => onChange(`${grade ?? ""}-${r}`)} />
    </div>
  );
}
export const isClass = (cls: string) => /^\d-\d+$/.test(cls);

function Modal({ title, sub, busy, onClose, children }: { title: string; sub?: string; busy?: boolean; onClose: () => void; children: React.ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => { box.current?.showModal(); }, []);
  return (
    <dialog ref={box} className="cell-edit" aria-labelledby="cell-title" onCancel={(e) => { if (busy) e.preventDefault(); }} onClose={onClose}
      onClick={(e) => { if (e.target === box.current && !busy) onClose(); }}>
      <div className="cell-in">
        <h3 id="cell-title">{title}{sub && <span>{sub}</span>}</h3>
        {children}
      </div>
    </dialog>
  );
}

export function MyClassDialog({ mine, onPick, onClose }: { mine: string; onPick: (cls: string) => void; onClose: () => void }) {
  const [cls, setCls] = useState(mine);
  return (
    <Modal title="우리 반 고르기" onClose={onClose}>
      <p className="muted">우리 반 신청이 진하게 보이고, 신청할 때 반이 미리 채워져요. 이 기기에만 기억돼요.</p>
      <ClassPicker value={cls} onChange={setCls} />
      <div className="row">
        <button type="button" className="btn primary" disabled={!isClass(cls)} onClick={() => onPick(cls)}>정하기</button>
        {mine && <button type="button" className="btn" onClick={() => onPick("")}>정하지 않기</button>}
      </div>
    </Modal>
  );
}

type Props = {
  title: string; sub: string; old: string; error: string; saving: boolean;
  /** 특별실 신청이면 반을 고르고, 아니면 글만 씁니다. */
  booking: boolean; mine: string;
  /** 바로 다음 시간이 비어 있을 때 그 이름 */
  next: string;
  onSave: (value: string, both: boolean) => void; onClose: () => void;
};

export function CellDialog({ title, sub, old, error, saving, booking, mine, next, onSave, onClose }: Props) {
  const [was] = useState(old);
  const parsed = parseBooking(was);
  // 반으로 시작하지 않는 글("실무사 부재" 등)은 그대로 고칩니다.
  const [free, setFree] = useState(!booking || (was !== "" && !parsed));
  const [cls, setCls] = useState(parsed?.cls ?? mine);
  const [picking, setPicking] = useState(!isClass(parsed?.cls ?? mine));
  const [topic, setTopic] = useState(free ? was : (parsed?.topic ?? ""));
  const [both, setBoth] = useState(false);
  const [locked, setLocked] = useState(booking && was !== "" && parsed?.cls !== mine);

  if (locked) return (
    <Modal title={title} sub={sub} onClose={onClose}>
      <p className="booked">{parsed && <b>{parsed.cls}</b>}{parsed ? parsed.topic : was}</p>
      <p className="muted">{parsed ? "이미 신청된 시간이에요." : "안내가 적힌 시간이에요."}</p>
      <div className="row">
        <button type="button" className="btn primary" autoFocus onClick={onClose}>닫기</button>
        <button type="button" className="btn" onClick={() => setLocked(false)}>내용 고치기</button>
      </div>
    </Modal>
  );

  const ready = free ? true : isClass(cls);
  const save = () => { if (ready && !saving) onSave(free ? topic : joinBooking(cls, topic), both); };
  return (
    <Modal title={title} sub={sub} busy={saving} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); save(); }}>
        {!free && (picking
          ? <ClassPicker value={cls} onChange={setCls} />
          : <p className="who"><b>{cls}</b><button type="button" className="textbtn" onClick={() => setPicking(true)}>다른 반으로</button></p>)}
        <label htmlFor="cell-text">{free ? "내용" : "수업 내용"}</label>
        <textarea id="cell-text" autoFocus={free || !picking} rows={2} maxLength={480} placeholder={free ? "칸에 쓸 내용" : "예: 물의 상태 변화 (2차시) 26~27쪽"} value={topic} disabled={saving}
          onChange={(e) => setTopic(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); save(); } }} />
        {next && !was && !free && <label className="check"><input type="checkbox" checked={both} disabled={saving} onChange={(e) => setBoth(e.target.checked)} />{next}도 이어서 신청</label>}
        {error && <p className="error" role="alert">{error}</p>}
        <div className="row">
          <button className="btn primary" disabled={saving || !ready}>{saving ? "저장하는 중" : booking && !was ? "신청하기" : "저장"}</button>
          <button type="button" className="btn" disabled={saving} onClick={onClose}>닫기</button>
          {old && was && <button type="button" className="btn danger" disabled={saving} onClick={() => onSave("", false)}>{booking && parsed ? "신청 취소" : "칸 비우기"}</button>}
          {booking && !was && <button type="button" className="textbtn swap" disabled={saving} onClick={() => setFree(!free)}>{free ? "반으로 신청" : "반 없이 쓰기"}</button>}
        </div>
      </form>
    </Modal>
  );
}
