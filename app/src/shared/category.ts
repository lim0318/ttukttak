export const CATEGORIES = ['밥', '면', '국·찌개', '반찬', '구이·볶음', '샐러드', '빵·브런치', '안주', '간식·디저트', '음료', '기타'] as const;
export type Category = (typeof CATEGORIES)[number];

// 예전에 쓰던 '고기·해산물'은 구이·볶음으로 읽는다.
// 종류를 받기 전에 저장한 레시피는 이름으로 정한다.
const guess = (name: string): Category => (/(덮밥|볶음밥|비빔밥)/.test(name.replace(/\s/g, '')) ? '밥' : '기타');

export const categoryOf = (recipe: { category?: string; dishName?: string; title?: string }): Category =>
  recipe.category === undefined
    ? guess(recipe.dishName || recipe.title || '')
    : (CATEGORIES.find(c => c === (recipe.category === '고기·해산물' ? '구이·볶음' : recipe.category)) ?? '기타');

export const CUISINES = ['한식', '중식', '일식', '양식', '베트남', '태국', '인도', '멕시코', '기타'] as const;
export type Cuisine = (typeof CUISINES)[number];

export const cuisineOf = (recipe: { cuisine?: string }): Cuisine => CUISINES.find(c => c === recipe.cuisine) ?? '기타';
