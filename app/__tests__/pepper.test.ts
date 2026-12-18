import { has } from '../src/shared/pantry';

test('후추와 후춧가루는 같고 통후추는 다르다', () => {
  expect(has(['후추'], '후춧가루')).toBe(true);
  expect(has(['후춧가루'], '후추')).toBe(true);
  expect(has(['후추'], '통후추')).toBe(false);
  expect(has(['통후추'], '후추')).toBe(false);
});
