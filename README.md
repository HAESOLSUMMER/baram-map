# 바람지도

**접속 주소: https://koreawind.github.io/**

한반도·동해 영역의 바람(움직이는 입자), 돌풍, 파고·너울, 기온, 강수를 보여 주는 개인용 기상 지도입니다.
ECMWF·GFS·ICON 모델을 무료 공개 데이터에서 직접 받아 오고, GitHub가 3시간마다 자동으로 새 데이터로 갱신해 줍니다.

- 영역: 북위 31–45°, 동경 121–137° (0.1° 격자)
- 예보 기간: ECMWF 15일, GFS 16일, ICON 7.5일, HYCOM 해류·조류 약 7.5일 (1시간 버튼을 켜면 원자료가 3·6시간 간격인 구간도 앞뒤 예보로 보간해 1시간 단위로 표시)
- 배경 지도: 어둡게 / 일반(OpenStreetMap) / 위성(Esri World Imagery), 오른쪽 위 버튼으로 전환
- 모델
  - **ECMWF IFS 0.1°**: 바람, 돌풍, 기온, 강수, 파도(유의파고·파향·주기)
  - **GFS 0.25° + GFS-Wave**: 바람, 돌풍, 기온, 강수, 파도
  - **ICON 전 지구(약 13km)**: 바람, 돌풍, 기온, 강수 (파도 없음)
  - **KMA(KIM)**: 인증키가 있어야 해서 아직 연결 안 됨 (아래 'KMA 연결' 참고)
- **☰ 레이어 메뉴**: 바람·돌풍·기압(등압선) / 기온·체감 온도·이슬점·습도 / 강수·누적 강수량·구름·뇌우(CAPE)·레이더(RainViewer)·위성(히마와리 적외) / 파도·너울 1·2·3·풍랑·파도 에너지·해류·조류·수온. 입자 애니메이션·등압선 켜기/끄기, 풍속 단위(m/s·kt·km/h) 선택.
- **해류 탭**: HYCOM 해양모델(1/12°) 표층 해류(25시간 이동평균으로 조석 성분을 뺀 꾸준한 흐름), 약 7.5일 예보
- **조류 탭**: 같은 HYCOM 1시간 자료에서 밀물·썰물 성분만 따로 뽑아 표시. 지점 예보표 파도 탭에도 조류·해류 줄이 1시간마다 나옴
- **수온 탭**: 국립수산과학원 RISA 실시간 관측소(약 210곳) 수온 + HYCOM 표층 수온 분포, 관측소는 30분마다 갱신
- **지점을 누르면**: 아래쪽에 예보표가 열립니다. 탭은 기본(날씨·기온·체감·비·바람·구름·습도·기압) / 파도(파도·너울 1·2·3·풍랑·주기·파도 에너지) / 모델 비교(모델별 바람·기온·파고와 날마다 예측 가능성) / 미티어그램(그래프)이고, 일출·일몰·황혼 시각도 함께 나옵니다. 지도에는 바람(WIND)·너울(SWELL, SWELL 2)이 오는 방향을 표시한 원이 나타납니다. 표의 칸을 누르면 그 시각으로 이동합니다.
- 너울 1·2는 GFS-Wave 자료입니다(ECMWF 무료 자료에는 너울 구분이 없음). 파도 에너지는 0.49 × 파고² × 주기(kW/m)로 계산합니다.
- **🔍 검색**: 장소 이름 검색(OpenStreetMap), ◎ 내 위치, 즐겨찾기(☆ 버튼으로 저장, 지도에 ★ 표시)
- **📏 거리 재기**(레이어 메뉴 → 도구): km·해리·방위각
- **주소 공유**: 지도 위치·레이어·모델·시각·누른 지점이 주소(#…)에 저장돼 그대로 공유 가능
- **키보드**: ←/→ 시간 이동, 스페이스 재생/정지, Esc 닫기
- **1시간 버튼**: GFS(5일)·ICON(3일)은 1시간 간격으로 볼 수 있습니다. ECMWF 무료 자료는 3시간 간격입니다.
- 지도는 18단계까지 확대됩니다(예보 격자는 약 10km라 확대해도 예보값이 더 세밀해지지는 않음).

## 설치 (처음 한 번)

1. **GitHub 가입** → 오른쪽 위 `+` → **New repository**
   - 이름: 예) `baram-map`
   - **Public** 선택 (무료로 Pages와 자동 실행을 쓰려면 공개 저장소여야 합니다)
2. 저장소 화면에서 **Add file → Upload files** → 압축 푼 폴더 안의 **모든 파일과 폴더**(`.github` 폴더 포함)를 끌어다 놓고 **Commit changes**
   - `.github` 폴더가 안 보이면 탐색기에서 '숨김 항목 표시'를 켜 주세요.
3. 저장소 **Settings → Pages → Build and deployment → Source**를 **GitHub Actions**로 바꾸기
4. **Actions** 탭 → (처음이면 녹색 버튼으로 워크플로 허용) → 왼쪽 **예보 업데이트** → **Run workflow**
5. 15~25분 뒤 완료되면 주소가 생깁니다:
   `https://<내 GitHub 아이디>.github.io/baram-map/`
   (저장소 이름을 `<아이디>.github.io`로 하면 `https://<아이디>.github.io/`로 바로 열려요)
   휴대폰에서 열고 **홈 화면에 추가**하면 앱처럼 쓸 수 있어요.

이후에는 3시간마다 알아서 최신 예보로 바뀝니다. 같은 실행(run)은 다시 받지 않습니다.

## 내 PC에서 미리 보기

```
pip install -r requirements.txt
python fetch/fetch.py              # 전체 (10분 이상, 약 3GB 다운로드)
MAX_STEPS=5 python fetch/fetch.py  # 테스트용: 앞쪽 5개 시간만
python -m http.server -d site 8000
```
브라우저에서 http://localhost:8000 을 엽니다.
(Windows PowerShell에서는 `$env:MAX_STEPS=5; python fetch/fetch.py`)

## KMA(기상청 KIM) 연결

UM 모델은 2026년 3월 31일에 생산이 끝나서, 지금 기상청 수치모델은 KIM입니다.
기상청 API허브는 인증키가 있어야 받을 수 있어서 아직 빠져 있어요.

1. https://apihub.kma.go.kr 가입 → 수치모델 API 활용신청 → 인증키 발급
2. 내 PC에서 `pip install requests eccodes` 후 `python kma_probe.py 내인증키`
3. 생긴 `kma_probe_out/report.txt` 내용을 Claude에게 보내기 (인증키는 자동으로 가려집니다)
4. 저장소 **Settings → Secrets and variables → Actions → New repository secret**
   이름 `KMA_AUTH_KEY`, 값에 인증키 저장

## 파일 구성

| 파일 | 하는 일 |
|---|---|
| `fetch/fetch.py` | 예보 다운로드 → 영역 자르기 → PNG로 저장 + `meta.json` 작성 |
| `site/index.html`, `app.js`, `style.css` | 지도 화면 (Leaflet + 캔버스 입자 애니메이션) |
| `site/coast.json` | 해안선·국경선 (Natural Earth) |
| `fetch/risa.py` | 국립수산과학원 RISA 실시간 수온 → `risa.json` |
| `.github/workflows/update.yml` | 3시간마다 예보·수온 갱신 + GitHub Pages 배포 |
| `.github/workflows/risa.yml` | 30분마다 수온만 갱신 |
| `kma_probe.py` | 기상청 KIM 자료 형식 확인용 |

## 참고

- 데이터 출처: ECMWF Open Data (CC BY 4.0), NOAA/NCEP (GFS, GFS-Wave), DWD Open Data (ICON), HYCOM.org (해류·수온 모델), 국립수산과학원 RISA(수온 관측), RainViewer(레이더), NASA GIBS(히마와리 위성), OpenStreetMap Nominatim(검색). 배경지도 © Esri, OpenStreetMap.
- 강수는 직전 3시간 평균 강수강도(mm/h)입니다.
- 파향은 '파도가 오는 방향'입니다. 화면의 파도 입자는 파도가 진행하는 쪽으로 움직입니다.
- 공개 저장소는 60일 동안 아무 변경이 없으면 GitHub가 자동 실행을 멈추는데, 워크플로가 50일마다 빈 커밋을 남겨 이를 막습니다.
