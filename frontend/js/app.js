// ==========================================================================
// TYPE.E — APPLICATION BOOTSTRAPPER (app.js)
// Independent configuration management & lifecycle controllers
// ==========================================================================

document.addEventListener("DOMContentLoaded", () => {
  // 1. Load centralized state
  const state = window.TypeEStorage.load();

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
    const isHome = window.location.pathname.toLowerCase().includes("home") || 
                   window.location.pathname.endsWith("/") || 
                   window.location.pathname.endsWith("index.html");
    if (isHome) {
      backBtn.style.display = "none";
    } else {
      backBtn.onclick = (e) => {
        e.preventDefault();
        const hasAppReferrer = document.referrer && document.referrer.includes(window.location.host);
        if (hasAppReferrer && window.history.length > 1) {
          window.history.back();
        } else {
          window.location.href = "home.html";
        }
      };
    }
  }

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
  const mode = () => state.promptChoice === 'custom' ? 'custom' :
    state.difficulty === 'programming' ? 'programming' : 'normal';
  const groups = {
    '[data-mode]': mode,
    '.opt-diff': () => state.difficulty,
    '.opt-time': () => state.duration,
    '.opt-layout': () => state.keyboardLayout,
    '.prog-diff-pill': () => state.programmingDifficulty
  };
  function render() {
    document.querySelector('#levels').hidden = mode() !== 'normal';
    document.querySelector('#programming-config-panel').hidden = mode() !== 'programming';
    document.querySelector('#custom-text-wrapper').hidden = mode() !== 'custom';
    document.querySelector('#layout-name').textContent = state.keyboardLayout.toUpperCase();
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
      start.firstChild.textContent = btn.dataset.rival==='friends' ? 'Create friend race ' : 'Start race ';
      return;
    }
    const {mode, val, pdiff} = btn.dataset;
    if (mode) {
      if (['easy','medium','hard'].includes(state.difficulty)) state.textLevel = state.difficulty;
      state.promptChoice = mode === 'custom' ? 'custom' : 'default';
      state.difficulty = mode === 'programming' ? mode : state.textLevel || (state.difficulty === 'programming' ? 'medium' : state.difficulty);
    }
    if (btn.matches('.opt-diff')) state.textLevel = state.difficulty = val;
    if (btn.matches('.opt-time')) state.duration = Number(val);
    if (btn.matches('.opt-layout')) state.keyboardLayout = val;
    if (pdiff) state.programmingDifficulty = pdiff;
    TypeEStorage.save();
    render();
  });
  render();
  const start = document.querySelector('#btn-enter-arena');
  document.addEventListener('keydown', event => {
    if (event.key === 'Enter' && event.target === document.body) start.click();
  });
  // Validate and commit a custom passage before leaving setup.
  start.onclick = () => {
    if (state.promptChoice === 'custom') {
      const text = input.value.trim();
      if (text.length < 15) {
        TypeESettings.showToast('Custom text must be at least 15 characters!', 'error');
        input.focus();
        return;
      }
      state.customPassage = text;
      TypeEStorage.save();
    }
    window.location.href = document.querySelector('[data-rival=friends].active') ? 'race.html?friends' : 'race.html';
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


