/* 地图生成：三幕分支 DAG + 可复现随机 */
(function (global) {
  'use strict';
  const G = global.SHANHAI = global.SHANHAI || {};

  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  G.rng = rng;

  function pick(arr, r) { return arr[Math.floor(r() * arr.length)]; }
  function pickWeighted(weights, r) {
    const total = Object.values(weights).reduce((a, b) => a + b, 0);
    let x = r() * total;
    for (const [k, w] of Object.entries(weights)) { x -= w; if (x <= 0) return k; }
    return Object.keys(weights)[0];
  }
  G.pick = pick;
  G.pickWeighted = pickWeighted;

  G.generateMap = function (act, seed) {
    const r = rng(seed + act * 99991);
    const ROWS = G.CONFIG.ROWS_PER_ACT;
    const nodes = [];
    const rows = [];
    let id = 0;

    for (let row = 0; row < ROWS; row++) {
      let count;
      if (row === 0) count = 2;
      else if (row === ROWS - 1) count = 1;
      else count = 2 + (r() < 0.42 ? 1 : 0);
      const rowNodes = [];
      for (let i = 0; i < count; i++) {
        let type;
        if (row === 0) type = 'battle';
        else if (row === ROWS - 1) type = 'boss';
        else if (row === ROWS - 2) type = r() < 0.6 ? 'rest' : 'shop';
        else {
          const w = { battle: 52, event: 18, shop: 8, rest: 9, elite: 9, treasure: 4 };
          if (row < 4) { w.elite = 0; w.shop = 5; }
          type = pickWeighted(w, r);
        }
        const node = { id: id++, act, row, col: i, count, type, x: (i + 1) / (count + 1), y: row / (ROWS - 1), next: [], visited: false };
        nodes.push(node);
        rowNodes.push(node);
      }
      rows.push(rowNodes);
    }

    // 连线：每个节点连到下一行 1~2 个邻近节点，并保证下一行每个节点都有入边
    for (let row = 0; row < ROWS - 1; row++) {
      const cur = rows[row], nxt = rows[row + 1];
      const incoming = new Set();
      for (const n of cur) {
        const sorted = [...nxt].sort((a, b) => Math.abs(a.x - n.x) - Math.abs(b.x - n.x));
        const k = Math.min(sorted.length, r() < 0.45 ? 2 : 1);
        for (let i = 0; i < k; i++) { n.next.push(sorted[i].id); incoming.add(sorted[i].id); }
      }
      for (const target of nxt) {
        if (!incoming.has(target.id)) {
          const closest = [...cur].sort((a, b) => Math.abs(a.x - target.x) - Math.abs(b.x - target.x))[0];
          closest.next.push(target.id);
        }
      }
    }
    // 确保每幕至少一个商店与一个营火
    for (const needed of ['shop', 'rest', 'elite']) {
      if (!nodes.some(n => n.type === needed && n.row > 0 && n.row < ROWS - 1)) {
        const cand = rows[needed === 'elite' ? 6 : 4];
        cand[0].type = needed;
      }
    }
    return { act, rows: ROWS, nodes, currentId: null, available: nodes.filter(n => n.row === 0).map(n => n.id) };
  };

  // ---------- 镜渊无尽：可无限延展的分层分支 DAG ----------
  function endlessLayerNodes(seed, layer) {
    const r = rng((seed ^ Math.imul(layer, 2654435761)) >>> 0);
    let count, types;
    if (layer === 1) { count = 3; types = ['battle', 'battle', 'event']; }
    else if (layer % 10 === 0) { count = 1; types = ['boss']; }
    else if (layer % 5 === 0) { count = 2; types = ['elite', 'rest']; }
    else {
      count = r() < 0.45 ? 2 : 3;
      types = [];
      for (let i = 0; i < count; i++) {
        types.push(pickWeighted({ battle: 46, event: 18, shop: 12, rest: 12, elite: 8, treasure: 4 }, r));
      }
      if (!types.includes('battle')) types[0] = 'battle';
    }
    return types.map((type, i) => ({
      id: `L${layer}_${i}`, layer, col: i, count, type,
      x: (i + 1) / (count + 1), y: 0, next: [], visited: false
    }));
  }
  G.endlessLayerNodes = endlessLayerNodes;

  // 计算 layer -> layer+1 的边，保证下一层所有节点都有入边（全可达）
  function endlessEdges(seed, layer, cur, nxt) {
    const r = rng((seed ^ Math.imul(layer, 40503) ^ 0x9e3779b9) >>> 0);
    const incoming = new Set();
    for (let i = 0; i < cur.length; i++) {
      cur[i].next = [];
      const a = i % nxt.length;
      cur[i].next.push(a); incoming.add(a);
      if (nxt.length > 1 && r() < 0.55) {
        const b = (i + 1) % nxt.length;
        if (b !== a) { cur[i].next.push(b); incoming.add(b); }
      }
    }
    for (let j = 0; j < nxt.length; j++) {
      if (!incoming.has(j)) {
        const from = j % cur.length;
        if (!cur[from].next.includes(j)) cur[from].next.push(j);
      }
    }
    return cur;
  }
  G.endlessEdges = endlessEdges;

  // 生成包含当前层前后共 count 层的可视窗口；path 为已选节点 [{layer,col,type}]
  G.endlessWindow = function (seed, currentLayer, count, path) {
    const from = Math.max(1, currentLayer - 2);
    const to = currentLayer + count - 3;
    const layers = [];
    const visited = new Set((path || []).map(p => p.layer + ':' + p.col));
    for (let L = from; L <= to; L++) {
      const nodes = endlessLayerNodes(seed, L);
      nodes.forEach(n => { n.visited = visited.has(L + ':' + n.col); });
      layers.push({ layer: L, nodes });
    }
    for (let i = 0; i < layers.length - 1; i++) {
      endlessEdges(seed, layers[i].layer, layers[i].nodes, layers[i + 1].nodes);
    }
    return { from, to, currentLayer, layers };
  };

  // 当前层可选节点下标
  G.endlessAvailable = function (seed, currentLayer, fromCol) {
    const cur = endlessLayerNodes(seed, currentLayer);
    if (currentLayer === 1 || fromCol == null) return cur.map((_, i) => i);
    const prev = endlessLayerNodes(seed, currentLayer - 1);
    endlessEdges(seed, currentLayer - 1, prev, cur);
    return prev[fromCol] ? prev[fromCol].next.slice() : cur.map((_, i) => i);
  };
})(window);
