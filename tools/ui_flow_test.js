/* UI 流程集成测试（轻量 DOM 桩）：验证标题→地图→战斗→奖励→商店→事件→存档全链路 */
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
      if (sel === '[data-act]' && attrs.act !== undefined) return this;
      if (sel === '[data-node]' && attrs.node !== undefined) return this;
      if (sel === '[data-hand-index]' && attrs.handIndex !== undefined) return this;
      if (sel === '[data-enemy]' && attrs.enemy !== undefined) return this;
      if (sel === '[data-event-choice]' && attrs.eventChoice !== undefined) return this;
      if (sel === '[data-reward-card]' && attrs.rewardCard !== undefined) return this;
      if (sel === '[data-shop-card]' && attrs.shopCard !== undefined) return this;
      if (sel === '[data-shop-relic]' && attrs.shopRelic !== undefined) return this;
      if (sel === '[data-pick-index]' && attrs.pickIndex !== undefined) return this;
      return null;
    }
  };
  listeners.click({ target: el });
}

check(els.app.innerHTML.includes('开启新旅程'), '标题页渲染');
click({ act: 'new-run' });
check(G.state.view === 'map' && els.app.innerHTML.includes('青丘山林'), '进入地图');
check(els.app.innerHTML.includes('<svg'), '地图 SVG 渲染');

// 点击第一个可用节点
const first = G.state.run.map.available[0];
click({ node: String(first) });
check(G.state.view === 'battle', '进入战斗');
check(els.app.innerHTML.includes('结束回合'), '战斗 UI 渲染');

// 打出第一张可用牌，结束回合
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
check(G.state.view === 'battle' || G.state.view === 'reward' || G.state.view === 'ending', '结束回合流程正常');

// 存档读档
check(!!store[G.CONFIG.SAVE_KEY], '自动存档已写入');
const saved = JSON.parse(store[G.CONFIG.SAVE_KEY]);
check(saved.run && saved.run.deck.length === 10, '存档内容完整');
click({ act: 'new-run' });
store[G.CONFIG.SAVE_KEY] = JSON.stringify(saved);
click({ act: 'continue' });
check(G.state.run.seed === saved.run.seed, '读档恢复一致');

// 强制进入商店/事件/营火/宝箱/奖励面板渲染检查
for (const view of ['shop', 'event', 'rest', 'treasure', 'reward', 'ending']) {
  G.state.view = view;
  if (view === 'shop') G.state.shop = { cards: [{ id: 'tail_strike', price: 48, sold: false }], relics: [{ id: 'bone_flute', price: 140, sold: false }], removed: false };
  if (view === 'event') G.state.event = G.EVENTS[0];
  if (view === 'reward') G.state.reward = { gold: 30, relic: null, cards: ['tail_strike', 'focus', 'cloud_screen'], claimed: false, nodeType: 'battle' };
  G.UI.render();
  check(els.app.innerHTML.length > 200, `${view} 面板渲染`);
}
console.log('UI flow errors:', errs);
process.exit(errs ? 1 : 0);
