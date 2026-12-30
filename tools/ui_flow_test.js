/* UI 流程集成测试（轻量 DOM 桩）：标题→定命→地图→战斗→奖励→商店→镜渊→战绩→存档 */
const store = {};
global.window = global;
global.localStorage = {
  getItem: k => (k in store ? store[k] : null),
  setItem: (k, v) => { store[k] = String(v); }
};
function makeEl(id) {
  return {
    id, innerHTML: '', textContent: '', style: {}, dataset: {},
    classList: { add(){}, remove(){}, contains(){ return false; } },
    querySelector: () => makeEl('q'),
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }),
    remove(){},
    set onclick(fn) { this._onclick = fn; }, get onclick() { return this._onclick; }
  };
}
const els = { app: makeEl('app'), overlay: makeEl('overlay'), toast: makeEl('toast') };
const listeners = {};
global.document = {
  getElementById: id => els[id] || makeEl(id),
  querySelector: () => makeEl('q'),
  addEventListener: (ev, fn) => { listeners[ev] = fn; },
  createElement: () => makeEl('new'),
  body: { appendChild(){} }
};
require('../js/data.js');
require('../js/map.js');
require('../js/meta.js');
require('../js/engine.js');
require('../js/ui.js');
require('../js/main.js');
const G = global.SHANHAI;
let errs = 0;
function check(cond, msg) { if (!cond) { console.error('FAIL:', msg); errs++; } }
function click(attrs) {
  const el = {
    dataset: attrs,
    closest(sel) {
      const map = {
        '[data-act]': 'act', '[data-node]': 'node', '[data-hand-index]': 'handIndex',
        '[data-enemy]': 'enemy', '[data-event-choice]': 'eventChoice',
        '[data-reward-card]': 'rewardCard', '[data-shop-card]': 'shopCard',
        '[data-shop-relic]': 'shopRelic', '[data-pick-index]': 'pickIndex',
        '[data-destiny]': 'destiny', '[data-relic]': 'relic',
        '[data-endless-col]': 'endlessCol'
      };
      const key = map[sel];
      return key && attrs[key] !== undefined ? this : null;
    }
  };
  listeners.click({ target: el });
}

check(els.app.innerHTML.includes('开启主线三幕'), '标题页渲染');
check(els.app.innerHTML.includes('镜渊无尽'), '标题页有镜渊入口');
click({ act: 'show-profile' });
check(G.state.view === 'profile' && els.app.innerHTML.includes('战绩'), '战绩页渲染');
click({ act: 'back-title' });

click({ act: 'new-run' });
check(G.state.view === 'setup' && els.app.innerHTML.includes('择一命格'), '命格三选一界面');
check(G.state.setup.destinies.length === 3 && G.state.setup.relics.length === 3, '随机三选一内容');
click({ act: 'begin-run' });
check(G.state.view === 'setup', '未选命格不可启程');
click({ act: 'pick-destiny', destiny: G.state.setup.destinies[0] });
click({ act: 'pick-relic', relic: G.state.setup.relics[0] });
click({ act: 'begin-run' });
check(G.state.view === 'map' && els.app.innerHTML.includes('青丘山林'), '进入地图');
check(els.app.innerHTML.includes('<svg'), '地图 SVG 渲染');
check(G.state.run.affixes.length >= 1, '天象已抽取');
check(els.app.innerHTML.includes('tag-chip'), '天象/命格标签渲染');

// 点击第一个可用节点
const first = G.state.run.map.available[0];
click({ node: String(first) });
check(G.state.view === 'battle', '进入战斗');
check(els.app.innerHTML.includes('结束回合'), '战斗 UI 渲染');

let played = 0;
for (let i = 0; i < 10; i++) {
  const idx = G.state.battle.hand.findIndex(c => G.canPlayCard(G.state.battle, c));
  if (idx < 0) break;
  click({ handIndex: String(idx), enemy: G.state.battle.enemies[0].uid });
  played++;
  if (G.state.view !== 'battle') break;
}
check(played > 0, '成功打出卡牌');
if (G.state.view === 'battle') click({ act: 'end-turn' });
check(['battle', 'reward', 'ending'].includes(G.state.view), '结束回合流程正常');

// 存档读档
check(!!store[G.CONFIG.SAVE_KEY], '自动存档已写入');
const saved = JSON.parse(store[G.CONFIG.SAVE_KEY]);
check(saved.run && saved.run.deck.length === 10, '存档内容完整');
click({ act: 'new-run' });
store[G.CONFIG.SAVE_KEY] = JSON.stringify(saved);
click({ act: 'continue' });
check(G.state.run.seed === saved.run.seed, '读档恢复一致');

// 强制进入各面板渲染检查
for (const view of ['shop', 'event', 'rest', 'treasure', 'reward', 'ending']) {
  G.state.view = view;
  if (view === 'shop') G.state.shop = {
    cards: [{ id: 'tail_strike', rarity: 'common', sold: false }],
    relics: [{ id: 'bone_flute', sold: false }],
    services: { remove: false, heal: false, upgrade: false, purify: false }
  };
  if (view === 'event') G.state.event = G.EVENTS[0];
  if (view === 'reward') G.state.reward = { gold: 30, relic: null, cards: ['tail_strike', 'focus', 'cloud_screen'], claimed: false, nodeType: 'battle' };
  G.UI.render();
  check(els.app.innerHTML.length > 200, `${view} 面板渲染`);
}
check(els.app.innerHTML.includes('段位分'), '结算页显示段位分');

// 商店购买与服务（金币有限，不可白嫖）
G.state.view = 'shop';
G.state.shop = {
  cards: [{ id: 'tail_strike', rarity: 'common', sold: false }],
  relics: [{ id: 'bone_flute', sold: false }],
  services: { remove: false, heal: false, upgrade: false, purify: false }
};
const gold0 = G.state.run.gold;
const p0 = G.priceFor('common');
check(Number.isFinite(p0) && p0 > 0, '卡牌价格有效');
// 折扣叠加回归：古铜铃 20% + 市印 12% = 32% off（而非变成 1 元）
G.state.run.relics.push('bronze_bell', 'merchant_seal');
check(G.priceFor('common') === Math.round(48 * 0.68), '遗物折扣正确叠加');
G.state.run.relics.splice(-2, 2);
click({ shopCard: '0' });
check(G.state.run.gold === gold0 - p0, '购买卡牌正确扣费');
click({ shopCard: '0' });
check(G.state.run.gold === gold0 - p0, '已售卡牌不可重复购买');
const pRelic = G.priceFor('relic');
G.state.run.gold = pRelic - 1;
click({ shopRelic: '0' });
check(G.state.shop.relics[0].sold === false && G.state.run.gold === pRelic - 1, '金币不足不可购买遗物');

// 镜渊无尽流程
click({ act: 'new-endless' });
check(G.state.view === 'setup' && G.state.setup.mode === 'endless', '镜渊定命界面');
click({ act: 'pick-destiny', destiny: G.state.setup.destinies[0] });
click({ act: 'pick-relic', relic: G.state.setup.relics[0] });
click({ act: 'begin-run' });
check(G.state.view === 'endless' && G.state.run.mode === 'endless', '进入镜渊路线图');
check(els.app.innerHTML.includes('endless-map-svg') && els.app.innerHTML.includes('收手归丘'), '镜渊分支路线图与收手按钮渲染');
check(G.endlessAvailable(G.state.run.seed, 1, null).length === 3, '镜渊首层 3 个分支');
// 检验 25 层 DAG 全可达
for (let L = 1; L < 25; L++) {
  const a = G.endlessLayerNodes(G.state.run.seed, L);
  const b = G.endlessLayerNodes(G.state.run.seed, L + 1);
  G.endlessEdges(G.state.run.seed, L, a, b);
  const hit = new Set(a.flatMap(n => n.next));
  check(hit.size === b.length, `镜渊第 ${L}→${L + 1} 层全可达`);
}
click({ endlessCol: '0' });
check(['battle', 'shop', 'event', 'rest', 'treasure'].includes(G.state.view), '镜渊路线节点可进入');
check(G.state.run.floor === 1 && G.state.run.endlessLayer === 2 && G.state.run.endlessPath.length === 1, '镜渊进度推进');
G.state.view = 'endless';
click({ act: 'endless-retire' });
check(G.state.view === 'ending' && G.state.settleInfo.gain > 0, '收手结算段位分');
check(G.state.profile.tier === G.META.tierOf(G.state.profile.rankPoints).id, '段位晋升同步到档案');

console.log('UI flow errors:', errs);
process.exit(errs ? 1 : 0);
