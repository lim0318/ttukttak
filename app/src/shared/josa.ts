const hasFinal = (word: string): boolean => {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  return code >= 0 && code <= 11171 && code % 28 !== 0;
};

/** 받침이 있으면 "을", 없으면 "를". 한글이 아닌 끝 글자에는 "를"이다. */
export const eulOf = (word: string): string => (hasFinal(word) ? '을' : '를');
/** 받침이 있으면 "이", 없으면 "가". */
export const igaOf = (word: string): string => (hasFinal(word) ? '이' : '가');

export const eul = (word: string): string => word + eulOf(word);
export const iga = (word: string): string => word + igaOf(word);
