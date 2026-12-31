import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { remarkCallouts } from "@/lib/callouts.ts";

// HTML은 해석하지 않으므로 본문에 스크립트를 넣어도 실행되지 않습니다.
export const Markdown = ({ children }: { children: string }) => (
  <div className="md">
    <ReactMarkdown remarkPlugins={[remarkGfm, remarkCallouts]}
      components={{ table: ({ node: _, ...p }) => <div className="scroll"><table {...p} /></div> }}>
      {children}
    </ReactMarkdown>
  </div>
);
