import { getApp } from '@react-native-firebase/app';
import { getAI, getGenerativeModel, GoogleAIBackend, Schema } from '@react-native-firebase/ai';
import { initializeAppCheck, ReactNativeFirebaseAppCheckProvider } from '@react-native-firebase/app-check';
import { CATEGORIES, CUISINES } from '../shared/category';
import { PROMPT } from '../shared/prompt';

const MODEL = process.env.EXPO_PUBLIC_GEMINI_MODEL ?? 'gemini-3.5-flash-lite';

const text = Schema.string();
const seconds = Schema.integer();
const SCHEMA = Schema.object({
  properties: {
    isCooking: Schema.boolean(),
    durationSec: seconds,
    dishName: text,
    servings: text,
    category: Schema.enumString({ enum: [...CATEGORIES] }),
    cuisine: Schema.enumString({ enum: [...CUISINES] }),
    ingredients: Schema.array({
      items: Schema.object({ properties: { dish: text, name: text, amount: text }, optionalProperties: ['dish', 'amount'] }),
    }),
    steps: Schema.array({
      items: Schema.object({
        properties: {
          dish: text,
          text,
          details: Schema.array({ items: text }),
          ingredients: Schema.array({ items: text }),
          startSec: seconds,
          endSec: seconds,
          tip: text,
        },
        optionalProperties: ['dish', 'tip'],
      }),
    }),
  },
  optionalProperties: ['dishName', 'servings', 'category', 'cuisine'],
});

// 직접 설치한 APK 는 Play Integrity 를 통과하지 못해 콘솔에 등록한 디버그 토큰을 쓴다.
async function createModel() {
  const provider = new ReactNativeFirebaseAppCheckProvider();
  const debugToken = process.env.EXPO_PUBLIC_APPCHECK_DEBUG_TOKEN;
  provider.configure({
    android: { provider: debugToken ? 'debug' : 'playIntegrity', debugToken },
    apple: { provider: debugToken ? 'debug' : 'appAttestWithDeviceCheckFallback', debugToken },
  });
  const appCheck = await initializeAppCheck(getApp(), { provider, isTokenAutoRefreshEnabled: true });
  const ai = getAI(getApp(), { backend: new GoogleAIBackend(), appCheck });
  return getGenerativeModel(ai, {
    model: MODEL,
    generationConfig: { responseMimeType: 'application/json', responseSchema: SCHEMA },
  });
}

let model: ReturnType<typeof createModel> | undefined;

export async function generate(videoId: string): Promise<string> {
  model ??= createModel();
  const result = await (await model).generateContent([
    PROMPT,
    { type: 'fileData', fileData: { mimeType: 'video/mp4', fileUri: `https://www.youtube.com/watch?v=${videoId}` } },
  ]);
  return result.response.text();
}
