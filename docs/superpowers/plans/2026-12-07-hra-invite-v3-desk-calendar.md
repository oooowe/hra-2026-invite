# HRA 초대장 v3 (탁상 달력 → 어드벤트 캘린더) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `v3/`에 three.js 실시간 3D로 탁상 달력이 9월→12월로 넘어가고, 12월 장이 어드벤트 캘린더가 되어 금박 26번 문을 지나 HTML 최종 안내서로 들어가는 모바일 초대장을 만든다.

**Architecture:** 정적 페이지 하나(`v3/index.html`)에 ES 모듈 여러 개를 쓴다. 순수 로직(달력 계산, 데이터, 레이아웃)은 DOM 없이 Node에서 테스트하고, 3D 장면과 안내서는 Playwright 스모크 테스트로 확인한다. 3D 구간이 끝나면 `<canvas>`를 숨기고 HTML 안내서를 보여주며, 문틀 사각형을 clip-path로 넓혀 두 세계를 잇는다.

**Tech Stack:** three.js 0.160.0 (jsdelivr, importmap, ES module), GSAP 3.12.5 + ScrollTrigger (안내서 스크롤), Google Fonts (Bodoni Moda, Nanum Myeongjo, Noto Sans KR), Node 내장 테스트 러너(`node --test`), 사전 설치된 Playwright.

**Spec:** `docs/superpowers/specs/2026-12-07-hra-invite-v3-desk-calendar-design.md`

## Global Constraints

- 위치는 `v3/`다. 루트 `index.html`(v1)과 `v2/`는 수정하지 않는다. `../config.js`를 `<script src="../config.js">`로 불러 `window.HRA_CONFIG`를 쓴다.
- 기수별 사진, 음악, 효과음은 없다.
- 팔레트: 스튜디오 `#f3f1ed` 계열, 달력 표지 깊은 빨강 `#a3202a` 계열, 속지 상아색, 먹색 인쇄, 금박 `#c8a24a` 계열. 밤 배경과 초록·빨강·금 크리스마스 조합은 쓰지 않는다. 크리스마스 요소는 눈과 금박뿐이다.
- 서체: 숫자 Bodoni Moda, 한글 제목 Nanum Myeongjo(굵게), 본문 Noto Sans KR.
- 달력은 2026년 9월 장부터 시작한다(표지 없음). 넘기는 장은 9·10·11·12월이다.
- 각 장 한 줄 문구: 9월 "첫 장을 열다" / 10월 "다윈에서 조르바까지" / 11월 "그리고 이 밤을 기획하다" / 12월 "마지막 장, 남은 문 하나".
- 수업일 메모(책 제목만, 강사·과제 없음): 9/5 광장 · 정지용 전집 / 9/12 파우스트 / 9/19 자유론 · 자유로부터의 도피 / 10/3 종의 기원 · 이기적 유전자 / 10/10 지킬 박사와 하이드 · 홍까오량 / 10/17 토지 · 무정 / 10/24 그리스인 조르바 · 오디세이아 / 10/31 논어 · 목민심서 / 11/7 햄릿 · 악의 꽃 / 11/14 송년회 기획 / 11/21 리바이어던 · 사회계약론 / 11/28 난중일기 · 징비록 / 12/5 백년 동안의 고독 · 베토벤의 생애 / 12/12 코스모스 · 상대성 원리 / 12/19 삼국유사 · 조선상고사. 12/26은 메모 없음.
- 12월 장: 1~25일 문은 열린 상태, 5·12·19일 문 안에는 그날의 두 권, 26일은 닫힌 금박 문, 27~31일은 인쇄된 숫자만.
- 고정 문구(그대로): 지붕 "HRA 2026 / 송년회에 참석해주셔서 감사합니다", 서론 "HRA-Warts 최종 안내서 / 그날 밤의 모든 안내를 이곳에 담았습니다.", 감사 문구 전문(스펙 5장), 일시 "12월 26일 (토)", 시간 "18:30 – 21:00", 장소 "더 블랭크 제주" / "제주시 도남서길 22, 1층", 드레스코드 "단정한 옷차림", 타임테이블 빈 상태 "세부 순서는 곧 안내드릴게요.", 끝면 "2026.12.26_18:30에 뵙겠습니다." "HRA" [처음부터 다시 보기].
- 지도 링크는 v1과 같은 `https://map.naver.com/p/search/%EB%8D%94%20%EB%B8%94%EB%9E%AD%ED%81%AC%20%EC%A0%9C%EC%A3%BC`, `https://map.kakao.com/link/search/%EB%8D%94%20%EB%B8%94%EB%9E%AD%ED%81%AC%20%EC%A0%9C%EC%A3%BC`.
- `?g=12`(또는 `#g12`)이면 안내서 지붕 줄과 끝면에 "HRA 12기"(config의 label 우선), 없으면 "HRA".
- `prefers-reduced-motion: reduce`이면 3D 생략: 12월 장 정지 이미지 → 탭 → 안내서. WebGL이 없을 때도 같은 경로를 탄다.
- 자동 구간([1]~[3])은 10초 안팎이다. 화면을 탭하면 12월로 건너뛴다. 26번 탭 후 문 열림부터 안내서 등장까지는 약 2.5초다.
- 첫 장면까지 LTE 기준 약 3초를 목표로 한다. 이미지 자산 없이 텍스처는 캔버스로 그린다.

## Review Focus

- iOS Safari에서 26 탭: 기울기 권한(`DeviceOrientationEvent.requestPermission`)은 26 탭 순간에만 요청한다. 거절하거나 API가 없어도 문은 열려야 한다. → Task 4 테스트.
- 폰트가 늦게 오는 망: 달력 텍스처를 폰트 로드 전에 그리면 시스템 폰트로 굳는다. 텍스처는 세 서체 로드 뒤에 그리고, 3초 넘으면 그대로 진행한다. → Task 2 테스트.
- 회전이나 주소창 변화로 인한 리사이즈: 렌더러 크기와 26 탭 판정 영역이 새 크기를 따라가야 한다. → Task 4 테스트.
- [처음부터 다시 보기]: 장면 상태(장 위치, 26 문 닫힘, 카메라)가 초기화되고 다시 26을 열 수 있어야 한다. → Task 6 테스트.
- 320px 폭과 가로 모드: 안내서에 가로 스크롤이 없고, 3D 장면에서 26 문이 화면 안에 있어야 한다. → Task 5, Task 4 테스트.

---

## File Structure

| 파일 | 책임 |
|---|---|
| `v3/index.html` | 마크업: 로딩, 3D `<canvas>`, 정지 대체 화면, 안내서 섹션, importmap |
| `v3/style.css` | 스튜디오·안내서 스타일, 문틀 clip-path 전환, reduced-motion |
| `v3/js/data.js` | 고정 데이터: 장 목록, 한 줄 문구, 수업일 메모 (순수) |
| `v3/js/calendar.js` | 순수 로직: 월 격자, 문 상태, 기수 파싱, 페이지 레이아웃 사각형 |
| `v3/js/paper.js` | 캔버스 2D로 월 장 텍스처 그리기 (브라우저) |
| `v3/js/scene.js` | three.js 장면: 책상, 달력, 스프링, 장 넘김, 문, 눈, 카메라 |
| `v3/js/guide.js` | 안내서: config 반영, 복사, 기수 표시, 스크롤 전환 |
| `v3/js/main.js` | 단계 관리(loading→flipping→december→opening→guide), 대체 경로, 다시 보기 |
| `tests/v3/*.test.mjs` | Node 단위 테스트, Playwright 스모크 테스트 |
| `tests/v3/server.mjs` | 테스트용 정적 서버 (`node:http`, 저장소 루트 서빙) |

---

### Task 1: 데이터와 달력 로직 (순수 모듈)

**Files:**
- Create: `v3/js/data.js`, `v3/js/calendar.js`
- Test: `tests/v3/calendar.test.mjs`

**Interfaces:**
- Produces:
  - `data.js`: `export const MONTHS: Array<{year:number, month:number /*1-12*/, line:string}>` (9~12월 순서), `export const MEMOS: Record<string /*"M/D"*/, string[]>` (책 1~2권 또는 `["송년회 기획"]`)
  - `calendar.js`: `monthGrid(year, month): Array<Array<number|null>>` (일요일 시작 주 배열), `doorState(day): "open"|"open-books"|"gold"|"printed"` (12월 전용), `memosFor(month): Array<{day:number, weekday:"토", books:string[]}>`, `getCohort(search:string, hash:string, cohorts:object): {id:string,label:string}|null`, `pageLayout(w:number, h:number, year:number, month:number): {header:Rect, grid:Rect, cells:Array<{day:number,x:number,y:number,w:number,h:number}>, memo:Rect}`

- [ ] **Step 1: 실패하는 테스트 작성** — `tests/v3/calendar.test.mjs`
  - `monthGrid(2026,12)[0]`가 `[null,null,1,2,3,4,5]` (12/1 화요일)
  - `monthGrid(2026,9)[0][6] === 5` (9/5 토요일)
  - `doorState(5)==="open-books"`, `doorState(12)`, `doorState(19)`도 같다. `doorState(1)==="open"`, `doorState(26)==="gold"`, `doorState(27)==="printed"`, `doorState(31)==="printed"`
  - `memosFor(11)`에 `{day:14, books:["송년회 기획"]}`이 있다. `memosFor(9)[1].books` 길이는 1(파우스트), `memosFor(12)`에 day 26이 없다.
  - `MONTHS.map(m=>m.line)`이 Global Constraints의 네 문구와 정확히 같다.
  - `getCohort("?g=12","",{})` → `{id:"12",label:"12기"}`, `getCohort("","#g7",{"7":{label:"7기 선배"}})` → label `"7기 선배"`, `getCohort("?g=abc","",{})` → `null`, `getCohort("?g=012","",{})` → id `"12"`
  - `pageLayout(1024,1400,2026,12).cells`: 길이 31, 모든 셀이 `grid` 안에 있고, 같은 주의 셀은 `y`가 같다.
- [ ] **Step 2: 실행해 실패 확인** — `node --test tests/v3/` → FAIL (모듈 없음)
- [ ] **Step 3: `data.js`와 `calendar.js` 구현** — Global Constraints의 값을 그대로 쓴다. `pageLayout`은 위에서부터 header 22%, grid 58%, memo 20% 비율이다.
- [ ] **Step 4: 실행해 통과 확인** — `node --test tests/v3/` → PASS
- [ ] **Step 5: 커밋** — `git add v3/js tests/v3 && git commit -m "v3: calendar data and pure logic"`

### Task 2: 월 장 텍스처 (paper.js)

**Files:**
- Create: `v3/js/paper.js`, `tests/v3/server.mjs`, `tests/v3/paper.smoke.test.mjs`, `v3/dev/paper.html` (텍스처만 그려 보는 개발용 페이지)

**Interfaces:**
- Consumes: `pageLayout`, `monthGrid`, `memosFor`, `doorState`, `MONTHS`
- Produces:
  - `paper.js`: `ensureFonts(timeoutMs=3000): Promise<boolean>` (세 서체 로드 성공 여부)
  - `drawMonthPage(canvas: HTMLCanvasElement, month:number, opts:{doors:boolean}): {cells, header, grid, memo}` (그린 뒤 레이아웃 반환. `doors:true`면 12월 문 그림)
  - `server.mjs`: `startServer(): Promise<{url:string, close():Promise<void>}>`

- [ ] **Step 1: 실패하는 스모크 테스트 작성** — Playwright로 `v3/dev/paper.html?m=12&doors=1`을 연다.
  - `window.__paper.fontsReady === true`
  - 26 셀 중심 픽셀의 색이 금박 범위다(R>150, G>120, B<110).
  - 27 셀 중심이 상아색 계열이다.
  - `?m=11`의 메모 영역에 텍스트 픽셀이 있다(배경과 다른 픽셀 비율 > 1%).
  - 폰트를 막았을 때(`page.route('**/fonts.gstatic.com/**', r=>r.abort())`): 3.5초 안에 `__paper.fontsReady === false`이고 페이지가 그려져 있다.
- [ ] **Step 2: 실행해 실패 확인** — `node --test tests/v3/paper.smoke.test.mjs` → FAIL
- [ ] **Step 3: `ensureFonts`, `drawMonthPage` 구현**
  - `document.fonts.load('800 64px "Bodoni Moda"')` 등 세 서체를 `Promise.race`로 시간 제한한다.
  - 종이 결은 seeded 노이즈로 그린다. 수업일은 빨간 도장 원, 열린 문은 접힌 문짝 그림자와 안쪽 속지, 금박은 선형 그라디언트와 하이라이트로 그린다.
  - 한 줄 문구는 header에, 메모는 "5 토 — 광장 · 정지용 전집" 형식으로 그린다.
- [ ] **Step 4: 실행해 통과 확인 + 스크린샷 육안 확인** — 9·12월 텍스처 PNG를 저장하고 열어서 본다.
- [ ] **Step 5: 커밋**

### Task 3: 3D 장면과 장 넘김 (scene.js)

**Files:**
- Create: `v3/js/scene.js`, `v3/dev/scene.html`, `tests/v3/scene.smoke.test.mjs`

**Interfaces:**
- Consumes: `drawMonthPage`, `ensureFonts`
- Produces: `createScene(canvas, {quality:"high"|"low"}): Promise<Scene>`
  - `Scene.flipThrough(fromMonth:9, toMonth:12, {durationMs}): Promise<void>`
  - `Scene.skipToDecember(): void`
  - `Scene.month: number`
  - `Scene.resize(): void`
  - `Scene.dispose(): void`
  - `Scene.setPointer(nx:number, ny:number): void` (−1~1)

- [ ] **Step 1: 실패하는 스모크 테스트 작성** — `v3/dev/scene.html`.
  - `window.__scene` 준비 후 `flipThrough(9,12,{durationMs:3000})`가 4초 안에 resolve된다.
  - resolve 후 `__scene.month===12`다.
  - 캔버스 중앙 픽셀이 배경색과 다르다(달력이 보인다).
  - `skipToDecember()` 직후 `month===12`다.
- [ ] **Step 2: 실패 확인**
- [ ] **Step 3: 구현**
  - 책상 평면, 삼각 탁상 받침(빨강 표지), 스프링 고리(TorusGeometry 반복), 장마다 PlaneGeometry(가로 24×세로 32 분할)를 둔다.
  - 넘김은 정점 셰이더(`onBeforeCompile`)로 윗변 고정 원기둥 말림 + 회전이다. 장 사이에는 짧은 정지를 두고, 장이 넘어갈수록 빨라진다. 12월에서 overshoot 6% 튕김.
  - 조명은 Directional 하나 + Hemisphere이고, 그림자는 PCFSoft 1024(low면 끈다). ACES 톤매핑, sRGB.
  - 눈은 Points 300개(low 120)다.
  - 포인터에 따라 카메라가 ±3° 따라오는 감쇠를 준다.
- [ ] **Step 4: 통과 확인 + 장 넘김 중간 프레임 스크린샷 3장 육안 확인** (종이가 휘어 보여야 함)
- [ ] **Step 5: 커밋**

### Task 4: 26번 문 열기와 문 안으로 들어가기

**Files:**
- Modify: `v3/js/scene.js`
- Test: `tests/v3/door.smoke.test.mjs`

**Interfaces:**
- Consumes: Task 3 `Scene`
- Produces:
  - `Scene.door26ScreenRect(): {x,y,w,h}` (CSS px)
  - `Scene.hitDoor26(clientX, clientY): boolean`
  - `Scene.openDoor26(): Promise<void>` (문 열림 + 빛)
  - `Scene.diveIn({durationMs}): Promise<{x,y,w,h}>` (마지막 문틀 화면 사각형 반환)
  - `Scene.resetDoors(): void`
  - `requestTiltOnce(): Promise<"granted"|"denied"|"unsupported">` (scene.js export)

- [ ] **Step 1: 실패하는 테스트 작성**
  - 12월 상태에서 `door26ScreenRect()`가 뷰포트 안에 있다(390×844, 320×568, 844×390 세 크기 모두).
  - 그 중심을 탭하면 `hitDoor26`이 true이고, 26 밖 탭은 false다.
  - 뷰포트를 390×844 → 844×390으로 바꾼 뒤에도 새 사각형 중심 탭이 true다(리사이즈 대응).
  - `openDoor26()` 후 `diveIn()`이 3초 안에 resolve되고, 반환 사각형의 폭이 뷰포트 폭의 90% 이상이다.
  - `addInitScript`로 `DeviceOrientationEvent.requestPermission = () => Promise.reject()`를 넣어도 문이 열린다(Review Focus 1).
- [ ] **Step 2: 실패 확인**
- [ ] **Step 3: 구현**
  - 26 문은 별도 메시(금박 MeshStandardMaterial, metalness 0.9, roughness 0.3)다. 왼쪽 경첩 기준으로 −115° 회전한다(1.2초, easeInOutCubic).
  - 문 뒤에 따뜻한 PointLight를 페이드인한다.
  - 카메라는 문 중심을 향해 dolly하고, 마지막 0.4초에 문 사각형이 화면을 채운다.
  - 히트 판정은 Raycaster로 한다.
- [ ] **Step 4: 통과 확인 + 열림·통과 중간 프레임 육안 확인**
- [ ] **Step 5: 커밋**

### Task 5: 최종 안내서 (HTML)

**Files:**
- Create: `v3/index.html`(안내서 부분), `v3/style.css`, `v3/js/guide.js`
- Test: `tests/v3/guide.smoke.test.mjs`

**Interfaces:**
- Consumes: `getCohort` (Task 1)
- Produces: `initGuide(root:HTMLElement, cfg:object, cohort):{show(fromRect?:{x,y,w,h}):Promise<void>, hide():void}` — `show`는 문틀 사각형에서 clip-path `inset()`을 0까지 넓히며 등장한다.

- [ ] **Step 1: 실패하는 테스트 작성** (`v3/?skip=guide`로 바로 안내서 표시)
  - Global Constraints의 고정 문구가 모두 `innerText`에 정확히 있다.
  - 지도 두 링크의 href가 지정값이다.
  - `?g=12` → 지붕 줄과 끝면에 "HRA 12기"가 있다. 없으면 "HRA"만 있다.
  - config.timetable이 비면 "세부 순서는 곧 안내드릴게요."가 보인다. `addInitScript`로 timetable 2개를 주입하면 2행이 나온다.
  - [복사] 클릭 → `navigator.clipboard.writeText`가 `"3522126817493"`로 호출되고(스텁), 토스트 "계좌번호를 복사했어요"가 보인다.
  - 320×568과 844×390에서 `scrollWidth <= clientWidth`이다(Review Focus 5).
- [ ] **Step 2: 실패 확인**
- [ ] **Step 3: 구현**
  - 지면은 6장이다: 감사 → 일시·장소 → 드레스코드 → 타임테이블 → 후원 → 끝면.
  - 각 지면은 화면 높이 이상이다. 큰 Bodoni 숫자(26, 18:30 등)와 굵은 명조 제목을 쓴다.
  - ScrollTrigger로 지면 진입 시 제목 잉크 채움, 숫자 상승, 구분선 진입을 준다(스크럽 없이 1회).
  - 색은 신문지 흰색, 먹색, 빨강 한 색이다.
  - `<head>`의 공유 미리보기는 `og:image`에 `../og.jpg`를 쓴다(스펙 9장).
- [ ] **Step 4: 통과 확인 + 320px/390px 스크린샷 육안 확인**
- [ ] **Step 5: 커밋**

### Task 6: 전체 흐름, 대체 경로, 다시 보기 (main.js)

**Files:**
- Create: `v3/js/main.js`, `index.html` 나머지(로딩, 정지 대체 화면, 힌트)
- Test: `tests/v3/flow.smoke.test.mjs`

**Interfaces:**
- Consumes: `createScene`, `requestTiltOnce`, `initGuide`, `getCohort`, `drawMonthPage`
- Produces: `window.__v3 = { phase: "loading"|"flipping"|"december"|"opening"|"guide"|"still" }` (테스트용 관찰점)

- [ ] **Step 1: 실패하는 테스트 작성**
  - 기본: phase가 loading → flipping → december 순으로 바뀐다. december 도달은 12초 이내다.
  - flipping 중 화면 탭 → 1초 안에 december가 된다.
  - december에서 26 탭 → 4초 안에 guide가 된다.
  - december에서 6초 동안 입력이 없으면 힌트 문구 "26을 눌러 주세요"가 보인다.
  - guide에서 [처음부터 다시 보기] → phase가 flipping으로 돌아가고 `__scene.month===9`이다. 다시 26 탭 시 guide가 된다(Review Focus 4).
  - `reducedMotion:'reduce'` → phase `still`이고 12월 정지 이미지가 보인다. 탭하면 guide가 된다. WebGL 컨텍스트 생성을 막은(`addInitScript`로 `getContext('webgl2'|'webgl')` → null) 경우도 같다.
- [ ] **Step 2: 실패 확인**
- [ ] **Step 3: 구현**
  - 단계 상태 기계 하나로 구현한다.
  - quality는 `devicePixelRatio`, `hardwareConcurrency`, 첫 30프레임 평균 시간(>24ms면 low로 강등)으로 정한다.
  - 정지 대체 화면은 `drawMonthPage(…,12,{doors:true})` 캔버스를 그대로 쓴다.
  - 26 탭 순간 `requestTiltOnce()`를 호출한다(await하지 않음).
- [ ] **Step 4: 전체 테스트 통과 확인** — `node --test tests/v3/` → 모두 PASS
- [ ] **Step 5: 커밋**

### Task 7: 완성도 점검과 배포

**Files:**
- Modify: 필요한 v3 파일, `README.md`(v3 주소 한 줄 추가)

- [ ] **Step 1:** 390×844(deviceScaleFactor 2)로 [1]~[5] 각 단계 스크린샷과 장 넘김·문 열림 프레임 시트를 만든다. 스펙 2장의 "실패로 볼 것" 목록으로 육안 검토하고 고친다.
- [ ] **Step 2:** 성능 확인. 스로틀(CPU 4x)에서 low 품질로 강등되는지 본다. 자산 전송량(three.js, 폰트 제외)이 200KB 미만인지 확인한다.
- [ ] **Step 3:** `node --test tests/v3/` 전체 PASS를 확인한다.
- [ ] **Step 4:** 커밋, 푸시, `main`으로 PR을 만든다. 사용자 확인 후 병합하고, `https://oooowe.github.io/hra-2026-invite/v3/?g=12` 응답 200을 확인한다.
- [ ] **Step 5:** 사용자에게 실제 아이폰 사파리 확인을 요청한다(이 환경에서 검증 불가).
