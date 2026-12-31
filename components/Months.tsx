"use client";
import { useEffect, useState, type ReactNode } from "react";

type Month = { key: string; name: string; past: boolean; view: ReactNode };

/** 월 단추로 골라 봅니다. 휴대전화에서는 이번 달(없으면 다가오는 첫 달)만 먼저 보여 줍니다. */
export function Months({ months, first }: { months: Month[]; first: string }) {
  const [pick, setPick] = useState("");
  useEffect(() => { setPick(matchMedia("(max-width: 640px)").matches ? first : "all"); }, [first]);
  // 지난 달은 뒤로 보냅니다.
  const order = [...months.filter((m) => !m.past), ...months.filter((m) => m.past)];
  return (
    <>
      <div className="month-tabs" role="group" aria-label="월 고르기">
        <button type="button" aria-pressed={pick === "all"} onClick={() => setPick("all")}>전체</button>
        {months.map((m) => <button type="button" key={m.key} aria-pressed={pick === m.key} onClick={() => setPick(m.key)}>{m.name}</button>)}
      </div>
      <div className={pick === "all" ? "months" : pick ? "months one" : "months wait-pick"}>
        {order.map((m) => <section key={m.key} hidden={pick !== "" && pick !== "all" && pick !== m.key} className={[m.key === first && "first", m.past && "gone"].filter(Boolean).join(" ") || undefined}>{m.view}</section>)}
      </div>
    </>
  );
}
