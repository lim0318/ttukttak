import fs from 'fs';
import path from 'path';

// 눌리는 것은 모두 Press(살짝 줄고 흐려짐)를 쓴다. 바깥 어두운 곳을 눌러 닫는 막만 반응이 없다.
const files = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? files(path.join(dir, e.name)) : e.name.endsWith('.tsx') ? [path.join(dir, e.name)] : []));

test('반응 없는 Pressable 은 닫기 막 두 곳뿐이다', () => {
  const raw = files(path.join(__dirname, '../src'))
    .filter(f => !f.endsWith('motion.tsx'))
    .flatMap(f => (fs.readFileSync(f, 'utf8').match(/<Pressable\b[^\n]*/g) ?? []).map(line => `${path.basename(f)}: ${line.includes('style={') && /backdrop|absoluteFill/.test(line) ? '막' : line}`));
  expect(raw.sort()).toEqual(['Sheet.tsx: 막', 'dialogs.tsx: 막']);
});
