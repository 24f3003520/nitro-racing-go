// Procedural audio: no external sound files, everything synthesized via WebAudio.
const SFX = (() => {
  let ctx = null;
  let engineOsc = null, engineGain = null, engineFilter = null;
  let nitroNoise = null, nitroGain = null;
  let unlocked = false;

  function ensureCtx() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    return ctx;
  }

  function unlock() {
    if (unlocked) return;
    ensureCtx();
    if (ctx.state === 'suspended') ctx.resume();
    unlocked = true;
    setupEngine();
  }

  function setupEngine() {
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 400;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(ctx.destination);
    engineOsc.frequency.value = 60;
    engineOsc.start();
  }

  function setEngine(speedRatio, running) {
    if (!ctx || !engineGain) return;
    const t = ctx.currentTime;
    if (!running) {
      engineGain.gain.setTargetAtTime(0, t, 0.1);
      return;
    }
    const freq = 60 + speedRatio * 220;
    engineOsc.frequency.setTargetAtTime(freq, t, 0.05);
    engineFilter.frequency.setTargetAtTime(300 + speedRatio * 1800, t, 0.05);
    engineGain.gain.setTargetAtTime(0.05 + speedRatio * 0.05, t, 0.08);
  }

  function makeNoiseBuffer() {
    const bufferSize = ctx.sampleRate * 1;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function setNitro(active) {
    if (!ctx) return;
    const t = ctx.currentTime;
    if (active) {
      if (!nitroNoise) {
        nitroNoise = ctx.createBufferSource();
        nitroNoise.buffer = makeNoiseBuffer();
        nitroNoise.loop = true;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 900;
        filter.Q.value = 0.6;
        nitroGain = ctx.createGain();
        nitroGain.gain.value = 0;
        nitroNoise.connect(filter);
        filter.connect(nitroGain);
        nitroGain.connect(ctx.destination);
        nitroNoise.start();
      }
      nitroGain.gain.setTargetAtTime(0.09, t, 0.05);
    } else if (nitroGain) {
      nitroGain.gain.setTargetAtTime(0, t, 0.15);
    }
  }

  function blip(freq = 880, dur = 0.12, type = 'square', vol = 0.12) {
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.value = vol;
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur);
  }

  function countBeep() { blip(520, 0.15, 'square', 0.1); }
  function goBeep() { blip(880, 0.3, 'square', 0.14); }
  function lapChime() { blip(660, 0.1, 'triangle', 0.12); setTimeout(() => blip(990, 0.15, 'triangle', 0.12), 90); }
  function finishFanfare() {
    [660, 830, 990, 1320].forEach((f, i) => setTimeout(() => blip(f, 0.18, 'triangle', 0.13), i * 110));
  }

  return { unlock, setEngine, setNitro, countBeep, goBeep, lapChime, finishFanfare };
})();
