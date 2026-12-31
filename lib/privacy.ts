import { redactMarkdown, type RedactRule } from "kordoc";

const KINDS: Partial<Record<RedactRule, string>> = {
  rrn: "주민등록번호", card: "카드번호", account: "계좌번호", passport: "여권번호", driver: "운전면허번호",
};
const MOBILE = /(?<!\d)01[016789][-.\s]?\d{3,4}[-.\s]?\d{4}(?!\d)/;
const LABEL = "(?:비밀번호|패스워드|비번|암호|password|(?<![a-z])pw(?![a-z]))";
// 값이 영문·숫자·기호일 때만 가립니다. "비밀번호: 담당자에게 문의"는 걸리지 않습니다.
const VALUE = /[!-{}~]{4,}/g;
const INLINE = new RegExp(`(${LABEL}[*)\\] \\t]*(?:[:：=]|는|은)|${LABEL}[ \\t]*\\|)(.*)`, "i");

/** 줄과 표에서 비밀번호로 보이는 값을 가립니다. */
function maskSecrets(text: string, found: Set<string>) {
  const mask = (s: string) => s.replace(VALUE, (v) => (/^[-:=*_.]+$/.test(v) ? v : (found.add("비밀번호"), "●".repeat(v.length))));
  let column = -1;
  let previous = "";
  return text.split("\n").map((line) => {
    const cells = line.split("|");
    if (cells.length < 3) column = -1;
    else if (/^[\s|:-]+$/.test(line)) column = previous.split("|").findIndex((c) => new RegExp(LABEL, "i").test(c));
    else if (column >= 0 && cells[column] !== undefined) {
      cells[column] = mask(cells[column]);
      line = cells.join("|");
    }
    previous = line;
    return line.replace(INLINE, (_, label: string, rest: string) => label + mask(rest));
  }).join("\n");
}

/** 고유번호와 비밀번호를 가린 글, 그리고 찾은 개인정보의 종류. 원본 값은 돌려주지 않습니다. */
export function screen(text: string) {
  const found = new Set<string>();
  // 전화번호 규칙을 함께 켜야 전화번호를 계좌번호로 잘못 보지 않습니다. 전화번호는 안내에 필요하므로 되돌려 놓습니다.
  const result = redactMarkdown(text, { rules: [...(Object.keys(KINDS) as RedactRule[]), "phone"] });
  let masked = result.text;
  for (const h of result.hits) {
    const kind = KINDS[h.rule];
    if (kind) found.add(kind);
    else masked = masked.slice(0, h.index) + text.slice(h.index, h.index + h.length) + masked.slice(h.index + h.length);
  }
  const clean = maskSecrets(masked, found);
  if (MOBILE.test(clean)) found.add("휴대전화 번호");
  return { text: clean, found: [...found] };
}
