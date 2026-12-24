import Svg, { Path } from 'react-native-svg';
import { NAV_BOX, navLayers, type Layer, type NavName } from './navShapes';

export function Shapes({ box, layers, size }: { box: string; layers: Layer[]; size: number }) {
  return (
    <Svg width={size} height={size} viewBox={box}>
      {layers.map((l, n) => (
        <Path key={n} d={l.d} fill={l.fill} stroke={l.stroke} strokeWidth={l.width} strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </Svg>
  );
}

type Props = { name: NavName; on: boolean; color: string; size?: number };

export default function NavIcon({ name, on, color, size = 27 }: Props) {
  return <Shapes box={NAV_BOX[name]} layers={navLayers(name, on, color)} size={size} />;
}
