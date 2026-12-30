/* 局外系统：段位 / 赛季词缀 / 命格 / 战绩 / 成就 / 分幕经济 */
(function (global) {
  'use strict';
  const G = global.SHANHAI = global.SHANHAI || {};
  const M = G.META = {};

  M.PROFILE_KEY = 'shanhai_profile_v1';

  // 段位只给称号；难度轻度递增，同时用「奖励牌+1 / 金币加成 / 额外起始遗物」补偿爽感
  M.TIERS = [
    { id: 'bronze',   name: '青铜', min: 0,    hpMul: 1.00, dmgBonus: 0, affixCount: 1, goldBonus: 0.00, rewardCards: 3, extraRelic: 0 },
    { id: 'silver',   name: '白银', min: 120,  hpMul: 1.04, dmgBonus: 0, affixCount: 1, goldBonus: 0.00, rewardCards: 3, extraRelic: 0 },
    { id: 'gold',     name: '黄金', min: 300,  hpMul: 1.08, dmgBonus: 1, affixCount: 2, goldBonus: 0.05, rewardCards: 3, extraRelic: 0 },
    { id: 'platinum', name: '铂金', min: 550,  hpMul: 1.12, dmgBonus: 1, affixCount: 2, goldBonus: 0.08, rewardCards: 3, extraRelic: 0 },
    { id: 'diamond',  name: '钻石', min: 900,  hpMul: 1.16, dmgBonus: 2, affixCount: 2, goldBonus: 0.12, rewardCards: 4, extraRelic: 0 },
    { id: 'star',     name: '星耀', min: 1400, hpMul: 1.20, dmgBonus: 2, affixCount: 3, goldBonus: 0.15, rewardCards: 4, extraRelic: 1 },
    { id: 'peerless', name: '无双', min: 2200, hpMul: 1.24, dmgBonus: 3, affixCount: 3, goldBonus: 0.20, rewardCards: 4, extraRelic: 1 }
  ];
  M.TIER_MAP = Object.fromEntries(M.TIERS.map((t, i) => [t.id, Object.assign({ index: i }, t)]));

  // 赛季按月份轮换，同赛季词缀池相对稳定，每局仍从中随机抽取
  M.seasonId = function () {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  };

  // 赛季/本局词缀（天象）
  M.AFFIXES = [
    { id: 'foxfire_up', name: '狐火炽盛', kind: 'boon', minTier: 0, desc: '你施加灼烧时额外 +1 层。' },
    { id: 'spirit_tide', name: '灵力潮汐', kind: 'boon', minTier: 0, desc: '每第 3 回合额外获得 1 点灵力。' },
    { id: 'mist_armor', name: '山岚护体', kind: 'boon', minTier: 0, desc: '每场战斗第一回合获得 6 点护甲。' },
    { id: 'moon_flow', name: '月华流转', kind: 'boon', minTier: 0, desc: '每回合结束时回复 2 点生命。' },
    { id: 'talisman_bounty', name: '符箓丰饶', kind: 'boon', minTier: 1, desc: '战斗与宝箱金币收益 +25%。' },
    { id: 'nine_resonance', name: '九尾共鸣', kind: 'boon', minTier: 2, desc: '每回合打出第 5 张牌时，对随机敌人造成 6 点伤害。' },
    { id: 'ancient_scroll', name: '古卷残页', kind: 'boon', minTier: 3, desc: '每场战斗开始时，随机获得 1 张罕见牌加入手牌。' },
    { id: 'blood_moon', name: '血月祭', kind: 'mixed', minTier: 2, desc: '最大生命 -10%，但所有攻击伤害 +2。' },
    { id: 'demonic_surge', name: '妖气沸腾', kind: 'bane', minTier: 2, desc: '敌人生命 +12%，攻击 +1。' },
    { id: 'heavy_fog', name: '重雾锁山', kind: 'bane', minTier: 3, desc: '敌人每场战斗首回合额外获得 3 点护甲。' },
    { id: 'mirror_shadow', name: '镜影倒悬', kind: 'bane', minTier: 4, desc: '精英与首领开场获得 2 层灵犀。' },
    { id: 'karma_echo', name: '业障回响', kind: 'bane', minTier: 5, desc: '每场战斗开始时，弃牌堆混入 1 张「业障」。' }
  ];
  M.AFFIX_MAP = Object.fromEntries(M.AFFIXES.map(a => [a.id, a]));

  // 开局命格（三选一）
  M.DESTINIES = [
    { id: 'dest_foxfire', name: '狐火命', desc: '你施加灼烧时额外 +1 层。' },
    { id: 'dest_agile', name: '灵巧命', desc: '每回合开始时获得 2 点护甲。' },
    { id: 'dest_wealth', name: '聚宝命', desc: '所有金币收益 +30%。' },
    { id: 'dest_spirit', name: '灵脉命', desc: '每场战斗第一回合额外获得 1 点灵力。' },
    { id: 'dest_fury', name: '战意命', desc: '每场战斗第一张攻击牌伤害 +3。' },
    { id: 'dest_iron', name: '玄骨命', desc: '最大生命 +12，立即回复 12 点生命。' },
    { id: 'dest_scholar', name: '博闻命', desc: '每场战斗第一回合额外抽 1 张牌。' },
    { id: 'dest_burnheart', name: '焚心命', desc: '对带有灼烧的目标攻击伤害 +3。' }
  ];
  M.DESTINY_MAP = Object.fromEntries(M.DESTINIES.map(d => [d.id, d]));

  // 分幕经济表（杜绝后期金币溢出）
  M.GOLD_BY_ACT = {
    battle: [25, 40, 60, 75],
    elite:  [55, 85, 120, 145],
    boss:   [90, 140, 200, 240],
    treasure: [65, 95, 130, 160],
    event:  [30, 45, 65, 80]
  };
  M.SHOP_PRICES = {
    common:   [48, 68, 95, 115],
    uncommon: [74, 105, 140, 168],
    rare:     [112, 155, 205, 245],
    relic:    [150, 195, 250, 295],
    remove:   [75, 95, 120, 145],
    heal:     [55, 75, 100, 120],
    upgrade:  [70, 95, 125, 150],
    purify:   [50, 70, 90, 110]
  };

  M.ACHIEVEMENTS = [
    { id: 'first_blood', name: '初露锋芒', desc: '累计赢得 1 场战斗' },
    { id: 'act1_clear', name: '踏出青丘', desc: '通关第一幕' },
    { id: 'run_win', name: '镜破归丘', desc: '通关三幕主线' },
    { id: 'endless_10', name: '镜渊十层', desc: '镜渊抵达第 10 层' },
    { id: 'endless_30', name: '深不见底', desc: '镜渊抵达第 30 层' },
    { id: 'tier_gold', name: '黄金狐修', desc: '段位晋升黄金' },
    { id: 'tier_peerless', name: '无双天狐', desc: '段位晋升无双' },
    { id: 'battles_50', name: '百战不殆', desc: '累计赢得 50 场战斗' },
    { id: 'cards_500', name: '千符在手', desc: '累计打出 500 张牌' },
    { id: 'relics_10', name: '遗物收藏家', desc: '单局持有 10 件遗物' },
    { id: 'burn_200', name: '焚天狐火', desc: '累计施加 200 层灼烧' },
    { id: 'streak_5', name: '连战连捷', desc: '单局连续赢得 5 场战斗' }
  ];
  M.ACHIEVEMENT_MAP = Object.fromEntries(M.ACHIEVEMENTS.map(a => [a.id, a]));

  M.defaultProfile = function () {
    return {
      rankPoints: 0, tier: 'bronze', totalRuns: 0, totalWins: 0,
      totalBattles: 0, totalCardsPlayed: 0, totalBurnApplied: 0,
      bestAct: 1, bestFloor: 0, bestEndless: 0, bestStreak: 0,
      achievements: [], history: [], season: M.seasonId()
    };
  };
  M.loadProfile = function () {
    try {
      const raw = JSON.parse(localStorage.getItem(M.PROFILE_KEY) || 'null');
      if (!raw) return M.defaultProfile();
      return Object.assign(M.defaultProfile(), raw);
    } catch (e) { return M.defaultProfile(); }
  };
  M.saveProfile = function (p) {
    try { localStorage.setItem(M.PROFILE_KEY, JSON.stringify(p)); } catch (e) {}
  };
  M.tierOf = function (points) {
    let cur = M.TIERS[0];
    for (const t of M.TIERS) if (points >= t.min) cur = t;
    return M.TIER_MAP[cur.id];
  };
  M.actIndex = function (act) { return Math.min(3, Math.max(0, (act || 1) - 1)); };

  // 从词缀池按段位与赛季种子抽取，保证至少 1 条祝福，高段位才出现苛刻词条
  M.rollAffixes = function (tier, seed, count) {
    const r = G.rng((seed ^ (M.seasonId().hashCode ? M.seasonId().hashCode() : hashStr(M.seasonId()))) >>> 0);
    const idx = tier.index;
    const pool = M.AFFIXES.filter(a => a.minTier <= idx && !(a.minTier >= 2 && idx < 2));
    const boons = pool.filter(a => a.kind === 'boon' || a.kind === 'mixed');
    const banes = pool.filter(a => a.kind === 'bane');
    const out = [];
    out.push(boons[Math.floor(r() * boons.length)]);
    const n = Math.max(1, count || tier.affixCount);
    let guard = 0;
    while (out.length < n && guard++ < 30) {
      const chosen = pool[Math.floor(r() * pool.length)];
      if (!out.includes(chosen) && (out.length < 2 || banes.length === 0 || r() < 0.62)) out.push(chosen);
    }
    return out.map(a => a.id);
  };
  function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

  // 词缀 + 命格统一钩子
  M.hook = function (run, hook, ctx) {
    let value = 0;
    const ids = [].concat(run.destiny ? [run.destiny] : [], run.affixes || []);
    for (const id of ids) {
      const d = M.DESTINY_MAP[id], a = M.AFFIX_MAP[id];
      const fn = (d && d.hook) || (a && a.hook);
      if (fn && fn.hook === hook) {
        const out = fn.apply(ctx);
        if (typeof out === 'number') value += out;
        else if (typeof out === 'string' && ctx.actions) ctx.actions.push(out);
      }
    }
    return value;
  };

  // 为词缀与命格挂接具体效果
  const H = (hook, id, apply) => { const o = M.DESTINY_MAP[id] || M.AFFIX_MAP[id]; o.hook = { hook, apply }; };
  H('statusApplied', 'foxfire_up', ({ key }) => key === 'burn' ? 1 : 0);
  H('statusApplied', 'dest_foxfire', ({ key }) => key === 'burn' ? 1 : 0);
  H('turnStart', 'spirit_tide', ({ B }) => B.turn % 3 === 0 ? 1 : 0);
  H('battleStart', 'mist_armor', ({ B }) => { B.firstTurnBlock += 6; return 0; });
  H('turnEnd', 'moon_flow', ({ B, run }) => { run.hp = Math.min(run.maxHp, run.hp + 2); return 0; });
  H('gold', 'talisman_bounty', () => 0.25);
  H('gold', 'dest_wealth', () => 0.30);
  H('cardPlayed', 'nine_resonance', ({ B }) => B.cardsPlayedThisTurn === 5 ? 'resonance6' : null);
  H('battleStart', 'ancient_scroll', ({ B, run, r }) => {
    const pool = G.CARDS.filter(c => c.rarity === 'uncommon');
    if (pool.length && B.hand.length < G.CONFIG.HAND_LIMIT) {
      B.hand.push({ uid: 'a' + (B.cardSeq++) + '_scroll', id: G.pick(pool, r || Math.random).id, upgraded: false });
    }
    return 0;
  });
  H('attackDamage', 'blood_moon', () => 2);
  H('enemyHp', 'demonic_surge', () => 1.12);
  H('enemyAttack', 'demonic_surge', () => 1);
  H('battleStart', 'heavy_fog', ({ B }) => { for (const e of B.enemies) e.block += 3; return 0; });
  H('battleStart', 'mirror_shadow', ({ B }) => {
    for (const e of B.enemies) if (e.tier !== 'normal') e.statuses.strength = (e.statuses.strength || 0) + 2;
    return 0;
  });
  H('battleStart', 'karma_echo', ({ B }) => {
    B.discardPile.push({ uid: 'k' + (B.cardSeq++), id: 'karma', upgraded: false }); return 0;
  });
  H('turnStart', 'dest_agile', ({ B }) => { B.player.block += 2; return 0; });
  H('battleStart', 'dest_spirit', ({ B }) => { B.energy += 1; return 0; });
  H('battleStart', 'dest_fury', ({ B }) => { B.player.firstAttackBonus = 3; return 0; });
  H('battleStart', 'dest_scholar', ({ B, run, r }) => { G.drawCards(B, run, 1, r); return 0; });
  H('attackDamage', 'dest_burnheart', ({ B, target }) => target && target.statuses && target.statuses.burn ? 3 : 0);

  M.grantAchievement = function (profile, id) {
    if (!profile.achievements.includes(id)) {
      profile.achievements.push(id);
      M.saveProfile(profile);
      return M.ACHIEVEMENT_MAP[id];
    }
    return null;
  };
})(window);
