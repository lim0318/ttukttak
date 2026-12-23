import type { ImageSourcePropType } from 'react-native';

// 종류별 3D 그림(assets/icons). 눈에 보이는 면적이 고르게 보이도록 맞춰 둔 256px 그림이다.
export const CATEGORY_ICONS: Record<string, ImageSourcePropType> = {
  '전체': require('../../assets/icons/all.png'),
  '관심': require('../../assets/icons/heart.png'),
  '밥': require('../../assets/icons/rice.png'),
  '면': require('../../assets/icons/noodle.png'),
  '국·찌개': require('../../assets/icons/soup.png'),
  '반찬': require('../../assets/icons/banchan.png'),
  '구이·볶음': require('../../assets/icons/grill.png'),
  '샐러드': require('../../assets/icons/salad.png'),
  '빵·브런치': require('../../assets/icons/bread.png'),
  '안주': require('../../assets/icons/anju.png'),
  '간식·디저트': require('../../assets/icons/dessert.png'),
  '음료': require('../../assets/icons/drink.png'),
  '기타': require('../../assets/icons/etc.png'),
};
