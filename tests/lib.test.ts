import assert from "node:assert/strict";
import { test } from "node:test";
import { CATEGORIES, categoryOf, columns, STARTER_MENU, findCategory } from "../lib/categories.ts";
import { cleanLink, isValidDate, likePattern, linkWikiTitles, parseId, parseTags, safeNext, today } from "../lib/format.ts";
import { createToken, readConfig, roleForPassword, verifyToken } from "../lib/session.ts";
import { CHUNK_SIZE, chunkCount, chunkLength, inlineType } from "../lib/upload.ts";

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
