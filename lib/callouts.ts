// 본문에서 "> [!주의] 내용"처럼 쓰면 색깔 상자로 보여 줍니다.
export const CALLOUTS: Record<string, string> = { 꿀팁: "tip", 참고: "info", 주의: "warn", 중요: "must" };

type Node = { type: string; value?: string; children?: Node[]; data?: Record<string, unknown> };

export const remarkCallouts = () => (tree: Node) => {
  const walk = (node: Node) => {
    node.children?.forEach(walk);
    const first = node.type === "blockquote" ? node.children?.[0]?.children?.[0] : undefined;
    const match = first?.type === "text" ? /^\[!([^\]]+)\][ \t]*\n?/.exec(first.value ?? "") : null;
    const kind = match && Object.hasOwn(CALLOUTS, match[1]) ? CALLOUTS[match[1]] : undefined;
    if (!first || !match || !kind) return;
    first.value = first.value!.slice(match[0].length);
    node.data = { hName: "div", hProperties: { className: ["box", kind] } };
    node.children!.unshift({ type: "paragraph", data: { hProperties: { className: ["box-name"] } }, children: [{ type: "text", value: match[1] }] });
  };
  walk(tree);
};
