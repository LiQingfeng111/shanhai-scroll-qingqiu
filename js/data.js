/* 山海绘卷·青丘行 — 数据层：卡牌 / 敌人 / 遗物 / 事件 / 文本 */
(function (global) {
  'use strict';

  const GAME = global.SHANHAI = global.SHANHAI || {};

  // ---------- 常量 ----------
  GAME.CONFIG = {
    SAVE_KEY: 'shanhai_scroll_save_v1',
    ACTS: 3,
    ROWS_PER_ACT: 14,
    START_HP: 80,
    START_ENERGY: 3,
    DRAW_PER_TURN: 5,
    HAND_LIMIT: 10,
    STATUS_META: {
      vulnerable: { name: '易伤', desc: '受到的攻击伤害 +50%，回合结束 -1', color: '#b8422e', icon: '破' },
      weak: { name: '虚弱', desc: '造成的攻击伤害 -25%，回合结束 -1', color: '#6d5b8a', icon: '弱' },
      burn: { name: '灼烧', desc: '回合结束受到等同层数的伤害，随后 -1', color: '#d4622a', icon: '焰' },
      poison: { name: '蚀毒', desc: '回合开始损失等同层数的生命（无视护甲），随后 -1', color: '#4c7a4a', icon: '毒' },
      strength: { name: '灵犀', desc: '每次攻击伤害 +N（本场战斗）', color: '#a8322a', icon: '灵', permanent: true },
      dexterity: { name: '灵巧', desc: '每次获得护甲 +N（本场战斗）', color: '#3f6f66', icon: '巧', permanent: true },
      regen: { name: '再生', desc: '回合结束回复 N 生命，随后 -1', color: '#4e8a6e', icon: '生' },
      thorns: { name: '狐刺', desc: '受到攻击时反弹 N 点伤害', color: '#8c6a3a', icon: '刺', permanent: true }
    }
  };

  const V = (base, up) => ({ base, up });
  const val = (c, ctx) => (ctx.up ? c.up : c.base);

  // ---------- 卡牌 ----------
  // ctx: { B, run, target, up, deal, block, status, draw, energy, heal, exhaust, addPower, aoe, s }
  const C = (o) => o;
  GAME.CARDS = [
    // 初始牌
    C({ id: 'tail_strike', name: '灵尾拍击', type: 'attack', rarity: 'starter', cost: 1, target: 'enemy', art: 'card_tailslash',
      vals: [V(6, 9)], text: v => `造成 ${v(0)} 点伤害。`, play: (ctx, v) => ctx.deal(ctx.target, v(0)) }),
    C({ id: 'qingqiu_guard', name: '青丘守御', type: 'skill', rarity: 'starter', cost: 1, target: 'self', art: 'card_ward',
      vals: [V(5, 8)], text: v => `获得 ${v(0)} 点护甲。`, play: (ctx, v) => ctx.block(v(0)) }),
    C({ id: 'cinnabar_seal', name: '朱砂镇印', type: 'attack', rarity: 'starter', cost: 2, target: 'enemy', art: 'card_talisman',
      vals: [V(8, 11), V(2, 3)], text: v => `造成 ${v(0)} 点伤害，施加 ${v(1)} 层易伤。`, play: (ctx, v) => { ctx.deal(ctx.target, v(0)); ctx.status(ctx.target, 'vulnerable', v(1)); } }),

    // 普通
    C({ id: 'star_spark', name: '星火', type: 'attack', rarity: 'common', cost: 1, target: 'enemy', art: 'card_foxfire',
      vals: [V(4, 6)], text: v => `造成 ${v(0)} 点伤害 2 次。`, play: (ctx, v) => { ctx.deal(ctx.target, v(0)); ctx.deal(ctx.target, v(0)); } }),
    C({ id: 'fox_smoke', name: '狐烟', type: 'skill', rarity: 'common', cost: 1, target: 'enemy', art: 'card_mist',
      vals: [V(5, 7), V(1, 2)], text: v => `获得 ${v(0)} 点护甲，施加 ${v(1)} 层虚弱。`, play: (ctx, v) => { ctx.block(v(0)); ctx.status(ctx.target, 'weak', v(1)); } }),
    C({ id: 'nimble_step', name: '灵巧步', type: 'skill', rarity: 'common', cost: 0, target: 'self', art: 'card_ward',
      vals: [V(3, 5), V(1, 2)], text: v => `获得 ${v(0)} 点护甲，抽 ${v(1)} 张牌。`, play: (ctx, v) => { ctx.block(v(0)); ctx.draw(v(1)); } }),
    C({ id: 'tail_flurry', name: '尾影连斩', type: 'attack', rarity: 'common', cost: 1, target: 'enemy', art: 'card_tailslash',
      vals: [V(3, 4)], text: v => `造成 ${v(0)} 点伤害 3 次。`, play: (ctx, v) => { for (let i = 0; i < 3; i++) ctx.deal(ctx.target, v(0)); } }),
    C({ id: 'focus', name: '凝神', type: 'skill', rarity: 'common', cost: 1, target: 'self', art: 'card_scroll',
      vals: [V(2, 3)], text: v => `抽 ${v(0)} 张牌。`, play: (ctx, v) => ctx.draw(v(0)) }),
    C({ id: 'spirit_reflux', name: '灵力回流', type: 'skill', rarity: 'common', cost: 0, target: 'self', art: 'card_moon', exhaust: true,
      vals: [V(1, 2)], text: v => `获得 ${v(0)} 点灵力。消耗。`, play: (ctx, v) => ctx.energy(v(0)) }),
    C({ id: 'singe_feather', name: '灼羽', type: 'attack', rarity: 'common', cost: 1, target: 'enemy', art: 'card_foxfire',
      vals: [V(3, 5), V(3, 4)], text: v => `造成 ${v(0)} 点伤害，施加 ${v(1)} 层灼烧。`, play: (ctx, v) => { ctx.deal(ctx.target, v(0)); ctx.status(ctx.target, 'burn', v(1)); } }),
    C({ id: 'false_face', name: '幻面', type: 'skill', rarity: 'common', cost: 1, target: 'enemy', art: 'card_mist',
      vals: [V(2, 3)], text: v => `施加 ${v(0)} 层虚弱。`, play: (ctx, v) => ctx.status(ctx.target, 'weak', v(0)) }),
    C({ id: 'clear_heart', name: '清心诀', type: 'skill', rarity: 'common', cost: 1, target: 'self', art: 'card_moon', exhaust: true,
      vals: [V(5, 8)], text: v => `回复 ${v(0)} 点生命。消耗。`, play: (ctx, v) => ctx.heal(v(0)) }),
    C({ id: 'stone_talisman', name: '碎石符', type: 'attack', rarity: 'common', cost: 1, target: 'enemy', art: 'card_stone',
      vals: [V(7, 10), V(4, 6)], text: v => `造成 ${v(0)} 点伤害；若目标易伤，额外造成 ${v(1)} 点。`,
      play: (ctx, v) => ctx.deal(ctx.target, v(0) + (ctx.target.statuses.vulnerable ? v(1) : 0)) }),
    C({ id: 'cloud_screen', name: '云屏', type: 'skill', rarity: 'common', cost: 2, target: 'self', art: 'card_ward',
      vals: [V(12, 16)], text: v => `获得 ${v(0)} 点护甲。`, play: (ctx, v) => ctx.block(v(0)) }),
    C({ id: 'tail_caress', name: '九尾轻拂', type: 'attack', rarity: 'common', cost: 1, target: 'enemy', art: 'card_tailslash',
      vals: [V(6, 8), V(3, 5)], text: v => `造成 ${v(0)} 点伤害，获得 ${v(1)} 点护甲。`, play: (ctx, v) => { ctx.deal(ctx.target, v(0)); ctx.block(v(1)); } }),
    C({ id: 'mountain_whisper', name: '山鬼低语', type: 'skill', rarity: 'common', cost: 0, target: 'enemy', art: 'card_serpent',
      vals: [V(1, 2)], text: v => `施加 ${v(0)} 层易伤。`, play: (ctx, v) => ctx.status(ctx.target, 'vulnerable', v(0)) }),
    C({ id: 'ride_wind', name: '御风', type: 'skill', rarity: 'common', cost: 1, target: 'self', art: 'card_scroll',
      vals: [V(1, 2), V(3, 5)], text: v => `抽 ${v(0)} 张牌，本回合下一张攻击牌伤害 +${v(1)}。`,
      play: (ctx, v) => { ctx.draw(v(0)); ctx.B.player.nextAttackBonus += v(1); } }),

    // 罕见
    C({ id: 'foxfire_sweep', name: '狐火漫卷', type: 'attack', rarity: 'uncommon', cost: 2, target: 'all', art: 'card_foxfire',
      vals: [V(8, 11), V(2, 3)], text: v => `对所有敌人造成 ${v(0)} 点伤害并施加 ${v(1)} 层灼烧。`,
      play: (ctx, v) => ctx.aoe(e => { ctx.deal(e, v(0)); ctx.status(e, 'burn', v(1)); }) }),
    C({ id: 'qingqiu_pact', name: '青丘灵契', type: 'power', rarity: 'uncommon', cost: 1, target: 'self', art: 'card_scroll',
      vals: [V(3, 2)], text: v => `每打出 ${v(0)} 张牌，获得 1 层灵犀。`,
      play: (ctx, v) => { ctx.B.player.powers.qingqiuPact = (ctx.B.player.powers.qingqiuPact || 0) + v(0); } }),
    C({ id: 'moon_ward', name: '月华护体', type: 'skill', rarity: 'uncommon', cost: 2, target: 'self', art: 'card_moon',
      vals: [V(10, 14), V(4, 6)], text: v => `获得 ${v(0)} 点护甲，回复 ${v(1)} 点生命。`, play: (ctx, v) => { ctx.block(v(0)); ctx.heal(v(1)); } }),
    C({ id: 'skin_illusion', name: '画皮幻术', type: 'skill', rarity: 'uncommon', cost: 1, target: 'enemy', art: 'card_mist',
      vals: [V(8, 11), V(2, 3)], text: v => `获得 ${v(0)} 点护甲，施加 ${v(1)} 层虚弱。`, play: (ctx, v) => { ctx.block(v(0)); ctx.status(ctx.target, 'weak', v(1)); } }),
    C({ id: 'tail_chain', name: '灵尾连环', type: 'attack', rarity: 'uncommon', cost: 2, target: 'enemy', art: 'card_tailslash',
      vals: [V(5, 7)], text: v => `造成 ${v(0)} 点伤害 3 次。`, play: (ctx, v) => { for (let i = 0; i < 3; i++) ctx.deal(ctx.target, v(0)); } }),
    C({ id: 'cinnabar_array', name: '朱砂符阵', type: 'skill', rarity: 'uncommon', cost: 2, target: 'enemy', art: 'card_talisman',
      vals: [V(3, 4), V(1, 2)], text: v => `施加 ${v(0)} 层易伤，抽 ${v(1)} 张牌。`, play: (ctx, v) => { ctx.status(ctx.target, 'vulnerable', v(0)); ctx.draw(v(1)); } }),
    C({ id: 'fox_form', name: '化形·狐', type: 'power', rarity: 'uncommon', cost: 1, target: 'self', art: 'card_ultimate',
      vals: [V(2, 3)], text: v => `每回合开始时获得 ${v(0)} 点护甲。`,
      play: (ctx, v) => { ctx.B.player.powers.tailForm = (ctx.B.player.powers.tailForm || 0) + v(0); } }),
    C({ id: 'tail_storm', name: '尾刃风暴', type: 'attack', rarity: 'uncommon', cost: 2, target: 'all', art: 'card_tailslash',
      vals: [V(6, 8)], text: v => `对所有敌人造成 ${v(0)} 点伤害 2 次。`,
      play: (ctx, v) => ctx.aoe(() => { ctx.deal(ctx._e, v(0)); ctx.deal(ctx._e, v(0)); }) }),
    C({ id: 'soul_bell', name: '摄魂铃', type: 'skill', rarity: 'uncommon', cost: 1, target: 'enemy', art: 'card_bell',
      vals: [V(2, 3), V(2, 3)], text: v => `施加 ${v(0)} 层虚弱与 ${v(1)} 层易伤。`, play: (ctx, v) => { ctx.status(ctx.target, 'weak', v(0)); ctx.status(ctx.target, 'vulnerable', v(1)); } }),
    C({ id: 'return_source', name: '归元', type: 'skill', rarity: 'uncommon', cost: 1, target: 'all', art: 'card_moon',
      vals: [V(2, 3), V(2, 3)], text: v => `清除自身全部灼烧与蚀毒；每层回复 ${v(0)} 生命并造成 ${v(1)} 伤害。`,
      play: (ctx, v) => {
        const n = (ctx.B.player.statuses.burn || 0) + (ctx.B.player.statuses.poison || 0);
        ctx.B.player.statuses.burn = 0; ctx.B.player.statuses.poison = 0;
        if (n > 0) { ctx.heal(n * v(0)); ctx.aoe(e => ctx.deal(e, n * v(1))); }
      } }),
    C({ id: 'spirit_channel', name: '灵脉贯通', type: 'skill', rarity: 'uncommon', cost: 0, target: 'self', art: 'card_scroll', exhaust: true,
      vals: [V(2, 2)], text: v => `获得 ${v(0)} 点灵力。消耗。`, play: (ctx, v) => ctx.energy(v(0)) }),
    C({ id: 'nine_tail_guard', name: '九尾屏护', type: 'skill', rarity: 'uncommon', cost: 2, target: 'self', art: 'card_ward',
      vals: [V(14, 19), V(1, 2)], text: v => `获得 ${v(0)} 点护甲，抽 ${v(1)} 张牌。`, play: (ctx, v) => { ctx.block(v(0)); ctx.draw(v(1)); } }),
    C({ id: 'fox_thorns', name: '灵尾反噬', type: 'power', rarity: 'uncommon', cost: 1, target: 'self', art: 'card_tiger',
      vals: [V(3, 5)], text: v => `获得 ${v(0)} 层狐刺（受击反弹伤害）。`,
      play: (ctx, v) => { ctx.B.player.statuses.thorns = (ctx.B.player.statuses.thorns || 0) + v(0); } }),

    // 稀有
    C({ id: 'nine_tailed_avatar', name: '九尾天狐', type: 'power', rarity: 'rare', cost: 3, target: 'self', art: 'card_ultimate',
      vals: [], text: v => `每回合打出的第一张攻击牌会额外触发一次。`,
      play: (ctx) => { ctx.B.player.powers.avatar = (ctx.B.player.powers.avatar || 0) + 1; } }),
    C({ id: 'shanhai_decree', name: '山海敕令', type: 'attack', rarity: 'rare', cost: 2, target: 'all', art: 'card_stone',
      vals: [V(15, 20), V(3, 4)], text: v => `对所有敌人造成 ${v(0)} 点伤害并施加 ${v(1)} 层易伤。`,
      play: (ctx, v) => ctx.aoe(e => { ctx.deal(e, v(0)); ctx.status(e, 'vulnerable', v(1)); }) }),
    C({ id: 'qingqiu_illusion', name: '青丘幻境', type: 'power', rarity: 'rare', cost: 2, target: 'self', art: 'card_mist',
      vals: [V(2, 3)], text: v => `每回合结束时，对所有敌人施加 ${v(0)} 层灼烧。`,
      play: (ctx, v) => { ctx.B.player.powers.illusion = (ctx.B.player.powers.illusion || 0) + v(0); } }),
    C({ id: 'fox_blessing', name: '狐仙赐福', type: 'skill', rarity: 'rare', cost: 1, target: 'self', art: 'card_ultimate', exhaust: true,
      vals: [V(3, 4), V(2, 3)], text: v => `获得 ${v(0)} 层灵犀，抽 ${v(1)} 张牌。消耗。`,
      play: (ctx, v) => { ctx.status(ctx.B.player, 'strength', v(0)); ctx.draw(v(1)); } }),
    C({ id: 'blazing_foxfire', name: '焚天狐火', type: 'attack', rarity: 'rare', cost: 3, target: 'enemy', art: 'card_foxfire', exhaust: true,
      vals: [V(22, 30), V(5, 7)], text: v => `造成 ${v(0)} 点伤害并施加 ${v(1)} 层灼烧。消耗。`,
      play: (ctx, v) => { ctx.deal(ctx.target, v(0)); ctx.status(ctx.target, 'burn', v(1)); } }),
    C({ id: 'all_return', name: '万象归宗', type: 'attack', rarity: 'rare', cost: 2, target: 'enemy', art: 'card_ward',
      vals: [V(6, 9)], text: v => `造成等于当前护甲的伤害（至少 ${v(0)} 点）。`,
      play: (ctx, v) => ctx.deal(ctx.target, Math.max(v(0), ctx.B.player.block)) }),
    C({ id: 'undying_tail', name: '不灭灵尾', type: 'power', rarity: 'rare', cost: 2, target: 'self', art: 'card_moon',
      vals: [], text: v => `每回合开始时额外获得 1 点灵力。`,
      play: (ctx) => { ctx.B.player.powers.undyingTail = (ctx.B.player.powers.undyingTail || 0) + 1; } }),
    C({ id: 'skin_rebirth', name: '画皮换骨', type: 'skill', rarity: 'rare', cost: 1, target: 'self', art: 'card_moon', exhaust: true,
      vals: [V(12, 16), V(6, 9)], text: v => `回复 ${v(0)} 点生命，获得 ${v(1)} 点护甲。消耗。`,
      play: (ctx, v) => { ctx.heal(v(0)); ctx.block(v(1)); } }),

    // 扩展流派牌（灼烧 / 护甲 / 灵犀 / 诅咒配合）
    C({ id: 'ember_mark', name: '余烬印', type: 'skill', rarity: 'common', cost: 0, target: 'enemy', art: 'card_foxfire',
      vals: [V(2, 3), V(3, 4)], text: v => `施加 ${v(0)} 层灼烧；若目标已有灼烧，再施加 ${v(1)} 层。`,
      play: (ctx, v) => { const had = ctx.target.statuses.burn || 0; ctx.status(ctx.target, 'burn', v(0) + (had ? v(1) : 0)); } }),
    C({ id: 'ash_bloom', name: '烬生花', type: 'attack', rarity: 'uncommon', cost: 1, target: 'enemy', art: 'card_foxfire',
      vals: [V(5, 7), V(2, 3)], text: v => `造成 ${v(0)} 点伤害；若目标有灼烧，额外造成 ${v(1)} 点并抽 1 张牌。`,
      play: (ctx, v) => { ctx.deal(ctx.target, v(0)); if (ctx.target.statuses.burn) { ctx.deal(ctx.target, v(1)); ctx.draw(1); } } }),
    C({ id: 'turtle_shell', name: '玄甲诀', type: 'skill', rarity: 'common', cost: 1, target: 'self', art: 'card_ward',
      vals: [V(4, 6), V(2, 3)], text: v => `获得 ${v(0)} 点护甲，并获得 ${v(1)} 层灵巧。`,
      play: (ctx, v) => { ctx.block(v(0)); ctx.status(ctx.B.player, 'dexterity', v(1)); } }),
    C({ id: 'iron_bulwark', name: '不动山', type: 'power', rarity: 'rare', cost: 2, target: 'self', art: 'card_stone',
      vals: [V(3, 5)], text: v => `每回合开始时获得 ${v(0)} 点护甲。`,
      play: (ctx, v) => { ctx.B.player.powers.ironBulwark = (ctx.B.player.powers.ironBulwark || 0) + v(0); } }),
    C({ id: 'spirit_surge', name: '灵犀贯日', type: 'attack', rarity: 'uncommon', cost: 2, target: 'enemy', art: 'card_tiger',
      vals: [V(9, 12), V(2, 3)], text: v => `造成 ${v(0)} 点伤害，获得 ${v(1)} 层灵犀。`,
      play: (ctx, v) => { ctx.deal(ctx.target, v(0)); ctx.status(ctx.B.player, 'strength', v(1)); } }),
    C({ id: 'purge_ritual', name: '净符', type: 'skill', rarity: 'common', cost: 1, target: 'self', art: 'card_talisman', exhaust: true,
      vals: [V(8, 12)], text: v => `消耗手牌中全部诅咒牌，每消耗 1 张获得 ${v(0)} 点护甲并抽 1 张牌。`,
      play: (ctx, v) => {
        const B = ctx.B, curses = B.hand.filter(c => G.CARD_MAP[c.id].type === 'curse');
        B.hand = B.hand.filter(c => G.CARD_MAP[c.id].type !== 'curse');
        B.exhaustPile.push(...curses);
        if (curses.length) { ctx.block(curses.length * v(0)); ctx.draw(curses.length); }
      } }),
    C({ id: 'fox_moon_dance', name: '月狐舞', type: 'skill', rarity: 'rare', cost: 1, target: 'self', art: 'card_ultimate',
      vals: [V(2, 3)], text: v => `获得 ${v(0)} 点灵力，抽 ${v(1)} 张牌，本回合下一张攻击牌伤害 +4。`,
      play: (ctx, v) => { ctx.energy(v(0)); ctx.draw(v(1)); ctx.B.player.nextAttackBonus += 4; } }),
    C({ id: 'cinder_wave', name: '烬浪', type: 'attack', rarity: 'rare', cost: 2, target: 'all', art: 'card_foxfire',
      vals: [V(6, 9), V(4, 6)], text: v => `对所有敌人造成 ${v(0)} 点伤害并施加 ${v(1)} 层灼烧。`,
      play: (ctx, v) => ctx.aoe(e => { ctx.deal(e, v(0)); ctx.status(e, 'burn', v(1)); }) }),

    // 诅咒 / 状态
    C({ id: 'karma', name: '业障', type: 'curse', rarity: 'curse', cost: -1, target: 'none', art: 'card_mist', ethereal: false,
      text: () => `无法打出。回合结束时失去 1 点生命。`, play: () => {} }),
    C({ id: 'wither', name: '枯灵', type: 'status', rarity: 'status', cost: -1, target: 'none', art: 'card_serpent',
      text: () => `无法打出。回合结束时消耗。`, play: () => {} }),
    C({ id: 'delusion', name: '迷障', type: 'curse', rarity: 'curse', cost: -1, target: 'none', art: 'card_mist',
      text: () => `无法打出。留在手牌中占用位置。`, play: () => {} })
  ];
  GAME.CARD_MAP = Object.fromEntries(GAME.CARDS.map(c => [c.id, c]));
  GAME.CARD_ART = {
    tail_strike: 'card_tailslash', qingqiu_guard: 'card_ward', cinnabar_seal: 'card_talisman',
    star_spark: 'card_foxfire', fox_smoke: 'card_mist', nimble_step: 'card_ward',
    tail_flurry: 'card_tailslash', focus: 'card_scroll', spirit_reflux: 'card_moon',
    singe_feather: 'card_foxfire', false_face: 'card_mist', clear_heart: 'card_moon',
    stone_talisman: 'card_stone', cloud_screen: 'card_ward', tail_caress: 'card_tailslash',
    mountain_whisper: 'card_serpent', ride_wind: 'card_scroll', foxfire_sweep: 'card_foxfire',
    qingqiu_pact: 'card_scroll', moon_ward: 'card_moon', skin_illusion: 'card_mist',
    tail_chain: 'card_tailslash', cinnabar_array: 'card_talisman', fox_form: 'card_ultimate',
    tail_storm: 'card_tailslash', soul_bell: 'card_bell', return_source: 'card_moon',
    spirit_channel: 'card_scroll', nine_tail_guard: 'card_ward', fox_thorns: 'card_tiger',
    nine_tailed_avatar: 'card_ultimate', shanhai_decree: 'card_stone',
    qingqiu_illusion: 'card_mist', fox_blessing: 'card_ultimate',
    blazing_foxfire: 'card_foxfire', all_return: 'card_ward',
    undying_tail: 'card_moon', skin_rebirth: 'card_moon',
    karma: 'card_mist', wither: 'card_serpent', delusion: 'card_mist',
    ember_mark: 'card_foxfire', ash_bloom: 'card_foxfire', turtle_shell: 'card_ward',
    iron_bulwark: 'card_stone', spirit_surge: 'card_tiger', purge_ritual: 'card_talisman',
    fox_moon_dance: 'card_ultimate', cinder_wave: 'card_foxfire'
  };
  GAME.STARTER_DECK = [
    'tail_strike', 'tail_strike', 'tail_strike', 'tail_strike', 'tail_strike',
    'qingqiu_guard', 'qingqiu_guard', 'qingqiu_guard', 'qingqiu_guard', 'cinnabar_seal'
  ];
  GAME.STARTER_RELIC = 'qingqiu_jade';

  // ---------- 敌人 ----------
  // moves: { name, kind, damage, hits, block, statuses:[{target:'player'|'self',key,n}], heal, label }
  GAME.ENEMIES = [
    { id: 'shanxiao', name: '山魈', act: 1, tier: 'normal', hp: [42, 46], art: 'shanxiao',
      moves: [
        { name: '枯枝抓挠', damage: 7 },
        { name: '蓄势', block: 6, statuses: [{ target: 'self', key: 'strength', n: 2 }] },
        { name: '猛扑', damage: 11 }
      ] },
    { id: 'zhikui', name: '纸傀', act: 1, tier: 'normal', hp: [36, 40], art: 'zhikui',
      moves: [
        { name: '符纸飘割', damage: 5, statuses: [{ target: 'player', key: 'weak', n: 1 }] },
        { name: '糊身', block: 8 },
        { name: '双纸斩', damage: 4, hits: 2 }
      ] },
    { id: 'qingshe', name: '青蛇', act: 1, tier: 'normal', hp: [44, 48], art: 'qingshe',
      moves: [
        { name: '缠袭', damage: 8 },
        { name: '吐毒', damage: 3, statuses: [{ target: 'player', key: 'poison', n: 3 }] },
        { name: '鳞甲', block: 7, statuses: [{ target: 'self', key: 'strength', n: 1 }] }
      ] },
    { id: 'hupo', name: '山君·虎魄', act: 1, tier: 'elite', hp: [78, 84], art: 'hupo',
      moves: [
        { name: '咆哮', statuses: [{ target: 'self', key: 'strength', n: 3 }], block: 5 },
        { name: '虎扑', damage: 13 },
        { name: '裂爪', damage: 5, hits: 2, statuses: [{ target: 'player', key: 'vulnerable', n: 1 }] }
      ] },
    { id: 'taotie', name: '饕餮', act: 1, tier: 'boss', hp: [135, 135], art: 'taotie',
      moves: [
        { name: '暴食', damage: 10, heal: 6 },
        { name: '吞天咆哮', statuses: [{ target: 'player', key: 'vulnerable', n: 2 }, { target: 'player', key: 'weak', n: 1 }] },
        { name: '巨口撕裂', damage: 19 },
        { name: '铜甲', block: 12, statuses: [{ target: 'self', key: 'strength', n: 2 }] }
      ] },

    { id: 'hetong', name: '河童', act: 2, tier: 'normal', hp: [54, 60], art: 'hetong',
      moves: [
        { name: '莲蓬拍击', damage: 9 },
        { name: '覆水', statuses: [{ target: 'player', key: 'weak', n: 2 }], block: 6 },
        { name: '水甲', block: 10, heal: 4 }
      ] },
    { id: 'baigu', name: '白骨水鬼', act: 2, tier: 'normal', hp: [58, 64], art: 'baigu',
      moves: [
        { name: '寒骨爪', damage: 6, hits: 2 },
        { name: '蚀骨寒气', damage: 5, statuses: [{ target: 'player', key: 'poison', n: 4 }] },
        { name: '浮影', block: 9, statuses: [{ target: 'self', key: 'strength', n: 2 }] }
      ] },
    { id: 'shenyao', name: '蜃妖', act: 2, tier: 'normal', hp: [60, 66], art: 'xiangliu',
      moves: [
        { name: '幻景', statuses: [{ target: 'player', key: 'delusion_card', n: 1 }, { target: 'player', key: 'vulnerable', n: 1 }] },
        { name: '雾刃', damage: 12 },
        { name: '蜃气护体', block: 11, statuses: [{ target: 'self', key: 'strength', n: 1 }] }
      ] },
    { id: 'jiaolong', name: '蛟龙', act: 2, tier: 'elite', hp: [104, 112], art: 'jiaolong',
      moves: [
        { name: '兴波', block: 10, statuses: [{ target: 'self', key: 'strength', n: 2 }] },
        { name: '雷爪', damage: 16 },
        { name: '龙息', damage: 7, hits: 2, statuses: [{ target: 'player', key: 'vulnerable', n: 1 }] }
      ] },
    { id: 'xiangliu', name: '相柳', act: 2, tier: 'boss', hp: [190, 190], art: 'xiangliu',
      moves: [
        { name: '九头齐噬', damage: 6, hits: 3 },
        { name: '毒雾弥泽', statuses: [{ target: 'player', key: 'poison', n: 6 }, { target: 'player', key: 'weak', n: 2 }] },
        { name: '蛇首横扫', damage: 21 },
        { name: '鳞甲翻涌', block: 16, statuses: [{ target: 'self', key: 'strength', n: 3 }] }
      ] },

    { id: 'tianbing', name: '天兵傀', act: 3, tier: 'normal', hp: [72, 80], art: 'tianbing',
      moves: [
        { name: '长戈刺', damage: 12 },
        { name: '列阵', block: 12, statuses: [{ target: 'self', key: 'strength', n: 2 }] },
        { name: '戈扫', damage: 6, hits: 2, statuses: [{ target: 'player', key: 'vulnerable', n: 1 }] }
      ] },
    { id: 'zhuque', name: '朱雀碎影', act: 3, tier: 'normal', hp: [68, 74], art: 'wanghu',
      moves: [
        { name: '焚羽', damage: 8, statuses: [{ target: 'player', key: 'burn', n: 4 }] },
        { name: '烈风', damage: 5, hits: 3 },
        { name: '涅槃', block: 10, heal: 8 }
      ] },
    { id: 'baying', name: '魃影', act: 3, tier: 'normal', hp: [78, 86], art: 'baigu',
      moves: [
        { name: '焦土', damage: 14, statuses: [{ target: 'player', key: 'burn', n: 3 }] },
        { name: '旱魃之躯', block: 12, statuses: [{ target: 'self', key: 'strength', n: 2 }] },
        { name: '赤地裂', damage: 18 }
      ] },
    { id: 'xingtian', name: '刑天残魂', act: 3, tier: 'elite', hp: [138, 148], art: 'xingtian',
      moves: [
        { name: '干戚舞', damage: 7, hits: 3 },
        { name: '不屈战意', block: 14, statuses: [{ target: 'self', key: 'strength', n: 4 }] },
        { name: '断首一击', damage: 24, statuses: [{ target: 'player', key: 'vulnerable', n: 2 }] }
      ] },
    { id: 'wanghu', name: '九尾天狐·妄', act: 3, tier: 'boss', hp: [260, 260], art: 'wanghu',
      moves: [
        { name: '镜影狐火', damage: 7, hits: 3, statuses: [{ target: 'player', key: 'burn', n: 3 }] },
        { name: '化形妄念', statuses: [{ target: 'player', key: 'delusion_card', n: 1 }, { target: 'player', key: 'weak', n: 2 }, { target: 'player', key: 'vulnerable', n: 2 }], block: 14 },
        { name: '九尾尽出', damage: 9, hits: 4 },
        { name: '天狐威压', damage: 28, statuses: [{ target: 'self', key: 'strength', n: 3 }] }
      ] }
  ];
  GAME.ENEMY_MAP = Object.fromEntries(GAME.ENEMIES.map(e => [e.id, e]));

  // ---------- 遗物 ----------
  GAME.RELICS = [
    { id: 'qingqiu_jade', name: '青丘玉佩', desc: '每场战斗的第一回合额外抽 1 张牌。', price: 0, starter: true,
      hook: 'battleStart', apply: ({ B }) => B.extraDrawFirstTurn += 1 },
    { id: 'cinnabar_seal_stone', name: '朱砂印', desc: '每回合首次施加易伤时额外 +1 层。', price: 150,
      hook: 'statusApplied', apply: ({ key, target, firstThisTurn, B }) => {
        if (key === 'vulnerable' && target !== B.player && firstThisTurn) return 1; return 0; } },
    { id: 'foxtail_lantern', name: '狐尾灯', desc: '每次施加灼烧时额外 +1 层。', price: 160,
      hook: 'statusApplied', apply: ({ key }) => key === 'burn' ? 1 : 0 },
    { id: 'shanhai_scroll', name: '山海残卷', desc: '每场战斗开始时获得 1 点灵力。', price: 170,
      hook: 'battleStart', apply: ({ B }) => { B.energy += 1; } },
    { id: 'spirit_spring', name: '灵泉石', desc: '若一回合内未受到伤害，回合结束回复 2 生命。', price: 150,
      hook: 'turnEnd', apply: ({ B, run }) => { if (!B.playerDamagedThisTurn) { run.hp = Math.min(run.maxHp, run.hp + 2); B.log.push('灵泉石：回复 2 生命'); } } },
    { id: 'bronze_bell', name: '古铜铃', desc: '商店中所有商品价格降低 20%。', price: 140, hook: 'shopPrice', apply: () => 0.20 },
    { id: 'bone_flute', name: '骨笛', desc: '击败精英后额外获得 25 金币。', price: 140, hook: 'eliteWin', apply: () => 25 },
    { id: 'moon_mirror', name: '月镜', desc: '每 3 回合获得 5 点护甲。', price: 160,
      hook: 'turnStart', apply: ({ B, run }) => { if (B.turn % 3 === 0) { B.player.block += 5; B.log.push('月镜：获得 5 护甲'); } } },
    { id: 'blood_jade', name: '血玉', desc: '生命低于 50% 时，攻击伤害 +3。', price: 165,
      hook: 'attackDamage', apply: ({ run }) => run.hp < run.maxHp / 2 ? 3 : 0 },
    { id: 'wind_talisman', name: '风符', desc: '每回合打出的第一张 0 费牌抽 1 张牌。', price: 155,
      hook: 'cardPlayed', apply: ({ card, firstZeroCost }) => (card.cost === 0 && firstZeroCost) ? 'draw1' : null },
    { id: 'nine_tail_pearl', name: '九尾珠', desc: '拾取时最大生命 +15，并立即回复 15 点生命。', price: 180,
      hook: 'onGain', apply: ({ run }) => { run.maxHp += 15; run.hp = Math.min(run.maxHp, run.hp + 15); } },
    { id: 'celestial_pattern', name: '天狐纹', desc: '每场战斗第一回合获得 2 层灵犀。', price: 175,
      hook: 'battleStart', apply: ({ B }) => { B.player.statuses.strength = (B.player.statuses.strength || 0) + 2; } },
    { id: 'ink_brush', name: '墨笔', desc: '每回合打出的第 4 张牌造成 4 点随机伤害。', price: 150,
      hook: 'cardPlayed', apply: ({ B }) => (B.cardsPlayedThisTurn === 4) ? 'ink4' : null },
    { id: 'fox_bell', name: '青丘银铃', desc: '每回合打出第 3 张牌时抽 1 张牌。', price: 165,
      hook: 'cardPlayed', apply: ({ B }) => (B.cardsPlayedThisTurn === 3) ? 'draw1' : null },
    { id: 'charcoal_stone', name: '烬石', desc: '每场战斗开始时给所有敌人施加 2 层灼烧。', price: 175,
      hook: 'battleStart', apply: ({ B, run, G }) => { for (const e of B.enemies) G.applyStatus(B, run, e, 'burn', 2); return 0; } },
    { id: 'jade_armor', name: '古玉甲', desc: '每场战斗开始时获得 8 点护甲。', price: 160,
      hook: 'battleStart', apply: ({ B }) => { B.firstTurnBlock += 8; return 0; } },
    { id: 'merchant_seal', name: '市印', desc: '商店所有价格降低 12%，与古铜铃可叠加。', price: 145,
      hook: 'shopPrice', apply: () => 0.12 }
  ];
  GAME.RELIC_MAP = Object.fromEntries(GAME.RELICS.map(r => [r.id, r]));

  // ---------- 随机事件 ----------
  GAME.EVENTS = [
    { id: 'mountain_altar', title: '山神祭坛', art: 'backgrounds/act1',
      text: '青石祭坛上香火未绝，坛中以供品换取山神庇佑。坛底隐约压着一件泛光的旧物。',
      choices: [
        { label: '献上 8 点生命，取走祭坛遗物', desc: '失去 8 生命，随机获得 1 件遗物', effect: (G, run) => { G.hurtPlayer(run, 8); G.gainRandomRelic(run); } },
        { label: '焚香祈福', desc: '回复 12 点生命', effect: (G, run) => { run.hp = Math.min(run.maxHp, run.hp + 12); } },
        { label: '离去', desc: '无事发生', effect: () => {} }
      ] },
    { id: 'old_well', title: '古井回音', art: 'backgrounds/act2',
      text: '枯井深处传来水声，井沿刻着模糊的符文：舍去旧念，方得清净。',
      choices: [
        { label: '投入一张牌', desc: '从牌组移除 1 张牌（进入选牌界面）', effect: (G, run) => G.openRemoveCard(run) },
        { label: '饮井下清泉', desc: '回复 15 生命，但获得 1 张「业障」', effect: (G, run) => { run.hp = Math.min(run.maxHp, run.hp + 15); G.addCard(run, 'karma'); } },
        { label: '离开', desc: '无事发生', effect: () => {} }
      ] },
    { id: 'fox_shrine', title: '狐仙小庙', art: 'card_mist',
      text: '草丛中藏着一座小小狐仙庙，泥塑白狐眉眼含笑，案上摆着朱笔与一卷空白符纸。',
      choices: [
        { label: '以朱笔点化一张牌', desc: '升级牌组中 1 张牌（进入选牌界面）', effect: (G, run) => G.openUpgradeCard(run) },
        { label: '添一缕狐火', desc: '获得「狐火漫卷」', effect: (G, run) => G.addCard(run, 'foxfire_sweep') },
        { label: '叩首离开', desc: '获得 30 金币', effect: (G, run) => { run.gold += 30; } }
      ] },
    { id: 'mist_caravan', title: '迷雾商队', art: 'backgrounds/act2',
      text: '几个披着蓑衣的影子在雾中停下，愿意以奇物换你的铜钱。',
      choices: [
        { label: '花 90 金币买一件遗物', desc: '金币 -90，获得随机遗物', effect: (G, run) => { if (run.gold >= 90) { run.gold -= 90; G.gainRandomRelic(run); } else G.toast('金币不足'); } },
        { label: '花 45 金币换一张稀有牌', desc: '金币 -45，获得随机稀有牌', effect: (G, run) => { if (run.gold >= 45) { run.gold -= 45; G.addCard(run, G.randomCard(run, 'rare')); } else G.toast('金币不足'); } },
        { label: '不做交易', desc: '无事发生', effect: () => {} }
      ] },
    { id: 'broken_stele', title: '断碑', art: 'card_stone',
      text: '半截石碑上刻着失传的御狐术，碑后却有晦暗的怨气缠着碑文。',
      choices: [
        { label: '拓下碑文', desc: '获得 1 张「业障」与 1 张随机稀有牌', effect: (G, run) => { G.addCard(run, 'karma'); G.addCard(run, G.randomCard(run, 'rare')); } },
        { label: '以灵力镇住怨气', desc: '失去 5 生命，获得 60 金币', effect: (G, run) => { G.hurtPlayer(run, 5); run.gold += 60; } },
        { label: '绕行', desc: '无事发生', effect: () => {} }
      ] },
    { id: 'spirit_lotus', title: '灵莲池', art: 'card_moon',
      text: '月色下池开数朵白莲，莲心凝着清露，饮之可涤荡经脉。',
      choices: [
        { label: '饮露养息', desc: '回复 20 生命', effect: (G, run) => { run.hp = Math.min(run.maxHp, run.hp + 20); } },
        { label: '以露淬牌', desc: '升级 1 张牌（进入选牌界面）', effect: (G, run) => G.openUpgradeCard(run) },
        { label: '掬一捧带走了', desc: '获得 40 金币', effect: (G, run) => { run.gold += 40; } }
      ] },
    { id: 'strange_beast', title: '山海异兽', art: 'card_tiger',
      text: '一只通体雪白的异兽拦在前路，它低头嗅了嗅你身上的狐火，似有战意。',
      choices: [
        { label: '迎战', desc: '进入一场普通战斗，胜利后获得 45 金币', effect: (G, run) => G.startBattle(run, { forceTier: 'normal', rewardGold: 45, eventBattle: true }) },
        { label: '以狐语安抚', desc: '失去 10 金币，获得 8 点最大生命', effect: (G, run) => { if (run.gold >= 10) { run.gold -= 10; run.maxHp += 8; run.hp += 8; } else G.toast('金币不足'); } },
        { label: '退避', desc: '无事发生', effect: () => {} }
      ] },
    { id: 'skin_shop', title: '画皮铺', art: 'card_mist',
      text: '荒村灯影下有一间画皮铺，铺主摘下面皮笑问：想换一张怎样的脸？',
      choices: [
        { label: '换一张「画皮幻术」', desc: '将 1 张初始牌替换为「画皮幻术」', effect: (G, run) => G.openTransformCard(run, 'skin_illusion') },
        { label: '买一缕朱砂灵光', desc: '金币 -50，获得 1 层永久灵犀（本局所有战斗）', effect: (G, run) => { if (run.gold >= 50) { run.gold -= 50; run.permanentStrength = (run.permanentStrength || 0) + 1; G.toast('永久灵犀 +1'); } else G.toast('金币不足'); } },
        { label: '推门离开', desc: '无事发生', effect: () => {} }
      ] },
    { id: 'fox_lanterns', title: '千灯夜', art: 'card_moon',
      text: '山道上浮起数百盏狐灯，灯焰里映着你曾用过的符牌。灯影低语：舍一分旧力，换一分新机。',
      choices: [
        { label: '以一张牌换一张稀有牌', desc: '移除 1 张牌并获得 1 张随机稀有牌', effect: (G, run) => G.openRemoveCard(run, G.randomCard(run, 'rare')) },
        { label: '追灯而行', desc: '获得 1 件随机遗物，失去 6 点生命', effect: (G, run) => { G.hurtPlayer(run, 6); G.gainRandomRelic(run); } },
        { label: '静静看灯熄灭', desc: '回复 10 点生命', effect: (G, run) => { run.hp = Math.min(run.maxHp, run.hp + 10); } }
      ] },
    { id: 'ink_pond', title: '墨池', art: 'card_scroll',
      text: '一潭浓墨静止如镜，池中浮着半截写满灼烧符文的卷轴。',
      choices: [
        { label: '蘸墨书符', desc: '获得「余烬印」与「烬生花」', effect: (G, run) => { G.addCard(run, 'ember_mark'); G.addCard(run, 'ash_bloom'); } },
        { label: '洗去一身业障', desc: '移除牌组中全部诅咒牌', effect: (G, run) => G.purifyCurses(run) },
        { label: '绕过墨池', desc: '获得 35 金币', effect: (G, run) => { run.gold += 35; } }
      ] },
    { id: 'bone_bridge', title: '白骨桥', art: 'backgrounds/act2',
      text: '枯骨搭成的长桥横跨黑水，桥头坐着一名无面摆渡人，只收「记忆」作渡资。',
      choices: [
        { label: '交出一张牌渡桥', desc: '移除 1 张牌，最大生命 +8', effect: (G, run) => G.openRemoveCard(run, null, () => { run.maxHp += 8; run.hp += 8; }) },
        { label: '付 50 金币', desc: '金币 -50，回复 18 生命', effect: (G, run) => { if (run.gold >= 50) { run.gold -= 50; run.hp = Math.min(run.maxHp, run.hp + 18); } else G.toast('金币不足'); } },
        { label: '涉水强行通过', desc: '失去 9 生命，获得 55 金币', effect: (G, run) => { G.hurtPlayer(run, 9); run.gold += 55; } }
      ] },
    { id: 'mirror_altar', title: '镜坛', art: 'card_ultimate',
      text: '青铜古镜立在高台，镜中不是你的倒影，而是九尾尽展的另一种可能。',
      choices: [
        { label: '凝视镜中法相', desc: '获得「九尾天狐」', effect: (G, run) => G.addCard(run, 'nine_tailed_avatar') },
        { label: '以指划破镜面', desc: '失去 7 生命，获得 1 件随机遗物', effect: (G, run) => { G.hurtPlayer(run, 7); G.gainRandomRelic(run); } },
        { label: '不视不语', desc: '升级 1 张牌', effect: (G, run) => G.openUpgradeCard(run) }
      ] },
    { id: 'wandering_smith', title: '流火铁匠', art: 'card_stone',
      text: '一名独臂铁匠在崖边锻打狐骨，火星落进雪里，竟化作一枚枚温热的符钉。',
      choices: [
        { label: '花 60 金币淬炼一张牌', desc: '金币 -60，升级 1 张牌', effect: (G, run) => { if (run.gold >= 60) { run.gold -= 60; G.openUpgradeCard(run); } else G.toast('金币不足'); } },
        { label: '帮他拉风箱', desc: '获得「不动山」', effect: (G, run) => G.addCard(run, 'iron_bulwark') },
        { label: '讨一壶热酒', desc: '回复 12 生命', effect: (G, run) => { run.hp = Math.min(run.maxHp, run.hp + 12); } }
      ] },
    { id: 'cursed_peddler', title: '怨集市', art: 'card_mist',
      text: '雾里的小摊只收诅咒作价，摊主笑得温柔，货却件件烫手。',
      choices: [
        { label: '以业障换宝', desc: '获得 1 张「业障」与 1 件随机遗物', effect: (G, run) => { G.addCard(run, 'karma'); G.gainRandomRelic(run); } },
        { label: '买「净符」', desc: '金币 -45，获得「净符」', effect: (G, run) => { if (run.gold >= 45) { run.gold -= 45; G.addCard(run, 'purge_ritual'); } else G.toast('金币不足'); } },
        { label: '快步离开', desc: '无事发生', effect: () => {} }
      ] }
  ];

  GAME.inst = function (spec, i) {
    const upgraded = typeof spec === 'string' && spec.endsWith('+');
    const id = typeof spec === 'string' ? (upgraded ? spec.slice(0, -1) : spec) : spec.id;
    return { uid: 'd' + (i || 0) + '_' + id, id, upgraded: !!upgraded };
  };

  GAME.cardText = function (card) {
    const def = GAME.CARD_MAP[card.id];
    if (!def) return '';
    const v = i => {
      const pair = def.vals && def.vals[i];
      return pair ? (card.upgraded ? pair.up : pair.base) : 0;
    };
    return def.text(v);
  };

  GAME.ACT_INFO = [
    { act: 1, name: '第一幕 · 青丘山林', bg: 'backgrounds/act1', desc: '雾起青丘，山魈与纸傀出没于古松之间，饕餮盘踞山口。', pool: ['shanxiao', 'zhikui', 'qingshe'], elite: 'hupo', boss: 'taotie' },
    { act: 2, name: '第二幕 · 大泽水国', bg: 'backgrounds/act2', desc: '寒潭映月，河童与白骨水鬼潜伏芦苇，九首相柳兴风作浪。', pool: ['hetong', 'baigu', 'shenyao'], elite: 'jiaolong', boss: 'xiangliu' },
    { act: 3, name: '第三幕 · 天墟神域', bg: 'backgrounds/act3', desc: '云海断裂，天兵傀列阵而待，九尾天狐·妄在镜中凝视着你。', pool: ['tianbing', 'zhuque', 'baying'], elite: 'xingtian', boss: 'wanghu' }
  ];
})(window);
