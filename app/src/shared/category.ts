export const CATEGORIES = ['밥', '면', '국·찌개', '반찬', '고기·해산물', '샐러드', '간식·디저트', '음료', '기타'] as const;
export type Category = (typeof CATEGORIES)[number];

export const categoryOf = (recipe: { category?: string }): Category =>
  CATEGORIES.find(c => c === recipe.category) ?? '기타';

export const CUISINES = ['한식', '중식', '일식', '양식', '베트남', '태국', '인도', '멕시코', '기타'] as const;
export type Cuisine = (typeof CUISINES)[number];

export const cuisineOf = (recipe: { cuisine?: string }): Cuisine => CUISINES.find(c => c === recipe.cuisine) ?? '기타';
