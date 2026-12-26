import { DICT, type Group } from '../shared/ingredientDict';
import { key } from '../shared/pantry';

// 재료 그림 고르기. 전용 그림 하나를 가족(삼겹살·목살)이 같이 쓰고, 없으면 사전의 분류 그림을 쓴다.
const FAMILIES: Record<string, string> = {
  onion: '양파',
  greenonion: '대파 쪽파',
  garlic: '마늘',
  potato: '감자',
  sweetpotato: '고구마',
  carrot: '당근',
  radish: '무',
  napa: '배추 봄동',
  cabbage: '양배추 방울양배추',
  zucchini: '애호박 주키니',
  cucumber: '오이',
  chili: '고추 풋고추 청양고추 홍고추 꽈리고추',
  mushroom: '버섯 표고버섯 느타리버섯 팽이버섯 새송이버섯 양송이버섯 목이버섯 백목이버섯',
  beansprout: '콩나물',
  mungsprout: '숙주',
  spinach: '시금치',
  perilla: '깻잎',
  lettuce: '상추 양상추 로메인',
  chives: '부추',
  bokchoy: '청경채',
  broccoli: '브로콜리',
  paprika: '파프리카 피망',
  tomato: '토마토 방울토마토',
  eggplant: '가지',
  kabocha: '단호박',
  ginger: '생강',
  lemon: '레몬',
  pork: '돼지고기 삼겹살 목살 앞다리살 뒷다리살 항정살 다진돼지고기',
  beef: '소고기 소고기국거리 소고기불고기감 차돌박이 다진소고기 스테이크용소고기',
  chicken: '닭고기 닭가슴살 닭다리살 닭봉',
  ham: '햄 통조림햄 잠봉',
  sausage: '소시지',
  bacon: '베이컨',
  mackerel: '생선 고등어 갈치',
  salmon: '연어',
  shrimp: '새우 건새우',
  squid: '오징어 진미채',
  clam: '조개 바지락 모시조개 꼬막',
  crab: '게 꽃게',
  abalone: '전복',
  anchovy: '멸치 국물멸치 잔멸치',
  egg: '계란 계란노른자 계란흰자 메추리알',
  tofu: '두부',
  softtofu: '순두부 연두부',
  milk: '우유',
  cheese: '치즈 모짜렐라치즈 슬라이스치즈 체다치즈 파마산치즈 크림치즈 리코타치즈 고르곤졸라 브리치즈 그라나파다노 페타치즈 부라타치즈',
  butter: '버터 마가린',
  cream: '생크림',
  yogurt: '요거트 그릭요거트',
  rice: '밥',
  noodle: '소면 중면',
  spaghetti: '스파게티면 파스타면',
  glassnoodle: '당면 납작당면',
  ramen: '라면 라면사리',
  bread: '빵 식빵 바게트 베이글 모닝빵 치아바타 크루아상 잉글리시머핀',
  ricecake: '떡 떡볶이떡 떡국떡',
  flour: '밀가루 박력분 강력분 부침가루 튀김가루',
  kimchi: '김치 묵은지',
  tuna: '참치캔',
  gim: '김 구운김 조미김',
  fishcake: '어묵',
  mandu: '만두',
  apple: '사과',
  avocado: '아보카도',
  olive: '올리브',
  nuts: '견과류 땅콩 호두 아몬드 잣',
  soysauce: '간장 국간장 맛간장',
  gochujang: '고추장 초고추장',
  doenjang: '된장 쌈장 청국장 미소된장',
  chilipowder: '고춧가루',
  sesameoil: '참기름 들기름',
  cookingoil: '식용유',
  salt: '소금 맛소금',
  sugar: '설탕 흑설탕',
  pepper: '후추 통후추',
  vinegar: '식초 사과식초 현미식초 와인식초 화이트발사믹',
  oliveoil: '올리브유',
  oystersauce: '굴소스',
  syrup: '올리고당 물엿 조청 알룰로스 메이플시럽',
  mayo: '마요네즈',
  ketchup: '케첩',
  cookingwine: '맛술 청주',
  fishsauce: '액젓 멸치액젓 까나리액젓 참치액 피시소스',
  mustard: '머스터드 허니머스터드 홀그레인머스터드 디종머스터드',
  honey: '꿀',
  sesame: '깨',
  tomatosauce: '토마토소스 토마토페이스트',
  curry: '카레가루',
  jam: '잼',
  hotsauce: '핫소스 스리라차',
  dressing: '참깨드레싱 랜치드레싱 시저드레싱',
  stock: '치킨스톡 코인육수 쇠고기다시다 멸치다시다 혼다시',
  saltedshrimp: '새우젓',
};

const GROUP_ART: Record<Group, string> = {
  '채소': 'g-veg',
  '고기·해산물': 'g-meat',
  '달걀·두부·유제품': 'g-dairy',
  '곡물·면': 'g-grain',
  '양념·소스': 'g-sauce',
  '과일·견과·기타': 'g-etc',
};

const OWN = new Map(Object.entries(FAMILIES).flatMap(([art, names]) => names.split(' ').map(n => [n, art] as const)));
const GROUP = new Map(DICT.map(e => [e.name, e.group]));

export function artName(name: string): string {
  const k = key(name);
  const group = GROUP.get(k);
  return OWN.get(k) ?? (group ? GROUP_ART[group] : 'g-etc');
}

/** 채소와 고기가 먼저 보이게 양념은 뒤로 보낸다. 그 밖의 순서는 그대로다. */
export function seasoningLast(names: string[]): string[] {
  const seasoning = (n: string) => GROUP.get(key(n)) === '양념·소스';
  return [...names.filter(n => !seasoning(n)), ...names.filter(seasoning)];
}
