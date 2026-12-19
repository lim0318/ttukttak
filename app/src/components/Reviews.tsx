import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { addReview, deleteReview, type Review, updateReview } from '../db/reviews';
import type { Db } from '../db/recipes';
import { C, F, FS, M, R } from '../theme';
import { ms, Press } from './motion';
import Button from './Button';
import { showConfirm, showMenu, showSnack } from './dialogs';
import Icon from './Icon';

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
      <Text style={styles.big}>☆</Text>
      <Animated.Text
        style={[styles.big, styles.fillStar, { opacity: fill, transform: [{ scale: fill.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }] }]}
      >
        ★
      </Animated.Text>
    </View>
  );
}

type Props = { db: Db; videoId: string; reviews: Review[]; onChange: () => void };

export default function Reviews({ db, videoId, reviews, onChange }: Props) {
  const [stars, setStars] = useState(0);
  const [text, setText] = useState('');
  const [editing, setEditing] = useState<Review | null>(null);
  // 새로 칠해지는 별만 차례를 주려고, 바로 전에 칠해져 있던 개수를 기억해 둔다.
  const before = useRef(0);
  const from = before.current;
  useEffect(() => {
    before.current = stars;
  }, [stars]);

  const reset = () => {
    setStars(0);
    setText('');
    setEditing(null);
  };
  const save = async () => {
    if (editing) await updateReview(db, editing.id, stars, text);
    else await addReview(db, videoId, stars, text);
    const edited = !!editing;
    reset();
    onChange();
    showSnack(edited ? '후기를 고쳤어요' : '후기를 남겼어요');
  };
  const edit = (review: Review) => {
    setEditing(review);
    setStars(review.stars);
    setText(review.text);
  };
  // 쓰던 것을 지우면 입력칸도 비운다.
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
      icon: 'trash',
      title: '후기 삭제',
      message: '이 후기를 지울까요?',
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
      <View style={styles.picker}>
        {[1, 2, 3, 4, 5].map(n => (
          <Press scaleTo={0.8}
            key={n}
            accessibilityRole="button"
            accessibilityLabel={`별 ${n}개`}
            accessibilityState={{ selected: n <= stars }}
            hitSlop={6}
            onPress={() => setStars(n)}
          >
            <Star on={n <= stars} delay={Math.max(0, n - 1 - from) * M.starStep} />
          </Press>
        ))}
      </View>
      <TextInput
        style={styles.input}
        placeholder="다음엔 어떻게 만들지 적어 두세요"
        placeholderTextColor={C.sub}
        value={text}
        onChangeText={setText}
        multiline
      />
      <Button title={editing ? '수정 저장' : '후기 남기기'} disabled={stars === 0} onPress={save} />
      {editing && <Button title="수정 취소" kind="sub" onPress={reset} />}
      {reviews.map(review => (
        <View key={review.id} style={[styles.item, editing?.id === review.id && styles.editingItem]}>
          <View style={styles.flex}>
            <View style={styles.head}>
              <Text style={styles.stars}>{starText(review.stars)}</Text>
              <Text style={styles.date}>{day(review.createdAt)}</Text>
            </View>
            {review.text ? <Text style={styles.body}>{review.text}</Text> : null}
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="후기 더보기" hitSlop={10} onPress={() => menu(review)}>
            <Icon name="more" size={26} weight="bold" color={C.sub} />
          </Pressable>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 10 },
  picker: { flexDirection: 'row', justifyContent: 'center', gap: 10 },
  big: { fontSize: FS.hero, color: C.star },
  fillStar: { position: 'absolute', left: 0, top: 0 },
  input: { minHeight: 80, textAlignVertical: 'top', fontSize: FS.body, fontFamily: F.r, color: C.ink, borderWidth: 1, borderColor: C.line, borderRadius: R.sm, padding: 10 },
  item: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingVertical: 12, borderTopWidth: 1, borderTopColor: C.line },
  editingItem: { opacity: 0.5 },
  flex: { flex: 1, gap: 4 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stars: { fontSize: FS.body, color: C.star },
  date: { fontSize: FS.caption, fontFamily: F.r, color: C.sub },
  body: { fontSize: FS.body, lineHeight: 23, fontFamily: F.r, color: C.ink },
});
