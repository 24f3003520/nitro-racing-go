class Particle {
  constructor(x, y, vx, vy, life, size, color, fade = true) {
    this.x = x; this.y = y; this.vx = vx; this.vy = vy;
    this.life = life; this.maxLife = life;
    this.size = size; this.color = color; this.fade = fade;
  }
  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.vx *= 0.94;
    this.vy *= 0.94;
    this.life -= dt;
  }
  draw(ctx) {
    const t = Math.max(this.life / this.maxLife, 0);
    ctx.globalAlpha = this.fade ? t : 1;
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size * (0.4 + 0.6 * t), 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

class ParticleSystem {
  constructor() { this.list = []; }

  spawnNitro(x, y, angle) {
    const back = angle + Math.PI;
    for (let i = 0; i < 2; i++) {
      const spread = (Math.random() - 0.5) * 0.5;
      const speed = 60 + Math.random() * 60;
      const a = back + spread;
      const color = Math.random() < 0.5 ? '#4bd7ff' : '#9b5cff';
      this.list.push(new Particle(x, y, Math.cos(a) * speed, Math.sin(a) * speed, 0.35 + Math.random() * 0.15, 5 + Math.random() * 4, color));
    }
  }

  spawnSmoke(x, y) {
    const a = Math.random() * Math.PI * 2;
    const speed = 10 + Math.random() * 20;
    this.list.push(new Particle(x, y, Math.cos(a) * speed, Math.sin(a) * speed, 0.5 + Math.random() * 0.3, 6 + Math.random() * 5, 'rgba(200,200,200,0.6)'));
  }

  spawnSpark(x, y, color = '#ffd24b') {
    const a = Math.random() * Math.PI * 2;
    const speed = 40 + Math.random() * 80;
    this.list.push(new Particle(x, y, Math.cos(a) * speed, Math.sin(a) * speed, 0.2 + Math.random() * 0.2, 3, color));
  }

  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      this.list[i].update(dt);
      if (this.list[i].life <= 0) this.list.splice(i, 1);
    }
  }

  draw(ctx) {
    for (const p of this.list) p.draw(ctx);
  }
}
