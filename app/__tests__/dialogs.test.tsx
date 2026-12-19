import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import DialogHost, { closeDialog, currentDialog, hideSnack, showConfirm, showInfo, showMenu, showSnack, SNACK_MS } from '../src/components/dialogs';

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));

beforeEach(() => {
  closeDialog();
  hideSnack();
});

test('확인 창은 취소하면 아무 일도 없고, 확인하면 한 번 실행하고 닫힌다', async () => {
  const onConfirm = jest.fn();
  await render(<DialogHost />);
  await act(async () => showConfirm({ icon: 'trash', title: '후기 삭제', message: '이 후기를 지울까요?', confirmLabel: '삭제', danger: true, onConfirm }));
  screen.getByText('이 후기를 지울까요?');
  await fireEvent.press(screen.getByRole('button', { name: '취소' }));
  expect(onConfirm).not.toHaveBeenCalled();
  expect(currentDialog()).toBeNull();
  await act(async () => showConfirm({ icon: 'trash', title: '후기 삭제', confirmLabel: '삭제', onConfirm }));
  await fireEvent.press(screen.getByRole('button', { name: '삭제' }));
  expect(onConfirm).toHaveBeenCalledTimes(1);
  expect(currentDialog()).toBeNull();
});

test('안내 창에는 닫기만 있다', async () => {
  await render(<DialogHost />);
  await act(async () => showInfo({ icon: 'info', title: '운영 권한이 없어요' }));
  expect(screen.queryByRole('button', { name: '취소' })).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: '닫기' }));
  expect(currentDialog()).toBeNull();
});

test('메뉴는 제목 줄과 항목을 보이고, 항목을 누르면 닫고 실행한다', async () => {
  const edit = jest.fn();
  await render(<DialogHost />);
  await act(async () =>
    showMenu({
      title: '두부조림',
      subtitle: '백종원',
      items: [
        { label: '삭제', icon: 'trash', danger: true, onPress: jest.fn() },
        { label: '내용 고치기', icon: 'pencil', onPress: edit },
      ],
    }),
  );
  screen.getByText('두부조림');
  screen.getByText('백종원');
  await fireEvent.press(screen.getByRole('button', { name: '내용 고치기' }));
  expect(edit).toHaveBeenCalledTimes(1);
  expect(currentDialog()).toBeNull();
});

test('스낵바는 글과 버튼을 보이고 2.5초 뒤 사라진다', async () => {
  jest.useFakeTimers();
  const go = jest.fn();
  await render(<DialogHost />);
  await act(async () => showSnack('장보기에 담았어요 (재료 3개)', { label: '보기', onPress: go }));
  screen.getByText('장보기에 담았어요 (재료 3개)');
  await act(async () => jest.advanceTimersByTime(SNACK_MS + 10));
  expect(screen.queryByText('장보기에 담았어요 (재료 3개)')).toBeNull();
  await act(async () => showSnack('다시', { label: '보기', onPress: go }));
  await fireEvent.press(screen.getByRole('button', { name: '보기' }));
  expect(go).toHaveBeenCalledTimes(1);
  expect(screen.queryByText('다시')).toBeNull();
  jest.useRealTimers();
});

// 안드로이드 기본 알림창은 앱 모양과 달라서 쓰지 않는다. 확인 창과 메뉴는 components/dialogs 로 연다.
test('화면 코드에서 Alert 를 쓰지 않는다', () => {
  const found: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) {
        if (name !== 'dev') walk(path);
      } else if (/\.(tsx?)$/.test(name) && /\bAlert\b/.test(readFileSync(path, 'utf8'))) found.push(path);
    }
  };
  walk(join(__dirname, '..', 'src'));
  expect(found).toEqual([]);
});
