/* 战斗引擎：回合、卡牌结算、状态、敌人意图、遗物钩子 */
(function (global) {
  'use strict';
  const G = global.SHANHAI = global.SHANHAI || {};
  const C = G.CONFIG;

  G.FX = {
    damage: () => {}, block: () => {}, status: () => {}, heal: () => {},
    log: () => {}, shake: () => {}, victory: () => {}, defeat: () => {}
  };

  function shuffle(arr, r) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  function relicHook(run, hook, ctx) {
    ctx.G = G;
    let bonus = 0;
    for (const rid of run.relics) {
      const rel = G.RELIC_MAP[rid];
      if (rel && rel.hook === hook) {
        const out = rel.apply(ctx);
        if (typeof out === 'number') bonus += out;
        else if (typeof out === 'string') (ctx.actions || []).push(out);
      }
    }
    return bonus;
  }
  G.relicHook = relicHook;

  function makeEnemy(def, r, index, hpMul, dmgBonus) {
    const base = def.hp[0] + (def.hp[1] > def.hp[0] ? Math.floor(r() * (def.hp[1] - def.hp[0] + 1)) : 0);
    const hp = Math.max(1, Math.round(base * (hpMul || 1)));
    return {
      uid: 'e' + index + '_' + def.id, id: def.id, name: def.name, art: def.art,
      hp, maxHp: hp, block: 0, statuses: {}, moveIndex: Math.floor(r() * def.moves.length),
      intent: null, tier: def.tier, dmgBonus: dmgBonus || 0, dead: false
    };
  }

  function chooseIntent(B, enemy, r) {
    const def = G.ENEMY_MAP[enemy.id];
    const move = def.moves[enemy.moveIndex % def.moves.length];
    enemy.moveIndex++;
    enemy.intent = Object.assign({}, move);
    if (move.damage) {
      const str = enemy.statuses.strength || 0;
      const weak = enemy.statuses.weak ? 0.75 : 1;
      const vuln = B.player.statuses.vulnerable ? 1.5 : 1;
      enemy.intent.damageShown = Math.max(0, Math.floor((move.damage + str + enemy.dmgBonus) * weak * vuln));
    }
  }

  G.createBattle = function (run, opts = {}) {
    const r = G.rng(run.seed + run.act * 100003 + run.floor * 7919 + (opts.salt || 0));
    const info = G.ACT_INFO[run.mode === 'endless' ? ((run.floor - 1) % 3) : (run.act - 1)];
    let enemyDefs = [];
    const tier = opts.forceTier || opts.nodeType;
    if (tier === 'boss') {
      const bossDef = run.mode === 'endless' ? G.ENEMY_MAP[G.ACT_INFO[(Math.floor(run.floor / 10) - 1) % 3].boss] : G.ENEMY_MAP[info.boss];
      enemyDefs = [bossDef];
    } else if (tier === 'elite') enemyDefs = [G.ENEMY_MAP[info.elite]];
    else {
      const n = (run.act === 1 && run.floor < 3 && run.mode !== 'endless') ? 1 : (r() < 0.42 ? 2 : 1);
      for (let i = 0; i < n; i++) enemyDefs.push(G.ENEMY_MAP[G.pick(info.pool, r)]);
    }
    const tierCfg = (G.META && G.META.TIER_MAP[run.tier]) || G.META.TIERS[0];
    let hpMul = tierCfg.hpMul * (run.enemyHpMul || 1) * ((G.META.hook(run, 'enemyHp', { run }) || 1));
    let dmgBonus = tierCfg.dmgBonus + (run.enemyDmgBonus || 0) + Math.round(G.META.hook(run, 'enemyAttack', { run }));
    if (run.mode === 'endless') {
      hpMul *= 1 + run.floor * 0.085;
      dmgBonus += Math.floor(run.floor / 5);
    }
    const B = {
      nodeType: opts.nodeType || 'battle',
      eventRewardGold: opts.rewardGold || 0,
      enemies: enemyDefs.map((d, i) => makeEnemy(d, r, i, hpMul, dmgBonus)),
      turn: 0, energy: C.START_ENERGY, maxEnergy: C.START_ENERGY,
      drawPile: shuffle(run.deck.map((spec, i) => G.inst(spec, i)), r),
      hand: [], discardPile: [], exhaustPile: [],
      player: { block: 0, statuses: { strength: run.permanentStrength || 0 }, powers: {}, nextAttackBonus: 0, firstAttackBonus: 0 },
      extraDrawFirstTurn: 0, firstTurnBlock: 0, cardsPlayedThisTurn: 0, playerDamagedThisTurn: false,
      firstAttackUsed: false, firstZeroCostUsed: false, firstDebuffUsed: false,
      log: [], phase: 'player', cardSeq: 1000, result: null
    };
    if (global.SHANHAI && global.SHANHAI.state) global.SHANHAI.state._battleLog = B.log;
    relicHook(run, 'battleStart', { B, run, actions: [] });
    G.META.hook(run, 'battleStart', { B, run, r, actions: [] });
    for (const e of B.enemies) chooseIntent(B, e, r);
    G.startTurn(B, run, r);
    return B;
  };

  G.startTurn = function (B, run, r = G.rng(run.seed + B.turn * 13)) {
    B.turn++;
    B.phase = 'player';
    B.energy = B.maxEnergy + (B.player.powers.undyingTail || 0);
    B.player.block = 0;
    if (B.turn === 1 && B.firstTurnBlock) {
      B.player.block += B.firstTurnBlock;
      G.FX.block('player', B.firstTurnBlock);
    }
    B.playerDamagedThisTurn = false;
    B.cardsPlayedThisTurn = 0;
    B.firstAttackUsed = false;
    B.firstZeroCostUsed = false;
    B.firstDebuffUsed = false;
    B.player.nextAttackBonus = 0;
    B.energy += G.META.hook(run, 'turnStart', { B, run, actions: [] });
    relicHook(run, 'turnStart', { B, run, actions: [] });
    if (B.player.powers.tailForm) {
      B.player.block += B.player.powers.tailForm;
      G.FX.block('player', B.player.powers.tailForm);
    }
    if (B.player.powers.ironBulwark) {
      B.player.block += B.player.powers.ironBulwark;
      G.FX.block('player', B.player.powers.ironBulwark);
    }
    // 玩家蚀毒
    const poison = B.player.statuses.poison || 0;
    if (poison > 0) {
      G.damagePlayer(B, run, poison, true);
      B.player.statuses.poison = poison - 1;
    }
    if (B.player.hp <= 0) return G.finishBattle(B, run, 'lost');
    const draw = C.DRAW_PER_TURN + (B.turn === 1 ? B.extraDrawFirstTurn : 0);
    G.drawCards(B, run, draw, r);
    G.FX.log(`—— 第 ${B.turn} 回合 ——`);
  };

  G.drawCards = function (B, run, n, r = G.rng(run.seed + B.turn * 31 + B.drawPile.length)) {
    for (let i = 0; i < n; i++) {
      if (B.hand.length >= C.HAND_LIMIT) { G.FX.log('手牌已满，无法继续抽牌'); break; }
      if (B.drawPile.length === 0) {
        if (B.discardPile.length === 0) break;
        B.drawPile = shuffle(B.discardPile, r);
        B.discardPile = [];
        G.FX.log('弃牌堆已洗回抽牌堆');
      }
      B.hand.push(B.drawPile.pop());
    }
  };

  function calcAttack(base, attacker, defender, run, B) {
    let dmg = base + (attacker.statuses.strength || 0);
    if (attacker.statuses.weak) dmg *= 0.75;
    if (defender.statuses.vulnerable) dmg *= 1.5;
    if (attacker === B.player) {
      dmg += B.player.nextAttackBonus || 0;
      dmg += relicHook(run, 'attackDamage', { B, run, attacker, defender, target: defender });
      dmg += G.META.hook(run, 'attackDamage', { B, run, attacker, defender, target: defender });
    } else {
      dmg += attacker.dmgBonus || 0;
    }
    return Math.max(0, Math.floor(dmg));
  }
  G.calcAttack = calcAttack;

  G.damageEnemy = function (B, run, enemy, raw, opts = {}) {
    if (!enemy || enemy.dead) return 0;
    const dmg = opts.trueDamage ? Math.max(0, raw) : calcAttack(raw, B.player, enemy, run, B);
    const blocked = Math.min(enemy.block, dmg);
    enemy.block -= blocked;
    const hpLoss = dmg - blocked;
    enemy.hp = Math.max(0, enemy.hp - hpLoss);
    G.FX.damage(enemy.uid, hpLoss, blocked);
    if (hpLoss > 0) G.FX.log(`对 ${enemy.name} 造成 ${hpLoss} 点伤害${blocked ? `（护甲抵挡 ${blocked}）` : ''}`);
    if (enemy.hp <= 0) { enemy.dead = true; G.FX.log(`${enemy.name} 已被击倒`); }
    return hpLoss;
  };

  G.damagePlayer = function (B, run, raw, ignoreBlock = false) {
    const dmg = Math.max(0, Math.floor(raw));
    const blocked = ignoreBlock ? 0 : Math.min(B.player.block, dmg);
    B.player.block -= blocked;
    const hpLoss = dmg - blocked;
    run.hp = Math.max(0, run.hp - hpLoss);
    if (hpLoss > 0) B.playerDamagedThisTurn = true;
    G.FX.damage('player', hpLoss, blocked);
    G.FX.log(`受到 ${hpLoss} 点伤害${blocked ? `（护甲抵挡 ${blocked}）` : ''}`);
    if (hpLoss > 0) G.FX.shake('player');
    return hpLoss;
  };

  G.applyStatus = function (B, run, target, key, n, firstThisTurn = false) {
    if (!n || n <= 0) return;
    let extra = 0;
    if (target !== B.player) {
      extra = relicHook(run, 'statusApplied', { B, run, key, target, firstThisTurn });
      extra += G.META.hook(run, 'statusApplied', { B, run, key, target, firstThisTurn });
      if (key === 'burn' && G.state && G.state.profile) G.state.profile.totalBurnApplied += extra;
    }
    const total = n + extra;
    if (key === 'delusion_card') {
      for (let i = 0; i < total; i++) B.discardPile.push({ uid: 'curse' + (B.cardSeq++), id: 'delusion', upgraded: false });
      G.FX.log('迷障：牌组混入 1 张「迷障」');
      return;
    }
    target.statuses[key] = (target.statuses[key] || 0) + total;
    const meta = C.STATUS_META[key];
    G.FX.status(target === B.player ? 'player' : target.uid, key, total);
    G.FX.log(`${target === B.player ? '你' : target.name} 获得 ${total} 层${meta ? meta.name : key}`);
  };

  function makeContext(B, run, card, target) {
    const ctx = {
      B, run, card, target, up: card.upgraded,
      deal: (t, amount, opts) => G.damageEnemy(B, run, t, amount, opts),
      block: (amount) => {
        const bonus = B.player.statuses.dexterity || 0;
        const total = Math.max(0, amount + bonus);
        B.player.block += total;
        G.FX.block('player', total);
        G.FX.log(`获得 ${total} 点护甲`);
      },
      status: (t, key, n) => G.applyStatus(B, run, t, key, n, !B.firstDebuffUsed && (key === 'vulnerable' || key === 'weak')),
      draw: (n) => G.drawCards(B, run, n),
      energy: (n) => { B.energy += n; G.FX.log(`获得 ${n} 点灵力`); },
      heal: (n) => { const before = run.hp; run.hp = Math.min(run.maxHp, run.hp + n); G.FX.heal('player', run.hp - before); G.FX.log(`回复 ${run.hp - before} 点生命`); },
      addPower: (id, n) => { B.player.powers[id] = (B.player.powers[id] || 0) + n; },
      aoe: (fn) => { for (const e of B.enemies) { if (!e.dead) { ctx._e = e; fn(e); } } }
    };
    return ctx;
  }

  G.canPlayCard = function (B, card) {
    const def = G.CARD_MAP[card.id];
    if (!def || def.type === 'curse' || def.type === 'status') return false;
    const cost = def.cost;
    return B.energy >= cost && B.phase === 'player';
  };

  G.playCard = function (B, run, handIndex, targetUid) {
    if (B.phase !== 'player') return false;
    const card = B.hand[handIndex];
    if (!card) return false;
    const def = G.CARD_MAP[card.id];
    if (!G.canPlayCard(B, card)) { G.FX.log('灵力不足或此牌不可打出'); return false; }
    let target = B.enemies.find(e => e.uid === targetUid && !e.dead) || B.enemies.find(e => !e.dead);
    if (def.target === 'enemy' && !target) return false;
    const v = i => {
      const pair = def.vals && def.vals[i];
      return pair ? (card.upgraded ? pair.up : pair.base) : 0;
    };

    B.energy -= def.cost;
    B.hand.splice(handIndex, 1);
    B.cardsPlayedThisTurn++;
    if (def.cost === 0 && !B.firstZeroCostUsed) B.firstZeroCostUsed = true;
    if (def.type === 'attack' && !B.firstAttackUsed) B.firstAttackUsed = true;
    if (['vulnerable', 'weak'].some(k => G.cardText(card).includes(C.STATUS_META[k].name))) B.firstDebuffUsed = true;

    G.FX.log(`打出「${def.name}${card.upgraded ? '+' : ''}」`);
    if (def.type === 'attack' && B.player.firstAttackBonus) {
      B.player.nextAttackBonus += B.player.firstAttackBonus;
      B.player.firstAttackBonus = 0;
    }
    const execute = () => {
      const ctx = makeContext(B, run, card, target);
      def.play(ctx, v);
    };
    execute();
    // 九尾天狐：每回合第一张攻击牌额外触发一次
    if (def.type === 'attack' && B.player.powers.avatar && !B._avatarUsedThisTurn && B.phase === 'player') {
      B._avatarUsedThisTurn = true;
      G.FX.log('九尾天狐：攻击额外触发一次');
      execute();
    }
    // 遗物钩子
    const actions = [];
    relicHook(run, 'cardPlayed', { B, run, card: def, firstZeroCost: B.firstZeroCostUsed && B.cardsPlayedThisTurn === 1, actions });
    G.META.hook(run, 'cardPlayed', { B, run, card: def, actions });
    if (actions.includes('resonance6')) {
      const alive = B.enemies.filter(e => !e.dead);
      if (alive.length) G.damageEnemy(B, run, G.pick(alive, G.rng(run.seed + B.turn * 97 + B.cardSeq)), 6, { trueDamage: true });
    }
    if (actions.includes('draw1')) G.drawCards(B, run, 1);
    if (actions.includes('ink4')) {
      const alive = B.enemies.filter(e => !e.dead);
      if (alive.length) G.damageEnemy(B, run, G.pick(alive, G.rng(run.seed + B.turn * 97 + B.cardSeq)), 4);
    }
    if (B.player.powers.qingqiuPact && B.cardsPlayedThisTurn % B.player.powers.qingqiuPact === 0) {
      G.applyStatus(B, run, B.player, 'strength', 1);
    }
    if (def.exhaust) B.exhaustPile.push(card);
    else B.discardPile.push(card);

    if (B.enemies.every(e => e.dead)) return G.finishBattle(B, run, 'won');
    return true;
  };

  function enemyTurn(B, run, r) {
    for (const enemy of B.enemies) {
      if (enemy.dead) continue;
      const def = G.ENEMY_MAP[enemy.id];
      const move = enemy.intent;
      G.FX.log(`${enemy.name} 使用「${move.name}」`);
      if (move.block) { enemy.block += move.block; G.FX.block(enemy.uid, move.block); }
      if (move.heal) { const before = enemy.hp; enemy.hp = Math.min(enemy.maxHp, enemy.hp + move.heal); G.FX.heal(enemy.uid, enemy.hp - before); }
      if (move.statuses) {
        for (const st of move.statuses) {
          const t = st.target === 'player' ? B.player : enemy;
          G.applyStatus(B, run, t, st.key, st.n);
        }
      }
      if (move.damage) {
        const hits = move.hits || 1;
        for (let h = 0; h < hits; h++) {
          if (run.hp <= 0) break;
          const dmg = calcAttack(move.damage, enemy, B.player, run, B);
          G.damagePlayer(B, run, dmg);
          const thorns = B.player.statuses.thorns || 0;
          if (thorns > 0 && !enemy.dead) G.damageEnemy(B, run, enemy, thorns, { trueDamage: true });
        }
        G.FX.shake('player');
      }
      if (run.hp <= 0) { G.finishBattle(B, run, 'lost'); return; }
      // 敌人回合末状态
      if (enemy.statuses.burn) {
        G.damageEnemy(B, run, enemy, enemy.statuses.burn, { trueDamage: true });
        enemy.statuses.burn = Math.max(0, enemy.statuses.burn - 1);
      }
      if (enemy.statuses.regen) { enemy.hp = Math.min(enemy.maxHp, enemy.hp + enemy.statuses.regen); enemy.statuses.regen--; }
      for (const k of ['vulnerable', 'weak']) if (enemy.statuses[k]) enemy.statuses[k]--;
      if (enemy.hp <= 0) { enemy.dead = true; G.FX.log(`${enemy.name} 被灼烧击倒`); }
    }
    if (B.enemies.every(e => e.dead)) { G.finishBattle(B, run, 'won'); return; }
  }

  G.endTurn = function (B, run) {
    if (B.phase !== 'player') return;
    B.phase = 'enemy';
    B._avatarUsedThisTurn = false;
    // 玩家回合末
    if (B.player.statuses.burn) {
      G.damagePlayer(B, run, B.player.statuses.burn, true);
      B.player.statuses.burn = Math.max(0, B.player.statuses.burn - 1);
    }
    if (B.player.statuses.poison) B.player.statuses.poison = Math.max(0, B.player.statuses.poison - 1);
    if (B.player.statuses.regen) { const n = run.hp + B.player.statuses.regen; run.hp = Math.min(run.maxHp, n); B.player.statuses.regen--; }
    for (const k of ['vulnerable', 'weak']) if (B.player.statuses[k]) B.player.statuses[k]--;
    // 诅咒结算
    for (let i = B.hand.length - 1; i >= 0; i--) {
      const c = B.hand[i];
      if (c.id === 'karma') { G.damagePlayer(B, run, 1, true); G.FX.log('业障：失去 1 生命'); }
      if (c.id === 'wither') { B.hand.splice(i, 1); B.exhaustPile.push(c); G.FX.log('枯灵：已消耗'); }
    }
    G.META.hook(run, 'turnEnd', { B, run, actions: [] });
    relicHook(run, 'turnEnd', { B, run, actions: [] });
    if (B.player.powers.illusion) {
      for (const e of B.enemies) if (!e.dead) G.applyStatus(B, run, e, 'burn', B.player.powers.illusion);
    }
    if (run.hp <= 0) { G.finishBattle(B, run, 'lost'); return; }
    if (B.enemies.every(e => e.dead)) { G.finishBattle(B, run, 'won'); return; }
    const r = G.rng(run.seed + run.act * 100003 + run.floor * 7919 + B.turn * 17);
    enemyTurn(B, run, r);
    if (B.result) return;
    for (const e of B.enemies) if (!e.dead) chooseIntent(B, e, r);
    G.startTurn(B, run, r);
  };

  G.finishBattle = function (B, run, result) {
    B.result = result;
    B.phase = result;
    if (result === 'won') G.FX.victory(); else G.FX.defeat();
  };
})(window);
