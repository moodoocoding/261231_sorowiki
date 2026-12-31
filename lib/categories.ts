// 분류를 바꾸려면 name만 고치세요. slug는 주소와 저장된 문서에 쓰이므로 그대로 두어야 합니다.
export const CATEGORIES = [
  { slug: "notice", name: "공지·안내", hint: "교직원에게 알리는 주요 사항" },
  { slug: "calendar", name: "학사일정", hint: "학교 행사, 방학, 평가 일정" },
  { slug: "curriculum", name: "교육과정·수업", hint: "교육과정 운영, 수업, 평가" },
  { slug: "forms", name: "행정·서식", hint: "복무, 예산, 각종 신청 양식" },
  { slug: "safety", name: "생활·안전", hint: "생활지도, 안전교육, 보건" },
  { slug: "work", name: "업무·회의", hint: "업무분장, 회의 자료, 인수인계" },
  { slug: "afterschool", name: "방과후·돌봄", hint: "방과후학교, 늘봄, 돌봄교실" },
  { slug: "etc", name: "기타", hint: "다른 분류에 맞지 않는 자료" },
] as const;

export type CategorySlug = (typeof CATEGORIES)[number]["slug"];
export const findCategory = (slug: string) => CATEGORIES.find((c) => c.slug === slug);
export const categoryName = (slug: string) => findCategory(slug)?.name ?? "기타";
