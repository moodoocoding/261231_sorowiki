// Vercel의 요청 크기 한도(4.5MB)보다 작게 나누어 보냅니다.
export const CHUNK_SIZE = 3 * 1024 * 1024;
export const MAX_FILE_SIZE = 50 * 1024 * 1024;
export const chunkCount = (size: number) => Math.ceil(size / CHUNK_SIZE);
export const chunkLength = (size: number, idx: number) => Math.min(CHUNK_SIZE, size - idx * CHUNK_SIZE);

// 브라우저에서 바로 열어도 안전한 형식만. 나머지는 항상 내려받게 합니다.
const INLINE: Record<string, string> = {
  pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp",
};
export const inlineType = (name: string) => INLINE[name.split(".").pop()?.toLowerCase() ?? ""];
