# 학습 자료 content 모양 (v1)

아뜰리에가 저장하고(`atelier_save`의 `p.content`) 러닝포털이 받아서(`portal_get_unit`의 `content`) 그리는 JSON 모양입니다.
**이 파일은 atelier 저장소와 igarten-listen 저장소에 똑같이 둡니다.** 그리는 코드는 `public/player/player.js` 하나를 같이 씁니다.

서버는 content를 그대로 저장하고 돌려줍니다. 자료의 이름·종류·레벨·브랜드·상태는 content 밖(자료 칸)에 있습니다.

## 전체

```json
{
  "v": 1,
  "subtitle": "B1 · Lesson 3",
  "note": "12월 7일 (월) 수업 · 숙제 마감 수요일 수업 전",
  "steps": [ 단계, 단계, ... ]
}
```

| 칸 | 뜻 |
|---|---|
| `v` | 모양 버전. 지금은 1 |
| `subtitle` | 학생 첫 화면 카드의 노란 꼬리표 (없어도 됨) |
| `note` | 학생 첫 화면 카드 위 안내 글 (없어도 됨) |
| `steps` | 단계 목록. 순서대로 보여 줌 |

## 단계 (step)

```json
{
  "item": "step1",
  "kind": "숙제",
  "title": "단어 카드",
  "guide": "12개 단어 듣고 뜻 맞혀 보기",
  "time_limit_min": 10,
  "lock": "after_homework",
  "questions": [ 문제, 문제, ... ]
}
```

| 칸 | 뜻 |
|---|---|
| `item` | 단계 코드. 소문자·숫자·`-`·`_`. 제출할 때 `portal_submit`의 `item`으로 그대로 감. 한 자료 안에서 겹치지 않게 |
| `kind` | `숙제` · `라이팅` · `테스트` 중 하나. 제출할 때 `kind`로 그대로 감 |
| `title` | 학생에게 보이는 단계 이름 |
| `guide` | 목록에 보이는 한 줄 안내 |
| `time_limit_min` | 테스트만. 분. 0이나 없으면 시간 제한 없음 |
| `lock` | 테스트만. `after_homework`면 테스트가 아닌 단계를 다 해야 열림. `none`이나 없으면 바로 열림 |
| `questions` | 문제 목록 |

**숙제·라이팅 단계**: 한 문제씩 풀고, 바로 맞음/틀림을 알려 줌. 틀리면 다시 고를 수 있고, 3번 틀리면 정답과 설명을 보여 주고 넘어갈 수 있음. 점수는 **한 번에 맞힌 문제**의 배점 합.
**테스트 단계**: 시작하기를 누르면 시간이 흐름. 답을 고르기만 하고, 마지막에 제출하면 점수와 틀린 문제(정답·설명)를 보여 줌.

단계를 마치면 `portal_submit`으로 한 번 보냄:

```json
{ "unit_code": "seed1-b1-l3", "item": "step2", "kind": "숙제",
  "answers": { "q1": 0, "q2": ["I get up.", "..."] },
  "score": 3, "max_score": 4, "writing": "...", "duration_sec": 420, "device": "phone" }
```

- `answers`의 열쇠는 문제의 `id`, 없으면 `q1`, `q2`… (단계 안 순서). 읽기 글·단어 카드는 빠짐.
- `score`·`max_score`는 배점 있는 문제가 있을 때만.
- `writing`은 라이팅 문제가 있을 때만(여럿이면 빈 줄로 이어 붙임, 5,000자까지).

## 문제 (question) — 모든 종류에 공통

| 칸 | 뜻 |
|---|---|
| `type` | 문제 종류 (아래 7가지) |
| `id` | (없어도 됨) 답 열쇠로 쓸 이름 |
| `prompt` | 문제 글 (영어) |
| `guide` | 학생 안내 (한국어) |
| `image` | 그림 주소 (`https://…`, 파일 저장소 `atelier`의 공개 주소) |
| `audio` | 소리 주소. 없으면 기계 목소리(영어)로 읽어 줌 |
| `points` | 배점. 채점하는 종류에서 없으면 1 |
| `explain` | 틀렸을 때 보여 줄 설명 |

## 문제 종류 7가지

### 1. `wordcards` 단어 카드
```json
{ "type": "wordcards", "prompt": "Words", "guide": "듣고 카드를 눌러 뜻을 확인해요.",
  "cards": [ { "word": "whistle", "meaning": "호루라기", "example": "He blows his whistle.", "image": "", "audio": "" } ] }
```
카드를 모두 눌러 뜻을 보면 다음으로 넘어갈 수 있음. 채점 안 함.

### 2. `passage` 읽기 글
```json
{ "type": "passage", "title": "Saturday at the Park", "text": "여러 줄 글..." }
```
글만 보여 줌. 🔊 읽어 주기. 채점 안 함.

### 3. `choice` 고르기 (그림을 넣으면 그림 보고 고르기)
```json
{ "type": "choice", "prompt": "Look and choose.", "guide": "그림을 보고 알맞은 단어를 고르세요.",
  "image": "https://...", "options": ["swim", "run", "jump", "throw"], "answer": 1,
  "passage": "(테스트 읽기 문제일 때 위에 보여 줄 글, 없어도 됨)", "points": 1, "explain": "run = 달리다" }
```
`answer`는 0부터 세는 번호 (0 = A). 학생 답은 고른 번호.

### 4. `blank` 빈칸 채우기 / 대화 완성
```json
{ "type": "blank", "prompt": "Complete the dialogue.",
  "text": "A: Let's work together.\nB: [Pass] the ball over here!\nA: Shoot [a basket]!\nB: [It went in|It's in]!",
  "bank": true, "extra": ["Catch", "It went out"], "points": 1 }
```
- `[정답]`이 빈칸. `|`로 여러 답을 맞게 할 수 있음(첫 번째가 대표 답).
- `bank: true`(기본) = 낱말을 골라 넣기(정답 + `extra`를 섞어 보여 줌). `false` = 직접 쓰기.
- 맞는지 볼 때 대소문자, 앞뒤 빈칸, 끝의 `.!?`는 따지지 않음.
- 학생 답은 빈칸 순서대로 낸 말의 배열.

### 5. `order` 순서 맞추기
```json
{ "type": "order", "prompt": "Put the story in order.", "items": ["첫째 문장", "둘째 문장", "셋째 문장"], "points": 1 }
```
`items`는 **맞는 순서**로 적음. 학생 화면에서는 섞여서 나옴. 학생 답은 누른 순서대로의 문장 배열.

### 6. `build` 문장 만들기
```json
{ "type": "build", "prompt": "Make a sentence.", "guide": "누가 → 한다 → 무엇을",
  "blocks": ["Mr. Lee", "blows", "his whistle."], "extra": [], "points": 1 }
```
`blocks`는 **맞는 순서**. `extra`는 헷갈리게 할 블록. 학생 답은 누른 블록 배열.

### 7. `writing` 라이팅
```json
{ "type": "writing", "prompt": "Which is more useful: a star player or good teamwork? Why?",
  "guide": "이유와 함께 3문장 넘게 써요.", "min_words": 20, "words_hint": "pass · team · score",
  "checklist": ["대문자로 시작하고 마침표를 찍었어요", "이유(because)를 썼어요"], "placeholder": "I think ..." }
```
`min_words` 단어를 넘게 쓰면 제출 단추가 켜짐. 숙제·라이팅 단계에서는 제출하면 그 단계가 끝남. 선생님 피드백(`portal_my_submissions`의 `feedback`)이 있으면 아래에 보여 줌.

## 자료 종류별 쓰는 법

| 종류 (category) | 보통의 모양 |
|---|---|
| 온라인 숙제 | 숙제 단계 여러 개 + 마지막 라이팅 단계 (`kind: 라이팅`) |
| 단원 테스트 | 테스트 단계 1개 (`lock: after_homework`는 같은 자료 안에 숙제가 있을 때만 뜻이 있음) |
| 레벨테스트 | 테스트 단계 1개 이상 |
| 보조 교재 | 읽기 글·단어·연습 문제 단계. 아뜰리에의 **PDF로 받기**로 인쇄용 지면을 만듦 (본 교재 지문 그대로 쓰지 않음) |
| 단어장 | 단어 카드 단계 |

## 바꿀 때

모양을 바꾸면 `v`를 올리고, 이 파일과 `public/player/player.js`를 두 저장소에 같이 고칩니다.
