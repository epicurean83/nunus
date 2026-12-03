# 누누스

`python3 -m http.server 8777 --directory public`로 실행하고 브라우저에서
`http://localhost:8777/`에 접속합니다. Firebase Hosting은 같은 `public/` 디렉터리를 사용합니다.

| 경로 | 내용 |
| --- | --- |
| `/` | 낱말게임과 웹 게임 갤러리로 이동하는 홈 |
| `/word-game/` | 기존 낱말게임과 사전 데이터 |
| `/games/` | 웹 게임 갤러리 |
| `/games/endless-runner/` | 3D 무한 달리기 |
| `/games/castle-defense/` | 2D 내 성을 지켜라 |
| `/games/egg-heist/` | 닭 알 훔치기 |

닭 알 훔치기의 바구니는 현재 브라우저에 저장됩니다. 로컬 선물 링크를 시험하려면
`firebase emulators:start --only auth,database --project demo-nunus`를 별도로 실행하고,
보낸 사람과 받는 사람은 서로 다른 브라우저 프로필에서 같은 로컬 서버 주소를 엽니다.
외부에서 선물을 주고받으려면 Firebase Hosting과 `nearby-58e2d` 프로젝트의
Realtime Database 규칙을 배포해야 합니다.

웹 게임을 추가하려면 `public/games/<게임-id>/`에 `index.html`, 게임 코드, 갤러리 이미지
`cover.webp`를 두고 `public/games/catalog.js`에 같은 ID로 제목, 장르, 설명을 등록합니다.
게임 페이지는 `public/shared/site.css`의 레이아웃과 `public/shared/play.js`의
시작·재시작, 입력 처리를 재사용할 수 있습니다.

낱말게임 로직 테스트는 `node --test test/logic.test.mjs`로 실행합니다.

모바일 구현 기준과 개발 완료 전 검수 절차는 [AGENTS.md](AGENTS.md)를 참고하세요.
