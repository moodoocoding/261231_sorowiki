"use client";
import { useEffect, useRef, type ReactNode } from "react";

/** 눌러서 펼치는 작은 목록입니다. 바깥을 누르거나 Esc를 누르거나 링크를 고르면 닫힙니다. */
export function Menu({ label, name, className = "", children }: { label: ReactNode; name?: string; className?: string; children: ReactNode }) {
  const box = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = (e: Event) => {
      const el = box.current;
      if (!el?.open) return;
      if (e instanceof KeyboardEvent) { if (e.key !== "Escape") return; el.querySelector("summary")?.focus(); }
      else if (el.contains(e.target as Node)) return;
      el.open = false;
    };
    document.addEventListener("click", close);
    document.addEventListener("keydown", close);
    return () => { document.removeEventListener("click", close); document.removeEventListener("keydown", close); };
  }, []);
  return (
    <details ref={box} className={`pop ${className}`} onToggle={() => { if (box.current?.open) box.current.querySelector("[aria-current]")?.scrollIntoView({ block: "nearest" }); }}>
      <summary aria-label={name}>{label}</summary>
      <div className="pop-list" onClick={(e) => { if ((e.target as Element).closest("a")) box.current!.open = false; }}>{children}</div>
    </details>
  );
}
