import { useEffect, useState } from 'react';
import { Keyboard } from 'react-native';

/** 키보드가 올라와 있는가. 아래에 떠 있는 것들은 이때 숨는다. */
export function useKeyboardShown(): boolean {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setShown(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setShown(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return shown;
}
