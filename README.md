# 강낭콩 성분 사전 (PWA 베타)

강아지 그루밍 제품의 성분을 확인하고, 우리 아이 피부·알레르기와 잘 맞는지 알려주는 앱이에요.

## 구조
| 파일 | 역할 |
|---|---|
| `index.html`, `styles.css`, `app.js` | 앱 화면 (빌드 과정 없는 정적 사이트) |
| `config.js` | Supabase 연결 정보 (비어 있으면 체험 모드) |
| `data/seed.json` | 체험 모드용 제품·성분 데이터 |
| `supabase/01_schema.sql` | 데이터베이스 표·보안 규칙 |
| `supabase/02_seed.sql` | 제품·성분 초기 데이터 |
| `supabase/03_grants.sql` | 앱 접근 권한 |
| `manifest.webmanifest`, `sw.js`, `icons/` | 홈 화면 설치(PWA) |

## 처음 설정
1. Supabase > SQL Editor에서 `supabase/01_schema.sql` → `02_seed.sql` → `03_grants.sql` 순서로 실행
2. Supabase > Project Settings > API Keys에서 Project URL과 anon(publishable) 키를 `config.js`에 입력
   - anon 키는 공개용이라 코드에 넣어도 괜찮아요. service_role(secret) 키는 절대 넣지 마세요.
3. Vercel에서 이 저장소를 Import → Framework Preset: Other → Deploy
4. Supabase > Authentication > URL Configuration에서 Site URL을 Vercel 주소로 설정

## 데이터 수정
- 제품·성분은 Supabase > Table Editor에서 직접 고칠 수 있어요.
- 리뷰와 등록 요청도 Table Editor에서 볼 수 있어요. 요청 사진은 Storage > request-photos에 있어요.
