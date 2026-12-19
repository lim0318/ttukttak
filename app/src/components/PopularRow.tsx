import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { PopularItem } from '../api/community';
import { channelLabel } from '../shared/channel';
import { C, F, FS, R, S, thumb } from '../theme';
import { Burst, FadeImage, Press } from './motion';
import { starText } from './Reviews';
import Icon from './Icon';

type Props = {
  items: PopularItem[];
  /** 이미 내 레시피에 담긴 영상 번호 */
  saved: string[];
  onOpen: (item: PopularItem) => void;
  onHeart: (item: PopularItem) => void;
  title?: string | null;
};

// "인기 요리" 그리드. 홈의 내 레시피와 같은 카드 모양이고, 별점 옆에 담은 사람 수(♡)가 붙는다.
// 누르면 미리보기, 오른쪽 위 ♡를 누르면 내 레시피에 담긴다.
export default function PopularGrid({ items, saved, onOpen, onHeart, title = '인기 요리' }: Props) {
  if (items.length === 0) return null;
  return (
    <View>
      {!!title && <Text style={styles.title}>{title}</Text>}
      <View style={styles.grid}>
        {items.map(item => {
          const on = saved.includes(item.videoId);
          return (
            <View key={item.videoId} style={styles.cell}>
              <Pressable accessibilityRole="button" accessibilityLabel={`인기 요리 ${item.title}`} style={styles.card} onPress={() => onOpen(item)}>
                <FadeImage style={styles.photo} source={{ uri: thumb(item.videoId) }} />
                <View style={styles.shade}>
                  <View style={styles.nameRow}>
                    <Text style={styles.name} numberOfLines={1}>{item.title}</Text>
                    {item.verified ? <Icon name="check-circle" size={14} weight="fill" color={C.verifiedOnDark} /> : null}
                  </View>
                  <Text style={styles.channel} numberOfLines={1}>{channelLabel(item.channel)}</Text>
                  <View style={styles.statRow}>
                    {item.ratingCount > 0 ? (
                      <Text style={styles.stars}>{`${starText(Math.round(item.ratingAvg))} ${item.ratingAvg.toFixed(1)}`}</Text>
                    ) : (
                      <Text style={styles.none}>후기 없음</Text>
                    )}
                    <Icon name="heart" size={12} weight="fill" color="rgba(255,255,255,0.85)" />
                    <Text style={styles.count}>{item.saves}</Text>
                  </View>
                </View>
              </Pressable>
              <Press
                accessibilityRole="button"
                accessibilityLabel={on ? '내 레시피에서 빼기' : '내 레시피에 담기'}
                accessibilityState={{ selected: on }}
                scaleTo={0.85}
                hitSlop={8}
                style={styles.heart}
                onPress={() => onHeart(item)}
              >
                <Burst on={on} color={C.heart}>
                  <Icon name="heart" size={18} weight={on ? 'fill' : 'regular'} color={on ? C.heart : C.onAcc} />
                </Burst>
              </Press>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { paddingHorizontal: S.page, paddingTop: 10, paddingBottom: 6, fontSize: FS.lead, fontFamily: F.b, color: C.ink },
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 3 },
  cell: { width: '50%', aspectRatio: 5 / 6, padding: 3 },
  card: { flex: 1, borderRadius: R.md, overflow: 'hidden', backgroundColor: C.band },
  photo: { width: '100%', height: '100%' },
  shade: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 10, paddingVertical: 8, backgroundColor: 'rgba(0,0,0,0.55)' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  name: { flexShrink: 1, fontSize: FS.body, lineHeight: 18, fontFamily: F.b, color: C.onAcc },
  channel: { marginTop: 1, fontSize: FS.micro, lineHeight: 15, fontFamily: F.r, color: 'rgba(255,255,255,0.8)' },
  statRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  stars: { marginRight: 4, fontSize: FS.small, lineHeight: 16, fontFamily: F.sb, color: C.starOnDark },
  none: { marginRight: 4, fontSize: FS.small, lineHeight: 16, fontFamily: F.r, color: 'rgba(255,255,255,0.6)' },
  count: { fontSize: FS.small, lineHeight: 16, fontFamily: F.sb, color: 'rgba(255,255,255,0.85)' },
  heart: { position: 'absolute', top: 9, right: 9, width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.4)' },
});
