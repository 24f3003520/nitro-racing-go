const UI = (() => {
  const el = (id) => document.getElementById(id);
  const els = {
    menu: el('menu'), controls: el('controls'), pause: el('pause'), results: el('results'),
    hud: el('hud'), countdown: el('countdown'),
    lapValue: el('lapValue'), aiValue: el('aiValue'),
    posChip: el('posChip'), lapChip: el('lapChip'), timeChip: el('timeChip'),
    speedFill: el('speedFill'), nitroFill: el('nitroFill'),
    resultsList: el('resultsList'), resultsTitle: el('resultsTitle'), podium: el('podium'),
  };

  const ordinal = (n) => {
    const s = ['th', 'st', 'nd', 'rd'];
    const v = n % 100;
    return s[(v - 20) % 10] || s[v] || s[0];
  };

  function show(name) {
    ['menu', 'controls', 'pause', 'results'].forEach((k) => els[k].classList.add('hidden'));
    if (name) els[name].classList.remove('hidden');
  }

  function setHud(visible) { els.hud.classList.toggle('hidden', !visible); }

  function updateHud({ position, totalCars, lap, totalLaps, timeSec, speedRatio, nitroRatio }) {
    els.posChip.innerHTML = `${position}<span class="ord">${ordinal(position)}</span>/${totalCars}`;
    els.lapChip.textContent = lap > totalLaps ? `LAP ${totalLaps}/${totalLaps}` : `LAP ${lap}/${totalLaps}`;
    const m = Math.floor(timeSec / 60);
    const s = (timeSec % 60).toFixed(2).padStart(5, '0');
    els.timeChip.textContent = `${String(m).padStart(2, '0')}:${s}`;
    els.speedFill.style.width = `${Math.min(100, speedRatio * 100)}%`;
    els.nitroFill.style.width = `${Math.max(0, nitroRatio * 100)}%`;
  }

  function showCountdown(text) {
    els.countdown.textContent = text;
    els.countdown.classList.remove('hidden');
  }
  function hideCountdown() { els.countdown.classList.add('hidden'); }

  function showResults(entries, playerFinished) {
    els.resultsTitle.textContent = playerFinished ? 'RACE FINISHED' : 'RACE OVER';
    const medals = ['🥇', '🥈', '🥉'];
    els.podium.textContent = medals[0] + ' ' + (entries[0] ? entries[0].name : '');
    els.resultsList.innerHTML = '';
    entries.forEach((e, i) => {
      const li = document.createElement('li');
      const timeStr = e.timeSec != null ? formatTime(e.timeSec) : '--:--.--';
      li.textContent = `${medals[i] || ''} ${e.name} — ${timeStr}`;
      if (e.isPlayer) li.classList.add('player');
      els.resultsList.appendChild(li);
    });
    show('results');
  }

  function formatTime(t) {
    const m = Math.floor(t / 60);
    const s = (t % 60).toFixed(2).padStart(5, '0');
    return `${String(m).padStart(2, '0')}:${s}`;
  }

  function bindStepper(selector, valueEl, min, max, initial) {
    let value = initial;
    valueEl.textContent = value;
    document.querySelectorAll(selector).forEach((btn) => {
      btn.addEventListener('click', () => {
        value = Math.max(min, Math.min(max, value + parseInt(btn.dataset.step, 10)));
        valueEl.textContent = value;
      });
    });
    return { get: () => value };
  }

  return { show, setHud, updateHud, showCountdown, hideCountdown, showResults, formatTime, bindStepper, els };
})();
