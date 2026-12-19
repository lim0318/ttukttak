// app/src/shared 의 일부를 functions/src/shared 로 복사한다. 복사본은 직접 고치지 않는다.
import { cpSync, mkdirSync } from 'node:fs';
const FILES = ['prompt.ts', 'recipe.ts', 'ingredientDict.ts', 'category.ts', 'youtube.ts'];
mkdirSync(new URL('../src/shared/', import.meta.url), { recursive: true });
for (const f of FILES)
  cpSync(new URL(`../../app/src/shared/${f}`, import.meta.url), new URL(`../src/shared/${f}`, import.meta.url));
console.log('synced', FILES.join(', '));
