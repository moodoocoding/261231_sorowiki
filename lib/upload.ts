// Vercel의 요청 크기 한도(4.5MB)보다 작게 나누어 보냅니다.
export const CHUNK_SIZE = 3 * 1024 * 1024;
export const MAX_FILE_SIZE = 50 * 1024 * 1024;
export const chunkCount = (size: number) => Math.ceil(size / CHUNK_SIZE);
export const chunkLength = (size: number, idx: number) => Math.min(CHUNK_SIZE, size - idx * CHUNK_SIZE);

/** AI가 읽는 방법. 읽을 수 없는 형식은 undefined */
export function sourceKind(name: string): "text" | "pdf" | "image" | undefined {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  if (ext === "pdf") return "pdf";
  if (["png", "jpg", "jpeg", "gif", "webp"].includes(ext)) return "image";
  if (["hwp", "hwpx", "hml", "docx", "xlsx", "xls", "pptx", "ppt", "odt", "txt", "csv", "md"].includes(ext)) return "text";
}

// 브라우저에서 바로 열어도 안전한 형식만. 나머지는 항상 내려받게 합니다.
const INLINE: Record<string, string> = {
  pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp",
};
export const inlineType = (name: string) => INLINE[name.split(".").pop()?.toLowerCase() ?? ""];
