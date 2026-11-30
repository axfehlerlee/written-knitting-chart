# 서술형 뜨개 도식차트 생성기

한국어와 영어로 적힌 대바늘 도안을 겉면 기준의 도식차트로 확인할 수 있습니다. 원문을 보며 필요한 단만 그리거나, 직접 입력한 지시를 차트로 바꿀 수 있습니다.

[브라우저에서 차트 생성기 열기](https://axfehlerlee.github.io/written-knitting-chart/)

## 웹에서 그리기

1. **PDF 열기**로 도안을 열거나 글을 붙여넣습니다.
2. PDF 전체를 읽어 작업 구간을 찾습니다. 사이즈와 작업 구간을 고르고, 단 번호를 눌러 원문을 대조하세요. 원하는 단을 직접 그리려면 텍스트를 선택하고 **선택한 단 그리기**를 누릅니다.
3. 전체 안뜨기나 남기고 뜨는 코수를 계산할 때는 원문에 적힌 시작 코수를 입력합니다. 마커는 겉면에서 왼쪽부터 마커 앞까지의 코수를 입력합니다.
4. 차트의 단 번호를 누르면 원문 쪽으로 이동합니다. 경사뜨기의 경우 원문에 독일식이라고 적혀 있으면 되돌림 방식을 **독일식 더블 스티치**로 고릅니다.

이미지 PDF에 글이 추출되지 않으면 원문을 보면서 현재 쪽에 옮겨 적을 수 있습니다. 변환에 필요한 정보가 없거나 코수가 맞지 않으면 해당 단을 안내합니다. 해석을 비교할 수 있는 단에는 미리보기 버튼이 나타납니다. 선택한 단에서만 해석이 적용되고, 원문대로 다시 검사할 수 있습니다. 그려진 차트도 원문과 코수, 단의 방향, 무늬 위치를 대조해 주세요.

전체 보기에서는 시작 코수, 번호가 붙은 단, 범위와 횟수가 명확한 반복, 길이 반복, 코막음을 구간별로 보여 줍니다. 길이 반복은 예시를 먼저 보여 주고, 실제 뜬 단수를 입력하면 차트에 반영합니다. 원문 해석이 필요한 구간에는 확인할 쪽을 표시하고, 앞에서 검증된 단과 별도로 시작하는 다음 구간의 차트는 계속 볼 수 있습니다.

스캔 문서는 해당 쪽의 **영어 스캔 글자 읽기**로 검토용 글을 얻을 수 있습니다. 두 열을 나눌 수 있으면 왼쪽부터 순서대로 읽습니다. 단 번호, 코수, 약어를 보이는 원문과 대조한 뒤 **검토한 글을 원문 입력칸에 적용**을 누르세요. 스캔 인식은 앱에 포함된 영어 인식 파일을 사용하며, PDF와 읽은 글을 브라우저 안에서 처리합니다.

배색의 시작점이 실측으로 정해지면 원문의 위치를 편물에서 확인한 뒤 시작 단을 입력합니다. 연결된 앞뒤판, 몸통과 소매는 이 기준에 맞춰 차트를 갱신합니다.

PDF와 편집 중인 원문은 브라우저 메모리에서 처리됩니다. **다크 모드**는 시스템 설정을 따르다가 버튼으로 선택한 모드를 기억합니다. 원본 PDF는 원래 색으로 표시됩니다.

## 계정과 Google Drive

**로그인**에서 이메일 회원가입, 확인 메일, 로그인과 비밀번호 재설정을 할 수 있습니다. 가입과 재설정 링크는 요청한 브라우저에서 열어 주세요. 연결된 환경에서는 Google과 Apple 계정으로도 로그인할 수 있습니다. 계정 없이 PDF를 열고 차트를 그릴 수도 있습니다.

**Drive에서 PDF 열기**를 누르고 Google 계정과 PDF를 선택하세요. Drive 파일 선택 권한은 앱 로그인과 별개입니다. 선택한 PDF를 Drive에서 브라우저로 가져와 기기의 PDF와 같은 방식으로 처리합니다.

### 공개 사이트 연결 설정

[service-config.js](service-config.js)의 빈 값은 각 서비스에서 발급한 공개 식별자로 채웁니다.

- **이메일** · 전용 Supabase 프로젝트에서 이메일 로그인과 가입 확인을 켭니다. `auth.url`에는 프로젝트 URL을, `auth.publishableKey`에는 `sb_publishable_` 키를 넣습니다. Auth URL 설정에서 사이트 주소와 메일·로그인 복귀 주소로 `https://axfehlerlee.github.io/written-knitting-chart/`를 등록합니다. 로컬에서도 확인하려면 사용하는 정확한 로컬 주소를 추가합니다. 확인과 재설정 메일을 일반 사용자에게 보내려면 프로젝트의 SMTP 설정을 완료한 뒤 `emailDeliveryEnabled`를 켭니다. [이메일 로그인 설정](https://supabase.com/docs/guides/auth/passwords) · [복귀 주소 설정](https://supabase.com/docs/guides/auth/redirect-urls)
- **Google·Apple 로그인** · Supabase Auth 연결 화면에서 사용할 제공자를 각각 설정하고, 해당 제공자 콘솔에 Supabase가 표시하는 HTTPS 콜백을 등록합니다. 해당 설정을 마친 뒤 `googleEnabled`와 `appleEnabled`를 각각 켭니다. Apple 웹 로그인에는 Apple Developer의 Services ID와 연결된 기본 App ID가 필요합니다. 공개 설정 파일에는 OAuth 클라이언트 비밀값이나 Apple 개인 키를 넣지 않습니다. [Google 로그인 설정](https://supabase.com/docs/guides/auth/social-sign-in/auth-google) · [Apple 로그인 설정](https://supabase.com/docs/guides/auth/social-sign-in/auth-apple)
- **Google Drive** · 같은 Google Cloud 프로젝트에서 Google Picker API와 Drive API를 사용 설정합니다. `drive.clientId`에 웹 OAuth 클라이언트 ID, `drive.developerKey`에 브라우저 키를 넣고 리퍼러를 `https://axfehlerlee.github.io/*`와 `https://docs.google.com/*`로, API를 Google Picker API와 Drive API로 제한합니다. `drive.appId`에 숫자로 된 프로젝트 번호를 넣습니다. 클라이언트의 JavaScript 원본으로 `https://axfehlerlee.github.io`를 등록합니다. 파일 선택기는 Google의 `drive.file` 권한을 요청합니다. [Drive 파일 선택기 설정](https://developers.google.com/workspace/drive/picker/guides/web-picker)

브라우저용 Supabase SDK 2.119.2는 `vendor/supabase/`에서 앱과 함께 제공합니다.

## 로컬 기본 기호

로컬 작업본의 `private-symbols/`에 기호 모음 295개가 있으면, 뜻이 맞는 기호를 자동 차트와 HTML 출력에서 SVG로 표시합니다. **기본 기호 모음**에서는 대바늘과 코바늘 전체를 찾아 직접 배치할 수 있습니다. 직접 배치한 기호 차트는 1단부터 왼쪽에서 오른쪽으로 놓고 윗단을 추가하는 방식입니다.

개인용 SVG와 목록은 Git에서 제외합니다. 앱의 표기는 © axfehlerlee이고 기호의 출처는 기호 모음 안에 있습니다.

## 모델 연결

**API로 모델 연결**에서 연결 방식, API 주소, API 키 및 모델 ID를 입력합니다. 모델 목록을 불러오거나 ID를 직접 입력하고 **연결 테스트**로 응답을 확인할 수 있습니다.

- OpenAI 호환 Chat Completions 또는 Responses 형식과 Anthropic·Gemini API 형식을 지원합니다. 다른 서비스는 호환 형식과 웹페이지에서 직접 접근할 수 있는 API 주소가 필요합니다.
- 키는 탭에만 유지됩니다. **단별 지시 정리 요청**을 누르면 별도 입력칸에 넣은 글이 선택한 서비스로 전달됩니다. 답변을 고친 뒤 **차트 미리보기**로 열 수 있고, **원래 차트로 돌아가기**로 PDF와 원래 차트를 다시 볼 수 있습니다.

## 텍스트 입력과 실행

UTF-8로 한 줄에 한 단씩 적습니다. `Sizes: S (L)`와 `Row 1 (RS): K2 (4), P2`는 S에서 겉2·안2, L에서 겉4·안2를 뜻합니다. 한국어로는 `1단 (겉면): 겉4, 안2`처럼 적고 원형은 `Rnd 1: K4, P4`처럼 적습니다.

- 평면의 겉면 단과 원형은 오른쪽에서 왼쪽으로, 평면의 안면 단은 왼쪽에서 오른쪽으로 읽습니다.
- 지원하는 표기는 겉·안뜨기, 늘림·줄임, 코수나 반복 횟수가 명확한 반복, 일부 꽈배기·배색·경사뜨기·원형 브리오슈입니다. 중첩 반복이나 문맥을 더 확인해야 할 지시는 필요한 구간을 좁히거나 원문을 바탕으로 풀어 적습니다.
- 예제는 동작을 확인하기 위해 만든 4단 스와치입니다.

Node.js 20 이상에서 별도 패키지 설치 없이 텍스트를 HTML로 변환할 수 있습니다.

```sh
node generate.cjs examples/swatch.txt L swatch-L.html
node --test
```

같은 이름의 파일이 있으면 새 출력 이름을 선택하세요.
