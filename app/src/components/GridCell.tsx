import { StyleSheet, Text, View } from 'react-native';
import { keepWords } from './keepWords';
import type { CardStat } from '../flow/cardStat';
import { channelLabel } from '../shared/channel';
import { viewsText } from '../flow/views';
import { C, R, F, FS, listThumb } from '../theme';
import ChannelAvatar from './ChannelAvatar';
import Icon from './Icon';
import { Burst, Enter, FadeImage, Press } from './motion';

type Props = {
  index?: number;
  videoId: string;
  name: string;
  channel: string;
  channelImage?: string;
  /** 유튜브 조회수. 인기 요리에서만 준다. */
  views?: number;
  stat?: CardStat;
  /** 냉장고 재료로 지금 만들 수 있으면 사진에 알약을 단다 */
  ready?: boolean;
  /** 인기 요리에서만 쓰는 담기 하트 */
  heart?: { on: boolean; onPress: () => void };
  verified?: boolean;
  label?: string;
  onPress: () => void;
  onLongPress?: () => void;
};

// 홈의 큰 카드 한 장. 자르지 않은 16:9 사진 아래에 채널 그림, 이름, 별점과 후기 수를 적는다.
export default function GridCell({ index = 0, videoId, name, channel, channelImage, views, stat, ready, heart, verified, label, onPress, onLongPress }: Props) {
  return (
    <Enter style={styles.cell} still={index >= 4} delay={Math.min(index, 4) * 30}>
      <Press accessibilityRole="button" accessibilityLabel={label ?? name} onPress={onPress} onLongPress={onLongPress} scaleTo={0.98}>
        <View style={styles.box}>
          <FadeImage style={styles.photo} source={{ uri: listThumb(videoId) }} />
          {/* 흰 사진도 바탕과 갈리게 얇은 테두리를 덧댄다. */}
          <View pointerEvents="none" style={styles.edge} />
          {ready && (
            <View accessible accessibilityLabel="지금 만들 수 있어요" style={styles.ready}>
              <Text style={styles.readyText}>지금 만들 수 있어요</Text>
            </View>
          )}
        </View>
        <View style={styles.info}>
          <ChannelAvatar channel={channel} image={channelImage} />
          <View style={styles.text}>
            <View style={styles.nameRow}>
              <Text style={styles.name} numberOfLines={2}>{keepWords(name)}</Text>
              {verified ? <Icon name="check-circle" size={16} weight="fill" color={C.verified} /> : null}
              <View style={styles.flex} />
              {stat ? (
                <>
                  <Icon name="star" size={13} weight="fill" color={C.ink} />
                  <Text style={styles.score}>{stat.avg.toFixed(1)}</Text>
                  <Text style={styles.count}>{`(${stat.count})`}</Text>
                </>
              ) : null}
            </View>
            <View style={styles.channelRow}>
              {/* 이름이 길면 이름만 줄고 조회수는 다 보인다. */}
              <Text style={[styles.channel, styles.channelName]} numberOfLines={1}>{channelLabel(channel)}</Text>
              {views ? <Text style={styles.channel} numberOfLines={1}>{` · 조회수 ${viewsText(views)}`}</Text> : null}
            </View>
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
          <Burst on={heart.on} color={C.heart}>
            <Icon name="heart" size={21} weight={heart.on ? 'fill' : 'regular'} color={heart.on ? C.heart : C.ink} />
          </Burst>
        </Press>
      )}
    </Enter>
  );
}

const styles = StyleSheet.create({
  cell: { width: '100%', paddingHorizontal: 20, paddingBottom: 28 },
  edge: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, borderRadius: R.md, borderWidth: 1, borderColor: 'rgba(0,0,0,0.08)' },
  box: { aspectRatio: 16 / 9, borderRadius: R.md, overflow: 'hidden', backgroundColor: C.band },
  photo: { width: '100%', height: '100%' },
  ready: { position: 'absolute', top: 10, left: 10, paddingHorizontal: 11, paddingVertical: 5, borderRadius: 999, backgroundColor: 'rgba(25,31,40,0.8)' },
  readyText: { fontSize: FS.small, fontFamily: F.sb, color: C.onAcc },
  // 조회수의 '·' 가 다른 글꼴로 그려져도 채널 이름과 밑줄이 맞게 한다.
  channelRow: { flexDirection: 'row', alignItems: 'baseline' },
  channelName: { flexShrink: 1 },
  info: { flexDirection: 'row', gap: 11, marginTop: 11 },
  text: { flex: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  name: { flexShrink: 1, fontSize: FS.large, letterSpacing: -0.2, fontFamily: F.b, color: C.ink },
  flex: { flex: 1 },
  count: { fontSize: FS.body, fontFamily: F.r, color: C.sub },
  score: { fontSize: FS.body, fontFamily: F.sb, color: C.ink },
  channel: { marginTop: 1, fontSize: FS.body - 1, lineHeight: Math.round((FS.body - 1) * 1.3), fontFamily: F.r, color: C.sub },
  heart: { position: 'absolute', top: 10, right: 30, width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg },
});
