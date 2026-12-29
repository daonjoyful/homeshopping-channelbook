# 홈쇼핑채널북 (HomeShopping ChannelBook)

국내 **TV홈쇼핑 7개사 + T커머스(데이터홈쇼핑) 10개사** 총 17개 채널의 **채널번호·편성표·앱 설치·T커머스 비교·고객센터**를 한곳에서 제공하는 생활 밀착형 홈쇼핑 가이드 포털 및 관리자 콘솔입니다.

## 핵심 기능

### 사용자 사이트
- **0.1초 초고속 채널 파인더 & 통신사 맞춤화**: KT 지니TV, SK B tv, LG U+tv, KT스카이라이프, 지역 케이블 선택 시 17개 전 채널 번호 자동 맞춤
- **냉장고 부착용 큰 글씨 채널번호표 (`/channels#print-sheet`)**: A4 인쇄 + 고해상도 PNG 이미지 저장 + 가족 공유
- **큰 글씨(효도) 모드**: 상단 원클릭 토글로 어르신 친화 고대비·대형 폰트 UI 전환
- **채널별 상세 가이드 (`/channel/[slug]`)**: 통신사별 번호, 오늘의 편성표, 공식 앱 다운로드(Android/iOS) + PC용 스캔 QR코드 + 4단계 설치 가이드, 고객센터 원터치 전화 연결 및 반품 규정
- **통합 편성표 (`/schedule`)**: LIVE/T커머스·카테고리 필터 + 로그인 없는 캘린더(`.ics`) 및 브라우저 알림
- **T커머스 vs TV홈쇼핑 비교 (`/guide/tcommerce-vs-homeshopping`)**: 비교표, 장단점, **ARS vs 앱 주문 실질 할인 계산기**, FAQ
- **고객센터·반품 & 스미싱 예방 허브 (`/support`)**: 원터치 전화 연결 및 홈쇼핑 사칭 피싱 예방 4대 수칙

### 관리자 콘솔 (`/admin`)
- **대시보드**: 일별 PV/UV, 앱 다운로드·QR 클릭, 번호표 인쇄/저장, 인기 채널·검색어, 빠른 IndexNow 제출
- **색인관리 (SEO)**: Google/Naver/Bing 소유권 메타태그, `sitemap.xml` / `robots.txt` 자동 생성 및 편집, **IndexNow 원클릭 즉시 색인 제출** 및 이력 로그, 페이지별 `index`/`noindex` 및 메타태그 관리
- **통계관리**: 7일/30일/90일 추이 차트, 채널별 조회·앱 다운로드·아웃바운드 전환표, 통신사 비중, 인기/0건 검색어, CSV 내보내기
- **상세정보 CMS**: 17개 채널 마스터·통신사 번호·앱 링크·고객센터 편집, 편성표 CRUD 및 **CSV 일괄 업로드**, 비교표·공지사항 편집, **수익화(애드센스·제휴 배너) ON/OFF**, 관리자 비밀번호 변경

## 기술 스택 (D1 미사용 · Cloudflare KV 기반)
- **Framework**: Astro 5 (SSR, `@astrojs/cloudflare`) + React 19 + Tailwind CSS 4
- **Storage**: Cloudflare KV (`HOMESHOPPING_KV`, 무료 100개 한도 활용 · D1 미사용)
- **Hosting / CI-CD**: GitHub + Cloudflare Pages

## 로컬 실행
```bash
npm install
npm run dev
```

## 프로덕션 빌드 & 프리뷰
```bash
npm run build
npm run preview
```

## 관리자 초기 접속
- 경로: `/admin`
- 초기 비밀번호: `admin1234!` (또는 Cloudflare Pages 환경변수 `ADMIN_PASSWORD` 설정)
- 로그인 후 `[콘텐츠·수익화·설정]` 탭에서 반드시 비밀번호를 변경해 주세요.
