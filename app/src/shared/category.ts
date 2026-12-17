export const CATEGORIES = ['밥', '면', '국·찌개', '반찬', '고기·해산물', '간식·디저트', '기타'] as const;
export type Category = (typeof CATEGORIES)[number];

export const categoryOf = (recipe: { category?: string }): Category =>
  CATEGORIES.find(c => c === recipe.category) ?? '기타';
