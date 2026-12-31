// 첫 화면의 묶음입니다. 이름, 그림, 색은 자유롭게 고치세요.
// slug는 저장된 안내가 어느 묶음인지 가리키므로 그대로 두어야 합니다.
// 색은 묶음을 알아보는 표시라서 서로 겹치지 않게 합니다. 첫 화면과 안내 화면에 똑같이 쓰입니다.
// column이 같은 묶음은 같은 줄에서 위아래로 쌓입니다.
export const CATEGORIES = [
  { slug: "school", name: "학교", icon: "🏫", color: "#fde6d8", column: 1 },
  { slug: "plan", name: "학교 계획", icon: "📅", color: "#dcebfb", column: 2 },
  { slug: "etc", name: "기타", icon: "🗂️", color: "#ece9e2", column: 3 },
  { slug: "health", name: "보건실 및 급식실", icon: "🩺", color: "#fbe0e6", column: 3 },
  { slug: "sites", name: "학교 사이트", icon: "🖥️", color: "#d9f2e3", column: 4, note: "비밀번호는 여기에 적지 않아요.\n필요하면 정보 담당 선생님에게 물어보세요." },
  { slug: "rooms", name: "특별실 예약", icon: "🔑", color: "#e6e0fa", column: 5 },
  { slug: "class", name: "학년/학급", icon: "🎒", color: "#fcf0c2", column: 6 },
  { slug: "office", name: "행정실 요청자료", icon: "🧾", color: "#d3eeef", column: 7 },
  { slug: "grade", name: "학년 자료실", icon: "📁", color: "#e6f1cc", column: 8 },
] as const satisfies { slug: string; name: string; icon: string; color: string; column: number; note?: string }[];

export type Category = { slug: string; name: string; icon: string; color: string; column: number; note?: string };
export const findCategory = (slug: string): Category | undefined => CATEGORIES.find((c) => c.slug === slug);
/** 없어진 묶음에 있던 안내는 '기타'에 보여 줍니다. */
export const categoryOf = (slug: string): Category => findCategory(slug) ?? findCategory("etc")!;

/** 화면에 놓을 순서대로, 같은 칸에 쌓을 묶음끼리 모읍니다. */
export function columns(): Category[][] {
  const map = new Map<number, Category[]>();
  for (const c of CATEGORIES) map.set(c.column, [...(map.get(c.column) ?? []), c]);
  return [...map.values()];
}

/** 비어 있는 위키에 한 번에 넣는 기본 메뉴 [묶음, 그림, 이름] */
export const STARTER_MENU: [string, string, string][] = [
  ["school", "🏅", "학교 상징, 교표, 교가"], ["school", "📞", "교직원 연락망"], ["school", "☎️", "교내 내선번호"],
  ["school", "🧹", "교실 배치도"], ["school", "💼", "업무 분장"], ["school", "✍️", "결재라인"], ["school", "🗒️", "학교 양식 모음"],
  ["plan", "🗓️", "전교시간표"], ["plan", "📆", "학사일정"], ["plan", "📋", "주간업무계획"], ["plan", "📂", "공유 자료실"],
  ["plan", "🌱", "새학기 준비 기간 안내"], ["plan", "🎵", "국악, 1인 1악기"], ["plan", "💊", "보건 수업 계획"],
  ["plan", "💬", "상담 수업 계획"], ["plan", "🥑", "영양 수업 계획"],
  ["etc", "🌈", "방과후 시간표"], ["etc", "🚌", "현장체험학습"], ["etc", "🗨️", "소통메신저 파일박스 설치"],
  ["etc", "⚠️", "학교안전공제회"], ["etc", "📚", "도서로 재발급신청"], ["etc", "📲", "이로미"],
  ["health", "🍽️", "급식실 안내"], ["health", "💛", "Wee 클래스"],
  ["sites", "🌐", "학교 홈페이지"], ["sites", "📶", "학교 와이파이 연결하기"], ["sites", "✏️", "스쿨마스터"],
  ["sites", "📈", "업무바로지원시스템"], ["sites", "🧩", "다채움"],
  ["rooms", "📺", "시청각실"], ["rooms", "🧪", "과학실"], ["rooms", "💻", "컴퓨터실"], ["rooms", "📖", "도서실"],
  ["class", "📕", "검정교과서 사이트"], ["class", "🙋", "출결, 교외체험학습"], ["class", "🏝️", "교육과정 관련"],
  ["class", "💰", "학급 운영비"], ["class", "🪴", "환경 물품"], ["class", "🧳", "학습준비물"],
  ["office", "🗃️", "행정실 자료"],
  ["grade", "📄", "학부모 공개수업 지도안"], ["grade", "📄", "학기말 평가"],
];
