/** 분량이 안 나온 재료가 80%를 넘으면(재료가 하나도 없어도) 운영자가 넣는 길에서는 받지 않는다. 사용자가 직접 가져오는 것은 그대로 받는다. */
export const mostlyNoAmount = (ingredients: { amount?: string }[]) =>
  ingredients.length === 0 || ingredients.filter(i => !i.amount?.trim()).length / ingredients.length > 0.8;
