/* 主流程：状态机 / 节点 / 商店 / 事件 / 存档 / 交互 */
(function (global) {
  'use strict';
  const G = global.SHANHAI = global.SHANHAI || {};
  const U = G.UI;
  const S = G.state = { view: 'title', run: null, battle: null, shop: null, event: null, reward: null, targetUid: null, selectedHandIndex: null, pendingBattleEnd: null, ending: null };

  function save() {
    if (!S.run) return;
    try {
      localStorage.setItem(G.CONFIG.SAVE_KEY, JSON.stringify({
        run: S.run, view: S.view === 'title' ? 'map' : S.view,
        battle: S.battle, shop: S.shop, event: S.event, reward: S.reward, ending: S.ending
      }));
    } catch (e) { /* 存档失败不阻塞游戏 */ }
  }
  function load() {
    try { return JSON.parse(localStorage.getItem(G.CONFIG.SAVE_KEY) || 'null'); } catch (e) { return null; }
  }
  function render() { U.render(); save(); }
  const r = () => G.rng((S.run.seed + S.run.act * 7919 + S.run.floor * 131 + Date.now()) >>> 0);

  G.toast = U.toast;

  G.addCard = function (run, id) {
    if (!G.CARD_MAP[id]) return;
    run.deck.push(id);
    U.toast('获得卡牌：' + G.CARD_MAP[id].name);
  };
  G.hurtPlayer = function (run, n) {
    run.hp = Math.max(0, run.hp - n);
    if (run.hp <= 0) { S.view = 'ending'; S.ending = 'lost'; render(); }
  };
  G.startBattle = function (run, opts = {}) {
    S.battle = G.createBattle(run, Object.assign({ nodeType: opts.forceTier || 'normal', salt: Date.now() % 100000 }, opts));
    S.view = 'battle';
    S.reward = null;
    const alive = S.battle.enemies.filter(e => !e.dead);
    S.targetUid = alive[0] && alive[0].uid;
    render();
  };
  G.gainRandomRelic = function (run) {
    const owned = new Set(run.relics);
    const pool = G.RELICS.filter(x => !owned.has(x.id) && !x.starter);
    if (!pool.length) { run.gold += 100; U.toast('遗物已集齐，改得 ¥100'); return; }
    const rel = G.pick(pool, r());
    run.relics.push(rel.id);
    G.relicHook(run, 'onGain', { run });
    U.toast('获得遗物：' + rel.name);
  };
  G.randomCard = function (run, rarity) {
    const pool = G.CARDS.filter(c => c.rarity === rarity);
    return G.pick(pool, r()).id;
  };

  G.openRemoveCard = function (run) {
    U.modalCardPicker('移除一张牌', run.deck.map((s, i) => G.inst(s, i)), idx => {
      const removed = run.deck.splice(idx, 1)[0];
      U.toast('已移除：' + G.CARD_MAP[G.inst(removed).id].name);
      render();
    }, { hint: '从牌组中永久移除一张牌' });
  };
  G.openUpgradeCard = function (run) {
    const candidates = run.deck.map((s, i) => ({ s, i })).filter(o => !o.s.endsWith('+'));
    if (!candidates.length) { U.toast('没有可升级的牌'); return; }
    U.modalCardPicker('升级一张牌', candidates.map(o => G.inst(o.s, o.i)), idx => {
      const realIdx = candidates[idx].i;
      run.deck[realIdx] = run.deck[realIdx] + '+';
      U.toast('已升级：' + G.CARD_MAP[G.inst(run.deck[realIdx]).id].name + '+');
      render();
    }, { hint: '升级后数值提升，本局有效' });
  };
  G.openTransformCard = function (run, newId) {
    const candidates = run.deck.map((s, i) => ({ s, i })).filter(o => G.CARD_MAP[G.inst(o.s).id].rarity === 'starter');
    if (!candidates.length) { U.toast('没有初始牌可替换'); return; }
    U.modalCardPicker('选择要替换的初始牌', candidates.map(o => G.inst(o.s, o.i)), idx => {
      run.deck[candidates[idx].i] = newId;
      U.toast('已替换为：' + G.CARD_MAP[newId].name);
      render();
    }, { hint: '替换为「画皮幻术」' });
  };

  function startRun() {
    const seed = (Date.now() % 1000000000) >>> 0;
    S.run = {
      seed, act: 1, floor: 0, hp: G.CONFIG.START_HP, maxHp: G.CONFIG.START_HP,
      gold: 99, deck: G.STARTER_DECK.slice(), relics: [G.STARTER_RELIC],
      removals: 0, permanentStrength: 0, map: G.generateMap(1, seed),
      stats: { battlesWon: 0, cardsPlayed: 0, elitesKilled: 0 }
    };
    S.battle = null; S.shop = null; S.event = null; S.reward = null; S.ending = null;
    S.view = 'map'; S.targetUid = null; S.selectedHandIndex = null;
    render();
  }

  function enterNode(node) {
    const run = S.run;
    run.map.currentId = node.id;
    run.map.available = node.next.slice();
    node.visited = true;
    run.floor = node.row + 1;
    S.selectedHandIndex = null;
    S.reward = null; S.shop = null; S.event = null;
    if (['battle', 'elite', 'boss'].includes(node.type)) {
      S.battle = G.createBattle(run, { nodeType: node.type, salt: node.id });
      S.view = 'battle';
      const alive = S.battle.enemies.filter(e => !e.dead);
      S.targetUid = alive[0] && alive[0].uid;
    } else if (node.type === 'shop') {
      makeShop(); S.view = 'shop';
    } else if (node.type === 'event') {
      S.event = G.pick(G.EVENTS, r()); S.view = 'event';
    } else if (node.type === 'rest') {
      S.view = 'rest';
    } else if (node.type === 'treasure') {
      S.view = 'treasure';
    }
    render();
  }

  function makeShop() {
    const run = S.run;
    const owned = new Set(run.relics);
    const relicPool = G.RELICS.filter(x => !owned.has(x.id) && !x.starter);
    const relics = [];
    while (relics.length < 2 && relicPool.length) {
      const i = Math.floor(r() * relicPool.length);
      relics.push({ id: relicPool.splice(i, 1)[0].id, price: 150, sold: false });
    }
    const cards = [];
    for (let i = 0; i < 5; i++) {
      const rarity = G.pickWeighted({ common: 58, uncommon: 32, rare: 10 }, r());
      const id = G.randomCard(run, rarity);
      cards.push({ id, price: { common: 48, uncommon: 74, rare: 112 }[rarity], sold: false });
    }
    S.shop = { cards, relics, removed: false };
  }

  function makeReward(opts = {}) {
    const run = S.run;
    const gold = opts.gold != null ? opts.gold : 22 + Math.floor(r() * 16) + (opts.nodeType === 'elite' ? 30 : 0) + (opts.nodeType === 'boss' ? 60 : 0);
    run.gold += gold;
    let relic = null;
    if (opts.nodeType === 'elite' || opts.nodeType === 'boss') {
      const owned = new Set(run.relics);
      const pool = G.RELICS.filter(x => !owned.has(x.id) && !x.starter);
      if (pool.length) {
        relic = G.pick(pool, r()).id;
        run.relics.push(relic);
        G.relicHook(run, 'onGain', { run });
      }
    }
    const cards = [];
    for (let i = 0; i < 3; i++) {
      const rarity = G.pickWeighted({ common: 55, uncommon: 33, rare: 12 }, r());
      cards.push(G.randomCard(run, rarity));
    }
    S.reward = { gold, relic, cards, claimed: false, nodeType: opts.nodeType, title: opts.title || '战利品', lead: opts.lead || '妖气散尽，拾取战利品以继续前行。' };
    S.view = 'reward';
  }

  function advanceAct() {
    const run = S.run;
    if (run.act >= G.CONFIG.ACTS) {
      S.view = 'ending'; S.ending = 'win'; S.battle = null; render(); return;
    }
    run.act++;
    run.floor = 0;
    run.hp = Math.min(run.maxHp, run.hp + Math.round(run.maxHp * 0.25));
    run.map = G.generateMap(run.act, run.seed + run.act * 37);
    S.battle = null; S.reward = null; S.view = 'map';
    U.toast(G.ACT_INFO[run.act - 1].name);
    render();
  }

  G.onBattleEnd = function (result) {
    S.pendingBattleEnd = result;
  };

  function resolveBattleEnd() {
    const res = S.pendingBattleEnd;
    S.pendingBattleEnd = null;
    if (!res) return false;
    const run = S.run, nodeType = S.battle && S.battle.nodeType || 'battle';
    if (res === 'lost') {
      S.view = 'ending'; S.ending = 'lost'; S.battle = null; render(); return true;
    }
    run.stats.battlesWon++;
    if (S.battle.eventRewardGold) run.gold += S.battle.eventRewardGold;
    if (nodeType === 'elite') {
      run.stats.elitesKilled++;
      run.gold += G.relicHook(run, 'eliteWin', { run });
    }
    const isBoss = nodeType === 'boss';
    makeReward({
      nodeType,
      title: isBoss ? '首领已伏 · ' + G.ENEMY_MAP[G.ACT_INFO[run.act - 1].boss].name : '战斗胜利',
      lead: isBoss ? '山海震颤，首领化为墨烟。择一符牌，继续深入下一重天地。' : '妖气散尽，拾取战利品以继续前行。'
    });
    S.battle = null;
    render();
    return true;
  }

  function playCardAt(handIndex, targetUid) {
    const B = S.battle, run = S.run;
    const ok = G.playCard(B, run, handIndex, targetUid);
    if (ok) {
      run.stats.cardsPlayed++;
      if (B.result) { resolveBattleEnd(); return; }
      S.selectedHandIndex = null;
      const alive = B.enemies.filter(e => !e.dead);
      if (!alive.some(e => e.uid === S.targetUid)) S.targetUid = alive[0] && alive[0].uid;
      render();
    }
  }

  function handleClick(e) {
    const t = e.target;
    const actEl = t.closest('[data-act]');
    const act = actEl && actEl.dataset.act;

    if (act === 'new-run') { startRun(); return; }
    if (act === 'continue') {
      const d = load(); if (!d || !d.run) { startRun(); return; }
      S.run = d.run; S.battle = d.battle || null; S.shop = d.shop || null;
      S.event = d.event || null; S.reward = d.reward || null; S.ending = d.ending || null;
      S.view = d.view || 'map'; S.targetUid = null; S.selectedHandIndex = null;
      U.toast('已读取上次旅程'); render(); return;
    }
    if (act === 'title-info') {
      U.modalCardPicker('玩法说明', [], () => {}, { hint: '' });
      document.querySelector('.modal').innerHTML = `<h3>玩法说明</h3>
        <p style="line-height:1.9">你是青丘九尾狐，每回合拥有 3 点灵力、抽取 5 张牌。打出攻击与技能牌击败敌人，观察敌人头顶的意图预告来安排护甲与输出。</p>
        <p style="line-height:1.9">三幕分支地图：普通战、精英、首领、商店、营火、奇遇与宝箱。战斗中可获得金币、遗物与新牌，并可在营火或商店升级、移除卡牌。进度自动保存在本机浏览器。</p>
        <div class="panel-actions"><button class="btn primary" data-act="close-modal">明白了</button></div>`;
      document.getElementById('overlay').onclick = ev => { if (ev.target.closest('[data-act="close-modal"]')) U.closeModal(); };
      return;
    }
    if (act === 'view-deck') {
      U.modalCardPicker('当前牌组（' + S.run.deck.length + ' 张）',
        S.run.deck.map((s, i) => G.inst(s, i)), () => {}, { hint: '带 + 的牌为已升级版本' });
      document.querySelector('[data-act="close-modal"]').onclick = () => U.closeModal();
      return;
    }
    if (act === 'pile-draw' || act === 'pile-discard' || act === 'pile-exhaust') {
      const key = act === 'pile-draw' ? 'drawPile' : act === 'pile-discard' ? 'discardPile' : 'exhaustPile';
      U.modalCardPicker({ 'pile-draw': '抽牌堆', 'pile-discard': '弃牌堆', 'pile-exhaust': '消耗堆' }[act],
        S.battle[key], () => {}, { hint: '顺序为当前牌堆顺序' });
      document.querySelector('[data-act="close-modal"]').onclick = () => U.closeModal();
      return;
    }
    if (act === 'close-modal') { U.closeModal(); return; }

    const nodeEl = t.closest('[data-node]');
    if (nodeEl) {
      const id = +nodeEl.dataset.node;
      const node = S.run.map.nodes.find(n => n.id === id);
      if (node && S.run.map.available.includes(id)) enterNode(node);
      else U.toast('只能前往发光的可达节点');
      return;
    }

    // 战斗交互
    if (S.view === 'battle') {
      const cardEl = t.closest('[data-hand-index]');
      if (cardEl && cardEl.dataset.handIndex !== '') {
        const idx = +cardEl.dataset.handIndex;
        const B = S.battle, card = B.hand[idx], def = G.CARD_MAP[card.id];
        if (!G.canPlayCard(B, card)) { U.toast('灵力不足或此牌无法打出'); return; }
        const alive = B.enemies.filter(e => !e.dead);
        if (def.target === 'enemy' && alive.length > 1) {
          S.selectedHandIndex = idx;
          S.targetUid = alive[0].uid;
          U.toast('请点击要攻击的敌人');
          render();
        } else playCardAt(idx, alive[0] && alive[0].uid);
        return;
      }
      const enemyEl = t.closest('[data-enemy]');
      if (enemyEl) {
        const uid = enemyEl.dataset.enemy;
        if (S.selectedHandIndex != null) {
          playCardAt(S.selectedHandIndex, uid);
        } else {
          S.targetUid = uid; render();
        }
        return;
      }
      if (act === 'end-turn') {
        G.endTurn(S.battle, S.run);
        if (resolveBattleEnd()) return;
        S.selectedHandIndex = null;
        render();
        return;
      }
    }

    // 商店
    if (S.view === 'shop') {
      const mul = 1 - G.relicHook(S.run, 'shopPrice', { run: S.run });
      const cEl = t.closest('[data-shop-card]');
      if (cEl) {
        const item = S.shop.cards[+cEl.dataset.shopCard];
        const price = Math.round(item.price * mul);
        if (item.sold) return;
        if (S.run.gold < price) { U.toast('金币不足'); return; }
        S.run.gold -= price; item.sold = true; G.addCard(S.run, item.id); render(); return;
      }
      const rEl = t.closest('[data-shop-relic]');
      if (rEl) {
        const item = S.shop.relics[+rEl.dataset.shopRelic];
        const price = Math.round(item.price * mul);
        if (item.sold) return;
        if (S.run.gold < price) { U.toast('金币不足'); return; }
        S.run.gold -= price; item.sold = true;
        S.run.relics.push(item.id); G.relicHook(S.run, 'onGain', { run: S.run });
        U.toast('获得遗物：' + G.RELIC_MAP[item.id].name); render(); return;
      }
      if (act === 'shop-remove') {
        const price = Math.round((75 + S.run.removals * 25) * mul);
        if (S.run.gold < price) { U.toast('金币不足'); return; }
        S.run.gold -= price; S.run.removals++; S.shop.removed = true;
        G.openRemoveCard(S.run); return;
      }
    }

    // 事件
    const choiceEl = t.closest('[data-event-choice]');
    if (choiceEl && S.view === 'event') {
      const choice = S.event.choices[+choiceEl.dataset.eventChoice];
      choice.effect(G, S.run);
      if (S.view === 'event') { S.view = 'map'; S.event = null; render(); }
      return;
    }

    // 营火
    if (act === 'rest-heal') {
      const n = Math.round(S.run.maxHp * 0.3);
      S.run.hp = Math.min(S.run.maxHp, S.run.hp + n);
      U.toast('回复 ' + n + ' 点生命'); S.view = 'map'; render(); return;
    }
    if (act === 'rest-upgrade') { G.openUpgradeCard(S.run); return; }
    if (act === 'rest-smith') { S.run.maxHp += 6; S.run.hp = Math.min(S.run.maxHp, S.run.hp + 6); U.toast('最大生命 +6'); S.view = 'map'; render(); return; }

    // 宝箱
    if (act === 'treasure-open') { G.gainRandomRelic(S.run); S.view = 'map'; render(); return; }
    if (act === 'treasure-gold') { S.run.gold += 65; U.toast('获得 ¥65'); S.view = 'map'; render(); return; }

    // 奖励
    const rwEl = t.closest('[data-reward-card]');
    if (rwEl && S.view === 'reward') {
      const cid = S.reward.cards[+rwEl.dataset.rewardCard];
      G.addCard(S.run, cid);
      S.reward.claimed = true; render(); return;
    }
    if (act === 'reward-skip' && S.view === 'reward') { S.reward.claimed = true; render(); return; }

    if (act === 'leave-node') {
      if (S.view === 'reward' && S.reward && S.reward.nodeType === 'boss') { advanceAct(); return; }
      S.view = 'map'; render(); return;
    }
  }

  document.addEventListener('click', handleClick);
  U.bindFX();
  U.render();
})(window);
