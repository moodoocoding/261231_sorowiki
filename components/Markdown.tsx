import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { remarkCallouts, sections } from "@/lib/callouts.ts";

// HTML은 해석하지 않으므로 본문에 스크립트를 넣어도 실행되지 않습니다.
export const Markdown = ({ children, toc }: { children: string; toc?: boolean }) => (
  <div className="md">
    {toc && sections(children).length > 3 && (
      <nav className="toc" aria-label="이 안내의 차례">{sections(children).map((name, i) => <a key={i} href={`#s${i + 1}`}>{name}</a>)}</nav>
    )}
    <ReactMarkdown remarkPlugins={[remarkGfm, remarkCallouts]}
      components={{ table: ({ node: _, ...p }) => <div className="scroll"><table {...p} /></div> }}>
      {children}
    </ReactMarkdown>
  </div>
);
