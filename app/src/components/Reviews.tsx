import { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import type { NamedReview } from '../api/community';
import { addReview, deleteReview, type Review, updateReview } from '../db/reviews';
import ReviewRow from './ReviewRow';
import type { Db } from '../db/recipes';
import { C, F, FS, M, R } from '../theme';
import { ms, Press } from './motion';
import Button from './Button';
import { tick } from '../flow/haptic';
import { showConfirm, showMenu, showSnack } from './dialogs';
import MultilineInput from './MultilineInput';

export const starText = (stars: number) => '★'.repeat(stars) + '☆'.repeat(5 - stars);

export const day = (time: number) => {
  const date = new Date(time);
  return `${date.getMonth() + 1}월 ${date.getDate()}일`;
};

/** 빈 별 위에 채운 별이 겹쳐 있다가, 켜지면 커지며 나타난다. delay 로 왼쪽부터 차례로 칠해지게 한다. */
function Star({ on, delay }: { on: boolean; delay: number }) {
  const fill = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(fill, { toValue: on ? 1 : 0, duration: ms(on ? M.star : 90), delay: on ? ms(delay) : 0, useNativeDriver: true }).start();
  }, [on, delay, fill]);
  return (
    <View>
      <Text style={[styles.big, styles.emptyStar]}>★</Text>
      <Animated.Text
        style={[styles.big, styles.fillStar, { opacity: fill, transform: [{ scale: fill.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }] }]}
      >
        ★
      </Animated.Text>
    </View>
  );
}

/** 별 다섯 개 고르기. 후기 화면과 요리 끝 화면이 함께 쓴다. */
export function StarPicker({ stars, onPick }: { stars: number; onPick: (stars: number) => void }) {
  // 새로 칠해지는 별만 차례를 주려고, 바로 전에 칠해져 있던 개수를 기억해 둔다.
  const before = useRef(0);
  const from = before.current;
  useEffect(() => {
    before.current = stars;
  }, [stars]);
  return (
    <View style={styles.picker}>
      {[1, 2, 3, 4, 5].map(n => (
        <Press scaleTo={0.8}
          key={n}
          accessibilityRole="button"
          accessibilityLabel={`별 ${n}개`}
          accessibilityState={{ selected: n <= stars }}
          hitSlop={6}
          onPress={() => onPick(n)}
        >
          <Star on={n <= stars} delay={Math.max(0, n - 1 - from) * M.starStep} />
        </Press>
      ))}
    </View>
  );
}

/** 누구 이름으로 보이는지 알리는 한 줄. 후기를 쓰는 곳마다 둔다. */
export function PublicNote({ name }: { name: string }) {
  return <Text style={styles.note}>{`닉네임 “${name}”(으)로 모두에게 보여요.`}</Text>;
}

type Props = {
  db: Db;
  videoId: string;
  reviews: Review[];
  onChange: () => void;
  /** 내 닉네임 */
  name?: string;
  /** 다른 사람이 남긴 것 */
  others?: NamedReview[];
  onUser?: (uid: string) => void;
  onMine?: () => void;
  onOtherMore?: (review: NamedReview) => void;
};

export default function Reviews({ db, videoId, reviews, onChange, name = '요리사', others = [], onUser = () => {}, onMine = () => {}, onOtherMore = () => {} }: Props) {
  const [stars, setStars] = useState(0);
  const [text, setText] = useState('');
  const [editing, setEditing] = useState<Review | null>(null);
  const reset = () => {
    setStars(0);
    setText('');
    setEditing(null);
  };
  // 저장이 끝나기 전에 또 눌러도 한 번만 남긴다.
  const saving = useRef(false);
  const save = async () => {
    if (saving.current) return;
    saving.current = true;
    try {
      if (editing) await updateReview(db, editing.id, stars, text);
      else await addReview(db, videoId, stars, text);
    } finally {
      saving.current = false;
    }
    const edited = !!editing;
    reset();
    onChange();
    showSnack(edited ? '후기를 수정했어요' : '후기를 남겼어요');
  };
  const edit = (review: Review) => {
    setEditing(review);
    setStars(review.stars);
    setText(review.text);
  };
  // 쓰던 것을 삭제하면 입력칸도 비운다.
  const menu = (review: Review) =>
    showMenu({
      title: '후기',
      subtitle: `${starText(review.stars)} · ${day(review.createdAt)}`,
      items: [
        { label: '수정', icon: 'pencil', onPress: () => edit(review) },
        { label: '삭제', icon: 'trash', danger: true, onPress: () => remove(review) },
      ],
    });
  const remove = (review: Review) =>
    showConfirm({
      title: '이 후기를 삭제할까요?',
      message: '삭제한 후기는 되돌릴 수 없어요.',
      confirmLabel: '삭제',
      danger: true,
      onConfirm: () =>
        deleteReview(db, review.id).then(() => {
          if (editing?.id === review.id) reset();
          onChange();
          showSnack('후기를 삭제했어요');
        }),
    });

  return (
    <View style={styles.box}>
      <StarPicker stars={stars} onPick={n => { tick(); setStars(n); }} />
      <MultilineInput
        style={styles.input}
        placeholder="다음엔 어떻게 만들지 적어 두세요"
        placeholderTextColor={C.sub}
        value={text}
        onChangeText={setText}
        maxLength={500}
      />
      <PublicNote name={name} />
      <Button kind="accent" title={editing ? '수정 저장' : '후기 남기기'} disabled={stars === 0} onPress={save} />
      {editing && <Button title="수정 취소" kind="sub" onPress={reset} />}
      {reviews.map(review => (
        <ReviewRow
          key={review.id}
          name={name}
          mine
          stars={starText(review.stars)}
          date={day(review.createdAt)}
          text={review.text}
          dimmed={editing?.id === review.id}
          onPress={onMine}
          onMore={() => menu(review)}
        />
      ))}
      {others.map(review => (
        <ReviewRow
          key={`${review.uid}_${review.id}`}
          name={review.name}
          stars={starText(review.stars)}
          date={day(review.createdAt)}
          text={review.text}
          onPress={() => onUser(review.uid)}
          onMore={() => onOtherMore(review)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 10 },
  picker: { flexDirection: 'row', justifyContent: 'center', gap: 10 },
  big: { fontSize: FS.hero, color: C.star },
  fillStar: { position: 'absolute', left: 0, top: 0 },
  emptyStar: { color: C.line },
  input: { minHeight: 80, textAlignVertical: 'top', fontSize: FS.body, fontFamily: F.r, color: C.ink, backgroundColor: C.soft, borderRadius: R.md, padding: 12 },
  note: { fontSize: FS.small, fontFamily: F.r, color: C.sub, textAlign: 'center' },
});
