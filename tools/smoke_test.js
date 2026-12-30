/* 逻辑冒烟测试：模拟三幕、卡牌结算、敌人回合、地图连通性 */
global.window = global;
global.localStorage = { getItem: () => null, setItem: () => {} };
global.document = { addEventListener: () => {}, getElementById: () => ({ innerHTML: '', classList: { add(){}, remove(){} }, textContent: '' }), querySelector: () => null };
require('../js/data.js');
require('../js/map.js');
require('../js/engine.js');
const G = global.SHANHAI;
let errors = 0;
function check(cond, msg) { if (!cond) { console.error('FAIL:', msg); errors++; } }

// 地图连通性
for (let act = 1; act <= 3; act++) {
  const m = G.generateMap(act, 12345);
  const byId = Object.fromEntries(m.nodes.map(n => [n.id, n]));
  const reach = new Set(m.nodes.filter(n => n.row === 0).map(n => n.id));
  for (let row = 0; row < m.rows - 1; row++) for (const n of m.nodes.filter(x => x.row === row)) for (const id of n.next) reach.add(id);
  check(reach.size === m.nodes.length, `act ${act} 所有节点可达`);
  check(m.nodes.some(n => n.type === 'boss' && n.row === m.rows - 1), `act ${act} 有 Boss`);
  check(m.nodes.some(n => n.type === 'shop'), `act ${act} 有商店`);
  check(m.nodes.some(n => n.type === 'rest'), `act ${act} 有营火`);
}

// 战斗模拟
const run = {
  seed: 4242, act: 1, floor: 3, hp: 80, maxHp: 80, gold: 99,
  deck: G.STARTER_DECK.slice(), relics: [G.STARTER_RELIC], permanentStrength: 0
};
for (const tier of ['battle', 'elite', 'boss']) {
  const B = G.createBattle(run, { nodeType: tier, salt: tier.length });
  check(B.hand.length >= 5, `${tier} 起手抽 5 张`);
  check(B.enemies.every(e => e.intent), `${tier} 敌人有意图`);
  let guard = 0;
  while (B.result === null && guard++ < 60) {
    for (let i = B.hand.length - 1; i >= 0; i--) {
      if (B.result) break;
      const c = B.hand[i];
      if (G.canPlayCard(B, c)) {
        const target = B.enemies.find(e => !e.dead);
        G.playCard(B, run, i, target && target.uid);
        if (B.result) break;
      }
    }
    if (B.result) break;
    G.endTurn(B, run);
  }
  check(B.result === 'won' || B.result === 'lost', `${tier} 战斗可终结 (${B.result}, ${guard} 回合)`);
  console.log(`  ${tier}: ${B.result}, ${guard} 回合, 剩余生命 ${run.hp}`);
  run.hp = run.maxHp;
}

// 全卡牌无异常
const allB = G.createBattle(run, { nodeType: 'battle' });
for (const def of G.CARDS) {
  if (def.type === 'curse' || def.type === 'status') continue;
  const card = { uid: 'test', id: def.id, upgraded: false };
  const text = G.cardText(card);
  check(!text.includes('undefined') && !text.includes('[object'), `卡面文本 ${def.id}`);
}
console.log('errors:', errors);
process.exit(errors ? 1 : 0);
