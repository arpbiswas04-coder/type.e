/* Shared display preferences and progress views. */
document.addEventListener('DOMContentLoaded', () => {
  const find = selector => document.querySelector(selector);
  const theme = find('#theme');
  function applyTheme(dark) {
    document.documentElement.classList.toggle('night', dark);
    theme.title = dark ? 'Light mode' : 'Dark mode';
    theme.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + (dark
      ? '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1"/>'
      : '<path d="M20 14A9 9 0 0 1 10 4a8.5 8.5 0 1 0 10 10Z"/>') + '</svg>';
    theme.setAttribute('aria-pressed', dark);
  }
  applyTheme(localStorage.getItem('typee-theme') === 'dark');
  theme.onclick = () => {
    const dark = !document.documentElement.classList.contains('night');
    localStorage.setItem('typee-theme', dark ? 'dark' : 'light');
    applyTheme(dark);
  };

  const keyboard = find('.keyboard-card');
  if (keyboard && !find("#arena")) {
    const input = find('#typing-input, #practice-typing-input');
    const restart = find('#btn-restart, #btn-practice-restart');
    const tools = document.createElement('div');
    tools.className = 'display-tools';
    tools.innerHTML = '<button type="button" class="btn-sm" aria-pressed="false">Focus mode</button><button type="button" class="btn-sm">Keyboard</button><small>Alt + R to restart</small>';
    keyboard.before(tools);
    const [focus, keys] = tools.querySelectorAll('button');
    function showKeys(visible) {
      keyboard.hidden = !visible;
      keys.textContent = visible ? 'Hide keyboard' : 'Show keyboard';
      keys.setAttribute('aria-expanded', visible);
    }
    const preference = () => localStorage.getItem('typee-keys') !== 'hide';
    showKeys(preference());
    keys.onclick = () => {
      localStorage.setItem('typee-keys', keyboard.hidden ? 'show' : 'hide');
      showKeys(keyboard.hidden);
      input.focus({preventScroll:true});
    };
    focus.onclick = () => {
      const active = document.body.classList.toggle('focused');
      focus.textContent = active ? 'Exit focus' : 'Focus mode';
      focus.setAttribute('aria-pressed', active);
      showKeys(!active && preference());
      input.focus({preventScroll:true});
    };
    document.addEventListener('keydown', event => {
      if (find('.modal-overlay.active')) return;
      if (event.altKey && event.code === 'KeyR' && !event.ctrlKey) {
        event.preventDefault();
        restart.click();
      }
      if (event.key === 'Escape' && document.body.classList.contains('focused')) focus.click();
    });
    for (const button of [theme,find('#btn-sound-toggle')]) {
      button.addEventListener('click', () => input.focus({preventScroll:true}));
    }
  }

  const day = time => new Date(time).toDateString();
  function progress() {
    const state = TypeEStorage.get();
    const drills = state.practiceHistory || [];
    const today = drills.filter(run => day(run.timestamp) === day(Date.now()));
    const daily = find('#daily');
    if (daily) daily.textContent = today.length + (today.length === 1 ? ' drill' : ' drills') + ' today · Goal 5';
    const summary = find('#insights');
    if (!summary) return;
    const text = state.testHistory || [];
    const code = state.programmingHistory || [];
    const races = [...text, ...code];
    for (const section of document.querySelectorAll('.analytics-container > section:not(#insights)')) {
      section.hidden = !(section.id === 'programming-section' ? code : text).length;
    }
    summary.closest('main').classList.toggle('first-run', !races.length);
    const all = [...races,...drills];
    const days = new Set(all.map(r => day(r.timestamp)));
    const date = new Date();
    if (!days.has(day(date))) date.setDate(date.getDate()-1);
    let streak = 0;
    while (days.has(day(date))) {
      streak++;
      date.setDate(date.getDate()-1);
    }
    const average = key => Math.round(races.reduce((sum,r) => sum + Number(r[key]),0)/races.length);
    const weak = Object.entries(state.keyStatistics || {}).filter(([k,v]) => /^[ -~]$/.test(k) && v.attempts >= 3 && v.errors)
      .sort((a,b) => b[1].errors/b[1].attempts - a[1].errors/a[1].attempts).slice(0,3);
    summary.innerHTML = '<h1>Your progress</h1><p>Across saved text and code races · Streak includes drills</p><div class="summary-grid"></div><div id="focus-keys"></div>';
    const speeds = races.map(run => Number(run.wpm));
    const meanSpeed = speeds.reduce((a,b)=>a+b,0)/Math.max(1,speeds.length);
    const deviation = Math.sqrt(speeds.reduce((sum,wpm) => sum + (wpm - meanSpeed) ** 2, 0) / speeds.length);
    const stats = [['Avg. WPM',races.length ? average('wpm') : '—'],['Accuracy',races.length ? average('accuracy')+'%' : '—'],['Races',races.length],['Day streak',streak],['Drill time',Math.round(drills.reduce((sum,r)=>sum+Number(r.durationSec || 0),0))+'s'],['WPM spread',speeds.length > 1 ? '±' + deviation.toFixed(1) : '—']];
    for (const [label,value] of stats) {
      const item = document.createElement('div');
      item.textContent = label;
      if (label === 'WPM spread') item.title = 'Standard deviation across saved races';
      const number = document.createElement('strong');
      number.textContent = value;
      item.append(number);
      find('.summary-grid').append(item);
    }
    const week = 7 * 86400000;
    const now = Date.now();
    const recent = races.filter(r => now-r.timestamp < week);
    const prior = races.filter(r => now-r.timestamp >= week && now-r.timestamp < week*2);
    if (recent.length && prior.length) {
      const mean = list => list.reduce((sum,r)=>sum+Number(r.wpm),0)/list.length;
      const change = Math.round(mean(recent)-mean(prior));
      const trend = document.createElement('p');
      trend.textContent = 'Last 7 days: ' + (change > 0 ? '+' : '') + change + ' WPM compared with the previous week.';
      find('.summary-grid').after(trend);
    }
    const useCode = code.length && (!text.length || code[0].timestamp > text[0].timestamp);
    coachStats(useCode ? code : text, useCode ? 'code' : 'text', weak);
  }

  function coachStats(runs, mode, weak) {
    const n = Math.min(5, Math.floor(runs.length / 2));
    let title = 'Ready for a first lap?';
    let message = 'Finish a race and I’ll show you your starting speed and accuracy.';
    let mood = 'ready';
    let tip = 'Start at a comfortable pace. Aim for clean keystrokes first.';
    if (runs.length) {
      title = 'First lap logged!';
      message = 'You hit ' + runs[0].wpm + ' WPM at ' + runs[0].accuracy + '% accuracy. Do another ' + mode + ' race to compare.';
      tip = Number(runs[0].accuracy) < 95 ? 'Slow down a little and aim for 95% accuracy.' : 'Try reading one word ahead to keep a steady rhythm.';
    }
    if (n) {
      const mean = (start,key) => runs.slice(start,start+n).reduce((sum,r)=>sum+Number(r[key]),0)/n;
      const delta = key => Math.round((mean(0,key)-mean(n,key))*10)/10;
      const speed = delta('wpm'), accuracy = delta('accuracy');
      mood = speed < 0 || accuracy < 0 ? 'help' : speed || accuracy ? 'win' : 'ready';
      title = speed > 0 && accuracy > 0 ? 'Faster and sharper!' : accuracy > 0 ? 'Cleaner typing!' :
        speed > 0 ? 'Picking up speed!' : mood === 'help' ? 'Let’s find your rhythm.' : 'Holding steady!';
      const change = value => value ? (value>0?'up ':'down ')+Math.abs(value) : 'unchanged';
      message = (n===1 ? 'Last '+mode+' race vs. the one before' : 'Last '+n+' '+mode+' races vs. the previous '+n) +
        ' — speed '+change(speed)+(speed?' WPM':'')+', accuracy '+change(accuracy)+(accuracy?Math.abs(accuracy)===1?' point':' points':'')+'.';
      if (accuracy < 0) tip = 'Ease off the pace for one round and focus on clean words.';
    }
    const name = k => k===' ' ? 'Space' : k.toUpperCase();
    const link = k => 'practice.html?key='+encodeURIComponent(k);
    if (weak.length) {
      const [key,stat] = weak[0];
      tip = 'Let’s work on '+name(key)+'. You missed it '+stat.errors+' out of '+stat.attempts+' times. Try a slow drill first.';
      const keys = find('#focus-keys');
      keys.innerHTML = '<h3>Keys to practice</h3>';
      for (const [k,v] of weak) {
        const a = document.createElement('a');
        a.href = link(k);
        const cap = document.createElement('kbd');
        cap.textContent = name(k);
        a.append(cap, Math.round(v.errors/v.attempts*100)+'% missed ↗');
        keys.append(a);
      }
    }
    find('.coach').dataset.mood = mood;
    find('#verdict').textContent = title;
    find('#comparison').textContent = message;
    find('#tip').textContent = tip;
    const action = find('#drill');
    action.href = weak.length ? link(weak[0][0]) : runs.length ? 'practice.html' : 'home.html';
    action.textContent = weak.length ? 'Practice '+name(weak[0][0])+' →' : runs.length ? 'Start a drill →' : 'Set up a race →';
  }
  progress();
  document.addEventListener('progress-changed', progress);
  document.querySelectorAll('#btn-clear-history, #btn-clear-prog-history').forEach(btn => btn.addEventListener('click', progress));
});

