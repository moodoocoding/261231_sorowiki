// 특별실 신청 칸의 글("3-1 물의 상태 변화 (2차시)")을 반과 수업 내용으로 나눕니다.
/** 학년마다 몇 반까지 있는지. 학급 수가 바뀌면 여기만 고칩니다. */
export const CLASS_COUNT: Record<number, number> = { 1: 6, 2: 5, 3: 6, 4: 6, 5: 6, 6: 7 };

export type Booking = { cls: string; topic: string };

/** "6 - 2", "(3-5)", "5학년 2반"처럼 적어도 같은 반으로 봅니다. 반으로 시작하지 않으면 null */
export function parseBooking(text: string): Booking | null {
  const m = /^\(?([1-6]) ?(?:- ?(\d{1,2})(?!\d)반?|학년 ?(\d{1,2})반)\)?(?![\d~-])[\s,:]*/.exec(text);
  return m && { cls: `${m[1]}-${Number(m[2] ?? m[3])}`, topic: text.slice(m[0].length).trim() };
}

export const joinBooking = (cls: string, topic: string) => [cls, topic.trim()].filter(Boolean).join("\n");

/** "2교시\n(9:50~10:30)"에서 시작과 끝을 자정부터 센 분으로 */
export function periodOf(label: string) {
  const m = /(\d{1,2}):(\d\d)\s*[~\-–]\s*(\d{1,2}):(\d\d)/.exec(label);
  return m ? { start: Number(m[1]) * 60 + Number(m[2]), end: Number(m[3]) * 60 + Number(m[4]) } : null;
}
