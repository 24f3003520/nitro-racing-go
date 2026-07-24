const CAR_COLORS = [
  { body: '#4bd7ff', dark: '#1c7fa3', name: 'Azure' },
  { body: '#ff6a3d', dark: '#a33c1f', name: 'Ember' },
  { body: '#9b5cff', dark: '#5a2fa3', name: 'Violet' },
  { body: '#66ffb0', dark: '#1f9e5f', name: 'Jade' },
  { body: '#ffd24b', dark: '#a3811f', name: 'Amber' },
  { body: '#ff4b9b', dark: '#a31f5f', name: 'Rose' },
  { body: '#c8d0e0', dark: '#6b7890', name: 'Steel' },
];

class Car {
  constructor(track, opts) {
    this.track = track;
    this.isPlayer = !!opts.isPlayer;
    this.name = opts.name || 'Racer';
    this.color = opts.color;
    this.length = 30;
    this.width = 16;

    this.x = opts.x; this.y = opts.y; this.angle = opts.angle;
    this.vx = 0; this.vy = 0;
    this.forwardSpeed = 0;

    this.maxSpeed = 480;
    this.nitroMaxSpeed = 720;
    this.accel = 480;
    this.brakeForce = 720;
    this.friction = 260;
    this.turnRate = 2.6;
    this.grip = 6.5;

    this.nitro = 100;
    this.nitroActive = false;
    this.offTrack = false;

    this.trackIndexHint = opts.trackIndexHint || 0;
    this.lap = 0;
    this.progress = 0; // continuous progress metric for ranking
    this.finished = false;
    this.finishTime = null;
    this._lastWrapGuard = true;

    // AI state
    this.aiSteerSmooth = 0;
    this.aiNitroCooldown = Math.random() * 2;
    this.rubberBand = 1;
  }

  get speedKmh() {
    return Math.max(this.forwardSpeed, 0) * 0.55;
  }

  update(dt, input, allCars, particles) {
    let throttle = 0, steer = 0, brake = false, wantNitro = false;

    if (this.isPlayer) {
      throttle = input.throttle;
      steer = input.steer;
      brake = input.brake;
      wantNitro = input.nitro && this.nitro > 2;
    } else {
      this._aiThink(dt, allCars);
      throttle = this._aiThrottle;
      steer = this._aiSteer;
      brake = this._aiBrake;
      wantNitro = this._aiNitro && this.nitro > 15;
    }

    this.nitroActive = wantNitro && this.nitro > 0;
    if (this.nitroActive) {
      this.nitro = Math.max(0, this.nitro - dt * 38);
    } else {
      this.nitro = Math.min(100, this.nitro + dt * 9);
    }

    const curMaxSpeed = (this.nitroActive ? this.nitroMaxSpeed : this.maxSpeed) * this.rubberBand
      * (this.offTrack ? 0.55 : 1);
    const curAccel = this.accel * (this.nitroActive ? 1.6 : 1) * (this.offTrack ? 0.5 : 1);

    // Longitudinal dynamics
    if (brake) {
      if (this.forwardSpeed > 5) this.forwardSpeed -= this.brakeForce * dt;
      else this.forwardSpeed -= this.accel * 0.6 * dt; // reverse
    } else if (throttle > 0) {
      this.forwardSpeed += curAccel * throttle * dt;
    } else {
      const dec = this.forwardSpeed > 0 ? this.friction : this.friction * 1.4;
      this.forwardSpeed -= Math.sign(this.forwardSpeed || 1) * dec * dt;
    }
    this.forwardSpeed = Math.max(Math.min(this.forwardSpeed, curMaxSpeed), -this.maxSpeed * 0.4);
    if (Math.abs(this.forwardSpeed) < 3 && throttle === 0 && !brake) this.forwardSpeed = 0;

    // Steering (scaled by speed for stability, allows drift at high speed+sharp turn)
    const speedFactor = Math.min(Math.abs(this.forwardSpeed) / 220, 1);
    const turn = steer * this.turnRate * (0.35 + 0.65 * speedFactor) * dt * Math.sign(this.forwardSpeed || 1);
    this.angle += turn;

    // Velocity vector with grip-based lateral slip (drift feel)
    const fx = Math.cos(this.angle), fy = Math.sin(this.angle);
    let curSpeed = Math.hypot(this.vx, this.vy);
    const forwardComp = this.vx * fx + this.vy * fy;
    const lateralX = this.vx - fx * forwardComp;
    const lateralY = this.vy - fy * forwardComp;

    const gripThisFrame = this.offTrack ? this.grip * 0.4 : this.grip;
    const slipDecay = Math.exp(-gripThisFrame * dt);
    const newLateralX = lateralX * slipDecay;
    const newLateralY = lateralY * slipDecay;

    this.vx = fx * this.forwardSpeed + newLateralX;
    this.vy = fy * this.forwardSpeed + newLateralY;

    const lateralSpeed = Math.hypot(newLateralX, newLateralY);
    if (lateralSpeed > 60 && particles) {
      particles.spawnSmoke(this.x - fx * this.length * 0.4, this.y - fy * this.length * 0.4);
    }

    if (this.nitroActive && particles) {
      particles.spawnNitro(this.x - fx * this.length * 0.5, this.y - fy * this.length * 0.5, this.angle);
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Track progress
    let { index, dist } = this.track.nearestIndex(this.x, this.y, this.trackIndexHint);
    this.offTrack = dist > this.track.width / 2 + 6;

    // Soft boundary: never let a car wander further than this from the road,
    // so an oversteer/spin-out at speed always stays recoverable.
    const maxOff = this.track.width / 2 + 450;
    if (dist > maxOff) {
      const p = this.track.points[index];
      const nx = (this.x - p.x) / dist, ny = (this.y - p.y) / dist;
      this.x = p.x + nx * maxOff;
      this.y = p.y + ny * maxOff;
      const outward = this.vx * nx + this.vy * ny;
      if (outward > 0) { this.vx -= nx * outward; this.vy -= ny * outward; }
      this.forwardSpeed *= 0.9;
      dist = maxOff;
    }

    const n = this.track.length;
    const prevIndex = this.trackIndexHint;
    let delta = index - prevIndex;
    if (delta > n / 2) delta -= n;
    if (delta < -n / 2) delta += n;
    this.progress += delta;
    this.trackIndexHint = index;

    if (!this.finished && this.progress >= (this.lap + 1) * n - 1 && delta >= 0) {
      // handled by caller for lap-count target comparison; caller sets lap externally
    }
  }

  _aiThink(dt, allCars) {
    const track = this.track;
    const n = track.length;
    const lookaheadNear = 8;
    const lookaheadFar = 26;
    const idxNear = (this.trackIndexHint + lookaheadNear) % n;
    const idxFar = (this.trackIndexHint + lookaheadFar) % n;
    const targetNear = track.points[idxNear];
    const targetFar = track.points[idxFar];

    const toTargetAngle = Math.atan2(targetNear.y - this.y, targetNear.x - this.x);
    let diff = toTargetAngle - this.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;

    this.aiSteerSmooth += (diff * 2.2 - this.aiSteerSmooth) * Math.min(dt * 8, 1);
    this._aiSteer = Math.max(-1, Math.min(1, this.aiSteerSmooth));

    // Curvature-aware throttle: compare near vs far heading to detect upcoming turn sharpness
    const nearAngle = Math.atan2(targetNear.y - this.y, targetNear.x - this.x);
    const farAngle = Math.atan2(targetFar.y - targetNear.y, targetFar.x - targetNear.x);
    let curveDiff = farAngle - nearAngle;
    while (curveDiff > Math.PI) curveDiff -= Math.PI * 2;
    while (curveDiff < -Math.PI) curveDiff += Math.PI * 2;
    const sharpness = Math.min(Math.abs(curveDiff) / 1.2, 1);

    this._aiThrottle = 1 - sharpness * 0.55;
    this._aiBrake = sharpness > 0.75 && this.forwardSpeed > 260;

    this.aiNitroCooldown -= dt;
    this._aiNitro = false;
    if (sharpness < 0.15 && this.nitro > 40 && this.aiNitroCooldown <= 0) {
      this._aiNitro = true;
      if (Math.random() < 0.015) this.aiNitroCooldown = 1.5 + Math.random() * 2;
    }
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);

    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(2, 3, this.length / 2, this.width / 2, 0, 0, Math.PI * 2);
    ctx.fill();

    const L = this.length, W = this.width;
    const grad = ctx.createLinearGradient(-L / 2, 0, L / 2, 0);
    grad.addColorStop(0, this.color.dark);
    grad.addColorStop(0.5, this.color.body);
    grad.addColorStop(1, this.color.dark);

    // body
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(L / 2, 0);
    ctx.lineTo(L / 2 - 6, -W / 2);
    ctx.lineTo(-L / 2 + 8, -W / 2);
    ctx.lineTo(-L / 2, -W / 2 + 3);
    ctx.lineTo(-L / 2, W / 2 - 3);
    ctx.lineTo(-L / 2 + 8, W / 2);
    ctx.lineTo(L / 2 - 6, W / 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // cockpit
    ctx.fillStyle = 'rgba(10,16,26,0.85)';
    ctx.beginPath();
    ctx.ellipse(-1, 0, L * 0.2, W * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();

    // spoiler
    ctx.fillStyle = this.color.dark;
    ctx.fillRect(-L / 2 - 2, -W / 2 - 1, 4, W + 2);

    // headlights
    ctx.fillStyle = '#fff9d6';
    ctx.beginPath();
    ctx.arc(L / 2 - 4, -W / 2 + 3, 1.6, 0, Math.PI * 2);
    ctx.arc(L / 2 - 4, W / 2 - 3, 1.6, 0, Math.PI * 2);
    ctx.fill();

    // taillights (glow red if braking hard / reverse)
    ctx.fillStyle = this.forwardSpeed < 0 ? '#ff3b3b' : 'rgba(255,80,80,0.5)';
    ctx.beginPath();
    ctx.arc(-L / 2 + 2, -W / 2 + 3, 1.4, 0, Math.PI * 2);
    ctx.arc(-L / 2 + 2, W / 2 - 3, 1.4, 0, Math.PI * 2);
    ctx.fill();

    // nitro glow underlight
    if (this.nitroActive) {
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = '#4bd7ff';
      ctx.beginPath();
      ctx.ellipse(-L / 2 - 4, 0, 10, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    ctx.restore();

    if (this.isPlayer) {
      ctx.save();
      ctx.translate(this.x, this.y - this.width - 14);
      ctx.fillStyle = '#4bd7ff';
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(-5, -8); ctx.lineTo(5, -8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
}
