import {
  ArrowCounterClockwise,
  ArrowLeft,
  ArrowSquareOut,
  CalendarBlank,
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
  CaretRight,
  Check,
  CheckCircle,
  CheckSquare,
  CircleIcon,
  DotsThree,
  Gear,
  Heart,
  House,
  Leaf,
  LinkSimple,
  MagnifyingGlass,
  Minus,
  Play,
  Plus,
  PlusSquare,
  ShoppingBag,
  ShoppingCart,
  Sparkle,
  Square,
  Star,
  SlidersHorizontal,
  SquaresFour,
  User,
  X,
  YoutubeLogo,
  type IconWeight,
} from 'phosphor-react-native';
import Svg, { Path, Rect } from 'react-native-svg';

// 앱 안의 아이콘은 모두 여기서 고른다. Phosphor 아이콘 세트를 쓴다.
const ICONS = {
  search: MagnifyingGlass,
  plus: Plus,
  minus: Minus,
  x: X,
  more: DotsThree,
  play: Play,
  next: CaretRight,
  check: Check,
  heart: Heart,
  bag: ShoppingBag,
  home: House,
  gear: Gear,
  cart: ShoppingCart,
  camera: Camera,
  all: SquaresFour,
  filter: SlidersHorizontal,
  add: PlusSquare,
  calendar: CalendarBlank,
  user: User,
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

export type IconName = keyof typeof ICONS | 'fridge';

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
  const Phosphor = ICONS[name];
  return <Phosphor size={size} color={color} weight={weight} />;
}
