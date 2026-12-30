/* 主流程：状态机 / 段位 / 命格 / 经济 / 商店 / 事件 / 镜渊无尽 / 存档 */
(function (global) {
  'use strict';
  const G = global.SHANHAI = global.SHANHAI || {};
  const M = G.META, U = G.UI;
  const S = G.state = {
    view: 'title', run: null, battle: null, shop: null, event: null, reward: null,
    targetUid: null, selectedHandIndex: null, pendingBattleEnd: null, ending: null,
    profile: M.loadProfile(), setup: null, endlessChoices: null, settleInfo: null
  };

  function save() {
    if (!S.run) { M.saveProfile(S.profile); return; }
    try {
      localStorage.setItem(G.CONFIG.SAVE_KEY, JSON.stringify({
        run: S.run, view: S.view === 'title' || S.view === 'setup' || S.view === 'profile' ? 'map' : S.view,
        battle: S.battle, shop: S.shop, event: S.event, reward: S.reward,
        endlessChoices: S.endlessChoices, ending: S.ending
      }));
    } catch (e) {}
    M.saveProfile(S.profile);
  }
  function load() {
    try { return JSON.parse(localStorage.getItem(G.CONFIG.SAVE_KEY) || 'null'); } catch (e) { return null; }
  }
  function render() { U.render(); save(); }
  let _rc = 0;
  const r = () => G.rng((S.run.seed + S.run.act * 7919 + S.run.floor * 131 + (_rc++) * 2654435761) >>> 0)();
  const tier = () => M.TIER_MAP[(S.run && S.run.tier) || S.profile.tier] || M.TIERS[0];

  G.toast = U.toast;

  // ---------- 通用辅助 ----------
  G.addCard = function (run, id) {
    if (!G.CARD_MAP[id]) return;
    run.deck.push(id);
    U.toast('获得卡牌：' + G.CARD_MAP[id].name);
  };
  G.hurtPlayer = function (run, n) {
    run.hp = Math.max(0, run.hp - n);
    if (run.hp <= 0) endRun(false);
  };
  G.gainRandomRelic = function (run) {
    const owned = new Set(run.relics);
    const pool = G.RELICS.filter(x => !owned.has(x.id) && !x.starter);
    if (!pool.length) { run.gold += 100; U.toast('遗物已集齐，改得 ¥100'); return; }
    const rel = G.pick(pool, r);
    run.relics.push(rel.id);
    G.relicHook(run, 'onGain', { run });
    U.toast('获得遗物：' + rel.name);
    checkAchievements(run);
  };
  G.randomCard = function (run, rarity) {
    const pool = G.CARDS.filter(c => c.rarity === rarity);
    return pool.length ? G.pick(pool, r).id : 'tail_strike';
  };
  G.goldFor = function (kind) {
    const run = S.run;
    const base = (M.GOLD_BY_ACT[kind] || M.GOLD_BY_ACT.battle)[M.actIndex(run.act)];
    const mul = 1 + tier().goldBonus + M.hook(run, 'gold', { run });
    const val = Math.round(base * mul);
    return Number.isFinite(val) ? Math.max(1, val) : base;
  };
  G.priceFor = function (kind, extra) {
    const run = S.run;
    const discount = 1 - G.relicHook(run, 'shopPrice', { run });
    const arr = M.SHOP_PRICES[kind];
    const base = arr ? arr[M.actIndex(run.act)] : (extra || 50);
    const val = Math.round(base * discount);
    return Number.isFinite(val) ? Math.max(1, val) : base;
  };

  G.openRemoveCard = function (run, rewardAfter, onDone) {
    U.modalCardPicker('移除一张牌', run.deck.map((s, i) => G.inst(s, i)), idx => {
      const removed = run.deck.splice(idx, 1)[0];
      U.toast('已移除：' + G.CARD_MAP[G.inst(removed).id].name);
      if (rewardAfter) G.addCard(run, rewardAfter);
      if (onDone) onDone();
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
  G.purifyCurses = function (run) {
    const before = run.deck.length;
    run.deck = run.deck.filter(s => G.CARD_MAP[G.inst(s).id].type !== 'curse');
    const n = before - run.deck.length;
    U.toast(n ? `净化了 ${n} 张诅咒牌` : '牌组中没有诅咒牌');
    render();
  };

  // ---------- 段位结算与成就 ----------
  function checkAchievements(run) {
    const p = S.profile;
    const unlock = id => {
      const a = M.grantAchievement(p, id);
      if (a) U.toast('成就达成：' + a.name);
    };
    if (p.totalBattles >= 1) unlock('first_blood');
    if (p.totalBattles >= 50) unlock('battles_50');
    if (p.totalCardsPlayed >= 500) unlock('cards_500');
    if (p.totalBurnApplied >= 200) unlock('burn_200');
    if (p.bestEndless >= 10) unlock('endless_10');
    if (p.bestEndless >= 30) unlock('endless_30');
    if (M.tierOf(p.rankPoints).index >= M.TIER_MAP.gold.index) unlock('tier_gold');
    if (M.tierOf(p.rankPoints).index >= M.TIER_MAP.peerless.index) unlock('tier_peerless');
    if (run) {
      if (run.relics.length >= 10) unlock('relics_10');
      if (run.streak >= 5 || p.bestStreak >= 5) unlock('streak_5');
    }
  }

  function settleRun(won, retired) {
    const run = S.run;
    if (!run || run.settled) return;
    run.settled = true;
    const p = S.profile;
    const before = M.tierOf(p.rankPoints);
    const gain = Math.round(
      run.floor * 8 + run.stats.battlesWon * 6 + run.stats.elitesKilled * 15 +
      run.stats.bossesKilled * 30 + (won ? 120 : 0) +
      (run.mode === 'endless' ? run.floor * 12 : 0)
    );
    p.rankPoints += gain;
    p.totalRuns++;
    if (won) p.totalWins++;
    p.totalBattles += run.stats.battlesWon;
    p.totalCardsPlayed += run.stats.cardsPlayed;
    p.bestAct = Math.max(p.bestAct, run.act);
    p.bestFloor = Math.max(p.bestFloor, run.floor);
    if (run.mode === 'endless') p.bestEndless = Math.max(p.bestEndless, run.floor);
    p.bestStreak = Math.max(p.bestStreak, run.streak || 0);
    p.history.unshift({ ts: Date.now(), mode: run.mode, act: run.act, floor: run.floor, won: !!won, retired: !!retired, gain, tier: before.name });
    p.history = p.history.slice(0, 10);
    const after = M.tierOf(p.rankPoints);
    p.tier = after.id;
    S.settleInfo = { gain, before, after, promoted: after.index > before.index };
    if (won) { const a = M.grantAchievement(p, 'run_win'); if (a) U.toast('成就达成：' + a.name); }
    checkAchievements(run);
    M.saveProfile(p);
    return S.settleInfo;
  }

  function endRun(won, retired) {
    settleRun(won, retired);
    S.ending = won ? 'win' : 'lost';
    S.view = 'ending';
    S.battle = null;
    render();
  }

  // ---------- 新旅程：命格 + 起始遗物三选一 ----------
  function startSetup(mode) {
    const seed = (Date.now() % 1000000000) >>> 0;
    const rr = G.rng(seed + 77);
    const dests = [];
    while (dests.length < 3) { const d = G.pick(M.DESTINIES, rr); if (!dests.includes(d.id)) dests.push(d.id); }
    const relicPool = G.RELICS.filter(x => !x.starter);
    const relics = [];
    while (relics.length < 3) { const d = G.pick(relicPool, rr); if (!relics.includes(d.id)) relics.push(d.id); }
    S.setup = { mode, seed, destinies: dests, relics, destiny: null, relic: null };
    S.view = 'setup';
    render();
  }

  function beginRun() {
    const su = S.setup;
    if (!su || !su.destiny || !su.relic) { U.toast('请先选一个命格与一件起始遗物'); return; }
    const p = S.profile, t = M.tierOf(p.rankPoints);
    const seed = su.seed;
    const rr = G.rng(seed + 999);
    const affixes = M.rollAffixes(t, seed, t.affixCount);
    let maxHp = G.CONFIG.START_HP;
    if (su.destiny === 'dest_iron') maxHp += 12;
    if (affixes.includes('blood_moon')) maxHp = Math.round(maxHp * 0.9);
    const relics = [G.STARTER_RELIC, su.relic];
    if (t.extraRelic > 0) {
      const owned = new Set(relics);
      const pool = G.RELICS.filter(x => !owned.has(x.id) && !x.starter);
      for (let i = 0; i < t.extraRelic && pool.length; i++) relics.push(pool.splice(Math.floor(rr() * pool.length), 1)[0].id);
    }
    S.run = {
      seed, tier: t.id, mode: su.mode, destiny: su.destiny, affixes,
      act: 1, floor: 0, hp: maxHp, maxHp, gold: 99,
      deck: G.STARTER_DECK.slice(), relics, removals: 0, permanentStrength: 0,
      streak: 0, settled: false,
      map: su.mode === 'story' ? G.generateMap(1, seed) : null,
      stats: { battlesWon: 0, cardsPlayed: 0, elitesKilled: 0, bossesKilled: 0 }
    };
    S.battle = null; S.shop = null; S.event = null; S.reward = null;
    S.ending = null; S.settleInfo = null; S.targetUid = null; S.selectedHandIndex = null;
    S.endlessChoices = su.mode === 'endless' ? rollEndlessChoices() : null;
    S.view = su.mode === 'endless' ? 'endless' : 'map';
    S.setup = null;
    render();
  }

  function rollEndlessChoices() {
    const layer = S.run.floor + 1;
    if (layer % 10 === 0) return [{ type: 'boss', label: '镜渊首领', icon: '首领' }];
    const rr = G.rng(S.run.seed + layer * 31337);
    const pool = ['battle', 'battle', 'event', 'shop', 'rest', 'elite'];
    if (layer % 5 === 0) return [{ type: 'elite', label: '镜渊精英', icon: '精英' }, { type: 'rest', label: '镜边营火', icon: '营火' }];
    const out = [];
    while (out.length < 3) { const t = G.pick(pool, rr); if (!out.includes(t)) out.push(t); }
    return out.map(type => ({ type, label: U.NODE[type].name, icon: U.NODE[type].icon }));
  }

  // ---------- 节点进入 ----------
  function enterNode(node, fromEndless) {
    const run = S.run;
    if (!fromEndless) {
      run.map.currentId = node.id;
      run.map.available = node.next.slice();
      node.visited = true;
      run.floor = node.row + 1;
    } else {
      run.floor++;
      run.act = ((run.floor - 1) % 3) + 1;
    }
    S.selectedHandIndex = null;
    S.reward = null; S.shop = null; S.event = null;
    if (['battle', 'elite', 'boss'].includes(node.type)) {
      S.battle = G.createBattle(run, { nodeType: node.type, salt: (node.id || run.floor) * 17 });
      S.view = 'battle';
      const alive = S.battle.enemies.filter(e => !e.dead);
      S.targetUid = alive[0] && alive[0].uid;
    } else if (node.type === 'shop') {
      makeShop(); S.view = 'shop';
    } else if (node.type === 'event') {
      S.event = G.pick(G.EVENTS, r); S.view = 'event';
    } else if (node.type === 'rest') {
      S.view = 'rest';
    } else if (node.type === 'treasure') {
      S.view = 'treasure';
    }
    render();
  }

  function makeShop() {
    const run = S.run, owned = new Set(run.relics);
    const relicPool = G.RELICS.filter(x => !owned.has(x.id) && !x.starter);
    const relics = [];
    while (relics.length < 2 && relicPool.length) {
      relics.push({ id: relicPool.splice(Math.floor(r() * relicPool.length), 1)[0].id, sold: false });
    }
    const cards = [];
    for (let i = 0; i < 5; i++) {
      const rarity = G.pickWeighted({ common: 55, uncommon: 33, rare: 12 }, r);
      cards.push({ id: G.randomCard(run, rarity), rarity, sold: false });
    }
    S.shop = { cards, relics, services: { remove: false, heal: false, upgrade: false, purify: false } };
  }

  function makeReward(opts = {}) {
    const run = S.run;
    const gold = opts.gold != null ? opts.gold : G.goldFor(opts.nodeType || 'battle');
    run.gold += gold;
    let relic = null;
    if (opts.nodeType === 'elite' || opts.nodeType === 'boss') {
      const owned = new Set(run.relics);
      const pool = G.RELICS.filter(x => !owned.has(x.id) && !x.starter);
      if (pool.length) {
        relic = G.pick(pool, r).id;
        run.relics.push(relic);
        G.relicHook(run, 'onGain', { run });
      }
    }
    const n = tier().rewardCards;
    const cards = [];
    for (let i = 0; i < n; i++) {
      const rarity = G.pickWeighted({ common: 52, uncommon: 34, rare: 14 }, r);
      cards.push(G.randomCard(run, rarity));
    }
    S.reward = {
      gold, relic, cards, claimed: false, nodeType: opts.nodeType,
      title: opts.title || '战利品', lead: opts.lead || '妖气散尽，拾取战利品以继续前行。'
    };
    S.view = 'reward';
  }

  function leaveNode() {
    const run = S.run;
    if (run.mode === 'endless') {
      S.endlessChoices = rollEndlessChoices();
      S.view = 'endless';
      render();
      return;
    }
    if (S.view === 'reward' && S.reward && S.reward.nodeType === 'boss') {
      if (run.act >= G.CONFIG.ACTS) { endRun(true); return; }
      run.act++;
      run.floor = 0;
      run.hp = Math.min(run.maxHp, run.hp + Math.round(run.maxHp * 0.25));
      run.map = G.generateMap(run.act, run.seed + run.act * 37);
      run.stats.bossesKilled++;
      if (run.act === 2) { const a = M.grantAchievement(S.profile, 'act1_clear'); if (a) U.toast('成就达成：' + a.name); }
      S.battle = null; S.reward = null; S.view = 'map';
      U.toast(G.ACT_INFO[run.act - 1].name + '（金币与商店价格已按幕递增）');
      render();
      return;
    }
    S.view = 'map'; render();
  }

  G.startBattle = function (run, opts = {}) {
    S.battle = G.createBattle(run, Object.assign({ nodeType: opts.forceTier || 'normal', salt: Date.now() % 100000 }, opts));
    S.view = 'battle'; S.reward = null;
    const alive = S.battle.enemies.filter(e => !e.dead);
    S.targetUid = alive[0] && alive[0].uid;
    render();
  };
  G.onBattleEnd = function (result) { S.pendingBattleEnd = result; };

  function resolveBattleEnd() {
    const res = S.pendingBattleEnd;
    S.pendingBattleEnd = null;
    if (!res) return false;
    const run = S.run, nodeType = S.battle && S.battle.nodeType || 'battle';
    if (res === 'lost') { endRun(false); return true; }
    run.stats.battlesWon++;
    run.streak = (run.streak || 0) + 1;
    S.profile.bestStreak = Math.max(S.profile.bestStreak, run.streak);
    if (S.battle.eventRewardGold) run.gold += S.battle.eventRewardGold;
    if (nodeType === 'elite') {
      run.stats.elitesKilled++;
      run.gold += G.relicHook(run, 'eliteWin', { run });
    }
    if (nodeType === 'boss') run.stats.bossesKilled++;
    const isBoss = nodeType === 'boss';
    makeReward({
      nodeType,
      title: isBoss ? (run.mode === 'endless' ? '镜渊首领伏诛' : '首领已伏') : '战斗胜利',
      lead: isBoss ? '山海震颤，首领化为墨烟。择一符牌，继续深入。' : '妖气散尽，拾取战利品以继续前行。'
    });
    S.battle = null;
    checkAchievements(run);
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

  // ---------- 交互 ----------
  function handleClick(e) {
    const t = e.target;
    const actEl = t.closest('[data-act]');
    const act = actEl && actEl.dataset.act;

    if (act === 'new-run') { startSetup('story'); return; }
    if (act === 'new-endless') { startSetup('endless'); return; }
    if (act === 'show-profile') { S.view = 'profile'; render(); return; }
    if (act === 'back-title') { S.view = 'title'; render(); return; }
    if (act === 'continue') {
      const d = load(); if (!d || !d.run) { startSetup('story'); return; }
      S.run = d.run; S.battle = d.battle || null; S.shop = d.shop || null;
      S.event = d.event || null; S.reward = d.reward || null; S.ending = d.ending || null;
      S.endlessChoices = d.endlessChoices || null;
      S.view = d.view || 'map'; S.targetUid = null; S.selectedHandIndex = null;
      U.toast('已读取上次旅程'); render(); return;
    }
    if (act === 'pick-destiny') { S.setup.destiny = t.closest('[data-destiny]').dataset.destiny; render(); return; }
    if (act === 'pick-relic') { S.setup.relic = t.closest('[data-relic]').dataset.relic; render(); return; }
    if (act === 'begin-run') { beginRun(); return; }
    if (act === 'close-modal') { U.closeModal(); return; }

    if (act === 'view-deck') {
      U.modalCardPicker('当前牌组（' + S.run.deck.length + ' 张）',
        S.run.deck.map((s, i) => G.inst(s, i)), () => {}, { hint: '带 + 的牌为已升级版本' });
      const close = document.querySelector('[data-act="close-modal"]');
      if (close) close.onclick = () => U.closeModal();
      return;
    }
    if (act === 'pile-draw' || act === 'pile-discard' || act === 'pile-exhaust') {
      const key = act === 'pile-draw' ? 'drawPile' : act === 'pile-discard' ? 'discardPile' : 'exhaustPile';
      U.modalCardPicker({ 'pile-draw': '抽牌堆', 'pile-discard': '弃牌堆', 'pile-exhaust': '消耗堆' }[act],
        S.battle[key], () => {}, { hint: '顺序为当前牌堆顺序' });
      const close = document.querySelector('[data-act="close-modal"]');
      if (close) close.onclick = () => U.closeModal();
      return;
    }
    if (act === 'title-info') {
      const ov = document.getElementById('overlay');
      ov.innerHTML = `<div class="modal"><h3>玩法说明</h3>
        <p style="line-height:1.9">你是青丘九尾狐，每回合 3 点灵力、抽 5 张牌。观察敌人意图预告，用护甲与符牌击败对手。</p>
        <p style="line-height:1.9">三幕主线通关后解锁「镜渊无尽」。段位按战绩自动晋升，只给称号；段位越高敌人稍强、赛季词缀更苛刻，但奖励牌更多、金币更高、高段位还多送起始遗物。</p>
        <p style="line-height:1.9">每局开局可选命格与起始遗物，并随机触发赛季天象；进度与战绩自动保存在本机。</p>
        <div class="panel-actions"><button class="btn primary" data-act="close-modal">明白了</button></div></div>`;
      ov.classList.add('open');
      ov.onclick = ev => { if (ev.target.closest('[data-act="close-modal"]')) U.closeModal(); };
      return;
    }

    if (S.view === 'setup') return;

    const nodeEl = t.closest('[data-node]');
    if (nodeEl && S.view === 'map') {
      const id = +nodeEl.dataset.node;
      const node = S.run.map.nodes.find(n => n.id === id);
      if (node && S.run.map.available.includes(id)) enterNode(node, false);
      else U.toast('只能前往发光的可达节点');
      return;
    }
    const endEl = t.closest('[data-endless-choice]');
    if (endEl && S.view === 'endless') {
      const choice = S.endlessChoices[+endEl.dataset.endlessChoice];
      enterNode({ type: choice.type, id: 1000 + S.run.floor }, true);
      return;
    }
    if (act === 'endless-retire' && S.view === 'endless') {
      endRun(false, true);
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
          S.selectedHandIndex = idx; S.targetUid = alive[0].uid;
          U.toast('请点击要攻击的敌人'); render();
        } else playCardAt(idx, alive[0] && alive[0].uid);
        return;
      }
      const enemyEl = t.closest('[data-enemy]');
      if (enemyEl) {
        const uid = enemyEl.dataset.enemy;
        if (S.selectedHandIndex != null) playCardAt(S.selectedHandIndex, uid);
        else { S.targetUid = uid; render(); }
        return;
      }
      if (act === 'end-turn') {
        G.endTurn(S.battle, S.run);
        if (resolveBattleEnd()) return;
        S.selectedHandIndex = null; render();
        return;
      }
    }

    // 商店
    if (S.view === 'shop') {
      const cEl = t.closest('[data-shop-card]');
      if (cEl) {
        const item = S.shop.cards[+cEl.dataset.shopCard];
        const price = G.priceFor(item.rarity);
        if (item.sold) return;
        if (S.run.gold < price) { U.toast('金币不足'); return; }
        S.run.gold -= price; item.sold = true; G.addCard(S.run, item.id); render(); return;
      }
      const rEl = t.closest('[data-shop-relic]');
      if (rEl) {
        const item = S.shop.relics[+rEl.dataset.shopRelic];
        const price = G.priceFor('relic');
        if (item.sold) return;
        if (S.run.gold < price) { U.toast('金币不足'); return; }
        S.run.gold -= price; item.sold = true;
        S.run.relics.push(item.id); G.relicHook(S.run, 'onGain', { run: S.run });
        U.toast('获得遗物：' + G.RELIC_MAP[item.id].name); checkAchievements(S.run); render(); return;
      }
      const svc = { 'shop-remove': 'remove', 'shop-heal': 'heal', 'shop-upgrade': 'upgrade', 'shop-purify': 'purify' }[act];
      if (svc) {
        if (S.shop.services[svc]) return;
        const price = G.priceFor(svc);
        if (S.run.gold < price) { U.toast('金币不足'); return; }
        S.run.gold -= price; S.shop.services[svc] = true;
        if (svc === 'remove') { S.run.removals++; G.openRemoveCard(S.run); }
        else if (svc === 'heal') { const n = Math.round(S.run.maxHp * 0.3); S.run.hp = Math.min(S.run.maxHp, S.run.hp + n); U.toast('回复 ' + n + ' 生命'); render(); }
        else if (svc === 'upgrade') { G.openUpgradeCard(S.run); }
        else if (svc === 'purify') { G.purifyCurses(S.run); }
        return;
      }
    }

    const choiceEl = t.closest('[data-event-choice]');
    if (choiceEl && S.view === 'event') {
      const choice = S.event.choices[+choiceEl.dataset.eventChoice];
      choice.effect(G, S.run);
      if (S.view === 'event') { S.view = S.run.mode === 'endless' ? 'endless' : 'map'; S.event = null; render(); }
      return;
    }

    if (act === 'rest-heal') {
      const n = Math.round(S.run.maxHp * 0.3);
      S.run.hp = Math.min(S.run.maxHp, S.run.hp + n);
      U.toast('回复 ' + n + ' 点生命'); leaveNode(); return;
    }
    if (act === 'rest-upgrade') { G.openUpgradeCard(S.run); return; }
    if (act === 'rest-smith') { S.run.maxHp += 6; S.run.hp = Math.min(S.run.maxHp, S.run.hp + 6); U.toast('最大生命 +6'); leaveNode(); return; }

    if (act === 'treasure-open') { G.gainRandomRelic(S.run); leaveNode(); return; }
    if (act === 'treasure-gold') { const n = G.goldFor('treasure'); S.run.gold += n; U.toast('获得 ¥' + n); leaveNode(); return; }

    const rwEl = t.closest('[data-reward-card]');
    if (rwEl && S.view === 'reward') {
      G.addCard(S.run, S.reward.cards[+rwEl.dataset.rewardCard]);
      S.reward.claimed = true; render(); return;
    }
    if (act === 'reward-skip' && S.view === 'reward') { S.reward.claimed = true; render(); return; }
    if (act === 'leave-node') { leaveNode(); return; }
  }

  document.addEventListener('click', handleClick);
  U.bindFX();
  U.render();
})(window);
