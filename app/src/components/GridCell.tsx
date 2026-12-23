import { StyleSheet, Text, View } from 'react-native';
import type { CardStat } from '../flow/cardStat';
import { channelLabel } from '../shared/channel';
import { C, F, FS, thumb } from '../theme';
import Icon from './Icon';
import { Enter, FadeImage, Press } from './motion';
import PhotoHeart from './PhotoHeart';

type Props = {
  index?: number;
  videoId: string;
  name: string;
  channel: string;
  stat?: CardStat;
  /** 냉장고 재료로 지금 만들 수 있으면 사진에 흰 체크를 단다 */
  ready?: boolean;
  /** 인기 요리에서만 쓰는 담기 하트 */
  heart?: { on: boolean; onPress: () => void };
  verified?: boolean;
  label?: string;
  onPress: () => void;
  onLongPress?: () => void;
};

// 홈의 세 칸 격자 한 칸. 사진 아래에 이름, 채널, 별점과 후기 수를 적는다.
export default function GridCell({ index = 0, videoId, name, channel, stat, ready, heart, verified, label, onPress, onLongPress }: Props) {
  return (
    <Enter style={styles.cell} delay={Math.min(index, 8) * 30}>
      <Press accessibilityRole="button" accessibilityLabel={label ?? name} onPress={onPress} onLongPress={onLongPress}>
        <View style={styles.box}>
          <FadeImage style={styles.photo} source={{ uri: thumb(videoId) }} />
          {ready && (
            <View accessible accessibilityLabel="지금 만들 수 있어요" style={styles.ready}>
              <View style={styles.readyBack}>
                <Icon name="check-circle" size={21} weight="fill" color="rgba(0,0,0,0.45)" />
              </View>
              <Icon name="check-circle" size={19} weight="fill" color={C.onAcc} />
            </View>
          )}
        </View>
        <View style={styles.text}>
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={1}>{name}</Text>
            {verified ? <Icon name="check-circle" size={12} weight="fill" color={C.verified} /> : null}
          </View>
          <Text style={styles.channel} numberOfLines={1}>{channelLabel(channel)}</Text>
          <View style={styles.statRow}>
            {stat ? (
              <>
                <Text style={styles.star}>★</Text>
                <Text style={styles.score}>{stat.avg.toFixed(1)}</Text>
                <Text style={styles.count}>{`후기 ${stat.count}`}</Text>
              </>
            ) : (
              <Text style={styles.count}>후기 없음</Text>
            )}
          </View>
        </View>
      </Press>
      {heart && (
        <Press
          accessibilityRole="button"
          accessibilityLabel={heart.on ? '내 레시피에서 빼기' : '내 레시피에 담기'}
          accessibilityState={{ selected: heart.on }}
          scaleTo={0.85}
          hitSlop={8}
          style={styles.heart}
          onPress={heart.onPress}
        >
          <PhotoHeart on={heart.on} />
        </Press>
      )}
    </Enter>
  );
}

const styles = StyleSheet.create({
  cell: { width: '33.333%', paddingHorizontal: 1 },
  box: { aspectRatio: 1, backgroundColor: C.band },
  photo: { width: '100%', height: '100%' },
  ready: { position: 'absolute', top: 5, right: 5, width: 21, height: 21, alignItems: 'center', justifyContent: 'center' },
  readyBack: { position: 'absolute', left: 0, top: 0 },
  text: { paddingTop: 6, paddingHorizontal: 7, paddingBottom: 11 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  name: { flexShrink: 1, fontSize: FS.caption, lineHeight: 18, fontFamily: F.b, color: C.ink },
  channel: { fontSize: FS.micro, lineHeight: 15, fontFamily: F.r, color: C.sub },
  statRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  star: { fontSize: FS.micro, lineHeight: 15, color: C.star },
  score: { marginRight: 2, fontSize: FS.micro, lineHeight: 15, fontFamily: F.sb, color: C.ink },
  count: { fontSize: FS.micro, lineHeight: 15, fontFamily: F.r, color: C.sub },
  heart: { position: 'absolute', top: 2, right: 2, width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
});
