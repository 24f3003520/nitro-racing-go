class Track {
  constructor() {
    this.width = 240;
    this.anchors = [
      { x: 700, y: 1250 },
      { x: 620, y: 950 },
      { x: 620, y: 550 },
      { x: 780, y: 300 },
      { x: 1100, y: 260 },
      { x: 1350, y: 420 },
      { x: 1500, y: 420 },
      { x: 1650, y: 260 },
      { x: 2000, y: 240 },
      { x: 2250, y: 420 },
      { x: 2250, y: 750 },
      { x: 2050, y: 950 },
      { x: 1750, y: 950 },
      { x: 1600, y: 1100 },
      { x: 1600, y: 1300 },
      { x: 1800, y: 1450 },
      { x: 1800, y: 1600 },
      { x: 1500, y: 1750 },
      { x: 950, y: 1750 },
      { x: 700, y: 1550 },
    ];
    this.points = this._buildSpline(this.anchors, 24);
    this.points = this._resample(this.points, 10);
    this._computeNormals();
    this.length = this.points.length;
    this.startIndex = 0;
    this.decorations = this._buildDecorations();
  }

  _catmullRom(p0, p1, p2, p3, t) {
    const t2 = t * t, t3 = t2 * t;
    const x = 0.5 * ((2 * p1.x) + (-p0.x + p2.x) * t +
      (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
      (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3);
    const y = 0.5 * ((2 * p1.y) + (-p0.y + p2.y) * t +
      (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
      (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3);
    return { x, y };
  }

  _buildSpline(anchors, segmentsPerSpan) {
    const n = anchors.length;
    const raw = [];
    for (let i = 0; i < n; i++) {
      const p0 = anchors[(i - 1 + n) % n];
      const p1 = anchors[i];
      const p2 = anchors[(i + 1) % n];
      const p3 = anchors[(i + 2) % n];
      for (let s = 0; s < segmentsPerSpan; s++) {
        const t = s / segmentsPerSpan;
        raw.push(this._catmullRom(p0, p1, p2, p3, t));
      }
    }
    return raw;
  }

  _resample(points, spacing) {
    const n = points.length;
    let total = 0;
    const segLens = [];
    for (let i = 0; i < n; i++) {
      const a = points[i], b = points[(i + 1) % n];
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      segLens.push(d);
      total += d;
    }
    const count = Math.floor(total / spacing);
    const out = [];
    let segIdx = 0, segPos = 0;
    let acc = 0;
    for (let i = 0; i < count; i++) {
      const targetDist = i * spacing;
      while (acc + segLens[segIdx] < targetDist) {
        acc += segLens[segIdx];
        segIdx = (segIdx + 1) % n;
      }
      const remain = targetDist - acc;
      const a = points[segIdx], b = points[(segIdx + 1) % n];
      const segLen = segLens[segIdx] || 1;
      const t = remain / segLen;
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
    return out;
  }

  _computeNormals() {
    const n = this.points.length;
    for (let i = 0; i < n; i++) {
      const prev = this.points[(i - 1 + n) % n];
      const next = this.points[(i + 1) % n];
      const dx = next.x - prev.x, dy = next.y - prev.y;
      const len = Math.hypot(dx, dy) || 1;
      const tx = dx / len, ty = dy / len;
      this.points[i].tangent = { x: tx, y: ty };
      this.points[i].normal = { x: -ty, y: tx };
    }
  }

  _buildDecorations() {
    const decor = [];
    const n = this.points.length;
    for (let i = 0; i < n; i += 7) {
      if (i < 12 || (n - i) < 12) continue; // keep start/finish clear
      const p = this.points[i];
      const side = (i % 14 === 0) ? 1 : -1;
      const dist = this.width / 2 + 60 + (i % 5) * 14;
      const x = p.x + p.normal.x * side * dist;
      const y = p.y + p.normal.y * side * dist;
      const type = (i % 21 === 0) ? 'cone' : 'tree';
      decor.push({ x, y, type, seed: (i * 37) % 100 });
    }
    return decor;
  }

  // Find nearest point index to (x,y), searching near a hint for performance.
  nearestIndex(x, y, hint = 0) {
    const n = this.length;
    let best = -1, bestD = Infinity;
    const windowSize = 60;
    for (let k = -windowSize; k <= windowSize; k++) {
      const idx = ((hint + k) % n + n) % n;
      const p = this.points[idx];
      const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
      if (d < bestD) { bestD = d; best = idx; }
    }
    return { index: best, dist: Math.sqrt(bestD) };
  }

  signedOffset(x, y, index) {
    const p = this.points[index];
    const dx = x - p.x, dy = y - p.y;
    return dx * p.normal.x + dy * p.normal.y;
  }

  draw(ctx) {
    const n = this.points.length;
    // Road surface
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const p = this.points[i % n];
      const hx = p.x + p.normal.x * this.width / 2;
      const hy = p.y + p.normal.y * this.width / 2;
      if (i === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
    }
    for (let i = n; i >= 0; i--) {
      const p = this.points[i % n];
      const hx = p.x - p.normal.x * this.width / 2;
      const hy = p.y - p.normal.y * this.width / 2;
      ctx.lineTo(hx, hy);
    }
    ctx.closePath();
    ctx.fillStyle = '#2b2f3a';
    ctx.fill();

    // Curbs
    const curbW = 16;
    for (let i = 0; i < n; i += 1) {
      const p = this.points[i];
      const stripe = Math.floor(i / 3) % 2 === 0;
      if (!stripe) continue;
      ctx.fillStyle = (Math.floor(i / 3) % 4 < 2) ? '#e8453c' : '#f4f4f4';
      for (const side of [1, -1]) {
        const ox = p.x + p.normal.x * side * (this.width / 2 - curbW / 2);
        const oy = p.y + p.normal.y * side * (this.width / 2 - curbW / 2);
        ctx.beginPath();
        ctx.arc(ox, oy, curbW / 2 + 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Center dashed line
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 4;
    ctx.setLineDash([18, 18]);
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const p = this.points[i % n];
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Start/finish line
    const sp = this.points[this.startIndex];
    const hw = this.width / 2;
    const sx1 = sp.x + sp.normal.x * hw, sy1 = sp.y + sp.normal.y * hw;
    const sx2 = sp.x - sp.normal.x * hw, sy2 = sp.y - sp.normal.y * hw;
    const segs = 10;
    for (let i = 0; i < segs; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#fff' : '#111';
      const t0 = i / segs, t1 = (i + 1) / segs;
      ctx.beginPath();
      ctx.moveTo(sx1 + (sx2 - sx1) * t0 - sp.tangent.x * 6, sy1 + (sy2 - sy1) * t0 - sp.tangent.y * 6);
      ctx.lineTo(sx1 + (sx2 - sx1) * t1 - sp.tangent.x * 6, sy1 + (sy2 - sy1) * t1 - sp.tangent.y * 6);
      ctx.lineTo(sx1 + (sx2 - sx1) * t1 + sp.tangent.x * 6, sy1 + (sy2 - sy1) * t1 + sp.tangent.y * 6);
      ctx.lineTo(sx1 + (sx2 - sx1) * t0 + sp.tangent.x * 6, sy1 + (sy2 - sy1) * t0 + sp.tangent.y * 6);
      ctx.closePath();
      ctx.fill();
    }

    // Decorations
    for (const d of this.decorations) {
      if (d.type === 'tree') {
        ctx.fillStyle = '#1d3b24';
        ctx.beginPath();
        ctx.arc(d.x, d.y, 16 + (d.seed % 6), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#142b19';
        ctx.beginPath();
        ctx.arc(d.x - 4, d.y - 4, 10, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#ff6a3d';
        ctx.beginPath();
        ctx.moveTo(d.x, d.y - 10);
        ctx.lineTo(d.x - 7, d.y + 8);
        ctx.lineTo(d.x + 7, d.y + 8);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  drawMinimap(ctx, w, h, cars) {
    ctx.clearRect(0, 0, w, h);
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of this.points) {
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
    }
    const pad = 20;
    const scale = Math.min((w - pad * 2) / (maxX - minX), (h - pad * 2) / (maxY - minY));
    const ox = pad - minX * scale + (w - pad * 2 - (maxX - minX) * scale) / 2;
    const oy = pad - minY * scale + (h - pad * 2 - (maxY - minY) * scale) / 2;

    ctx.strokeStyle = 'rgba(75,215,255,0.8)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    this.points.forEach((p, i) => {
      const x = p.x * scale + ox, y = p.y * scale + oy;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.stroke();

    for (const c of cars) {
      const x = c.x * scale + ox, y = c.y * scale + oy;
      ctx.fillStyle = c.isPlayer ? '#4bd7ff' : '#ff6a3d';
      ctx.beginPath();
      ctx.arc(x, y, c.isPlayer ? 4.5 : 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
