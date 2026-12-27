// 아래 막대의 그림 다섯 개. Gemini 시안을 따라 선으로 다시 땄고, 첫 칸은 앱 로고다.
// 좌표는 시안 그림의 좌표 그대로라, 그림마다 보는 칸(box)이 다르다.

export const NAV_ICONS = ['logo', 'fridge', 'calendar', 'basket', 'chef'] as const;
export type NavName = (typeof NAV_ICONS)[number];

export const NAV_BOX: Record<NavName, string> = {
  logo: '224 243 960 960',
  fridge: '642 307 360 360',
  calendar: '1626 325 260 260',
  basket: '0 0 1440 1440',
  chef: '2038 305 360 360',
};

export type Layer = { d: string; fill: string; stroke: string; width: number };

const LINE = 20;
const GAP = '#ffffff';

export function navLayers(name: NavName, on: boolean, color: string): Layer[] {
  /** 몸통. 고르면 안이 채워진다 */
  const body = (d: string): Layer => ({ d, fill: on ? color : 'none', stroke: color, width: LINE });
  /** 몸통 바깥의 선 */
  const line = (d: string, width = LINE): Layer => ({ d, fill: 'none', stroke: color, width });
  /** 몸통 안의 선. 채워지면 흰색이 된다 */
  const inner = (d: string, width = LINE): Layer => ({ d, fill: 'none', stroke: on ? GAP : color, width });

  switch (name) {
    case 'logo': {
      // 앱 로고(냄비에 꽂은 도깨비방망이)를 Gemini 로 다시 그린 것을 땄다.
      // 칸이 다른 그림보다 커서 선도 그만큼 굵게 잡아야 같은 굵기로 보인다.
      const w = 52;
      const solidBody = (d: string): Layer => ({ ...body(d), width: w });
      return [
        line('M388 765C388 730 470 692 596 682M946 704C995 718 1020 740 1020 765', w),
        line('M384 790L312 768Q294 763 289 782L282 816Q279 834 297 841L388 874', w),
        line('M1024 790L1096 768Q1114 763 1119 782L1126 816Q1129 834 1111 841L1020 874', w),
        solidBody('M388 765C388 822 530 866 704 866S1020 822 1020 765L1012 960C1003 1090 868 1150 704 1150S405 1090 398 960Z'),
        // 가시
        { d: 'M748 598L755 537L808 558ZM698 668L662 620L734 636ZM612 768L580 728L644 724ZM928 600L958 658L896 653ZM874 694L900 750L840 744Z', fill: color, stroke: color, width: 30 },
        // 방망이와 손잡이 끝
        solidBody('M606 796C640 718 700 650 760 600C820 553 868 520 910 478L1032 350L1080 406L962 548C928 596 880 690 795 796Q700 806 606 796Z'),
        solidBody('M1032 350C1012 332 1030 298 1056 298Q1072 298 1088 314L1120 344C1140 366 1126 400 1102 404Q1090 406 1080 396Z'),
        ...(on ? [{ d: 'M1022 346Q1060 370 1088 412', fill: 'none', stroke: GAP, width: 24 }] : []),
      ];
    }
    case 'fridge':
      return [
        line('M760 628v10M884 628v10', 30),
        body('M752 335H892a30 30 0 0 1 30 30V594a30 30 0 0 1-30 30H752a30 30 0 0 1-30-30V365a30 30 0 0 1 30-30Z'),
        inner('M722 457H922M760 388v30M760 494v30'),
      ];
    case 'calendar': {
      // Gemini 시안의 달력을 그대로 땄다. 고리 둘, 머리 선 하나, 점 여섯.
      const w = 14;
      const ring = (x: number) => `M${x} 356a13 13 0 0 1 13 13v18a13 13 0 0 1-26 0v-18a13 13 0 0 1 13-13Z`;
      // 점은 작은 원을 두꺼운 선으로 둘러 꽉 채운다(고르지 않았을 때도 칠한 층은 없어야 한다).
      const dot = (x: number, y: number) => `M${x - 6} ${y}a6 6 0 1 0 12 0a6 6 0 1 0-12 0Z`;
      const dots = [469, 515].flatMap(y => [1705, 1756, 1807].map(x => dot(x, y))).join('');
      return [
        { ...body('M1681 379H1831a26 26 0 0 1 26 26V528a26 26 0 0 1-26 26H1681a26 26 0 0 1-26-26V405a26 26 0 0 1 26-26Z'), width: w },
        inner('M1655 430H1857', w),
        { d: dots, fill: 'none', stroke: on ? GAP : color, width: 13 },
        // 채워졌을 때 고리가 몸통에 묻히지 않게 흰 테를 두른다.
        ...(on ? [{ d: ring(1707) + ring(1805), fill: 'none', stroke: GAP, width: 38 }] : []),
        { d: ring(1707) + ring(1805), fill: on ? color : GAP, stroke: color, width: w },
      ];
    }
    case 'basket': {
      // Gemini 그림을 4배로 키워 그대로 딴 좌표(1440 칸). 손잡이는 두 줄, 대파는 잎 모양 그대로.
      const w = 72;
      const shape = (d: string, width = w): Layer => ({ ...body(d), width });
      const white = (d: string, width: number): Layer => ({ d, fill: 'none', stroke: GAP, width });
      const leek = [
        // 잎 안의 흰 틈이 살게 대파만 선을 가늘게 한다.
        shape('M290 340L170 150L268 108L346 286', 52),
        shape('M300 440L106 300L172 228L330 388', 52),
        shape('M372 572L320 450L340 170L432 170L414 420L470 570', 60),
      ];
      const handle =
        'M461 704V580C461 390 578 242 720 242S977 390 977 580V704C977 736 953 752 924 752S870 736 870 704V560C866 450 806 350 720 350S572 450 568 560V704C568 736 544 752 514 752S461 736 461 704Z';
      const sides = 'C1250 592 1274 624 1270 668L1214 1196C1204 1272 1146 1315 1070 1315H370C294 1315 236 1272 226 1196L167 668C163 624 188 592 232 592';
      if (!on) {
        // 손잡이 두 줄 사이로는 가방 윗선이 지나가지 않게 끊어 그린다.
        return [...leek, line('M977 592H1206' + sides + 'H461M568 592H870', w), line(handle, w)];
      }
      return [
        ...leek,
        white('M222 176L270 276M364 500L392 560', 40),
        shape('M232 592H1206' + sides + 'Z'),
        line(handle, w),
        white('M461 596V704C461 736 485 752 514 752S568 736 568 704V596M870 596V704C870 736 894 752 924 752S977 736 977 704V596', w),
      ];
    }
    case 'chef':
      return [
        body(
          'M2118 520C2085 515 2060 488 2062 450C2064 405 2108 375 2157 390C2165 360 2188 340 2218 340C2250 340 2275 360 2283 390C2330 375 2372 405 2374 450C2376 488 2352 515 2320 520V600C2320 618 2270 630 2218 630C2168 630 2118 618 2118 600Z',
        ),
        inner('M2118 570C2170 586 2268 586 2320 570M2157 394v20M2283 394v20M2162 500c13 22 17 46 15 72M2274 500c-13 22-17 46-15 72'),
      ];
  }
}

/** 버튼처럼 작게 쓸 때의 바구니. 대파는 뭉쳐 보여서 뺀다. */
export const PLAIN_BASKET_BOX = '78 148 1280 1280';
export const plainBasket = (color: string) => navLayers('basket', false, color).slice(3);
