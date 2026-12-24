/* 카드 데이터. 새 카드는 여기에 한 줄 더하고, 그림은 art/orders.json에 같은 id로 주문한다. */
window.AD = window.AD || {};
(function (AD) {
  'use strict';

  AD.EL = {
    fire: { name: '화염', beats: 'nature' },
    water: { name: '물', beats: 'fire' },
    nature: { name: '자연', beats: 'water' },
    none: { name: '무속성', beats: null }
  };
  AD.TYPE = { atk: '공격', def: '방어', mag: '마법', fld: '필드' };
  AD.RARITY = {
    C: { name: '일반', order: 0, price: 20 },
    U: { name: '고급', order: 1, price: 45 },
    R: { name: '희귀', order: 2, price: 120 },
    E: { name: '영웅', order: 3, price: 260 },
    L: { name: '전설', order: 4, price: 500 }
  };
  AD.VARIANT = { v: '속성 변종', w: '비용 변종', x: '기능 변종', s: '외형 변종' };

  /*
    효과 필드
    dmg 피해 · hits 타격 횟수 · pierce 방어력 무시 · sure 방어 불가 · hpCost 체력 소모
    lock 이번 라운드 방어 금지 · guardPlus 이번 라운드에 방어했다면 추가 피해 · recycle 버린 화염 공격 회수
    boost 다음 공격 강화 · drain 상대 행동력 감소 · copy 상대의 마지막 공격 복제
    block 방어력 · blockEl 이 속성은 모두 막음 · blockMag 마법에 대한 방어력 · reflect 되돌리는 피해
    heal 회복 · regen 다음 라운드들의 시작 회복 · draw 뽑기 · gain 행동력 얻기 · pick 버린 더미에서 고르기 · strip 상대 손패 버리기
    fx 필드 효과: atk(그 속성 공격 피해 +1) · def(그 속성 방어력 +1) · heal(그 속성 회복량 +1)
  */
  const list = [
    // 화염: 강력한 공격
    { id: 'f01', name: '화염 참격', spirit: '불개', type: 'atk', el: 'fire', ap: 2, r: 'C', dmg: 4, text: '피해 4를 준다.', lore: '까막나라 임금의 명으로 해를 물러 간 개. 불개가 해를 물 때마다 일식이 일어난다고 한다.' },
    { id: 'f02', name: '방망이 강타', spirit: '도깨비', type: 'atk', el: 'fire', ap: 3, r: 'U', dmg: 8, lock: true, text: '피해 8을 준다. 대신 자신은 이번 라운드에 방어할 수 없다.', lore: '씨름과 메밀묵을 좋아하는 장난꾼. 방망이를 두드리면 없던 것도 뚝딱 생겨난다.' },
    { id: 'f03', name: '불씨 쪼기', spirit: '장닭', type: 'atk', el: 'fire', ap: 1, r: 'C', dmg: 2, text: '피해 2를 준다.', lore: '새벽을 알리는 닭 울음에 밤새 떠돌던 귀신도 물러간다고 믿었다.' },
    { id: 'f04', name: '불꽃 질주', spirit: '천마', type: 'atk', el: 'fire', ap: 2, r: 'U', dmg: 6, hpCost: 1, text: '자신의 체력 1을 소모하고 피해 6을 준다.', lore: '신라 천마총에서 나온 말다래에 그려진 말. 갈기를 불꽃처럼 휘날리며 하늘을 달린다.' },
    { id: 'f05', name: '주작의 날갯짓', spirit: '주작', type: 'atk', el: 'fire', ap: 3, r: 'L', dmg: 7, recycle: true, text: '피해 7을 준다. 버린 더미의 화염 공격 카드 1장을 무작위로 손에 가져온다.', lore: '남쪽을 지키는 붉은 새. 고구려 고분벽화 속에서 지금도 날개를 펴고 있다.' },
    { id: 'f06', name: '맞불', spirit: '조왕신', type: 'def', el: 'fire', ap: 1, r: 'U', block: 2, reflect: 1, text: '피해를 2 줄인다. 공격한 상대에게 피해 1을 준다.', lore: '부엌과 아궁이의 불을 맡은 집안 신. 옛사람들은 새벽마다 맑은 물을 떠 놓고 빌었다.' },
    { id: 'f07', name: '파이어볼', spirit: '구미호', type: 'mag', el: 'fire', ap: 3, r: 'U', dmg: 6, text: '피해 6을 준다.', lore: '꼬리 아홉 달린 여우. 입에 문 여우구슬에 오래 모은 힘이 담겨 있다.' },
    { id: 'f08', name: '생명의 대가', spirit: '저승사자', type: 'mag', el: 'fire', ap: 1, r: 'R', dmg: 4, hpCost: 2, text: '자신의 체력 2를 소모하고 피해 4를 준다.', lore: '명이 다한 이를 저승길로 안내하는 사자. 받아 간 만큼은 반드시 돌려준다.' },
    { id: 'f09', name: '해오름', spirit: '삼족오', type: 'mag', el: 'fire', ap: 1, r: 'E', boost: 3, text: '이번 라운드에 쓰는 다음 공격 카드의 피해가 3 늘어난다.', lore: '해 속에 산다는 세 발 까마귀. 고구려 사람들은 무덤 천장의 해 안에 이 새를 그렸다.' },
    { id: 'f10', name: '화산 지대', spirit: '강철이', type: 'fld', el: 'fire', ap: 2, r: 'C', fx: 'atk', text: '화염 공격 카드의 피해 +1.', lore: '지나간 자리마다 초목이 말라 죽는 괴물. "강철이 간 데는 가을도 봄"이라는 속담이 남았다.' },

    // 물: 방어와 안정
    { id: 'w01', name: '물의 장벽', spirit: '자라', type: 'def', el: 'water', ap: 1, r: 'C', block: 3, text: '피해를 3 줄인다.', lore: '용왕의 병을 고칠 토끼 간을 구하러 뭍에 오른 별주부. 바다에서 으뜸가는 충신이다.' },
    { id: 'w02', name: '물귀신의 손아귀', spirit: '물귀신', type: 'atk', el: 'water', ap: 1, r: 'C', dmg: 2, text: '피해 2를 준다.', lore: '물가를 지나는 사람의 발목을 잡아끈다는 귀신. 혼자 멱 감지 말라는 어른들의 당부에 꼭 나온다.' },
    { id: 'w03', name: '되치는 해일', spirit: '이무기', type: 'atk', el: 'water', ap: 2, r: 'R', dmg: 3, guardPlus: 3, text: '피해 3을 준다. 이번 라운드에 방어 카드를 썼다면 피해 +3.', lore: '천 년을 물속에서 묵어야 용이 된다는 큰 구렁이. 참고 기다리는 데는 이골이 났다.' },
    { id: 'w04', name: '소용돌이 방벽', spirit: '귀신고래', type: 'def', el: 'water', ap: 2, r: 'C', block: 5, text: '피해를 5 줄인다.', lore: '바위틈에 머리를 내밀었다가 귀신같이 사라진다 해서 붙은 이름. 울산 앞바다를 오갔다.' },
    { id: 'w05', name: '현무의 등껍질', spirit: '현무', type: 'def', el: 'water', ap: 2, r: 'L', block: 4, heal: 2, text: '피해를 4 줄인다. 체력 2를 회복한다.', lore: '북쪽을 지키는 거북과 뱀. 서로 감긴 채 마주 보며 한 몸처럼 움직인다.' },
    { id: 'w06', name: '안개 장막', spirit: '학', type: 'def', el: 'water', ap: 1, r: 'U', block: 2, draw: 1, text: '피해를 2 줄인다. 카드 1장을 뽑는다.', lore: '십장생의 하나. 천 년을 살면 푸른 학이 되고, 또 천 년을 살면 검은 학이 된다.' },
    { id: 'w07', name: '화기 삼키기', spirit: '해태', type: 'def', el: 'water', ap: 1, r: 'R', block: 2, blockEl: 'fire', text: '화염 카드의 피해를 모두 막는다. 다른 속성이면 피해를 2 줄인다.', lore: '옳고 그름을 가리고 불기운을 누르는 짐승. 광화문 앞에 앉아 궁궐을 지킨다.' },
    { id: 'w08', name: '물길 읽기', spirit: '잉어', type: 'mag', el: 'water', ap: 1, r: 'C', draw: 1, gain: 2, text: '카드 1장을 뽑고 행동력 2를 얻는다.', lore: '거센 물살을 뛰어올라 용이 되려는 물고기. 민화 어변성룡도의 주인공이다.' },
    { id: 'w09', name: '용왕의 노여움', spirit: '용왕', type: 'mag', el: 'water', ap: 3, r: 'E', dmg: 5, drain: 1, text: '피해 5를 준다. 상대의 행동력을 1 줄인다.', lore: '바닷속 용궁의 임금. 비와 풍랑이 모두 그의 기분에 달렸다.' },
    { id: 'w10', name: '심해', spirit: '신지께', type: 'fld', el: 'water', ap: 2, r: 'C', fx: 'def', text: '물 방어 카드의 방어력 +1.', lore: '거문도 바다에 전하는 인어. 풍랑이 오기 전 뱃사람들에게 돌아가라고 알려 준다.' },

    // 자연: 회복과 지속
    { id: 'n01', name: '자연의 치유', spirit: '옥토끼', type: 'mag', el: 'nature', ap: 2, r: 'C', heal: 4, text: '체력 4를 회복한다.', lore: '달의 계수나무 아래에서 방아를 찧는 토끼. 절구에는 약초가 가득하다.' },
    { id: 'n02', name: '덩굴 휘감기', spirit: '업구렁이', type: 'atk', el: 'nature', ap: 1, r: 'C', dmg: 2, text: '피해 2를 준다.', lore: '집안의 재물운을 지키는 구렁이. 업이 집을 나가면 살림이 기운다고 했다.' },
    { id: 'n03', name: '산군의 습격', spirit: '산군', type: 'atk', el: 'nature', ap: 2, r: 'U', dmg: 3, heal: 1, text: '피해 3을 준다. 체력 1을 회복한다.', lore: '산의 임금, 호랑이를 높여 부르는 말. 무섭지만 옛이야기 속에서는 곶감에도 쫓겨난다.' },
    { id: 'n04', name: '청룡 승천', spirit: '청룡', type: 'atk', el: 'nature', ap: 3, r: 'L', dmg: 5, heal: 2, text: '피해 5를 준다. 체력 2를 회복한다.', lore: '동쪽을 지키는 푸른 용. 봄비를 몰고 와 마른 들을 적신다.' },
    { id: 'n05', name: '장승의 버팀', spirit: '장승', type: 'def', el: 'nature', ap: 1, r: 'C', block: 3, text: '피해를 3 줄인다.', lore: '마을 어귀에 서서 잡귀와 액운을 막는 나무 기둥. 길손에게는 이정표가 되어 준다.' },
    { id: 'n06', name: '신목의 그늘', spirit: '당산나무', type: 'def', el: 'nature', ap: 1, r: 'U', block: 2, heal: 1, text: '피해를 2 줄인다. 체력 1을 회복한다.', lore: '마을의 수호신이 깃든 나무. 해마다 온 마을이 모여 당산제를 올린다.' },
    { id: 'n07', name: '제비의 박씨', spirit: '제비', type: 'mag', el: 'nature', ap: 2, r: 'R', regen: { n: 2, left: 2 }, text: '다음 2라운드 동안 라운드가 시작될 때 체력 2를 회복한다.', lore: '다리를 고쳐 준 흥부에게 박씨를 물어다 준 새. 은혜는 봄마다 돌아온다.' },
    { id: 'n08', name: '치유의 빛', spirit: '동자삼', type: 'mag', el: 'nature', ap: 3, r: 'U', heal: 6, text: '체력 6을 회복한다.', lore: '오래 묵은 산삼은 아이 모습으로 나타난다고 한다. 효심 깊은 이의 눈에만 띈다.' },
    { id: 'n09', name: '금도끼 은도끼', spirit: '산신령', type: 'mag', el: 'nature', ap: 1, r: 'E', pick: true, text: '버린 더미에서 카드 1장을 골라 손으로 가져온다.', lore: '연못에 빠뜨린 것이 금도끼냐 은도끼냐. 정직한 이에게는 잃은 것을 돌려준다.' },
    { id: 'n10', name: '정령의 숲', spirit: '백록', type: 'fld', el: 'nature', ap: 2, r: 'C', fx: 'heal', text: '자연 카드의 회복량 +1.', lore: '신선이 타고 다닌다는 흰 사슴. 한라산 백록담에 그 이름이 남아 있다.' },

    // 무속성: 범용과 안정
    { id: 'p01', name: '강철 검격', spirit: '두두리', type: 'atk', el: 'none', ap: 1, r: 'C', dmg: 2, text: '피해 2를 준다.', lore: '신라 사람들이 섬긴 신. 두드린다는 이름 때문에 대장장이 도깨비의 조상으로도 여긴다.' },
    { id: 'p02', name: '연속 베기', spirit: '까치 형제', type: 'atk', el: 'none', ap: 2, r: 'U', dmg: 2, hits: 2, text: '피해 2를 두 번 준다. 방어 카드는 첫 타격만 막는다.', lore: '구렁이에게서 구해 준 선비를 위해 머리로 종을 울렸다는, 은혜 갚은 까치의 후손이다.' },
    { id: 'p03', name: '쇠 깨물기', spirit: '불가사리', type: 'atk', el: 'none', ap: 2, r: 'R', dmg: 3, pierce: 3, text: '피해 3을 준다. 상대의 방어력을 3 무시한다.', lore: '쇠붙이를 먹을수록 몸집이 커지는 짐승. 고려 말 송도의 쇠를 모조리 먹어 치웠다고 한다.' },
    { id: 'p04', name: '백호의 발톱', spirit: '백호', type: 'atk', el: 'none', ap: 3, r: 'L', dmg: 5, sure: true, text: '피해 5를 준다. 방어할 수 없다.', lore: '서쪽을 지키는 흰 호랑이. 바람보다 먼저 달려 발소리가 나중에 들린다.' },
    { id: 'p05', name: '철벽 방패', spirit: '돌하르방', type: 'def', el: 'none', ap: 1, r: 'C', block: 3, text: '피해를 3 줄인다.', lore: '제주 성문 앞을 지키던 현무암 할아버지. 바람에도 꿈쩍하지 않는다.' },
    { id: 'p06', name: '방패 방어', spirit: '두꺼비', type: 'def', el: 'none', ap: 2, r: 'C', block: 5, text: '피해를 5 줄인다.', lore: '밥을 나눠 준 처녀를 대신해 큰 지네와 맞선 두꺼비. 은혜는 몸으로 갚는다.' },
    { id: 'p07', name: '마법 보호막', spirit: '처용', type: 'def', el: 'none', ap: 1, r: 'U', block: 2, blockMag: 5, text: '피해를 2 줄인다. 마법 피해라면 5 줄인다.', lore: '춤과 노래로 역신을 물리친 동해 용왕의 아들. 문에 얼굴을 붙이면 귀신이 들지 못한다.' },
    { id: 'p08', name: '둔갑술', spirit: '둔갑 쥐', type: 'mag', el: 'none', ap: 2, r: 'E', copy: true, text: '상대가 마지막으로 쓴 공격 카드와 같은 피해를 준다.', lore: '함부로 버린 손톱을 먹고 그 사람으로 둔갑했다는 쥐. 흉내 하나는 감쪽같다.' },
    { id: 'p09', name: '고대 투기장', spirit: '씨름 도깨비', type: 'fld', el: 'none', ap: 2, r: 'C', fx: 'atk', text: '무속성 공격 카드의 피해 +1.', lore: '밤길 가는 사람만 보면 씨름을 걸었다. 아침에 보니 상대는 헌 빗자루였다고 한다.' },
    { id: 'p10', name: '평원', spirit: '황소', type: 'fld', el: 'none', ap: 1, r: 'C', fx: '', text: '특별한 효과가 없다. 놓여 있던 필드를 없앤다.', lore: '집안에서 가장 든든한 일꾼. 솟대가 지키는 들판에서 오늘은 쉰다.' },

    // 변종: 원본과 같은 계열이며, 덱에는 합계 3장까지 넣는다
    { id: 'f01v', base: 'f01', name: '서리 참격', spirit: '서리 불개', type: 'atk', el: 'water', ap: 2, r: 'C', dmg: 4, text: '피해 4를 준다.', lore: '해 대신 달을 물려다 너무 차가워 놓치고 말았다. 그때 얼어붙은 숨이 아직 남아 있다.' },
    { id: 'f07v', base: 'f07', name: '여우비', spirit: '비 여우', type: 'mag', el: 'water', ap: 3, r: 'U', dmg: 6, text: '피해 6을 준다.', lore: '해가 난 채로 잠깐 내리는 비를 여우비라 한다. 여우가 시집가는 날이라고도 한다.' },
    { id: 'p05v', base: 'p05', name: '이끼 방패', spirit: '이끼 하르방', type: 'def', el: 'nature', ap: 1, r: 'C', block: 3, text: '피해를 3 줄인다.', lore: '곶자왈 깊은 숲에 오래 서 있다가 이끼 옷을 입었다.' },
    { id: 'f07w', base: 'f07', name: '여우불', spirit: '새끼 구미호', type: 'mag', el: 'fire', ap: 1, r: 'U', dmg: 2, text: '피해 2를 준다.', lore: '밤길에 떠다니는 불빛을 여우불이라 불렀다. 아직 구슬을 다루기에는 어리다.' },
    { id: 'n01w', base: 'n01', name: '달빛 환약', spirit: '아기 옥토끼', type: 'mag', el: 'nature', ap: 1, r: 'C', heal: 2, text: '체력 2를 회복한다.', lore: '절구질을 막 배운 아기 토끼가 처음 빚은 환약. 작아도 효험은 있다.' },
    { id: 'p01w', base: 'p01', name: '강철 대검격', spirit: '큰 두두리', type: 'atk', el: 'none', ap: 3, r: 'C', dmg: 7, text: '피해 7을 준다.', lore: '하룻밤 사이에 못을 메워 절터를 닦았다는 두두리 무리의 우두머리.' },
    { id: 'w01x', base: 'w01', name: '되비침 물결', spirit: '거울 자라', type: 'def', el: 'water', ap: 1, r: 'C', block: 2, reflect: 1, text: '피해를 2 줄인다. 공격한 상대에게 피해 1을 준다.', lore: '용궁 보물 창고에서 거울을 빌려 온 별주부. 이번에는 속지 않을 생각이다.' },
    { id: 'w08x', base: 'w08', name: '거센 물길', spirit: '검은 잉어', type: 'mag', el: 'water', ap: 1, r: 'C', strip: 1, text: '상대는 손에서 카드 1장을 무작위로 버린다.', lore: '큰물이 지면 나타난다는 검은 잉어. 떠내려간 것은 돌아오지 않는다.' }
  ];

  const letters = { fire: 0, water: 10, nature: 20, none: 30 };
  const keyEl = { f: 'fire', w: 'water', n: 'nature', p: 'none' };
  AD.CARDS = list;
  AD.card = {};
  list.forEach(c => {
    c.line = c.base || c.id;
    c.vk = c.base ? c.id.slice(3) : '';
    const n = letters[keyEl[c.line[0]]] + Number(c.line.slice(1, 3));
    c.no = 'AD1-' + String(n).padStart(3, '0') + c.vk.toUpperCase();
    AD.card[c.id] = c;
  });
  AD.BASE = list.filter(c => !c.base);
  AD.VARIANTS = list.filter(c => c.base);
  /* 특수 일러스트가 있는 카드. 수집품이 아니라 겉모습이므로 능력은 원본과 같다. */
  AD.SPECIAL = ['f05', 'w05', 'n04', 'p04'];

  const deck = o => Object.keys(o).flatMap(id => Array(o[id]).fill(id));
  AD.expand = deck;
  /* 완성 덱. 공격/방어/마법/필드 장수는 기획서의 덱 유형을 따른다. */
  AD.DECKS = [
    { id: 'starter', name: '첫걸음', kind: '균형형', face: 'f01', about: '공격, 방어, 마법을 고르게 담은 기본 덱.',
      cards: deck({ f01: 3, f04: 3, f02: 2, f03: 2, p01: 2, p05: 3, w01: 2, f06: 3, n01: 2, w08: 3, f08: 2, f10: 3 }) },
    { id: 'raid', name: '도깨비 난장', kind: '공격형', face: 'f02', about: '강한 공격을 몰아쳐 빨리 끝낸다.',
      cards: deck({ f01: 3, f02: 3, f03: 3, f04: 3, p02: 3, p01: 2, f06: 3, p05: 2, f08: 3, w08: 3, f10: 2 }) },
    { id: 'wall', name: '별주부의 성', kind: '방어형', face: 'w01', about: '막고 버티다가 해일로 되친다.',
      cards: deck({ w02: 3, w03: 3, p01w: 2, p02: 2, w01: 3, w04: 2, w07: 1, p05: 3, w08: 3, n01: 3, w09: 2, w10: 3 }) },
    { id: 'spell', name: '여우의 밤', kind: '마법형', face: 'f07', about: '상성과 필드에 기대지 않는 마법으로 싸운다.',
      cards: deck({ f07: 3, f08: 3, w09: 3, w08: 3, n01: 3, f03: 3, p01w: 3, p02: 1, p05: 3, p07: 1, w01: 3, p10: 1 }) },
    { id: 'grove', name: '숲의 숨결', kind: '회복형', face: 'n09', about: '꾸준히 회복하며 상대의 덱이 마르기를 기다린다.',
      cards: deck({ n02: 3, n03: 3, n04: 1, p01: 3, f03: 2, n05: 3, n06: 2, p05: 2, n01: 2, n07: 1, n08: 1, n09: 2, w08: 2, n10: 3 }) },
    { id: 'volcano', name: '강철이의 가뭄', kind: '속성 특화형', face: 'f10', about: '화산 지대를 깔고 모든 화염 공격을 키운다.',
      cards: deck({ f01: 3, f02: 3, f03: 3, f04: 3, f05: 1, f06: 3, p05: 3, f07: 2, f08: 2, f09: 1, w08: 3, f10: 3 }) }
  ];
  AD.deckOf = id => AD.DECKS.find(d => d.id === id);

  /* AI 상대. level: 0 초급, 1 중급, 2 고급 */
  AD.RIVALS = [
    { id: 'toad', name: '두꺼비', face: 'p06', deck: 'starter', level: 0, coin: 60, say: '천천히 해도 돼. 나도 느리거든.' },
    { id: 'goblin', name: '도깨비', face: 'f02', deck: 'raid', level: 0, coin: 70, say: '씨름 대신 카드로 한판 붙자!' },
    { id: 'turtle', name: '별주부', face: 'w01', deck: 'wall', level: 1, coin: 80, say: '용왕님 명이라 물러설 수 없습니다.' },
    { id: 'fox', name: '구미호', face: 'f07', deck: 'spell', level: 1, coin: 90, say: '구슬은 못 줘. 대신 불맛은 보여 줄게.' },
    { id: 'elder', name: '산신령', face: 'n09', deck: 'grove', level: 2, coin: 110, say: '네가 잃은 것이 승리냐, 패배냐?' },
    { id: 'drought', name: '강철이', face: 'f10', deck: 'volcano', level: 2, coin: 130, say: '내가 지나간 자리엔 풀 한 포기 없다.' }
  ];
  AD.LEVEL = ['초급', '중급', '고급'];

  /* 작은 초상에 쓰는 얼굴 중심과 확대: [가로, 세로, 배율]. 그림 크기에 대한 비율이다. */
  AD.FACE = { f07: [.31, .23, 2], f02: [.49, .15, 1.8], w01: [.47, .23, 1.9], p06: [.38, .21, 1.8], n09: [.48, .2, 1.9], f10: [.5, .24, 1.25], f01: [.32, .36, 1.9], w08: [.6, .14, 1.8] };
  AD.art = (id, big, special) => 'art/' + (big ? 'cards/' : 'thumbs/') + id + (special ? 's' : '') + '.jpg';
})(window.AD);
