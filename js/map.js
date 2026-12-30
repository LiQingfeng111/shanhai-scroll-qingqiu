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
})(window);
