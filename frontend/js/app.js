// ==========================================================================
// TYPE.E — APPLICATION BOOTSTRAPPER (app.js)
// Independent configuration management & lifecycle controllers
// ==========================================================================

document.addEventListener("DOMContentLoaded", async () => {
  // 1. Load centralized state
  window.TypeEStorage.load();

  // 2. Sound button state
  if (window.TypeESettings) {
    window.TypeESettings.updateSoundButton();
  }

  const soundBtn = document.querySelector("#btn-sound-toggle");
  if (soundBtn) {
    soundBtn.onclick = () => window.TypeESettings.toggleSound();
  }

  // 3. Global Modal Closers
  document.querySelectorAll("[data-close-modal]").forEach(btn => {
    btn.onclick = (e) => {
      const modal = e.target.closest(".modal-overlay");
      if (modal) modal.classList.remove("active");
    };
  });

  // 4. In-Website Back Button
  const backBtn = document.querySelector("#btn-header-back");
  if (backBtn) {
    backBtn.onclick = () => {
      if (document.referrer && new URL(document.referrer).origin === location.origin && history.length > 1) {
        history.back();
      } else {
        location.href = 'home.html';
      }
    };
  }

  const tools=document.querySelector('.header-tools');
  if(tools){
    const profile=document.createElement('button');
    profile.id='profile';
    profile.setAttribute('aria-label','Change driver name');
    profile.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>';
    profile.onclick=()=>driverIntro(true);
    tools.prepend(profile);
  }
  if(!driverName() || !sessionStorage.getItem('typee-intro'))await driverIntro(false);
  if(tools)document.getElementById('profile').title=driverName()+' · Edit name';

  // 5. Page Routing & Initialization
  const pathname = window.location.pathname.toLowerCase();

  if (pathname.includes("home") || pathname.endsWith("/") || pathname.endsWith("index.html") || document.querySelector("#btn-enter-arena")) {
    initHomePage();
  } else if (pathname.includes("race")) {
    initRacePage();
  } else if (pathname.includes("analytics") || pathname.includes("stats")) {
    initAnalyticsPage();
  } else if (pathname.includes("practice")) {
    initPracticePage();
  }
});

// --------------------------------------------------------------------------
// Homepage modes share the storage schema used by the race engine.
function initHomePage() {
  const state = TypeEStorage.get();
  const input = document.querySelector('#custom-text-input');
  const language = document.querySelector('#prog-lang-select');
  input.value = state.customPassage || '';
  language.value = state.programmingLanguage || 'javascript';
  language.onchange = () => { state.programmingLanguage = language.value; TypeEStorage.save(); };
  const layout = document.querySelector('#layout-choice');
  layout.value = state.keyboardLayout || 'qwerty';
  layout.onchange = () => {
    state.keyboardLayout = layout.value;
    TypeEStorage.save();
  };
  const mode = () => state.promptChoice === 'custom' ? 'custom' :
    state.difficulty === 'programming' ? 'programming' : 'normal';
  const groups = {
    '[data-mode]': mode,
    '.opt-diff': () => state.difficulty,
    '.opt-time': () => state.duration,
    '.prog-diff-pill': () => state.programmingDifficulty
  };
  function render() {
    document.querySelector('#levels').hidden = mode() !== 'normal';
    document.querySelector('#programming-config-panel').hidden = mode() !== 'programming';
    document.querySelector('#custom-text-wrapper').hidden = mode() !== 'custom';
    for (const [selector, value] of Object.entries(groups)) {
      document.querySelectorAll(selector).forEach(btn => {
        const selected = (btn.dataset.val || btn.dataset.mode || btn.dataset.pdiff) === String(value());
        btn.classList.toggle('active', selected);
        btn.setAttribute('aria-pressed', selected);
      });
    }
    const code = mode() === 'programming';
    const runs = code ? state.programmingHistory : state.testHistory;
    const best = code ? state.programmingPersonalBests : state.personalBests;
    document.querySelector('#recent').textContent = runs?.length
      ? 'Best ' + (best?.highestWPM || Math.max(...runs.map(r => r.wpm))) + ' WPM  /  Last ' + runs[0].wpm + ' WPM →'
      : 'Finish a race to unlock your ghost';
  }
  document.querySelector('.setup').addEventListener('click', event => {
    const btn = event.target.closest('button');
    if (!btn || btn.id === 'btn-enter-arena') return;
    if (btn.dataset.rival) {
      document.querySelectorAll('[data-rival]').forEach(b=>{
        b.classList.toggle('active',b===btn);
        b.setAttribute('aria-pressed',b===btn);
      });
      start.firstChild.textContent = btn.dataset.rival==='friends' ? 'Open friend lobby ' : 'Start race ';
      return;
    }
    const {mode, val, pdiff} = btn.dataset;
    const moving = mode && !btn.matches('.active') && !matchMedia('(prefers-reduced-motion: reduce)').matches
      ? [...document.querySelectorAll('.intro, .setup > *, #recent')].map(el => [el, el.getBoundingClientRect()])
      : [];
    if (mode) {
      if (['easy','medium','hard'].includes(state.difficulty)) state.textLevel = state.difficulty;
      state.promptChoice = mode === 'custom' ? 'custom' : 'default';
      state.difficulty = mode === 'programming' ? mode : state.textLevel || (state.difficulty === 'programming' ? 'medium' : state.difficulty);
    }
    if (btn.matches('.opt-diff')) state.textLevel = state.difficulty = val;
    if (btn.matches('.opt-time')) state.duration = Number(val);
    if (pdiff) state.programmingDifficulty = pdiff;
    TypeEStorage.save();
    render();
    for (const [el, before] of moving) {
      const after = el.getBoundingClientRect();
      if (!after.height) continue;
      const delta = before.height ? before.top - after.top : 6;
      el.animate([{translate:'0 '+delta+'px',opacity:before.height ? 1 : 0},{translate:'0 0',opacity:1}],
        {duration:240,easing:'cubic-bezier(.2,.75,.25,1)'});
    }
  });
  render();
  const start = document.querySelector('#btn-enter-arena');
  document.addEventListener('keydown', event => {
    if (event.key === 'Enter' && event.target === document.body) start.click();
  });
  // Validate and commit a custom passage before leaving setup.
  start.onclick = () => {
    const friends=!!document.querySelector("[data-rival=friends].active");
    if (state.promptChoice === 'custom') {
      const text = input.value.trim();
      if(friends && text.length<15)return location.assign("race.html?friends&join");
      if (text.length < 15) {
        TypeESettings.showToast('Custom text must be at least 15 characters!', 'error');
        input.focus();
        return;
      }
      state.customPassage = text;
      TypeEStorage.save();
    }
    window.location.href = friends ? 'race.html?friends' : 'race.html';
  };
}

// --------------------------------------------------------------------------
// RACE / TYPING PAGE CONTROLLER
// --------------------------------------------------------------------------
function initRacePage() {
  window.TypeERace.init();
  window.TypeETyping.init("#typing-input", "#passage-display");
  window.TypeEKeyboard.init("#virtual-keyboard");
  window.TypeERace.enter();

  // Quick restart race
  const restartBtn = document.querySelector("#btn-restart");
  if (restartBtn) {
    restartBtn.onclick = () => window.TypeERace.retry();
  }

  // Quick Drill Weak Keys button above keyboard
  const drillBtn = document.querySelector("#btn-quick-drill");
  if (drillBtn) {
    drillBtn.onclick = () => {
      window.location.href = "practice.html";
    };
  }

  // Results Modal Buttons
  const retryBtn = document.querySelector("#btn-results-retry");
  if (retryBtn) {
    retryBtn.onclick = () => {
      const modal = document.querySelector("#modal-results");
      if (modal) modal.classList.remove("active");
      window.TypeERace.retry();
    };
  }

  const practiceBtn = document.querySelector("#btn-results-practice");
  if (practiceBtn) {
    practiceBtn.onclick = () => {
      const key=window.TypeERace.practiceKey;
      window.location.href = key ? 'practice.html?key='+encodeURIComponent(key) : 'practice.html';
    };
  }

  const analyticsBtn = document.querySelector("#btn-results-analytics");
  if (analyticsBtn) {
    analyticsBtn.onclick = () => {
      window.location.href = "analytics.html";
    };
  }
}

// --------------------------------------------------------------------------
// ANALYTICS PAGE CONTROLLER
// --------------------------------------------------------------------------
function initAnalyticsPage() {
  window.TypeEAnalytics.init();
}

// --------------------------------------------------------------------------
// PRACTICE PAGE CONTROLLER
// --------------------------------------------------------------------------
function initPracticePage() {
  window.TypeEPractice.init();
}



function driverName(){return localStorage.getItem('typee-driver')||''}

function driverIntro(edit){
  const dialog=document.createElement('dialog');
  dialog.className='welcome';
  dialog.setAttribute('aria-label','Welcome to Type.e');
  const known=driverName(), returning=known&&!edit;
  dialog.innerHTML=`<form class="welcome-card">
    <div class="welcome-art" aria-hidden="true"><div class="welcome-fox"></div><i>A</i><i>↵</i></div>
    <h1>type<span>.e</span></h1>
    <label for="driver-name">Choose your driver name</label>
    <input id="driver-name" maxlength="12" required autocomplete="nickname" placeholder="Your name">
    <small>This appears on your number plate and in friend rooms.</small>
    <button type="submit">Let’s race →</button>
  </form>`;
  document.body.append(dialog);
  const form=dialog.querySelector('form'), input=form.querySelector('input');
  input.value=known;
  dialog.oncancel=e=>{if(!known)e.preventDefault()};
  if(edit)form.querySelector('button').textContent='Save name';
  if(returning){
    dialog.classList.add('returning');
    const greeting=document.createElement('p');
    greeting.textContent='Welcome back, '+known+'!';
    form.querySelector('label').replaceWith(greeting);
    input.remove();
    form.querySelector('button').remove();
    form.querySelector('small').outerHTML='<div class="welcome-track" aria-hidden="true"></div>';
    dialog.onclick=()=>dialog.close();
    dialog.onkeydown=e=>{
      if(e.ctrlKey||e.metaKey||e.altKey||e.key==='Tab')return;
      e.preventDefault();
      dialog.close();
    };
  }
  input.oninput=()=>input.setCustomValidity('');
  form.onsubmit=e=>{
    e.preventDefault();
    const name=input.value.trim();
    if(!/^[\p{L}\p{N}][\p{L}\p{M}\p{N} _-]{0,11}$/u.test(name)){
      input.setCustomValidity('Start with a letter or number. Use letters, numbers, spaces, hyphens or underscores.');
      return input.reportValidity();
    }
    localStorage.setItem('typee-driver',name);
    const profile=document.getElementById('profile');
    if(profile)profile.title=name+' · Edit name';
    dialog.close();
  };
  dialog.showModal();
  const timer=returning?setTimeout(()=>dialog.close(),1900):null;
  return new Promise(resolve=>dialog.onclose=()=>{
    clearTimeout(timer);
    sessionStorage.setItem('typee-intro','1');
    dialog.remove();
    resolve();
  });
}
