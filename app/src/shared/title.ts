export const displayName = (r: { dishName?: string; title: string }): string => r.dishName?.trim() || r.title;
