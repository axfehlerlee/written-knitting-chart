# 서술형 뜨개 도식차트 생성기

한국어와 영어 대바늘 지시를 겉면 기준 차트로 그립니다. PDF를 열어 원문 쪽과 읽힌 구간을 대조하거나, 대바늘·코바늘 기호를 골라 직접 배치할 수 있습니다.

[생성기 열기](https://axfehlerlee.github.io/written-knitting-chart/) · [웹에서 사용법 펼치기](https://axfehlerlee.github.io/written-knitting-chart/#usage-guide) · [연습용 PDF 받기](https://axfehlerlee.github.io/written-knitting-chart/examples/guide-swatch.pdf)

## 1. 글을 붙여넣어 첫 차트 그리기

1. **예제 불러오기**를 누르면 아래와 같은 4단 연습 도안이 열립니다. 작업 중이라면 원문을 예제로 바꿀지 확인합니다. 직접 그릴 때는 **도안 원문**에 글을 붙여넣습니다.
2. 한 줄에 한 단씩 적고 단 번호와 겉면·안면을 표시합니다. 여러 사이즈가 있으면 **사이즈**에서 골라 차트를 비교합니다.
3. 맨 아래부터 올라가며 읽습니다. 겉면과 원형은 오른쪽에서 왼쪽으로, 평면 안면은 왼쪽에서 오른쪽으로 읽습니다.

붙여넣은 글에서도 필요한 줄을 드래그해 **선택한 단 그리기**를 할 수 있습니다.

```text
Sizes: S (L)
Back
Row 1 (RS): K2 (4), P2
Row 2 (WS): K2, P2 (4)
Row 3 (RS): K1, M1L, K1 (3), P2
Row 4 (WS): K2, P3 (5)
```

첫 단은 S에서 겉 2코와 안 2코, L에서 겉 4코와 안 2코입니다. 한국어 표기는 `1단 (겉면): 겉2, 안2`, 원형 표기는 `Rnd 1: K2, P2`처럼 입력합니다.

[![L 사이즈로 그린 4단 예제 차트](docs/images/text-chart.webp)](docs/images/text-chart.webp)

## 2. PDF 전체와 선택한 단 대조하기

1. **PDF 열기**에서 파일을 고릅니다. [두 쪽짜리 연습용 PDF](https://axfehlerlee.github.io/written-knitting-chart/examples/guide-swatch.pdf)로 따라 해 볼 수 있습니다.
2. **사이즈**와 **작업 구간**이 표시되면 고릅니다. 차트의 단 번호를 눌러 해당 PDF 쪽으로 이동합니다.
3. 일부만 보려면 현재 쪽의 추출 텍스트에서 줄을 골라 **선택한 단 그리기**를 누릅니다. 코수, 마커 또는 되돌림 정보가 필요한 단은 선택 화면에서 입력합니다.
4. **전체 도안 보기**로 돌아갑니다. **원문 확인**으로 남은 구간은 코수와 이전 단부터 다시 대조합니다.

연습용 PDF에서는 **L → 2. Front**를 골라 2쪽으로 이동한 다음 `Row 2 (WS): P4 (6)`만 선택해 보세요. 선택한 2단에는 6코가 표시됩니다. 안면의 안뜨기를 겉면에서 본 차트라서 겉뜨기 기호가 나타납니다.

[![PDF 원문과 작업 구간별 차트를 나란히 본 화면](docs/images/pdf-chart.webp)](docs/images/pdf-chart.webp)

[![일부 단을 선택해 차트와 시작 코수, 마커, 되돌림 옵션을 확인한 화면](docs/images/pdf-selected-rows.webp)](docs/images/pdf-selected-rows.webp)

- **영어 스캔 PDF**는 해당 쪽에서 **영어 스캔 글자 읽기**를 누릅니다. 단 번호·코수·약어를 이미지와 대조하고 **검토한 글을 원문 입력칸에 적용**을 누릅니다.
- 반복 횟수나 앞 단의 코수를 확인할 수 없는 곳은 원문 확인으로 남을 수 있습니다. 길이에 맞춰 뜨는 반복은 실제로 뜬 단수를 입력해 차트에 반영합니다.
- 상단의 **다크 모드** 버튼으로 앱의 화면 색을 바꿀 수 있습니다. PDF 원문은 파일의 색이 유지됩니다.
- 새로 고른 PDF를 읽지 못했을 때는 이전 원문과 차트를 계속 볼 수 있습니다.
- 기기의 PDF와 글은 앱 계정 없이 사용할 수 있습니다. 앱에서 연 PDF 파일과 읽은 글은 브라우저 안에서 처리합니다.

## 3. 대바늘·코바늘 기호 직접 배치하기

1. **기본 기호 모음**에서 종류를 고릅니다. 찾는 기호에 따라 `겉뜨기`나 `사슬뜨기`처럼 이름을 적습니다.
2. 기호를 누르고 **배치한 차트 보기**를 엽니다. 선택한 기호가 1단의 왼쪽부터 놓입니다.
3. **윗단 추가**로 다음 단을 만들고 **되돌리기**로 마지막 작업을 취소합니다.

[![기호 종류와 이름을 골라 검색하는 기본 기호 모음](docs/images/stitch-library.webp)](docs/images/stitch-library.webp)

## 4. API 키로 외부 모델 연결하기

1. **모델 연결**에서 제공자를 고릅니다. 키가 필요하면 발급 페이지를 엽니다. [OpenAI](https://platform.openai.com/api-keys) · [Anthropic (Claude)](https://platform.claude.com/settings/keys) · [Google Gemini](https://aistudio.google.com/apikey)
2. 키를 붙여넣고 **모델 목록 불러오기**에서 텍스트 생성 모델을 고릅니다. 목록을 지원하지 않는 서비스는 **모델 ID 직접 입력**을 사용합니다.
3. **모델에 보낼 텍스트**에 정리할 부분을 넣고 **단별 지시 정리 요청**을 누릅니다. 답변을 원문과 비교해 고친 뒤 **차트 미리보기**를 엽니다.
4. **원래 차트로 돌아가기**를 누르면 기존 차트가 다시 보입니다. 키는 현재 탭에서만 사용하고, 모델에 보낼 내용은 별도 입력칸에서 직접 지정합니다.

[직접 연결 주소와 답변이 끊겼을 때의 확인 방법](docs/usage.md#외부-모델로-단별-지시-정리하기)

[![세 제공자의 키 발급 링크와 빈 API 키 필드가 보이는 모델 연결 화면](docs/images/model-connection.webp)](docs/images/model-connection.webp)

## 5. 이메일·Google 로그인과 Drive PDF 열기

- **로그인**에서는 기존 이메일 또는 Google 계정을 사용합니다. Google 로그인은 도안을 열기 전에 진행하고, 이미 입력한 원문이 있다면 이동 전에 복사해 두세요. 현재 공개 사이트에서 이메일 가입과 비밀번호 재설정은 꺼져 있습니다.
- **Drive에서 PDF 열기**를 누르고 Google 계정에서 파일 선택 권한을 허용한 뒤 PDF를 고릅니다. 첫 연결에서 버튼을 다시 누르라는 안내가 나올 수 있습니다. Drive 권한은 앱 로그인과 별개입니다. 선택 창이 열리지 않으면 PDF를 기기에 내려받고 **PDF 열기**로 이어갈 수 있습니다.

## 더 보기

- [상세 사용 안내](docs/usage.md) · PDF 보완, 코수 입력, 연결 상태와 문제 해결
- [개발과 배포](docs/development.md) · 로컬 실행과 검증, 로그인과 Drive 설정, SVG 파일
- [개인정보 처리 안내](https://axfehlerlee.github.io/written-knitting-chart/privacy.html)

© axfehlerlee
