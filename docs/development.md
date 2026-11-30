# 개발과 배포

[저장소 홈](../README.md) · [사용 안내](usage.md)

## 로컬에서 앱 열기

저장소 루트에서 정적 파일 서버를 시작합니다. Python 3을 사용한다면 아래 명령으로 실행할 수 있습니다.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

[http://127.0.0.1:8000/](http://127.0.0.1:8000/)에서 앱을 엽니다. HTML과 스크립트를 그대로 제공하므로 별도 빌드가 필요 없습니다. PDF 읽기, 영어 스캔 인식, 계정 기능의 라이브러리는 [vendor/](../vendor/)에 있습니다.

## 명령줄 변환과 테스트

Node.js 20 이상에서 아래 명령을 실행합니다. [예제 스와치](../examples/swatch.txt)는 프로젝트에서 동작 확인용으로 만든 4단 지시입니다.

```sh
node generate.cjs examples/swatch.txt L swatch-L.html
node --test
```

생성한 HTML은 브라우저에서 열 수 있습니다. 출력 파일이 이미 있다면 새 이름을 지정합니다.

## 공개 사이트의 로그인과 Drive 연결

[service-config.js](../service-config.js)에는 브라우저용 공개 식별자만 둡니다. Google OAuth 클라이언트 비밀값은 Supabase Auth에서 관리하고, 모델 API 키는 앱의 **모델 연결** 화면에서 입력합니다.

### 이메일과 Google 로그인

1. Supabase Auth에서 이메일 로그인을 켭니다. `auth.url`에는 프로젝트 URL을, `auth.publishableKey`에는 `sb_publishable_` 키를 지정합니다. 사이트 URL과 허용된 복귀 URL에 `https://axfehlerlee.github.io/written-knitting-chart/`를 등록합니다. 로컬에서 로그인도 확인하려면 사용하는 로컬 URL을 추가합니다. [이메일 로그인](https://supabase.com/docs/guides/auth/passwords) · [복귀 URL](https://supabase.com/docs/guides/auth/redirect-urls)
2. 회원가입과 비밀번호 재설정을 제공하려면 가입 확인 및 메일 발송용 SMTP를 설정하고 발송을 확인한 뒤 `auth.emailDeliveryEnabled`를 켭니다. 현재 공개 사이트에서는 이메일 기능 중 기존 계정 로그인만 제공됩니다. [SMTP 설정](https://supabase.com/docs/guides/auth/auth-smtp)
3. Google Cloud의 웹 OAuth 클라이언트에 `https://axfehlerlee.github.io`를 승인된 JavaScript 원본으로, Supabase가 표시하는 HTTPS 콜백을 승인된 리디렉션 URI로 등록합니다. 클라이언트 ID와 비밀값은 Supabase Auth의 Google 제공자 설정에 입력합니다. 연결을 확인한 뒤 `auth.googleEnabled`를 켭니다. [Google 로그인 설정](https://supabase.com/docs/guides/auth/social-sign-in/auth-google)

### Google Drive 파일 선택기

1. Google OAuth 웹 클라이언트와 같은 Cloud 프로젝트에서 Google Picker API와 Drive API를 켭니다. 승인된 JavaScript 원본으로 `https://axfehlerlee.github.io`를 등록합니다.
2. `drive.clientId`에 웹 OAuth 클라이언트 ID, `drive.developerKey`에 브라우저 키, `drive.appId`에 숫자로 된 프로젝트 번호를 지정합니다.
3. 브라우저 키의 리퍼러를 `https://axfehlerlee.github.io/*`와 `https://docs.google.com/*`로, API를 Google Picker API와 Drive API로 제한합니다. 파일 선택기는 Google의 `drive.file` 권한을 요청합니다. [Google Picker 설정](https://developers.google.com/workspace/drive/picker/guides/web-picker)

## 기본 기호 모음

axfehlerlee knit의 대바늘·코바늘 SVG는 [symbol-assets/](../symbol-assets/)에 있습니다. 각 SVG에 제작자 `axfehlerlee`와 모음 이름 `axfehlerlee knit`을 기록했습니다. 앱과 명령줄 변환은 같은 [기호 목록](../symbol-assets/catalog.js)을 사용합니다. 목록에서 대응하는 SVG를 찾은 대바늘 기호는 자동 차트와 HTML 출력에도 표시합니다.

참고 자료는 앱의 **기호 제작과 참고 자료**에서 확인할 수 있습니다.
