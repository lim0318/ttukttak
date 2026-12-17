import { parseVideoId } from '../shared/youtube';

export function routeForShare(text: string): `/analyze/${string}` | '/?error=not_youtube' {
  const id = parseVideoId(text);
  return id ? `/analyze/${id}` : '/?error=not_youtube';
}
