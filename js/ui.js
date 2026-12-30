/* 界面渲染层：战斗 / 地图 / 商店 / 事件 / 段位 / 命格 / 镜渊 / 战绩 */
(function (global) {
  'use strict';
  const G = global.SHANHAI = global.SHANHAI || {};
  const U = G.UI = {};
  const TYPE_NAME = { attack: '攻击', skill: '技能', power: '能力', curse: '诅咒', status: '状态' };
  const RARITY_NAME = { starter: '初始', common: '寻常', uncommon: '珍异', rare: '罕见', curse: '诅咒', status: '状态' };
  const NODE = {
    battle: { icon: '战', name: '战斗', color: '#8c4a3a' },
    elite: { icon: '精英', name: '精英', color: '#a8322a' },
    boss: { icon: '首领', name: '首领', color: '#6e1b16' },
    event: { icon: '奇', name: '奇遇', color: '#4b6a86' },
    shop: { icon: '市', name: '商店', color: '#9a7330' },
    rest: { icon: '憩', name: '营火', color: '#3f6f66' },
    treasure: { icon: '宝', name: '宝箱', color: '#b8893c' }
  };
  U.NODE = NODE;

  U.art = function (name) {
    if (!name) return '';
    if (name.startsWith('art/')) return name + '.png';
    if (name.includes('/')) return `art/${name}.png`;
    if (name.startsWith('card_')) return `art/cards/${name}.png`;
    return `art/enemies/${name}.png`;
  };
  U.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  };
  // 开源图标（game-icons.net，CC-BY 3.0，见 art/icons/CREDITS.md）
  U.iconPath = function (name, tone = 'dark') { return `art/icons/${tone}/${name}.svg`; };
  U.icon = function (name, tone = 'dark', cls = '') {
    return `<img class="ico ${cls}" src="${U.iconPath(name, tone)}" alt="" onerror="this.style.display='none'" />`;
  };
  // 节点类型 -> 图标名
  const NODE_ICON = {
    battle: 'sword', elite: 'elite', boss: 'boss', event: 'event',
    shop: 'shop', rest: 'rest', treasure: 'treasure'
  };
  U.NODE_ICON = NODE_ICON;

  U.toast = function (msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(U._toastTimer);
    U._toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
  };

  U.float = function (uid, text, cls = '') {
    const node = document.querySelector(`[data-uid="${uid}"]`);
    if (!node) return;
    const r = node.getBoundingClientRect();
    const div = document.createElement('div');
    div.className = 'dmg-float ' + cls;
    div.textContent = text;
    div.style.left = (r.left + r.width / 2 - 20 + (Math.random() * 30 - 15)) + 'px';
    div.style.top = (r.top + r.height / 3) + 'px';
    document.body.appendChild(div);
    setTimeout(() => div.remove(), 900);
  };

  U.shake = function (uid) {
    const node = document.querySelector(`[data-uid="${uid}"]`);
    if (!node) return;
    node.classList.remove('shake'); void node.offsetWidth; node.classList.add('shake');
    setTimeout(() => node.classList.remove('shake'), 400);
  };

  function bindFX() {
    G.FX.damage = (uid, loss, blocked) => {
      if (loss > 0) U.float(uid, '-' + loss);
      else if (blocked > 0) U.float(uid, '抵挡 ' + blocked, 'block');
    };
    G.FX.block = (uid, n) => U.float(uid, '+' + n + ' 护甲', 'block');
    G.FX.heal = (uid, n) => { if (n > 0) U.float(uid, '+' + n, 'heal'); };
    G.FX.status = () => {};
    G.FX.log = msg => { const log = G.state.battle ? G.state.battle.log : G.state._battleLog; if (log) log.push(msg); };
    G.FX.shake = uid => U.shake(uid);
    G.FX.victory = () => G.onBattleEnd('won');
    G.FX.defeat = () => G.onBattleEnd('lost');
  }
  U.bindFX = bindFX;

  // 局内天象 / 命格小标
  U.runTags = function (run) {
    const M = G.META;
    const dest = M.DESTINY_MAP[run.destiny];
    const affixes = (run.affixes || []).map(id => M.AFFIX_MAP[id]).filter(Boolean);
    const chip = (name, desc, kind, ico) =>
      `<span class="tag-chip tag-${kind || 'boon'}" title="${U.esc(desc)}">${U.icon(ico || 'boon', 'light', 'ico-xs')}${U.esc(name)}</span>`;
    return [dest ? chip('命·' + dest.name, dest.desc, 'destiny', 'destiny') : '']
      .concat(affixes.map(a => chip(a.name, a.desc, a.kind, a.kind === 'bane' ? 'bane' : 'boon')))
      .join('');
  };

  U.topBar = function (run) {
    const hpPct = Math.max(0, Math.round(run.hp / run.maxHp * 100));
    const relics = run.relics.map(id => {
      const r = G.RELIC_MAP[id];
      return `<div class="relic-chip" title="${U.esc(r.name)}：${U.esc(r.desc)}">${U.esc(r.name.slice(0, 1))}</div>`;
    }).join('');
    const M = G.META;
    const tier = M.TIER_MAP[run.tier] || M.tierOf(G.state.profile.rankPoints);
    const modeTag = run.mode === 'endless' ? '镜渊无尽' : '三幕主线';
    const floorText = run.mode === 'endless'
      ? `镜渊 · 第 ${run.floor} 层`
      : `${modeTag} · 第 ${run.act} 幕 · ${run.floor} 层`;
    return `<div class="top-bar">
      <div class="brand">${U.icon('fox', 'light', 'ico-brand')}山海绘卷<span>·</span>青丘行</div>
      <div class="stat-group">
        <div class="stat"><span class="tier-badge tier-${tier.id}">${U.esc(tier.name)}</span></div>
        <div class="stat">${floorText}</div>
        <div class="stat">${U.icon('heart', 'light', 'ico-sm')}<div class="hp-bar"><div class="hp-fill" style="width:${hpPct}%"></div></div> <b>${run.hp}/${run.maxHp}</b></div>
        <div class="stat">${U.icon('gold', 'light', 'ico-sm')}<b>¥${run.gold}</b></div>
        <div class="stat">${U.icon('deck', 'light', 'ico-sm')}<b>${run.deck.length}</b></div>
        <div class="relic-bar">${relics}</div>
        <button class="btn" data-act="view-deck">${U.icon('scroll', 'dark', 'ico-xs')}牌组</button>
      </div>
    </div>
    <div class="tag-strip">${U.runTags(run)}</div>`;
  };

  U.cardHTML = function (card, opts = {}) {
    const def = G.CARD_MAP[card.id];
    if (!def) return '';
    const art = G.CARD_ART[card.id] || 'card_scroll';
    const cost = def.cost < 0 ? '—' : def.cost;
    const playable = opts.playable !== false;
    return `<div class="card ${def.type} ${card.upgraded ? 'upgraded' : ''} ${playable ? '' : 'unplayable'}"
      data-card-uid="${U.esc(card.uid || '')}" data-card-id="${U.esc(card.id)}" data-hand-index="${opts.index != null ? opts.index : ''}">
      <div class="card-cost">${cost}</div><div class="rare-dot rare-${def.rarity}"></div>
      <img class="card-art" src="${U.art(art)}" alt="" onerror="this.style.opacity='0.12'" />
      <div class="card-name">${U.esc(def.name)}</div>
      <div class="card-type">${TYPE_NAME[def.type] || ''}</div>
      <div class="card-desc">${U.esc(G.cardText(card))}</div>
    </div>`;
  };

  function statusChips(unit) {
    const meta = G.CONFIG.STATUS_META;
    return Object.entries(unit.statuses || {}).filter(([k, v]) => v > 0 && meta[k]).map(([k, v]) =>
      `<span class="status-chip" style="background:${meta[k].color}" title="${U.esc(meta[k].name)}：${U.esc(meta[k].desc)}">${U.icon(k, 'light', 'ico-xs')}${meta[k].icon} ${v}</span>`
    ).join('');
  }

  function intentHTML(enemy) {
    const m = enemy.intent;
    if (!m) return '';
    let cls = 'buff', icon = '✦', text = m.name;
    if (m.damage) {
      cls = 'attack'; icon = '⚔';
      const dmg = m.damageShown != null ? m.damageShown : m.damage;
      text = `${m.name} ${dmg}${(m.hits || 1) > 1 ? '×' + m.hits : ''}`;
    } else if (m.statuses && m.statuses.some(s => s.target === 'player')) { cls = 'debuff'; icon = '☯'; }
    return `<div class="intent ${cls}">${icon} ${U.esc(text)}</div>`;
  }

  U.battle = function (run, B) {
    const info = G.ACT_INFO[run.act - 1];
    const hand = B.hand.map((c, i) => U.cardHTML(c, { index: i, playable: G.canPlayCard(B, c) })).join('');
    const enemies = B.enemies.map(e => {
      const pct = Math.max(0, Math.round(e.hp / e.maxHp * 100));
      const sel = G.state.targetUid === e.uid ? 'selected' : '';
      return `<div class="enemy-card ${e.dead ? 'dead' : ''} ${sel}" data-uid="${e.uid}" data-enemy="${e.uid}">
        ${intentHTML(e)}
        <img class="enemy-img" src="${U.art(e.art)}" alt="${U.esc(e.name)}" onerror="this.style.opacity='0.12'" />
        <div class="unit-name">${U.esc(e.name)}</div>
        <div class="bar-wrap"><div class="bar-fill" style="width:${pct}%"></div><div class="bar-text">${e.hp}/${e.maxHp}</div></div>
        <div class="status-list">${statusChips(e)}</div>
        ${e.block > 0 ? `<div class="block-badge">${e.block}</div>` : ''}
      </div>`;
    }).join('');
    return `<div class="scroll-page battle-page">
      ${U.topBar(run)}
      <div class="battle-stage" style="background-image:url('${U.art(info.bg)}')">
        <div class="battle-log" id="battle-log">${B.log.slice(-10).map(l => `<div>${U.esc(l)}</div>`).join('')}</div>
        <div class="battle-field">
          <div class="hero-side" data-uid="player">
            <img class="hero-portrait" src="${U.art('route_test2/generated')}" alt="九尾狐" onerror="this.style.opacity='0.12'" />
            <div class="unit-name">青丘九尾狐</div>
            <div class="hp-line">生命 ${run.hp}/${run.maxHp}</div>
            <div class="status-list">${statusChips(B.player)}</div>
            ${B.player.block > 0 ? `<div class="block-badge">${B.player.block}</div>` : ''}
          </div>
          <div class="enemy-row">${enemies}</div>
        </div>
        <div class="battle-bottom">
          <div class="battle-hud">
            <div class="energy-orb"><div style="text-align:center">${B.energy}<small>灵力</small></div></div>
            <div class="pile-group">
              <button class="pile-btn" data-act="pile-draw">抽牌堆 ${B.drawPile.length}</button>
              <button class="pile-btn" data-act="pile-discard">弃牌堆 ${B.discardPile.length}</button>
              <button class="pile-btn" data-act="pile-exhaust">消耗 ${B.exhaustPile.length}</button>
            </div>
            <button class="btn primary" data-act="end-turn" ${B.phase !== 'player' ? 'disabled' : ''}>结束回合</button>
          </div>
          <div class="hand">${hand}</div>
        </div>
      </div>
    </div>`;
  };

  U.map = function (run) {
    const map = run.map;
    const W = 820, H = 1020, padX = 70, padY = 46;
    const pos = n => ({ x: padX + n.x * (W - padX * 2), y: H - padY - n.y * (H - padY * 2) });
    const byId = Object.fromEntries(map.nodes.map(n => [n.id, n]));
    const edges = map.nodes.flatMap(n => n.next.map(nid => {
      const a = pos(n), b = pos(byId[nid]);
      const active = n.id === map.currentId && map.available.includes(nid);
      return `<path d="M${a.x},${a.y} C${a.x},${(a.y + b.y) / 2} ${b.x},${(a.y + b.y) / 2} ${b.x},${b.y}"
        fill="none" stroke="${active ? '#a8322a' : 'rgba(80,64,45,.35)'}" stroke-width="${active ? 3 : 1.6}"
        ${active ? 'stroke-dasharray="6 4"' : ''} />`;
    })).join('');
    const nodes = map.nodes.map(n => {
      const p = pos(n), info = NODE[n.type];
      const avail = map.available.includes(n.id);
      const visited = n.visited;
      const isCur = n.id === map.currentId;
      const r = n.type === 'boss' ? 24 : 18, sz = n.type === 'boss' ? 28 : 22;
      return `<g class="map-node ${avail ? 'available' : ''}" data-node="${n.id}" opacity="${avail || visited || isCur ? 1 : .55}">
        <circle cx="${p.x}" cy="${p.y}" r="${r}" fill="${info.color}" stroke="${isCur ? '#f6e7c8' : '#3a2e22'}" stroke-width="${isCur ? 4 : 2}" />
        <image href="${U.iconPath(NODE_ICON[n.type] || 'scroll', 'light')}" x="${p.x - sz / 2}" y="${p.y - sz / 2}" width="${sz}" height="${sz}" />
        <text x="${p.x}" y="${p.y + r + 14}" text-anchor="middle" fill="#4b3e2f" font-size="10">${info.name}</text>
      </g>`;
    }).join('');
    return `<div class="scroll-page">
      ${U.topBar(run)}
      <div class="map-wrap">
        <div class="map-header">
          <h2>${U.icon('map', 'dark', 'ico-lg')}${U.esc(G.ACT_INFO[run.act - 1].name)}</h2>
          <p>${U.esc(G.ACT_INFO[run.act - 1].desc)}　·　选择发光的节点继续前行</p>
        </div>
        <svg class="map-svg" viewBox="0 0 ${W} ${H}">${edges}${nodes}</svg>
        <div class="map-legend">${Object.entries(NODE).map(([k, v]) => `<span>${v.name}</span>`).join('')}</div>
      </div>
    </div>`;
  };

  U.shop = function (run, shop) {
    const cards = shop.cards.map((item, i) => {
      const c = G.CARD_MAP[item.id];
      const p = G.priceFor(item.rarity);
      return `<div class="shop-item" data-shop-card="${i}" style="cursor:${item.sold ? 'default' : 'pointer'};opacity:${item.sold ? .35 : 1}">
        <img src="${U.art(G.CARD_ART[item.id] || 'card_scroll')}" style="width:100%;height:96px;object-fit:cover;border-radius:4px" onerror="this.style.opacity='0.12'" />
        <div style="font-weight:700;margin-top:6px">${U.esc(c.name)} <small style="color:#8b7148">${RARITY_NAME[item.rarity] || ''}</small></div>
        <div style="font-size:11px;color:#5a5146">${U.esc(G.cardText({ id: item.id, upgraded: false }))}</div>
        <div class="price">${item.sold ? '已售出' : '¥' + p}</div>
      </div>`;
    }).join('');
    const relics = shop.relics.map((item, i) => {
      const rel = G.RELIC_MAP[item.id];
      const p = G.priceFor('relic');
      return `<div class="shop-item" data-shop-relic="${i}" style="cursor:${item.sold ? 'default' : 'pointer'};opacity:${item.sold ? .35 : 1}">
        <div>${U.icon('relic', 'dark', 'ico-md')}</div>
        <div style="font-weight:700">${U.esc(rel.name)}</div>
        <div style="font-size:11px;color:#5a5146;min-height:36px">${U.esc(rel.desc)}</div>
        <div class="price">${item.sold ? '已售出' : '¥' + p}</div>
      </div>`;
    }).join('');
    const svc = (act, label, desc, key) => {
      const done = shop.services && shop.services[key];
      return `<button class="btn service-btn" data-act="${act}" ${done ? 'disabled' : ''}>
        <b>${done ? '本店已用：' : ''}${label}</b><small>${desc} · ¥${G.priceFor(key)}</small>
      </button>`;
    };
    return `<div class="scroll-page">${U.topBar(run)}<div class="panel">
      <div class="setup-head">${U.icon('shop', 'dark', 'ico-lg')}<h2>山海集市</h2></div>
      <p class="lead">第 ${run.act} 幕货价，雾中商贩摆出符箓与古物，货物与服务售出即不可退换。</p>
      <div class="panel-grid">${cards}</div>
      <div class="panel-grid">${relics}</div>
      <h3 style="font-size:18px;letter-spacing:3px;color:var(--cinnabar-dark);margin:10px 0">集市服务</h3>
      <div class="service-grid">
        ${svc('shop-remove', '移除一张牌', '永久精简牌组', 'remove')}
        ${svc('shop-heal', '疗伤', '回复 30% 最大生命', 'heal')}
        ${svc('shop-upgrade', '淬炼符牌', '升级 1 张牌', 'upgrade')}
        ${svc('shop-purify', '净化诅咒', '清除全部诅咒牌', 'purify')}
      </div>
      <div class="panel-actions">
        <button class="btn primary" data-act="leave-node">离开集市</button>
      </div>
    </div></div>`;
  };

  U.event = function (run, ev) {
    const choices = ev.choices.map((c, i) => `<button class="choice" data-event-choice="${i}">
      <div><b>${U.esc(c.label)}</b><small>${U.esc(c.desc)}</small></div><span>→</span>
    </button>`).join('');
    return `<div class="scroll-page">${U.topBar(run)}<div class="panel">
      <h2>${U.esc(ev.title)}</h2>
      <img class="event-img" src="${U.art(ev.art)}" alt="" onerror="this.style.opacity='0.12'" />
      <p class="lead">${U.esc(ev.text)}</p>
      <div class="choice-list">${choices}</div>
    </div></div>`;
  };

  U.rest = function (run) {
    return `<div class="scroll-page">${U.topBar(run)}<div class="panel">
      <h2>山间营火</h2>
      <p class="lead">火光驱散雾气，你可以在此休整，或以灵火淬炼一张牌。</p>
      <div class="choice-list">
        <button class="choice" data-act="rest-heal"><div><b>打坐养息</b><small>回复 ${Math.round(run.maxHp * 0.3)} 点生命</small></div><span>→</span></button>
        <button class="choice" data-act="rest-upgrade"><div><b>淬炼符牌</b><small>升级牌组中 1 张牌</small></div><span>→</span></button>
        <button class="choice" data-act="rest-smith"><div><b>锻骨</b><small>最大生命 +6，回复 6 点生命</small></div><span>→</span></button>
      </div>
    </div></div>`;
  };

  U.treasure = function (run) {
    return `<div class="scroll-page">${U.topBar(run)}<div class="panel">
      <h2>山海遗藏</h2>
      <p class="lead">石匣中静静躺着一件沾着旧日灵光的遗物。</p>
      <div class="panel-actions">
        <button class="btn primary" data-act="treasure-open">开启石匣（获得随机遗物）</button>
        <button class="btn" data-act="treasure-gold">只取匣中金币（¥${G.goldFor('treasure')}）</button>
      </div>
    </div></div>`;
  };

  U.reward = function (run, reward) {
    const cards = reward.cards.map((cid, i) => {
      const c = G.CARD_MAP[cid];
      return `<div class="shop-item" data-reward-card="${i}" style="cursor:pointer">
        <img src="${U.art(G.CARD_ART[cid] || 'card_scroll')}" style="width:100%;height:96px;object-fit:cover;border-radius:4px" onerror="this.style.opacity='0.12'" />
        <div style="font-weight:700;margin-top:6px">${U.esc(c.name)} <small style="color:#8b7148">${RARITY_NAME[c.rarity] || ''}</small></div>
        <div style="font-size:11px;color:#5a5146">${U.esc(G.cardText({ id: cid, upgraded: false }))}</div>
        <div class="price">加入牌组</div>
      </div>`;
    }).join('');
    return `<div class="scroll-page">${U.topBar(run)}<div class="panel">
      <h2>${reward.title || '战利品'}</h2>
      <p class="lead">${U.esc(reward.lead || '妖气散尽，拾取战利品以继续前行。')}</p>
      <div style="margin-bottom:16px;font-size:16px">金币 <b style="color:#a8322a">+¥${reward.gold}</b>${reward.relic ? `　·　遗物 <b>${U.esc(G.RELIC_MAP[reward.relic].name)}</b>` : ''}</div>
      ${reward.claimed ? '' : `<div class="panel-grid">${cards}</div>`}
      <div class="panel-actions">
        ${reward.claimed ? '' : '<button class="btn" data-act="reward-skip">不拿牌，继续</button>'}
        <button class="btn primary" data-act="leave-node">继续前行</button>
      </div>
    </div></div>`;
  };

  // ---------- 标题 / 开局 setup / 镜渊 / 战绩 ----------
  U.title = function (S) {
    const hasSave = !!localStorage.getItem(G.CONFIG.SAVE_KEY);
    const p = S.profile, M = G.META, tier = M.tierOf(p.rankPoints);
    const next = M.TIERS[tier.index + 1];
    return `<div class="title-screen"><div class="title-content">
      <div class="title-tier"><span class="tier-badge tier-${tier.id}">${U.esc(tier.name)}</span>
        <span>排位 ${p.rankPoints}${next ? ` / ${next.min}（距 ${next.name}）` : ' · 已登顶'}</span>
        <span>赛季 ${U.esc(M.seasonId())}</span>
      </div>
      <h1>山海绘卷</h1><div class="sub">青 丘 行 · 九 尾 狐 的 三 幕 试 炼</div>
      <p>你是青丘白狐，携狐火与灵尾踏入山海。三幕险途，分支抉择，构筑属于你的符牌；通关后可入「镜渊」无尽爬塔，段位随战绩晋升，每局命格与天象皆不相同。</p>
      <div class="title-actions">
        ${hasSave ? `<button class="btn primary" data-act="continue">${U.icon('scroll', 'dark', 'ico-xs')}继续上次旅程</button>` : ''}
        <button class="btn ${hasSave ? '' : 'primary'}" data-act="new-run">${U.icon('map', 'dark', 'ico-xs')}开启主线三幕</button>
        <button class="btn" data-act="new-endless">${U.icon('mirror', 'dark', 'ico-xs')}镜渊无尽</button>
        <button class="btn ghost" data-act="show-profile">${U.icon('hourglass', 'light', 'ico-xs')}战绩与成就</button>
        <button class="btn ghost" data-act="title-info">玩法说明</button>
      </div>
      <div class="title-meta">累计 ${p.totalRuns} 局 · ${p.totalWins} 次通关 · 最深镜渊 ${p.bestEndless} 层 · 成就 ${p.achievements.length}/${M.ACHIEVEMENTS.length}</div>
    </div></div>`;
  };

  U.setup = function (S) {
    const su = S.setup, M = G.META, p = S.profile;
    const tier = M.tierOf(p.rankPoints);
    const isEndless = su.mode === 'endless';
    const dest = su.destinies.map(id => {
      const d = M.DESTINY_MAP[id], sel = su.destiny === id;
      return `<button class="pick-card ${sel ? 'picked' : ''}" data-act="pick-destiny" data-destiny="${id}">
        <div class="pick-title">${U.esc(d.name)}</div><div class="pick-desc">${U.esc(d.desc)}</div>
      </button>`;
    }).join('');
    const rel = su.relics.map(id => {
      const r = G.RELIC_MAP[id], sel = su.relic === id;
      return `<button class="pick-card ${sel ? 'picked' : ''}" data-act="pick-relic" data-relic="${id}">
        <div class="pick-title">✦ ${U.esc(r.name)}</div><div class="pick-desc">${U.esc(r.desc)}</div>
      </button>`;
    }).join('');
    return `<div class="scroll-page"><div class="panel setup-panel">
      <div class="setup-head">
        ${U.icon(isEndless ? 'mirror' : 'fox', 'dark', 'ico-lg')}
        <span class="tier-badge tier-${tier.id}">${U.esc(tier.name)}</span>
        <h2>${isEndless ? '镜渊 · 启程前定命' : '青丘 · 启程前定命'}</h2>
      </div>
      <p class="lead">当前段位「${U.esc(tier.name)}」：敌人生命 ×${tier.hpMul.toFixed(2)}、攻击 +${tier.dmgBonus}、天象 ${tier.affixCount} 条；
        补偿：金币 +${Math.round(tier.goldBonus * 100)}%、战利品选牌 ${tier.rewardCards} 张${tier.extraRelic ? `、额外起始遗物 ${tier.extraRelic} 件` : ''}。
        赛季 ${U.esc(M.seasonId())} 的天象将于出发时按段位抽取。</p>
      <h3 class="section-title">一、择一命格</h3>
      <div class="pick-grid">${dest}</div>
      <h3 class="section-title">二、择一起始遗物</h3>
      <div class="pick-grid">${rel}</div>
      <div class="panel-actions">
        <button class="btn primary" data-act="begin-run" ${su.destiny && su.relic ? '' : 'disabled'}>启程</button>
        <button class="btn" data-act="back-title">返回</button>
      </div>
    </div></div>`;
  };

  const ENDLESS_DESC = {
    battle: '常规妖物，稳步积累',
    elite: '强敌当前，胜利奖励更丰',
    boss: '每十层镇守的镜渊首领，击败可得遗物',
    event: '山海奇遇，祸福难料',
    shop: '补给符牌、遗物与集市服务',
    rest: '回复生命或淬炼符牌',
    treasure: '匣中遗物或金币'
  };

  U.endless = function (S) {
    const run = S.run, layer = run.endlessLayer || 1;
    const win = G.endlessWindow(run.seed, layer, 6, run.endlessPath || []);
    const avail = G.endlessAvailable(run.seed, layer, run.endlessFrom);
    const W = 820, rowH = 126, padX = 120, padRight = 46, padTop = 60, padBottom = 56;
    const H = padTop + padBottom + (win.layers.length - 1) * rowH;
    const pos = (n, idx) => ({ x: padX + n.x * (W - padX - padRight), y: H - padBottom - idx * rowH });
    const curIdx = win.layers.findIndex(l => l.layer === layer);
    const curN = win.layers[curIdx] ? win.layers[curIdx].nodes : [];

    const edges = win.layers.slice(0, -1).map((L, i) => L.nodes.flatMap(a => {
      const pa = pos(a, i);
      return a.next.map(tcol => {
        const b = win.layers[i + 1].nodes[tcol];
        if (!b) return '';
        const pb = pos(b, i + 1);
        const active = (a.visited && b.visited) || (a.visited && b.layer === layer && avail.includes(b.col));
        return `<path d="M${pa.x},${pa.y} C${pa.x},${(pa.y + pb.y) / 2} ${pb.x},${(pa.y + pb.y) / 2} ${pb.x},${pb.y}"
          fill="none" stroke="${active ? '#a8322a' : 'rgba(80,64,45,.32)'}" stroke-width="${active ? 3 : 1.6}"
          ${active ? 'stroke-dasharray="6 4"' : ''} />`;
      });
    }).join('')).join('');

    const nodes = win.layers.map((L, i) => L.nodes.map(n => {
      const p = pos(n, i), info = NODE[n.type] || NODE.battle;
      const isCur = n.layer === layer, canPick = isCur && avail.includes(n.col);
      const r = n.type === 'boss' ? 26 : 20, sz = n.type === 'boss' ? 30 : 24;
      const ico = n.type === 'boss' && run.mode === 'endless' ? 'mirror' : (NODE_ICON[n.type] || 'scroll');
      const op = canPick || n.visited || isCur ? 1 : (L.layer < layer ? .32 : .5);
      return `<g class="endless-node ${canPick ? 'available' : ''} ${n.visited ? 'visited' : ''}"
        data-endless-col="${n.col}" opacity="${op}">
        ${canPick ? `<circle cx="${p.x}" cy="${p.y}" r="${r + 7}" fill="none" stroke="#a8322a" stroke-width="2" stroke-dasharray="4 3" />` : ''}
        ${n.visited ? `<circle cx="${p.x}" cy="${p.y}" r="${r + 5}" fill="none" stroke="#b8893c" stroke-width="3" />` : ''}
        <circle cx="${p.x}" cy="${p.y}" r="${r}" fill="${info.color}" stroke="${isCur ? '#f6e7c8' : '#3a2e22'}" stroke-width="${isCur ? 3 : 2}" />
        <image href="${U.iconPath(ico, 'light')}" x="${p.x - sz / 2}" y="${p.y - sz / 2}" width="${sz}" height="${sz}" />
        <text x="${p.x}" y="${p.y + r + 15}" text-anchor="middle" fill="#4b3e2f" font-size="10">${info.name}</text>
      </g>`;
    }).join('')).join('');

    const labels = win.layers.map((L, i) => {
      const y = H - padBottom - i * rowH;
      const mark = L.layer % 10 === 0 ? ' · 首领' : L.layer % 5 === 0 ? ' · 精英' : '';
      return `<text x="28" y="${y + 4}" fill="${L.layer === layer ? '#a8322a' : '#6a5b48'}" font-size="13" font-weight="${L.layer === layer ? 700 : 400}">第 ${L.layer} 层${mark}</text>`;
    }).join('');
    const bandY = H - padBottom - curIdx * rowH - 34;
    const band = curIdx >= 0 ? `<rect x="10" y="${bandY}" width="${W - 20}" height="68" rx="10" fill="rgba(168,50,42,.07)" stroke="rgba(168,50,42,.28)" stroke-dasharray="5 4" />` : '';

    const choices = curN.map((n, i) => {
      const info = NODE[n.type] || NODE.battle;
      const can = avail.includes(i);
      return `<button class="choice endless-choice ${can ? '' : 'locked'}" data-endless-col="${i}" ${can ? '' : 'disabled'}>
        <div class="endless-choice-main">
          ${U.icon(NODE_ICON[n.type] || 'scroll', 'dark', 'ico-md')}
          <div><b>第 ${layer} 层 · ${info.name}</b><small>${U.esc(ENDLESS_DESC[n.type] || '')}</small></div>
        </div><span>→</span>
      </button>`;
    }).join('');

    return `<div class="scroll-page">${U.topBar(run)}<div class="panel endless-panel">
      <div class="setup-head">
        ${U.icon('mirror', 'dark', 'ico-lg')}
        <h2>镜渊 · 第 ${layer} 层</h2>
      </div>
      <p class="lead">镜中复有镜，渊下再无底。沿着发光的分支前行，每十层镇守首领；妖气渐盛，金币与战利品亦随之丰厚，随时可收手结算。</p>
      <div class="endless-map-wrap">
        <svg class="endless-map-svg" viewBox="0 0 ${W} ${H}">${band}${labels}${edges}${nodes}</svg>
      </div>
      <h3 class="section-title">当前层可选分支</h3>
      <div class="choice-list">${choices}</div>
      <div class="panel-actions">
        <button class="btn" data-act="endless-retire">收手归丘（结算本局）</button>
      </div>
    </div></div>`;
  };

  U.profile = function (S) {
    const M = G.META, p = S.profile, tier = M.tierOf(p.rankPoints), next = M.TIERS[tier.index + 1];
    const pct = next ? Math.max(0, Math.min(100, Math.round((p.rankPoints - tier.min) / (next.min - tier.min) * 100))) : 100;
    const ladder = M.TIERS.map(t => `<div class="ladder-step ${t.index <= tier.index ? 'reached' : ''} ${t.id === tier.id ? 'current' : ''}">
      <span>${U.esc(t.name)}</span><small>${t.min}</small></div>`).join('');
    const ach = M.ACHIEVEMENTS.map(a => {
      const got = p.achievements.includes(a.id);
      return `<div class="ach-card ${got ? 'got' : ''}"><b>${got ? '✦ ' : '◇ '}${U.esc(a.name)}</b><small>${U.esc(a.desc)}</small></div>`;
    }).join('');
    const hist = p.history.length ? p.history.map(h => `<tr>
      <td>${new Date(h.ts).toLocaleDateString('zh-CN')}</td>
      <td>${h.mode === 'endless' ? '镜渊' : '主线'}</td>
      <td>第 ${h.act} 幕 / ${h.floor} 层</td>
      <td>${h.won ? '通关' : h.retired ? '收手' : '败退'}</td>
      <td>+${h.gain}</td>
    </tr>`).join('') : '<tr><td colspan="5" style="text-align:center;color:#8b7f6f">尚无战绩，启程后自动记录</td></tr>';
    return `<div class="scroll-page"><div class="panel profile-panel">
      <div class="setup-head">${U.icon('hourglass', 'dark', 'ico-lg')}<span class="tier-badge tier-${tier.id}">${U.esc(tier.name)}</span><h2>战绩 · 段位 · 成就</h2></div>
      <p class="lead">段位只作称号与难度刻度，不锁内容。当前排位 ${p.rankPoints}${next ? `，距「${next.name}」还差 ${next.min - p.rankPoints} 分` : '，已达最高段位'}。</p>
      <div class="rank-progress"><div class="rank-fill" style="width:${pct}%"></div></div>
      <div class="ladder">${ladder}</div>
      <div class="stats-grid">
        <div><small>总场次</small><b>${p.totalRuns}</b></div>
        <div><small>主线通关</small><b>${p.totalWins}</b></div>
        <div><small>累计胜场</small><b>${p.totalBattles}</b></div>
        <div><small>累计出牌</small><b>${p.totalCardsPlayed}</b></div>
        <div><small>最深镜渊</small><b>${p.bestEndless} 层</b></div>
        <div><small>最高连胜</small><b>${p.bestStreak}</b></div>
      </div>
      <h3 class="section-title">成就（${p.achievements.length}/${M.ACHIEVEMENTS.length}）</h3>
      <div class="ach-grid">${ach}</div>
      <h3 class="section-title">近期战绩</h3>
      <table class="history-table"><thead><tr><th>日期</th><th>模式</th><th>进度</th><th>结果</th><th>段位分</th></tr></thead><tbody>${hist}</tbody></table>
      <div class="panel-actions"><button class="btn primary" data-act="back-title">返回卷首</button></div>
    </div></div>`;
  };

  U.modalCardPicker = function (title, cards, onPick, opts = {}) {
    const ov = document.getElementById('overlay');
    ov.innerHTML = `<div class="modal"><h3>${U.esc(title)}</h3>
      <p style="color:#5a5146;margin-top:0">${U.esc(opts.hint || '点击一张牌确认选择')}</p>
      <div class="modal-grid">${cards.map((c, i) => U.cardHTML(c, { playable: true }).replace('data-hand-index=""', `data-pick-index="${i}"`)).join('')}</div>
      <div class="panel-actions"><button class="btn" data-act="close-modal">取消</button></div>
    </div>`;
    ov.classList.add('open');
    ov.onclick = (e) => {
      const pick = e.target.closest('[data-pick-index]');
      if (pick) { const idx = +pick.dataset.pickIndex; ov.classList.remove('open'); ov.onclick = null; onPick(idx); return; }
      if (e.target.closest('[data-act="close-modal"]') || e.target === ov) { ov.classList.remove('open'); ov.onclick = null; }
    };
  };

  U.closeModal = function () {
    const ov = document.getElementById('overlay');
    ov.classList.remove('open'); ov.innerHTML = ''; ov.onclick = null;
  };

  // 手牌防裁切：不依赖 safe center（旧版 Android WebView 会回退 center 导致左侧牌负坐标）
  U.fitHand = function () {
    const h = document.getElementById('app') && document.querySelector('.hand');
    if (!h) return;
    if (h.scrollWidth <= h.clientWidth + 1) h.classList.add('centered');
    else h.classList.remove('centered');
    if (h.scrollLeft < 0) h.scrollLeft = 0;
  };

  U.render = function () {
    const S = G.state, run = S.run;
    const app = document.getElementById('app');
    if (S.view === 'title') {
      app.innerHTML = U.title(S);
    } else if (S.view === 'setup') {
      app.innerHTML = U.setup(S);
    } else if (S.view === 'profile') {
      app.innerHTML = U.profile(S);
    } else if (S.view === 'endless') {
      app.innerHTML = U.endless(S);
    } else if (S.view === 'battle') {
      app.innerHTML = U.battle(run, S.battle);
    } else if (S.view === 'map') {
      app.innerHTML = U.map(run);
    } else if (S.view === 'shop') {
      app.innerHTML = U.shop(run, S.shop);
    } else if (S.view === 'event') {
      app.innerHTML = U.event(run, S.event);
    } else if (S.view === 'rest') {
      app.innerHTML = U.rest(run);
    } else if (S.view === 'treasure') {
      app.innerHTML = U.treasure(run);
    } else if (S.view === 'reward') {
      app.innerHTML = U.reward(run, S.reward);
    } else if (S.view === 'ending') {
      const info = S.settleInfo, p = S.profile;
      const tier = G.META.tierOf(p.rankPoints);
      app.innerHTML = `<div class="scroll-page"><div class="end-banner" style="background:url('${U.art(G.ACT_INFO[run.act - 1].bg)}') center/cover">
        <h1>${S.ending === 'win' ? '妄境破 · 归青丘' : '灵光散 · 再入轮回'}</h1>
        <p>${S.ending === 'win' ? '镜中九尾·妄化为青烟，山海重归清宁。' : '此番修行止于此处，狐火未熄，来日可再启卷。'}</p>
        <p>共击败 ${run.stats.battlesWon} 场战斗 · 打出 ${run.stats.cardsPlayed} 张牌 · 抵达第 ${run.act} 幕第 ${run.floor} 层${run.mode === 'endless' ? `（镜渊第 ${run.floor} 层）` : ''}</p>
        <div class="settle-box">
          <div>段位分 <b>+${info ? info.gain : 0}</b>　·　当前 <span class="tier-badge tier-${tier.id}">${U.esc(tier.name)}</span>（${p.rankPoints}）</div>
          ${info && info.promoted ? `<div class="promote">✦ 段位晋升：${U.esc(info.before.name)} → ${U.esc(info.after.name)} ✦</div>` : ''}
        </div>
        <div class="panel-actions" style="justify-content:center">
          <button class="btn primary" data-act="new-run">再启主线</button>
          <button class="btn" data-act="new-endless">入镜渊</button>
          <button class="btn ghost" data-act="show-profile">查看战绩</button>
          <button class="btn ghost" data-act="back-title">返回卷首</button>
        </div>
      </div></div>`;
    }
    U.fitHand();
    document.title = '山海绘卷 · 青丘行';
  };
})(window);
