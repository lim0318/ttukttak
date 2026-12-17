const PATTERN =
  /(?:^|[^\w.-])(?:https?:\/\/)?(?:(?:www\.|m\.)?youtube\.com\/(?:watch\?(?:[^\s#]*&)?v=|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})(?![A-Za-z0-9_-])/;

export function parseVideoId(text: string): string | null {
  return PATTERN.exec(text)?.[1] ?? null;
}

export const youtubeSearchUrl = (dish: string) =>
  `https://www.youtube.com/results?search_query=${encodeURIComponent(`${dish.trim()} 레시피`)}`;
