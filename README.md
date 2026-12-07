# HRA 2026 송년회 초대장

어드벤트 캘린더 문을 열면 → 기수별 엽서가 흩어지고 → 가운데 엽서를 뒤집으면 감사 인사 → 최종 안내서로 이어지는 모바일 초대장입니다.

## 링크 보내는 법

| 대상 | 링크 |
|---|---|
| 공용(교수님 등) | `https://oooowe.github.io/hra-2026-invite/` |
| 12기 | `https://oooowe.github.io/hra-2026-invite/?g=12` |
| 3기 | `https://oooowe.github.io/hra-2026-invite/?g=3` |

## 다른 버전

| 버전 | 주소 | 내용 |
|---|---|---|
| v2 신문 | `https://oooowe.github.io/hra-2026-invite/v2/?g=12` | 인쇄기 인트로 → 신문 1면이 접혔다 펼쳐지는 안내서 |
| v3 탁상 달력 | `https://oooowe.github.io/hra-2026-invite/v3/?g=12` | 탁상 달력이 1월→12월로 넘어가고, 금박 26번 문을 지나 최종 안내서로 |

v3 옵션: `&bg=a|b|c|d` 배경(기본 b 크리스마스 밤), `&fx=a|b|c` 26번 문 연출(기본 a). 폰에서는 손가락으로 끌면 달력이 돌아가요.

v3는 사진을 쓰지 않아요. 타임테이블과 후원 계좌는 루트의 `config.js`를 함께 씁니다.
테스트: `node --test tests/v3/*.test.mjs`

## 사진 넣는 법

```
photos/
  12/
    main.jpg   ← 가운데 메인 엽서 (세로 사진 권장)
    1.jpg ~ 5.jpg  ← 주변에 흩어진 엽서
```

- 깃허브 웹에서 `photos` 폴더 → **Add file → Upload files** 로 `12/main.jpg` 같은 경로로 올리면 됩니다.
- 사진이 없는 칸은 자동으로 무늬 엽서가 나와요.
- 용량이 크면 느려지니 한 장당 가로 1200px 이하로 줄여서 올려 주세요.

## 문구 바꾸기

`config.js` 에서 타임테이블, 후원 계좌, 기수 표시 이름을 바꿀 수 있어요.
그 외 문구는 `index.html` 에서 해당 글자를 찾아 바꾸면 됩니다.

## GitHub Pages 켜기

저장소 **Settings → Pages → Build and deployment** 에서
Source: `Deploy from a branch`, Branch: `main` / `(root)` 선택 후 Save.
1~2분 뒤 `https://oooowe.github.io/hra-2026-invite/` 에서 열립니다.

## 카톡 미리보기

`index.html` 의 `og:image` 값을 전체 주소로 바꿔 주세요.
예) `https://<아이디>.github.io/<저장소>/og.jpg`
