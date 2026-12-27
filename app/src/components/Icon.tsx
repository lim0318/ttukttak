import {
  ArrowCounterClockwise,
  ArrowLeft,
  ArrowSquareOut,
  Carrot,
  Clock,
  Flag,
  Info,
  PencilSimple,
  Repeat,
  Scales,
  SignOut,
  SunDim,
  TextAa,
  Trash,
  VideoCameraSlash,
  Camera,
  ChatCircleDots,
  Drop,
  Fire,
  CaretDown,
  CaretRight,
  Check,
  CheckCircle,
  CheckSquare,
  CircleIcon,
  DotsThree,
  Gear,
  Heart,
  Leaf,
  LinkSimple,
  MagnifyingGlass,
  Microphone,
  MicrophoneSlash,
  Minus,
  Play,
  Plus,
  PlusSquare,
  Sparkle,
  Square,
  Star,
  SlidersHorizontal,
  SquaresFour,
  X,
  YoutubeLogo,
  type IconWeight,
} from 'phosphor-react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import NavIcon, { Shapes } from './NavIcon';
import { PLAIN_BASKET_BOX, plainBasket } from './navShapes';

// 앱 안의 아이콘은 모두 여기서 고른다. Phosphor 아이콘 세트를 쓰고,
// 캘린더(달력), 장보기(바구니), 요리 모자는 아래 막대와 같은 그림을 쓴다.
const ICONS = {
  search: MagnifyingGlass,
  mic: Microphone,
  'mic-off': MicrophoneSlash,
  plus: Plus,
  minus: Minus,
  x: X,
  more: DotsThree,
  play: Play,
  next: CaretRight,
  down: CaretDown,
  check: Check,
  heart: Heart,
  gear: Gear,
  camera: Camera,
  all: SquaresFour,
  filter: SlidersHorizontal,
  add: PlusSquare,
  'check-circle': CheckCircle,
  circle: CircleIcon,
  'check-square': CheckSquare,
  square: Square,
  back: ArrowLeft,
  external: ArrowSquareOut,
  chat: ChatCircleDots,
  drop: Drop,
  leaf: Leaf,
  link: LinkSimple,
  sparkle: Sparkle,
  star: Star,
  fire: Fire,
  youtube: YoutubeLogo,
  pencil: PencilSimple,
  undo: ArrowCounterClockwise,
  flag: Flag,
  trash: Trash,
  signout: SignOut,
  repeat: Repeat,
  sun: SunDim,
  textsize: TextAa,
  info: Info,
  carrot: Carrot,
  scales: Scales,
  clock: Clock,
  novideo: VideoCameraSlash,
} as const;

export type IconName = keyof typeof ICONS | 'fridge' | 'calendar' | 'basket' | 'chef';

type Props = { name: IconName; size?: number; color: string; weight?: IconWeight };

// Phosphor 에 냉장고가 없어서 같은 굵기로 따로 그렸다.
function Fridge({ size, color, weight }: { size: number; color: string; weight: IconWeight }) {
  const fill = weight === 'fill';
  const line = weight === 'bold' ? 24 : weight === 'light' ? 11 : 16;
  return (
    <Svg width={size} height={size} viewBox="0 0 256 256">
      <Rect
        x={56}
        y={24}
        width={144}
        height={208}
        rx={20}
        fill={fill ? color : 'none'}
        stroke={color}
        strokeWidth={line}
      />
      <Path d="M56 108h144M92 64v20M92 132v32" stroke={fill ? '#ffffff' : color} strokeWidth={line} strokeLinecap="round" fill="none" />
    </Svg>
  );
}

export default function Icon({ name, size = 24, color, weight = 'regular' }: Props) {
  if (name === 'fridge') return <Fridge size={size} color={color} weight={weight} />;
  // 직접 딴 그림은 칸을 거의 꽉 채워서, 옆의 Phosphor 아이콘과 비슷해 보이게 조금 키운다.
  if (name === 'calendar' || name === 'chef') return <NavIcon name={name} on={weight === 'fill'} color={color} size={Math.round(size * 1.1)} />;
  if (name === 'basket') return <Shapes box={PLAIN_BASKET_BOX} layers={plainBasket(color)} size={Math.round(size * 1.15)} />;
  const Phosphor = ICONS[name];
  return <Phosphor size={size} color={color} weight={weight} />;
}
