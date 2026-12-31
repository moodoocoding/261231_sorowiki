"use client";
import { useState, type ReactNode } from "react";

/** 휴대전화에서만 접히는 묶음입니다. 넓은 화면에서는 항상 펼쳐져 있습니다. */
export function Fold({ name, count, head, children }: { name: string; count: string; head: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <section className={open ? "fold open" : "fold"}>
      <div className="fold-head">
        {head}
        <button type="button" aria-expanded={open} aria-label={`${name}, ${count}`} onClick={() => setOpen(!open)}><span>{count}</span></button>
      </div>
      <div className="fold-body">{children}</div>
    </section>
  );
}
