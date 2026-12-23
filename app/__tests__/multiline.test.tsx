import { render, screen } from '@testing-library/react-native';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { StyleSheet } from 'react-native';
import MultilineInput from '../src/components/MultilineInput';
import { C } from '../src/theme';

// 줄 높이가 없으면 안드로이드에서 글이 칸보다 몇 픽셀 커져서, 입력칸 위를 밀 때 화면이 스크롤되지 않는다.
test('여러 줄 입력칸에는 줄 높이가 있다', async () => {
  await render(<MultilineInput testID="m" style={{ fontSize: 16 }} />);
  const input = screen.getByTestId('m');
  expect(input.props.multiline).toBe(true);
  expect(StyleSheet.flatten(input.props.style).lineHeight).toBe(22);
});

// 줄 높이와 테두리가 있는데 배경색이 없으면 안드로이드가 칸 아래에 검은 선을 긋는다.
test('여러 줄 입력칸에는 배경색이 있고, 화면이 바꿀 수 있다', async () => {
  const view = await render(<MultilineInput testID="m" style={{ borderWidth: 1 }} />);
  expect(StyleSheet.flatten(screen.getByTestId('m').props.style).backgroundColor).toBe(C.bg);
  await view.rerender(<MultilineInput testID="m" style={{ backgroundColor: C.soft }} />);
  expect(StyleSheet.flatten(screen.getByTestId('m').props.style).backgroundColor).toBe(C.soft);
});

test('화면 코드는 여러 줄 입력칸을 MultilineInput 으로만 만든다', () => {
  const found: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (/\.tsx$/.test(name) && name !== 'MultilineInput.tsx') {
        const inputs = readFileSync(path, 'utf8').match(/<TextInput\b[\s\S]*?\/>/g) ?? [];
        if (inputs.some(tag => /\bmultiline\b/.test(tag))) found.push(path);
      }
    }
  };
  walk(join(__dirname, '..', 'src'));
  expect(found).toEqual([]);
});

// 테두리를 그린 입력칸에 배경색이 없으면 안드로이드의 기본 밑줄(검은 선)이 테두리 안에 남는다.
test('테두리 있는 입력칸 모양에는 배경색도 있다', () => {
  const bad: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (/\.tsx$/.test(name)) {
        const code = readFileSync(path, 'utf8');
        if (!/<(TextInput|MultilineInput)\b/.test(code)) continue;
        for (const [, body] of code.matchAll(/^ {2}input: \{(.*)\},$/gm))
          if (/\bborderWidth\b/.test(body) && !/backgroundColor|\.\.\.field/.test(body)) bad.push(path);
      }
    }
  };
  walk(join(__dirname, '..', 'src'));
  expect(bad).toEqual([]);
});
