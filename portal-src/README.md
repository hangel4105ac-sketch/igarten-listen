# 학부모 포털 원본 (portal-src)

`portal.html`, `portal-demo.html` 을 만드는 원본입니다. 이 폴더는 Cloudflare에 올라가지 않습니다(`.assetsignore`).

- `template.html` : 포털 화면 원본. 고칠 때는 이 파일을 고칩니다.
- `build.py` : `python3 build.py` → `site/index.html`(실제 포털), `site/portal-demo.html`(시연용). 만든 뒤 저장소 맨 위의 `portal.html`, `portal-demo.html` 로 복사합니다.
- `berkeley.json`, `meal.json` : 시험판 데이터(12월 레슨플랜, 12월 식단).
- `links.json` : 반 앨범·자료 폴더 주소. **공개 저장소에 올리지 않습니다.** 없으면 빈 `{}` 파일을 만들어 빌드합니다.
- 같이 쓰는 학생 화면 파일(`/player`, `/docs/CONTENT_FORMAT.md`)은 atelier 저장소가 원본입니다. 여기서 고치지 않습니다.
