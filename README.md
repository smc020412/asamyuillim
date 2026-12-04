아산율림 정적사이트


커스텀 도메인 적용함 


밑의 링크임.


 https://asanyullim.co.kr/

## 제품 리플렛

`leaflet/index.html`에서 네 언어 버튼과 각 PDF 원본 경로를 관리합니다. 원본 PDF의 벡터 요소와 내장 이미지를 담은 책자용 SVG는 `media/leaflets/book/{언어코드}/sheet-1.svg`부터 PDF 순서대로 저장합니다. 현재 네 판본은 모두 표지 한 면, 내지 일곱 펼침면, 뒤표지 한 면으로 구성됩니다. `js/leaflet.js`가 읽는 쪽과 언어를 관리하고, 모바일에서는 펼침면의 왼쪽과 오른쪽을 한 면씩 표시합니다.

GitHub 저장소의 **Settings → Pages → Build and deployment → Source**를 **GitHub Actions**로 설정하면 `main`에 푸시할 때마다 사이트를 빌드합니다. 이후 `media/leaflets/`의 PDF를 같은 파일명으로 교체하면 배포용 SVG가 자동으로 갱신됩니다. 변환 결과는 Pages 배포에 포함됩니다.

각 PDF는 세로 앞표지, 가로 내지 7장, 세로 뒤표지 순으로 총 9장이어야 합니다. 파일이 없거나 페이지 구성 또는 변환에 오류가 있으면 새 배포가 중단됩니다. 배포 결과는 GitHub의 **Actions**에서 확인할 수 있습니다.
