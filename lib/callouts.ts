// 본문에서 "> [!주의] 내용"처럼 쓰면 색깔 상자로 보여 줍니다.
export const CALLOUTS: Record<string, string> = { 꿀팁: "tip", 참고: "info", 주의: "warn", 중요: "must" };
// "> [!한눈에]" 다음 줄부터 "> - **이름** 내용"을 이어 쓰면 목록을 아래 모양으로 보여 줍니다.
export const BLOCKS: Record<string, string> = { 한눈에: "facts", 카드: "cards", 문답: "faq" };

type Node = { type: string; value?: string; depth?: number; children?: Node[]; data?: Record<string, unknown> };

const textOf = (n: Node): string => n.value ?? (n.children ?? []).map(textOf).join("");

export const remarkCallouts = () => (tree: Node) => {
  let section = 0;
  const walk = (node: Node) => {
    node.children?.forEach(walk);
    // 짧은 칸은 좁은 화면에서도 글자 중간에서 줄이 바뀌지 않게 합니다.
    if (node.type === "tableCell" && textOf(node).length <= 14) node.data = { hProperties: { className: ["short"] } };
    if (node.type === "heading" && node.depth === 2) node.data = { hProperties: { id: `s${++section}` } };
    const first = node.type === "blockquote" ? node.children?.[0]?.children?.[0] : undefined;
    const match = first?.type === "text" ? /^\[!([^\]]+)\][ \t]*\n?/.exec(first.value ?? "") : null;
    if (!first || !match) return;
    const block = Object.hasOwn(BLOCKS, match[1]) ? BLOCKS[match[1]] : undefined;
    const kind = Object.hasOwn(CALLOUTS, match[1]) ? CALLOUTS[match[1]] : undefined;
    if (!block && !kind) return;
    first.value = first.value!.slice(match[0].length);
    if (!first.value && node.children![0].children!.length === 1) node.children!.shift();
    node.data = { hName: "div", hProperties: { className: block ? [block] : ["box", kind] } };
    if (kind) node.children!.unshift({ type: "paragraph", data: { hProperties: { className: ["box-name"] } }, children: [{ type: "text", value: match[1] }] });
  };
  walk(tree);
};

/** 본문의 ## 소제목. 순서가 화면의 s1, s2…와 같습니다. */
export function sections(body: string) {
  let code = false;
  return body.split("\n").flatMap((line) => {
    if (/^\s*```/.test(line)) code = !code;
    const m = code ? null : /^ {0,3}## +(.+?)\s*#*$/.exec(line);
    return m ? [m[1].replace(/[*_`]|\[\[|\]\]/g, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")] : [];
  });
}
