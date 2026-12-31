import "server-only";
import type { BetaContentBlockParam } from "@anthropic-ai/sdk/resources/beta/messages/messages";
import { readFile, type StoredFile } from "./files.ts";
import { screen } from "./privacy.ts";
import { sourceKind } from "./upload.ts";

/** 화면에 그대로 보여 줄 수 있는 오류 */
export class UserError extends Error {}

const MAX_TEXT = 150_000;
const MAX_DIRECT = 20 * 1024 * 1024;

function decode(data: Buffer) {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(data);
  } catch {
    return new TextDecoder("euc-kr").decode(data);
  }
}

async function toText(name: string, data: Buffer) {
  if (/\.(txt|csv|md)$/i.test(name)) return decode(data);
  const { parse } = await import("kordoc");
  const result = await parse(data, { ocr: false });
  if (result.success) return result.markdown;
  console.error("문서 읽기 실패", result.code);
  throw new UserError(`‘${name}’을 읽지 못했어요. 암호가 걸렸거나 손상된 파일인지 확인해 주세요.`);
}

export type Sources = { blocks: BetaContentBlockParam[]; reasons: string[] };

/** 올린 파일을 AI에 보낼 형태로 바꿉니다. 글에서 찾은 고유번호와 비밀번호는 보내기 전에 가립니다. */
export async function readSources(files: StoredFile[]): Promise<Sources> {
  const blocks: BetaContentBlockParam[] = [];
  const reasons: string[] = [];
  const skipped: string[] = [];
  let room = MAX_TEXT;
  let direct = 0;
  for (const file of files) {
    const kind = sourceKind(file.name);
    if (!kind) { skipped.push(file.name); continue; }
    const data = await readFile(file);
    if (kind === "text") {
      const { text, found } = screen(await toText(file.name, data));
      for (const f of found) reasons.push(`‘${file.name}’에 ${f}로 보이는 내용이 있어요.`);
      if (!text.trim()) { skipped.push(file.name); continue; }
      if (text.length > room) reasons.push(`‘${file.name}’이 길어서 앞부분만 읽었어요.`);
      blocks.push({
        type: "document", title: file.name.slice(0, 200),
        source: { type: "text", media_type: "text/plain", data: text.slice(0, Math.max(room, 1)) },
      });
      room = Math.max(0, room - text.length);
      continue;
    }
    let bytes = data;
    if (kind === "image") {
      const { default: sharp } = await import("sharp");
      bytes = await sharp(data).rotate().resize(2000, 2000, { fit: "inside", withoutEnlargement: true })
        .flatten({ background: "#fff" }).jpeg({ quality: 85 }).toBuffer()
        .catch(() => { throw new UserError(`‘${file.name}’ 사진을 열지 못했어요. JPG나 PNG로 바꿔 주세요.`); });
    }
    direct += bytes.length;
    if (direct > MAX_DIRECT) throw new UserError("PDF와 사진을 모두 합쳐 20MB까지 읽을 수 있어요. 나누어 올려 주세요.");
    blocks.push(kind === "pdf"
      ? { type: "document", title: file.name.slice(0, 200), source: { type: "base64", media_type: "application/pdf", data: bytes.toString("base64") } }
      : { type: "image", source: { type: "base64", media_type: "image/jpeg", data: bytes.toString("base64") } });
  }
  if (!blocks.length) throw new UserError("AI가 읽을 수 있는 글이 없어요. 한글, 워드, 엑셀, PDF, 사진 파일인지 확인해 주세요.");
  if (skipped.length) blocks.push({ type: "text", text: `내용을 읽지 못하고 첨부만 하는 파일: ${skipped.join(", ")}` });
  return { blocks, reasons };
}
