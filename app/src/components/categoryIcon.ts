import type { ImageSourcePropType } from 'react-native';

// 종류별 3D 그림. Microsoft Fluent Emoji 3D (MIT 라이선스, assets/emoji/LICENSE.txt)
export const CATEGORY_ICONS: Record<string, ImageSourcePropType> = {
  '관심': require('../../assets/emoji/red_heart.png'),
  '밥': require('../../assets/emoji/cooked_rice.png'),
  '면': require('../../assets/emoji/steaming_bowl.png'),
  '국·찌개': require('../../assets/emoji/pot_of_food.png'),
  '반찬': require('../../assets/emoji/bento_box.png'),
  '구이·볶음': require('../../assets/emoji/cut_of_meat.png'),
  '샐러드': require('../../assets/emoji/green_salad.png'),
  '빵·브런치': require('../../assets/emoji/bread.png'),
  '안주': require('../../assets/emoji/beer_mug.png'),
  '간식·디저트': require('../../assets/emoji/shortcake.png'),
  '음료': require('../../assets/emoji/cup_with_straw.png'),
  '기타': require('../../assets/emoji/fork_and_knife_with_plate.png'),
};
