# 소로위키

학교 주요 사항과 문서를 함께 보는 위키형 자료실입니다.

## 지금 되는 것 (1단계)

- 열람용·편집용 비밀번호 로그인
- 문서 작성·수정, 8개 분류, 태그, 홈 고정, 다가오는 일정
- 파일 첨부(하나에 50MB까지), 검색
- 수정 이력과 되돌리기, 휴지통

다음 단계는 AI 정리함(파일을 넣으면 AI가 분류·정리·게시), 개인정보 검토, 배포입니다.

## 실행

Node.js 22.18 이상이 필요합니다. `.env.example`을 `.env`로 복사해 비밀번호 두 개와 `SESSION_SECRET`을 채운 뒤 실행합니다.

```bash
npm install
```

```bash
npm run build
```

```bash
npm start
```

`DATABASE_URL`을 비우면 `./data` 폴더에 저장되므로 이 폴더를 백업하세요. 이 방식은 서버를 한 개만 띄울 때 쓸 수 있습니다.

## 고칠 곳

- 분류 이름: `lib/categories.ts`
- 색과 모양: `app/globals.css`

## 확인

```bash
npm run typecheck && npm test
```
