import Svg, { Path } from 'react-native-svg';

/** 카카오톡 말풍선. 노란 바탕 위에 둔다(로그인 버튼과 사용 안내의 공유 창). */
export default function KakaoMark({ size = 20 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path fill="#191600" d="M12 3C6.5 3 2 6.5 2 10.8c0 2.8 1.9 5.2 4.7 6.6l-1 3.7c-.1.3.3.6.6.4l4.4-2.9c.4 0 .9.1 1.3.1 5.5 0 10-3.5 10-7.9S17.5 3 12 3z" />
    </Svg>
  );
}
