import { StyleSheet, View } from 'react-native';
import { C } from '../theme';
import Icon from './Icon';
import { Burst } from './motion';

// 사진 위의 하트. 동그란 바탕 없이, 뒤에 옅은 검정 하트를 겹쳐 밝은 사진에서도 보이게 한다.
export default function PhotoHeart({ on }: { on: boolean }) {
  return (
    <Burst on={on} color={C.heart}>
      <View>
        <View style={styles.back}>
          <Icon name="heart" size={22} weight="fill" color="rgba(0,0,0,0.35)" />
        </View>
        <Icon name="heart" size={22} weight={on ? 'fill' : 'regular'} color={on ? C.heart : C.onAcc} />
      </View>
    </Burst>
  );
}

const styles = StyleSheet.create({
  back: { position: 'absolute', left: 0, top: 0 },
});
