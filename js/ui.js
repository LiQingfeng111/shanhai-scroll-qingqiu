/* 界面渲染层 */
(function (global) {
  'use strict';
  const G = global.SHANHAI = global.SHANHAI || {};
  const U = G.UI = {};
  const TYPE_NAME = { attack: '攻击', skill: '技能', power: '能力', curse: '诅咒', status: '状态' };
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
    G.FX.log = msg => { if (G.state.battle) G.state.battle.log.push(msg); };
    G.FX.shake = uid => U.shake(uid);
    G.FX.victory = () => G.onBattleEnd('won');
    G.FX.defeat = () => G.onBattleEnd('lost');
  }
  U.bindFX = bindFX;

  U.topBar = function (run) {
    const hpPct = Math.max(0, Math.round(run.hp / run.maxHp * 100));
    const relics = run.relics.map(id => {
      const r = G.RELIC_MAP[id];
      return `<div class="relic-chip" title="${U.esc(r.name)}：${U.esc(r.desc)}">${U.esc(r.name.slice(0, 1))}</div>`;
    }).join('');
    return `<div class="top-bar">
      <div class="brand">山海绘卷<span>·</span>青丘行</div>
      <div class="stat-group">
        <div class="stat">第 ${run.act} 幕 · ${run.floor} 层</div>
        <div class="stat">生命 <div class="hp-bar"><div class="hp-fill" style="width:${hpPct}%"></div></div> <b>${run.hp}/${run.maxHp}</b></div>
        <div class="stat">金币 <b>¥${run.gold}</b></div>
        <div class="stat">牌组 <b>${run.deck.length}</b></div>
        <div class="relic-bar">${relics}</div>
        <button class="btn" data-act="view-deck">查看牌组</button>
      </div>
    </div>`;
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

  function statusChips(unit, isPlayer) {
    const meta = G.CONFIG.STATUS_META;
    return Object.entries(unit.statuses || {}).filter(([k, v]) => v > 0 && meta[k]).map(([k, v]) =>
      `<span class="status-chip" style="background:${meta[k].color}" title="${U.esc(meta[k].name)}：${U.esc(meta[k].desc)}">${meta[k].icon} ${v}</span>`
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
    return `<div class="scroll-page">
      ${U.topBar(run)}
      <div class="battle-stage" style="background-image:url('${U.art(info.bg)}')">
        <div class="battle-log" id="battle-log">${B.log.slice(-10).map(l => `<div>${U.esc(l)}</div>`).join('')}</div>
        <div class="battle-field">
          <div class="hero-side" data-uid="player">
            <img class="hero-portrait" src="${U.art('route_test2/generated')}" alt="九尾狐" onerror="this.style.opacity='0.12'" />
            <div class="unit-name">青丘九尾狐</div>
            <div class="hp-line">生命 ${run.hp}/${run.maxHp}</div>
            <div class="status-list">${statusChips(B.player, true)}</div>
            ${B.player.block > 0 ? `<div class="block-badge">${B.player.block}</div>` : ''}
          </div>
          <div class="enemy-row">${enemies}</div>
        </div>
        <div class="battle-bottom">
          <div class="battle-hud">
            <div class="energy-orb"><div style="text-align:center">${B.energy}<small>灵力</small></div></div>
            <div style="display:flex;gap:8px;align-items:center">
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
      return `<g class="map-node ${avail ? 'available' : ''}" data-node="${n.id}" opacity="${avail || visited || isCur ? 1 : .55}">
        <circle cx="${p.x}" cy="${p.y}" r="${n.type === 'boss' ? 24 : 18}" fill="${info.color}" stroke="${isCur ? '#f6e7c8' : '#3a2e22'}" stroke-width="${isCur ? 4 : 2}" />
        <text x="${p.x}" y="${p.y + 5}" text-anchor="middle" fill="#fff3dc" font-size="${n.type === 'boss' || n.type === 'elite' ? 11 : 14}" font-weight="700">${info.icon}</text>
        <text x="${p.x}" y="${p.y + 32}" text-anchor="middle" fill="#4b3e2f" font-size="10">${info.name}</text>
      </g>`;
    }).join('');
    return `<div class="scroll-page">
      ${U.topBar(run)}
      <div class="map-wrap">
        <div class="map-header">
          <h2>${U.esc(G.ACT_INFO[run.act - 1].name)}</h2>
          <p>${U.esc(G.ACT_INFO[run.act - 1].desc)}　·　选择发光的节点继续前行</p>
        </div>
        <svg class="map-svg" viewBox="0 0 ${W} ${H}">${edges}${nodes}</svg>
        <div class="map-legend">${Object.entries(NODE).map(([k, v]) => `<span>${v.name}</span>`).join('')}</div>
      </div>
    </div>`;
  };

  U.shop = function (run, shop) {
    const priceMul = 1 - G.relicHook(run, 'shopPrice', { run });
    const price = n => Math.round(n * priceMul);
    const cards = shop.cards.map((item, i) => {
      const c = G.CARD_MAP[item.id];
      const p = price(item.price);
      return `<div class="shop-item" data-shop-card="${i}" style="cursor:${item.sold ? 'default' : 'pointer'};opacity:${item.sold ? .35 : 1}">
        <img src="${U.art(G.CARD_ART[item.id] || 'card_scroll')}" style="width:100%;height:96px;object-fit:cover;border-radius:4px" onerror="this.style.opacity='0.12'" />
        <div style="font-weight:700;margin-top:6px">${U.esc(c.name)}</div>
        <div style="font-size:11px;color:#5a5146">${U.esc(G.cardText({ id: item.id, upgraded: false }))}</div>
        <div class="price">${item.sold ? '已售出' : '¥' + p}</div>
      </div>`;
    }).join('');
    const relics = shop.relics.map((item, i) => {
      const r = G.RELIC_MAP[item.id];
      return `<div class="shop-item" data-shop-relic="${i}" style="cursor:${item.sold ? 'default' : 'pointer'};opacity:${item.sold ? .35 : 1}">
        <div style="font-size:36px;color:#a8322a">✦</div>
        <div style="font-weight:700">${U.esc(r.name)}</div>
        <div style="font-size:11px;color:#5a5146;min-height:36px">${U.esc(r.desc)}</div>
        <div class="price">${item.sold ? '已售出' : '¥' + price(item.price)}</div>
      </div>`;
    }).join('');
    return `<div class="scroll-page">${U.topBar(run)}<div class="panel">
      <h2>山海集市</h2>
      <p class="lead">雾中商贩摆出符箓与古物，货物售出即不可退换。</p>
      <div class="panel-grid">${cards}</div>
      <div class="panel-grid">${relics}</div>
      <div class="panel-actions">
        <button class="btn" data-act="shop-remove" ${shop.removed ? 'disabled' : ''}>${shop.removed ? '今日已删牌' : '移除一张牌 · ¥' + price(75 + run.removals * 25)}</button>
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
        <button class="btn" data-act="treasure-gold">只取匣中金币（¥65）</button>
      </div>
    </div></div>`;
  };

  U.reward = function (run, reward) {
    const cards = reward.cards.map((cid, i) => {
      const c = G.CARD_MAP[cid];
      return `<div class="shop-item" data-reward-card="${i}" style="cursor:pointer">
        <img src="${U.art(G.CARD_ART[cid] || 'card_scroll')}" style="width:100%;height:96px;object-fit:cover;border-radius:4px" onerror="this.style.opacity='0.12'" />
        <div style="font-weight:700;margin-top:6px">${U.esc(c.name)}</div>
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

  U.render = function () {
    const S = G.state, run = S.run;
    const app = document.getElementById('app');
    if (S.view === 'title') {
      const hasSave = !!localStorage.getItem(G.CONFIG.SAVE_KEY);
      app.innerHTML = `<div class="title-screen"><div class="title-content">
        <h1>山海绘卷</h1><div class="sub">青 丘 行 · 九 尾 狐 的 三 幕 试 炼</div>
        <p>你是青丘白狐，携狐火与灵尾踏入山海。三幕险途，分支抉择，构筑属于你的符牌；于山林、大泽与天墟之间，照见并击碎那面映出妄念的镜。</p>
        <div class="title-actions">
          ${hasSave ? '<button class="btn primary" data-act="continue">继续上次旅程</button>' : ''}
          <button class="btn ${hasSave ? '' : 'primary'}" data-act="new-run">开启新旅程</button>
          <button class="btn ghost" data-act="title-info">玩法说明</button>
        </div>
      </div></div>`;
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
      app.innerHTML = `<div class="scroll-page"><div class="end-banner" style="background:url('${U.art(G.ACT_INFO[run.act - 1].bg)}') center/cover">
        <h1>${S.ending === 'win' ? '妄境破 · 归青丘' : '灵光散 · 再入轮回'}</h1>
        <p>${S.ending === 'win' ? '镜中九尾·妄化为青烟，山海重归清宁。' : '此番修行止于此处，狐火未熄，来日可再启卷。'}</p>
        <p>共击败 ${run.stats.battlesWon} 场战斗 · 打出 ${run.stats.cardsPlayed} 张牌 · 抵达第 ${run.act} 幕第 ${run.floor} 层</p>
        <button class="btn primary" data-act="new-run">再启一局</button>
      </div></div>`;
    }
    document.title = '山海绘卷 · 青丘行';
  };
})(window);
