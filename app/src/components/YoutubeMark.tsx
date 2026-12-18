import Svg, { Path, Rect } from 'react-native-svg';

// 빨간 둥근 네모에 흰 재생 모양. 유튜브로 간다는 표시로만 쓴다.
export default function YoutubeMark({ height = 22 }: { height?: number }) {
  return (
    <Svg width={height * 1.4} height={height} viewBox="0 0 28 20">
      <Rect width={28} height={20} rx={6} fill="#ff0000" />
      <Path d="M11.5 5.8v8.4L19 10z" fill="#ffffff" />
    </Svg>
  );
}
