import assert from "node:assert/strict";
import { test } from "node:test";
import { CATEGORIES, categoryOf, columns, STARTER_MENU, findCategory } from "../lib/categories.ts";
import { screen } from "../lib/privacy.ts";
import { cleanLink, isValidDate, likePattern, linkWikiTitles, parseId, parseTags, safeNext, today } from "../lib/format.ts";
import { createToken, readConfig, roleForPassword, verifyToken } from "../lib/session.ts";
import { sourceKind, CHUNK_SIZE, chunkCount, chunkLength, inlineType } from "../lib/upload.ts";

const c = { viewer: "view", editor: "edit", secret: "s".repeat(32) };

test("비밀번호에 따라 권한이 나뉜다", () => {
  assert.equal(roleForPassword("view", c), "viewer");
  assert.equal(roleForPassword("edit", c), "editor");
  assert.equal(roleForPassword("nope", c), null);
});
test("권한을 바꿔치기하거나 만료된 로그인은 거부한다", () => {
  const t = createToken("viewer", c, 0);
  assert.equal(verifyToken(t, c, 1), "viewer");
  assert.equal(verifyToken(t.replace("viewer", "editor"), c, 1), null);
  assert.equal(verifyToken(t, c, 31 * 86_400_000), null);
  assert.equal(verifyToken(t, { ...c, viewer: "changed" }, 1), null);
  assert.equal(verifyToken(undefined, c), null);
});
test("설정이 빠지거나 두 비밀번호가 같으면 로그인을 막는다", () => {
  const env = { VIEWER_PASSWORD: "a", EDITOR_PASSWORD: "b", SESSION_SECRET: "x".repeat(32) };
  assert.ok(readConfig(env));
  assert.equal(readConfig({ ...env, EDITOR_PASSWORD: "a" }), null);
  assert.equal(readConfig({ ...env, SESSION_SECRET: "short" }), null);
  assert.equal(readConfig({}), null);
});
test("로그인 뒤 외부 주소로 보내지 않는다", () => {
  assert.equal(safeNext("/pages/1"), "/pages/1");
  for (const bad of ["//evil.com", "/\\evil.com", "https://evil.com", undefined]) assert.equal(safeNext(bad), "/");
});
test("날짜, 번호, 태그, 검색어", () => {
  assert.equal(isValidDate("2027-02-29"), false);
  assert.equal(isValidDate("2028-02-29"), true);
  assert.equal(today(new Date("2026-12-31T15:30:00Z")), "2027-01-01");
  assert.equal(parseId("0"), null);
  assert.equal(parseId("12"), 12);
  assert.deepEqual(parseTags("복무, #출장,복무"), ["복무", "출장"]);
  assert.equal(likePattern("100%_"), "%100\\%\\_%");
});
test("문서 연결은 있는 제목만 링크로 바꾼다", () => {
  assert.equal(linkWikiTitles("[[복무 규정]] [[없음]]", [{ id: 3, title: "복무 규정" }]), "[복무 규정](/pages/3) 없음");
  assert.equal(linkWikiTitles("[[가]]", [{ id: 9, title: "가" }, { id: 1, title: "가" }]), "[가](/pages/9)");
});
test("파일 조각 나누기와 바로 보기 형식", () => {
  const size = CHUNK_SIZE * 2 + 5;
  assert.equal(chunkCount(size), 3);
  assert.equal(chunkLength(size, 2), 5);
  assert.equal(chunkCount(CHUNK_SIZE), 1);
  assert.equal(inlineType("안내.PDF"), "application/pdf");
  assert.equal(inlineType("x.svg"), undefined);
  assert.equal(inlineType("x.html"), undefined);
});
test("바깥 주소는 http(s)만 받는다", () => {
  assert.equal(cleanLink(" docs.google.com/x "), "https://docs.google.com/x");
  assert.equal(cleanLink("http://a.kr/"), "http://a.kr/");
  assert.equal(cleanLink(""), "");
  for (const bad of ["javascript:alert(1)", "data:text/html,x", "a b.kr", "없는주소", "https://id:pw@a.kr"]) assert.equal(cleanLink(bad), null, bad);
});
test("묶음과 기본 메뉴가 서로 맞는다", () => {
  assert.equal(columns().flat().length, CATEGORIES.length);
  assert.equal(categoryOf("옛날묶음").slug, "etc");
  for (const [slug] of STARTER_MENU) assert.ok(findCategory(slug), slug);
});
test("고유번호와 비밀번호를 가리고, 원본 값은 알리지 않는다", () => {
  const r = screen("주민등록번호 900101-1234567\n비밀번호: abcd1234!\n담당 010-1234-5678");
  assert.ok(!r.text.includes("1234567") && !r.text.includes("abcd1234!"), r.text);
  assert.deepEqual(r.found, ["주민등록번호", "비밀번호", "휴대전화 번호"]);
});
test("표와 한 줄에 적힌 비밀번호도 가린다", () => {
  const table = screen("| 이름 | PW | 비고 |\n| --- | --- | --- |\n| 와이파이 | qwer1234 | 3층 |\n\n끝 abcd1234");
  assert.equal(table.text, "| 이름 | PW | 비고 |\n| --- | --- | --- |\n| 와이파이 | ●●●●●●●● | 3층 |\n\n끝 abcd1234");
  for (const t of ["ID/PW : school / pass1234", "| 비밀번호 | pass1234 |", "**PW :** pass1234!", "비밀번호는 pass1234입니다"]) {
    const r = screen(t);
    assert.ok(!r.text.includes("pass1234"), r.text);
    assert.deepEqual(r.found, ["비밀번호"]);
  }
});
test("전화번호는 그대로 둔다", () => {
  assert.deepEqual(screen("문의: 010-1234-5678, 043-123-4567"), { text: "문의: 010-1234-5678, 043-123-4567", found: ["휴대전화 번호"] });
});
test("평범한 안내는 개인정보로 보지 않는다", () => {
  assert.deepEqual(screen("비밀번호: 정보 담당 선생님에게 문의\n행정실 043-123-4567\n2027. 3. 24. 09:00~12:00, 예산 1,200,000원\n비밀번호 변경: 2027-03-02까지").found, []);
});
test("AI가 읽을 수 있는 형식", () => {
  assert.equal(sourceKind("계획.HWPX"), "text"); assert.equal(sourceKind("a.pdf"), "pdf"); assert.equal(sourceKind("a.jpeg"), "image");
  for (const n of ["a.zip", "a.mp4", "이름없음", "a.heic"]) assert.equal(sourceKind(n), undefined);
});

test("기간으로 적힌 날짜는 일정 하나로 합친다", async () => {
  const { toEvents, byMonth } = await import("../lib/schedule.ts");
  const d = (date: string, label: string) => ({ date, label });
  const events = toEvents([
    d("2027-04-12", "체육대회 주간 시작"), d("2027-04-12", "장애인식주간 시작"), d("2027-04-15", "체육대회 주간 종료"), d("2027-04-16", "장애인식주간 종료"),
    d("2027-04-22", "건강검진 1일차"), d("2027-04-23", "건강검진 2일차"),
    d("2027-06-14", "학교체험 시작(예정)"), d("2027-07-09", "학교체험 종료(예정)"),
    d("2027-07-16", "여름방학식"), d("2027-07-17", "여름방학 시작"), d("2027-08-16", "여름방학 마지막 날"), d("2027-10-01", "신청 종료"),
  ]);
  assert.deepEqual(events.map((e) => [e.start, e.end, e.label, e.off]), [
    ["2027-04-12", "2027-04-15", "체육대회 주간", false], ["2027-04-12", "2027-04-16", "장애인식주간", false],
    ["2027-04-22", "2027-04-23", "건강검진", false], ["2027-06-14", "2027-07-09", "학교체험(예정)", false],
    ["2027-07-16", undefined, "여름방학식", false], ["2027-07-17", "2027-08-16", "여름방학", true], ["2027-10-01", undefined, "신청 종료", false],
  ]);
  assert.deepEqual(byMonth(events).map(([m, l]) => [m, l.length]), [["2027-04", 3], ["2027-06", 1], ["2027-07", 2], ["2027-10", 1]]);
  assert.equal(toEvents([d("2027-05-01", "검진 1일차"), d("2027-05-09", "검진 2일차")]).length, 2);
});

test("어수선한 본문을 찾고, 사라진 숫자를 알아챈다", async () => {
  const { findClutter, lostNumbers } = await import("../lib/tidy.ts");
  const good = "> [!한눈에]\n> - **대상** 3학년\n\n## 할 일\n\n1. **신청서** 내기\n\n| 월 | 일수 |\n|---|---|\n| 3월 | 22일 |";
  assert.deepEqual(findClutter(good, []), []);
  assert.equal(findClutter("| 3월 | 시업식(2), 선거(10), 총회(23), 검진(30) |", []).length, 1);
  assert.equal(findClutter("> [!꼭]\n> 내용", []).length, 1);
  assert.equal(findClutter("가".repeat(200), []).length, 1);
  assert.equal(findClutter(Array.from({ length: 13 }, (_, i) => `- 항목 ${i}`).join("\n"), []).length, 1);
  const dates = Array.from({ length: 9 }, (_, i) => ({ date: `2027-03-0${i + 1}`, label: "행사" }));
  assert.equal(findClutter(dates.map((_, i) => `- 3월 ${i + 1}일 행사`).join("\n"), dates).length, 1);
  assert.deepEqual(lostNumbers("1. 회비 12,000원\n2. 3월 2일", "회비 12000원", dates), []);
  assert.deepEqual(lostNumbers("회비 12,000원", "회비 안내", []), ["12000"]);
});

test("차례와 화면의 소제목 번호가 맞는다", async () => {
  const { sections } = await import("../lib/callouts.ts");
  assert.deepEqual(sections("## 할 일\n```\n## 아님\n```\n### 작은 제목\n## **준비물**"), ["할 일", "준비물"]);
});

test("구글 시트의 제목, 안내, 표를 나누고 이번 주 탭을 고른다", async () => {
  const g = await import("../lib/grid.ts");
  assert.deepEqual(g.sheetRef("https://docs.google.com/spreadsheets/d/abcdefghijklmnopqrstuvwxyz/edit?gid=12#gid=12"), { id: "abcdefghijklmnopqrstuvwxyz", gid: "12" });
  assert.equal(g.sheetRef("https://docs.google.com.example.com/spreadsheets/d/abcdefghijklmnopqrstuvwxyz"), null);
  const csv = ',실습실 사용,,,,"1. 선착순\n\n2. ""준비물"" 신청"\n,주 시작일:,2026. 12. 21,,다른 반 것은 지우지 마세요,\n,,12월 21일, 12월 22일,12월 23일,\n,,월요일,화요일,수요일,\n,"1교시\n(9:00)",3-1,,,오전만 사용\n,2교시,,,,\n';
  const raw = g.parseCsv(csv);
  const grid = g.toGrid(raw);
  assert.equal(grid.title, "실습실 사용");
  assert.deepEqual(grid.notes, ['1. 선착순\n2. "준비물" 신청', "다른 반 것은 지우지 마세요", "오전만 사용"]);
  assert.deepEqual(grid.head, [["", "12월 21일", "12월 22일", "12월 23일"], ["", "월요일", "화요일", "수요일"]]);
  assert.deepEqual(grid.rows, [["1교시\n(9:00)", "3-1", "", ""], ["2교시", "", "", ""]]);
  // 시트에서의 위치를 그대로 기억해야 엉뚱한 칸을 고치지 않는다
  grid.rows.forEach((r, i) => r.forEach((c, j) => assert.equal(c, raw[grid.at[i] - 1][grid.cols[j] - 1] ?? "")));
  grid.head.forEach((h, i) => h.forEach((c, j) => assert.equal(c, raw[grid.top + i - 1][grid.cols[j] - 1] ?? "")));
  assert.equal(g.weekStart(raw), Date.UTC(2026, 11, 21));
  const weeks = [Date.UTC(2026, 11, 14), Date.UTC(2026, 11, 21)].map((start) => ({ start }));
  assert.equal(g.pickWeek(weeks, "2026-12-23")?.current, true);
  assert.deepEqual(g.pickWeek(weeks, "2026-12-31"), { week: weeks[1], current: false });
  const tabs = ["11월 1주", "12월 4주", "12월 3주", "2026년 3월 1주", "안내"].map((name, i) => ({ name, gid: String(i) }));
  assert.equal(g.nearTabs(tabs, "2026-12-31")[0].name, "12월 4주");
  assert.equal(g.isDay("12월 22일", "2026-12-22"), true);
  // 요일이 없는 보통 표는 머리 한 줄
  assert.deepEqual(g.toGrid(g.parseCsv("이름,부서,내선\n가,나,1\n다,라,2")).rows.length, 2);
});

test("원본에서 빠진 금액, 시각, 전화번호를 찾는다", async () => {
  const { findMissing } = await import("../lib/tidy.ts");
  assert.deepEqual(findMissing("수강료 96,000원, 09:00부터, 내선 106, 문의 000-000-0000, 20명", "내선 106으로 9:00부터 문의"), ["96000", "000-000-0000"]);
  assert.deepEqual(findMissing("비용 18,500원", "비용은 18,500원이에요"), []);
});

test("주간 탭을 날짜 순서로 놓는다", async () => {
  const { shortDay, sortTabs } = await import("../lib/grid.ts");
  const tabs = ["11월 4주", "안내", "12월 1주", "9월 1주", "10월 2주", "11월 3주"].map((name) => ({ name, gid: name }));
  const { weeks, others } = sortTabs(tabs, "2026-11-18");
  assert.deepEqual(weeks.map((t) => t.name), ["9월 1주", "10월 2주", "11월 3주", "11월 4주", "12월 1주"]);
  assert.deepEqual(others.map((t) => t.name), ["안내"]);
  assert.deepEqual(shortDay("12월 28일", "월요일"), { day: 28, name: "월" });
  assert.deepEqual(shortDay("12/28"), { day: 28, name: "" });
  assert.equal(shortDay("담당자"), null);
});

test("특별실 신청 칸을 반과 수업 내용으로 나눈다", async () => {
  const { joinBooking, parseBooking, periodOf } = await import("../lib/booking.ts");
  for (const [text, cls, topic] of [
    ["3-1", "3-1", ""], ["6 - 2\n전기의 이용(6차시)", "6-2", "전기의 이용(6차시)"], ["4- 6     지층 (6차시) 70~71", "4-6", "지층 (6차시) 70~71"],
    ["(3-5)자석 놀이(p.18~19)", "3-5", "자석 놀이(p.18~19)"], ["5학년 2반\n산과 염기", "5-2", "산과 염기"],
  ]) assert.deepEqual(parseBooking(text), { cls, topic });
  for (const text of ["실무사 부재", "", "3학년 회의", "9-1 없음", "3-1~3-4 합동"]) assert.equal(parseBooking(text), null);
  assert.equal(joinBooking("3-1", " 물 "), "3-1\n물");
  assert.equal(joinBooking("3-1", ""), "3-1");
  assert.deepEqual(periodOf("2교시\n(9:50~10:30)"), { start: 590, end: 630 });
  assert.equal(periodOf("아침"), null);
});

test("연도가 없는 날짜는 가까운 해로 본다", async () => {
  const { dateOf } = await import("../lib/grid.ts");
  assert.equal(dateOf("1월 1일", "2026-12-31"), "2027-01-01");
  assert.equal(dateOf("12월 28일", "2027-01-02"), "2026-12-28");
  assert.equal(dateOf("담당", "2026-12-31"), null);
});
