import { routeForShare } from '../src/flow/share';

test('youtube text goes to analysis', () =>
  expect(routeForShare('맛있다 https://youtu.be/dQw4w9WgXcQ?si=1')).toBe('/analyze/dQw4w9WgXcQ'));
test('anything else goes home with an error', () =>
  expect(routeForShare('https://vimeo.com/1')).toBe('/?error=not_youtube'));
