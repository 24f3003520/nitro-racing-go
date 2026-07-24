(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const minimapCanvas = document.getElementById('minimapCanvas');
  const minimapCtx = minimapCanvas.getContext('2d');

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resize);
  resize();

  const AI_NAMES = ['Vortex', 'Blaze', 'Comet', 'Raptor', 'Phantom', 'Turbo', 'Viper', 'Nova', 'Cyclone', 'Falcon'];

  let state = 'menu'; // menu | controls | countdown | racing | paused | results
  let track = null, cars = [], particles = new ParticleSystem();
  let totalLaps = 3, totalCars = 6;
  let raceTime = 0;
  let countdown = null;
  let camera = { x: 0, y: 0, angle: -Math.PI / 2, zoom: 0.95 };
  let lastTs = null;

  const lapStepper = UI.bindStepper('.lap-step', UI.els.lapValue, 1, 8, 3);
  const aiStepper = UI.bindStepper('.ai-step', UI.els.aiValue, 1, 9, 5);

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function buildCars(count) {
    track = new Track();
    const n = track.length;
    const names = shuffle(AI_NAMES);
    const colors = shuffle(CAR_COLORS.slice(1));
    const list = [];
    for (let i = 0; i < count; i++) {
      const row = Math.floor(i / 2);
      const side = i % 2 === 0 ? 1 : -1;
      const behindIndex = ((0 - (row * 5 + 4)) % n + n) % n;
      const p = track.points[behindIndex];
      const lateral = side * (track.width / 4);
      const x = p.x + p.normal.x * lateral;
      const y = p.y + p.normal.y * lateral;
      const angle = Math.atan2(p.tangent.y, p.tangent.x);
      const isPlayer = i === 0;
      const car = new Car(track, {
        isPlayer,
        name: isPlayer ? 'YOU' : names[i - 1],
        color: isPlayer ? CAR_COLORS[0] : colors[(i - 1) % colors.length],
        x, y, angle,
        trackIndexHint: behindIndex,
      });
      list.push(car);
    }
    return list;
  }

  function startRace() {
    SFX.unlock();
    totalLaps = lapStepper.get();
    totalCars = aiStepper.get() + 1;
    cars = buildCars(totalCars);
    particles = new ParticleSystem();
    raceTime = 0;
    const player = cars[0];
    camera.x = player.x; camera.y = player.y;
    camera.angle = player.angle;
    camera.zoom = 0.95;

    UI.setHud(true);
    UI.show(null);
    beginCountdown();
  }

  function beginCountdown() {
    state = 'countdown';
    countdown = { texts: ['3', '2', '1', 'GO!'], idx: 0, t: 0.9 };
    UI.showCountdown(countdown.texts[0]);
    SFX.countBeep();
  }

  function updateCountdown(dt) {
    countdown.t -= dt;
    if (countdown.t <= 0) {
      countdown.idx++;
      if (countdown.idx >= countdown.texts.length) {
        UI.hideCountdown();
        state = 'racing';
        return;
      }
      countdown.t = 0.9;
      UI.showCountdown(countdown.texts[countdown.idx]);
      if (countdown.idx === countdown.texts.length - 1) SFX.goBeep(); else SFX.countBeep();
    }
  }

  function resolveCollisions() {
    const r = 15;
    for (let i = 0; i < cars.length; i++) {
      for (let j = i + 1; j < cars.length; j++) {
        const a = cars[i], b = cars[j];
        const dx = b.x - a.x, dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 0.001;
        const minDist = r * 2;
        if (dist < minDist) {
          const overlap = (minDist - dist) / 2;
          const nx = dx / dist, ny = dy / dist;
          a.x -= nx * overlap; a.y -= ny * overlap;
          b.x += nx * overlap; b.y += ny * overlap;
          a.forwardSpeed *= 0.985; b.forwardSpeed *= 0.985;
        }
      }
    }
  }

  function updateRacing(dt) {
    raceTime += dt;
    const input = Input.state();
    const n = track.length;

    for (const car of cars) {
      const carInput = car.isPlayer ? input : null;
      car.update(dt, carInput, cars, particles);
      if (!car.finished && car.progress >= totalLaps * n) {
        car.finished = true;
        car.finishTime = raceTime;
        if (car.isPlayer) SFX.finishFanfare();
      }
    }
    resolveCollisions();
    particles.update(dt);

    // lap chime for player
    const player = cars[0];
    const playerLap = Math.min(Math.floor(player.progress / n) + 1, totalLaps);
    if (!player._lastLap) player._lastLap = 1;
    if (playerLap > player._lastLap) {
      player._lastLap = playerLap;
      SFX.lapChime();
    }

    SFX.setEngine(Math.min(Math.abs(player.forwardSpeed) / player.maxSpeed, 1), true);
    SFX.setNitro(player.nitroActive);

    // camera smoothing
    const posRate = 1 - Math.exp(-8 * dt);
    camera.x += (player.x - camera.x) * posRate;
    camera.y += (player.y - camera.y) * posRate;
    let angDiff = player.angle - camera.angle;
    while (angDiff > Math.PI) angDiff -= Math.PI * 2;
    while (angDiff < -Math.PI) angDiff += Math.PI * 2;
    camera.angle += angDiff * (1 - Math.exp(-6 * dt));
    const speedRatio = Math.min(Math.abs(player.forwardSpeed) / player.maxSpeed, 1);
    const targetZoom = 1.0 - speedRatio * 0.18 + (player.nitroActive ? 0.05 : 0);
    camera.zoom += (targetZoom - camera.zoom) * (1 - Math.exp(-4 * dt));

    // standings
    const standings = [...cars].sort((a, b) => b.progress - a.progress);
    const position = standings.indexOf(player) + 1;

    UI.updateHud({
      position, totalCars: cars.length,
      lap: playerLap, totalLaps,
      timeSec: raceTime,
      speedRatio: Math.abs(player.forwardSpeed) / player.nitroMaxSpeed,
      nitroRatio: player.nitro / 100,
    });

    if (player.finished) {
      finishRace();
    }
  }

  function finishRace() {
    state = 'results';
    SFX.setEngine(0, false);
    SFX.setNitro(false);
    const standings = [...cars].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    });
    const entries = standings.map((c) => ({
      name: c.name, isPlayer: c.isPlayer,
      timeSec: c.finished ? c.finishTime : null,
    }));
    UI.setHud(false);
    UI.showResults(entries, true);
  }

  function drawWorld() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0b120c';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    ctx.translate(canvas.width / 2, canvas.height * 0.66);
    const theta = -Math.PI / 2 - camera.angle;
    ctx.rotate(theta);
    ctx.scale(camera.zoom, camera.zoom);
    ctx.translate(-camera.x, -camera.y);

    // grass background
    ctx.fillStyle = '#12291a';
    ctx.fillRect(camera.x - 3000, camera.y - 3000, 6000, 6000);
    ctx.strokeStyle = 'rgba(255,255,255,0.02)';
    for (let gx = -3000; gx < 3000; gx += 120) {
      ctx.beginPath();
      ctx.moveTo(camera.x + gx, camera.y - 3000);
      ctx.lineTo(camera.x + gx, camera.y + 3000);
      ctx.stroke();
    }

    if (track) track.draw(ctx);
    particles.draw(ctx);
    if (cars.length) {
      const ordered = [...cars].sort((a, b) => a.y - b.y);
      for (const c of ordered) c.draw(ctx);
    }

    ctx.restore();
  }

  function drawMinimap() {
    if (!track) return;
    track.drawMinimap(minimapCtx, minimapCanvas.width, minimapCanvas.height, cars);
  }

  function loop(ts) {
    if (lastTs == null) lastTs = ts;
    let dt = (ts - lastTs) / 1000;
    lastTs = ts;
    dt = Math.min(dt, 0.05);

    if (state === 'countdown') updateCountdown(dt);
    if (state === 'racing') updateRacing(dt);

    if (state === 'racing' || state === 'countdown' || state === 'paused') {
      drawWorld();
      if (state !== 'paused') drawMinimap();
    } else if (state === 'menu' || state === 'controls' || state === 'results') {
      drawWorld();
    }

    requestAnimationFrame(loop);
  }

  // UI wiring
  document.getElementById('startBtn').addEventListener('click', startRace);
  document.getElementById('controlsBtn').addEventListener('click', () => UI.show('controls'));
  document.getElementById('backBtn').addEventListener('click', () => UI.show('menu'));
  document.getElementById('resumeBtn').addEventListener('click', () => { state = 'racing'; UI.show(null); });
  document.getElementById('restartBtn').addEventListener('click', () => { UI.show(null); startRace(); });
  document.getElementById('quitBtn').addEventListener('click', () => {
    state = 'menu'; UI.setHud(false); SFX.setEngine(0, false); SFX.setNitro(false); UI.show('menu');
  });
  document.getElementById('raceAgainBtn').addEventListener('click', () => { UI.show(null); startRace(); });
  document.getElementById('menuBtn').addEventListener('click', () => { UI.setHud(false); UI.show('menu'); });

  Input.setPauseHandler(() => {
    if (state === 'racing') { state = 'paused'; SFX.setEngine(0, false); SFX.setNitro(false); UI.show('pause'); }
    else if (state === 'paused') { state = 'racing'; UI.show(null); }
  });

  // idle background track for menu ambience
  track = new Track();
  camera.x = track.points[0].x; camera.y = track.points[0].y;
  camera.angle = Math.atan2(track.points[0].tangent.y, track.points[0].tangent.x);
  camera.zoom = 0.55;

  requestAnimationFrame(loop);

  window.__game = {
    get state() { return state; },
    get cars() { return cars; },
    get track() { return track; },
  };
})();
