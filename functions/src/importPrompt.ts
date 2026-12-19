import { CATEGORIES, CUISINES } from './shared/category';
import { PROMPT } from './shared/prompt';

/** 운영자가 Gemini 웹에 붙여 넣는 글. 서버가 API 로 쓰는 규칙과 같고, 출력 모양만 글로 설명한다. */
export const IMPORT_PROMPT = `${PROMPT}

출력 형식: 설명 글 없이 아래 모양의 JSON 하나만, 코드 블록 하나로 낸다.
{
  "isCooking": true,
  "duration": "영상 전체 길이를 분:초로(예: 5:43)",
  "dishName": "요리 이름",
  "servings": "2인분",
  "category": "${CATEGORIES.join(' | ')} 중 하나",
  "cuisine": "${CUISINES.join(' | ')} 중 하나",
  "ingredients": [{ "name": "재료", "amount": "분량(없으면 생략)", "dish": "여러 요리일 때만" }],
  "steps": [
    { "text": "지금 할 일 한 문장", "details": ["요리 정보 항목"], "ingredients": ["이 단계에 쓰는 재료 이름"], "start": "1:12", "end": "1:35", "tip": "있을 때만", "dish": "여러 요리일 때만" }
  ]
}`;
