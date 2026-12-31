export const siteName = () => process.env.SITE_NAME || "소로위키";
/** 첫 화면의 큰 제목 (예: 2027. ○○초등학교) */
export const siteTitle = () => process.env.SITE_TITLE || "학교 업무 안내";
/** '학교' 묶음 위에 보이는 전화번호 등. 여러 줄은 | 로 나눕니다. */
export const siteContact = () => (process.env.SITE_CONTACT ?? "").split("|").map((s) => s.trim()).filter(Boolean);
