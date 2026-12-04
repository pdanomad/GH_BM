# 빌딩노트 (BuildingNote)

여러 상가 건물의 층별·호실별 임대 현황, 보증금·월세·관리비(부가세 포함), 연납(통신사 중계기 등 특수 공간), 당월 수납 여부 및 계약 만기 일정을 PC·아이패드·휴대폰에서 실시간으로 관리하는 PWA 웹 앱입니다.

## GitHub에 푸시하기

### 1. AI Studio 상단 메뉴에서 바로 푸시하는 경우
1. AI Studio 우측 상단의 **GitHub 저장(Save to GitHub)** 아이콘을 클릭합니다.
2. GitHub 계정을 연동한 뒤 새 저장소(예: `buildingnote`)를 선택하고 푸시합니다.

### 2. 내려받은 폴더에서 직접 `git push` 하는 경우
```bash
git remote add origin https://github.com/<내-아이디>/<저장소-이름>.git
git branch -M main
git push -u origin main
```

## 배포 후 Google 로그인 설정 (중요)

GitHub Pages, Vercel, Cloudflare Pages 등 새 도메인에 배포한 뒤 Google 로그인이 동작하려면 Firebase Console에 해당 도메인을 한 번 등록해야 합니다.

1. [Firebase Console](https://console.firebase.google.com/)에서 프로젝트(`hypnic-booster-52sm5`)를 엽니다.
2. **Authentication → Settings → Authorized domains(승인된 도메인)** 메뉴로 이동합니다.
3. **Add domain**을 눌러 배포된 도메인(예: `<내-아이디>.github.io` 또는 `*.vercel.app`)을 추가합니다.

## GitHub Pages 자동 배포 켜기
1. GitHub 저장소 상단 **Settings → Pages**로 이동합니다.
2. **Build and deployment → Source**를 **GitHub Actions**로 선택합니다.
3. 이후 `main` 브랜치에 푸시할 때마다 자동으로 빌드 및 배포됩니다.

## 로컬 개발 실행
```bash
npm install
npm run dev
```
