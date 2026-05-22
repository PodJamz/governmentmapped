/* ============================================================================
   8GI Accessibility + Personalisation Panel
   One panel, many knobs. Tuned by each person, saved on their device.
   Attaches itself to any element with [data-a11y-menu-anchor].
   State persists to localStorage under "8gi.a11y" (+ profiles at "8gi.a11y.profiles").
   ============================================================================ */

(function () {
  'use strict';

  const LS_KEY = '8gi.a11y.v2';
  const LS_PROFILES = '8gi.a11y.profiles';
  /* one-time migration: clear the old v1 key so earlier stuck-on bionic/etc. doesn't carry over */
  try { localStorage.removeItem('8gi.a11y'); } catch {}

  const defaults = {
    /* theme + colour */
    theme: 'auto',            // auto | dark | light
    highContrast: false,
    cbMode: 'off',            // off | protanopia | deuteranopia | tritanopia | achromatopsia
    amberHue: 36,             // deg — slide if amber itself is problematic (36 = brand default)

    /* reading */
    fontScale: 1.0,           // 0.85 – 1.6
    letterSpacing: 0,         // em   — 0 to 0.12
    wordSpacing: 0,           // em   — 0 to 0.4
    lineHeight: 1.6,          // 1.3 – 2.2
    paragraphSpacing: 1.0,    // multiplier on paragraph margin
    fontFamily: 'brand',      // brand | dyslexic | mono | serif
    bionic: false,
    bionicStrength: 0.45,     // 0.25 – 0.7 (portion of word boldened)
    readingRuler: false,      // horizontal cursor-tracking line

    /* motion */
    reduceMotion: false,
    slowAnim: 1.0,            // 0.25 – 2 (multiplier on transition durations)

    /* pointer + focus */
    cursorSize: 1.0,          // 1 – 3
    focusRingSize: 2,         // 1 – 6 px
    linkUnderlines: 'hover',  // always | hover | never
    dwellClick: false,        // hover 1.2s to click
    dwellMs: 1200,

    /* audio */
    noise: 'off',             // off | brown | pink | rain
    noiseVolume: 0.12,
    uiSounds: false,          // click/focus chimes

    /* speech */
    voiceover: true,          // recorded voiceovers on decks/blogs/essays
    pointerSpeak: false,
    tabReader: false,
    speechRate: 1.0,
    speechPitch: 1.0,
    speechVoice: '',          // voiceURI string, empty = default

    /* cognitive */
    focusMode: false,         // dims everything not under pointer
    simplifyDensity: false,   // hides decorative chrome

    /* profile */
    activeProfile: ''
  };

  const state = Object.assign({}, defaults, readLS());
  let profiles = readProfiles();

  const PRESETS = {
    'low-vision': { fontScale: 1.35, lineHeight: 1.9, letterSpacing: 0.04, highContrast: true, focusRingSize: 4, cursorSize: 1.8, linkUnderlines: 'always' },
    'dyslexia':   { fontFamily: 'dyslexic', fontScale: 1.1, letterSpacing: 0.06, wordSpacing: 0.16, lineHeight: 2.0, bionic: true, readingRuler: true },
    'adhd':       { reduceMotion: true, focusMode: true, simplifyDensity: true, noise: 'brown', noiseVolume: 0.14 },
    'autism':     { reduceMotion: true, simplifyDensity: true, uiSounds: false, slowAnim: 1.6 },
    'motor':      { cursorSize: 2.2, focusRingSize: 5, dwellClick: true, dwellMs: 1200 },
    'screen-reader': { pointerSpeak: false, tabReader: false, focusRingSize: 5, linkUnderlines: 'always', speechRate: 1.0 },
    'reset':      defaults,
  };

  function readLS () { try { return JSON.parse(localStorage.getItem(LS_KEY) || '{}'); } catch { return {}; } }
  function saveLS () { try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch {} }
  function readProfiles () { try { return JSON.parse(localStorage.getItem(LS_PROFILES) || '{}'); } catch { return {}; } }
  function saveProfiles () { try { localStorage.setItem(LS_PROFILES, JSON.stringify(profiles)); } catch {} }

  /* ------------------------ Appliers ------------------------ */
  function applyCssVars () {
    const r = document.documentElement.style;
    r.setProperty('--a11y-font-scale', state.fontScale);
    r.setProperty('--a11y-letter-spacing', state.letterSpacing + 'em');
    r.setProperty('--a11y-word-spacing', state.wordSpacing + 'em');
    r.setProperty('--a11y-line-height', state.lineHeight);
    r.setProperty('--a11y-paragraph-spacing', state.paragraphSpacing);
    r.setProperty('--a11y-focus-ring', state.focusRingSize + 'px');
    r.setProperty('--a11y-anim-scale', state.slowAnim);
    /* amber hue rotation — lets people who can't see 36deg shift the accent */
    r.setProperty('--a11y-hue-rotate', (state.amberHue - 36) + 'deg');
  }

  function applyTheme () {
    const root = document.documentElement;
    if (state.theme === 'auto') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', state.theme);
  }

  function applyClassToggles () {
    const b = document.body;
    const map = {
      'a11y-high-contrast': state.highContrast,
      'a11y-reduce-motion': state.reduceMotion,
      'a11y-focus-mode': state.focusMode,
      'a11y-simplify': state.simplifyDensity,
      'a11y-reading-ruler': state.readingRuler,
      'a11y-big-cursor': state.cursorSize > 1.3,
      'a11y-huge-cursor': state.cursorSize > 2.0,
      'a11y-font-dyslexic': state.fontFamily === 'dyslexic',
      'a11y-font-mono': state.fontFamily === 'mono',
      'a11y-font-serif': state.fontFamily === 'serif',
      'a11y-links-always': state.linkUnderlines === 'always',
      'a11y-links-never': state.linkUnderlines === 'never',
    };
    for (const k in map) b.classList.toggle(k, !!map[k]);
    b.setAttribute('data-cb', state.cbMode);
  }

  /* Bionic reading */
  const BIONIC_ATTR = 'data-bionic-done';
  function stripBionic () {
    document.querySelectorAll('[' + BIONIC_ATTR + ']').forEach(el => {
      el.replaceWith(document.createTextNode(el.textContent));
    });
    document.body.normalize();
  }
  function applyBionic () {
    stripBionic();
    if (!state.bionic) return;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode (n) {
        if (!n.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        const p = n.parentElement;
        if (!p || p.closest('script,style,.a11y-menu,.a11y-trigger,[data-a11y-menu-anchor]')) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    const nodes = []; let n; while ((n = walker.nextNode())) nodes.push(n);
    nodes.forEach(node => {
      const frag = document.createDocumentFragment();
      node.nodeValue.split(/(\s+)/).forEach(tok => {
        if (!tok.trim()) { frag.appendChild(document.createTextNode(tok)); return; }
        const k = Math.max(1, Math.ceil(tok.length * state.bionicStrength));
        const b = document.createElement('b'); b.className = 'bionic'; b.textContent = tok.slice(0, k);
        frag.appendChild(b); frag.appendChild(document.createTextNode(tok.slice(k)));
      });
      const wrap = document.createElement('span'); wrap.setAttribute(BIONIC_ATTR, ''); wrap.appendChild(frag);
      node.parentNode.replaceChild(wrap, node);
    });
  }

  /* Reading ruler — a thin amber line that tracks the cursor */
  let ruler = null, rulerHandler = null;
  function applyRuler () {
    if (state.readingRuler) {
      if (!ruler) {
        ruler = document.createElement('div'); ruler.className = 'a11y-ruler-line';
        document.body.appendChild(ruler);
        rulerHandler = (e) => { ruler.style.top = e.clientY + 'px'; };
        window.addEventListener('mousemove', rulerHandler, { passive: true });
      }
    } else if (ruler) {
      ruler.remove(); ruler = null;
      window.removeEventListener('mousemove', rulerHandler); rulerHandler = null;
    }
  }

  /* Audio — noise generators */
  let audioCtx = null, noiseSrc = null, noiseGain = null;
  function buildNoiseBuffer (ctx, type) {
    const bufferSize = 2 * ctx.sampleRate;
    const buf = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const d = buf.getChannelData(0);
    if (type === 'brown') {
      let last = 0;
      for (let i = 0; i < bufferSize; i++) { const w = Math.random()*2-1; last = (last + 0.02*w)/1.02; d[i] = last*3.5; }
    } else if (type === 'pink') {
      let b0=0,b1=0,b2=0,b3=0,b4=0,b5=0,b6=0;
      for (let i=0;i<bufferSize;i++){ const w=Math.random()*2-1;
        b0=0.99886*b0+w*0.0555179; b1=0.99332*b1+w*0.0750759; b2=0.96900*b2+w*0.1538520;
        b3=0.86650*b3+w*0.3104856; b4=0.55000*b4+w*0.5329522; b5=-0.7616*b5-w*0.0168980;
        d[i]=(b0+b1+b2+b3+b4+b5+b6+w*0.5362)*0.11; b6=w*0.115926; }
    } else if (type === 'rain') {
      for (let i=0;i<bufferSize;i++){ const w=Math.random()*2-1; d[i] = w * (0.4 + 0.6*Math.sin(i*0.0001)); }
    }
    return buf;
  }
  function applyNoise () {
    if (state.noise === 'off') {
      if (noiseSrc) { try { noiseSrc.stop(); } catch {} noiseSrc = null; }
      return;
    }
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      if (noiseSrc) { try { noiseSrc.stop(); } catch {} }
      noiseSrc = audioCtx.createBufferSource();
      noiseSrc.buffer = buildNoiseBuffer(audioCtx, state.noise);
      noiseSrc.loop = true;
      noiseGain = audioCtx.createGain(); noiseGain.gain.value = state.noiseVolume;
      noiseSrc.connect(noiseGain).connect(audioCtx.destination);
      noiseSrc.start();
    } catch (e) { console.warn('noise unavailable', e); }
  }
  function updateNoiseVolume () { if (noiseGain) noiseGain.gain.value = state.noiseVolume; }

  /* Speech */
  let voices = [];
  function loadVoices () {
    if ('speechSynthesis' in window) {
      voices = window.speechSynthesis.getVoices();
      if (!voices.length) window.speechSynthesis.onvoiceschanged = () => { voices = window.speechSynthesis.getVoices(); populateVoiceSelect(); };
    }
  }
  function speak (txt) {
    if (!('speechSynthesis' in window) || !txt) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(txt);
    u.rate = state.speechRate; u.pitch = state.speechPitch; u.volume = 1;
    if (state.speechVoice) { const v = voices.find(v => v.voiceURI === state.speechVoice); if (v) u.voice = v; }
    window.speechSynthesis.speak(u); return u;
  }
  function stopSpeaking () { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); }

  let pointerHandler = null, lastSpoken = null;
  function applyPointerSpeak () {
    if (state.pointerSpeak) {
      pointerHandler = (e) => {
        const el = e.target.closest('h1,h2,h3,h4,p,li,a,button,label,blockquote,summary');
        if (!el || el === lastSpoken) return;
        const txt = (el.getAttribute('aria-label') || el.textContent || '').trim();
        if (txt.length > 1 && txt.length < 400) { lastSpoken = el; speak(txt); }
      };
      document.body.addEventListener('mousemove', pointerHandler, { passive: true });
    } else if (pointerHandler) {
      document.body.removeEventListener('mousemove', pointerHandler);
      pointerHandler = null; stopSpeaking();
    }
  }

  let tabRunning = false;
  async function runTabReader () {
    if (tabRunning) return; tabRunning = true;
    const items = Array.from(document.querySelectorAll('h1,h2,h3,h4,p,li,blockquote,button,a[href]'))
      .filter(el => el.offsetParent !== null && !el.closest('.a11y-menu,[data-a11y-menu-anchor]'));
    for (const el of items) {
      if (!state.tabReader) break;
      el.classList.add('a11y-reading-highlight');
      el.scrollIntoView({ behavior: state.reduceMotion ? 'auto' : 'smooth', block: 'center' });
      const txt = (el.getAttribute('aria-label') || el.textContent || '').trim();
      if (txt.length > 1) {
        await new Promise(res => {
          const u = speak(txt.slice(0, 400));
          if (!u) return res();
          u.onend = res; u.onerror = res;
          setTimeout(res, Math.min(15000, txt.length * 80));
        });
      }
      el.classList.remove('a11y-reading-highlight');
    }
    tabRunning = false;
  }
  function applyTabReader () {
    if (state.tabReader) runTabReader();
    else { stopSpeaking(); document.querySelectorAll('.a11y-reading-highlight').forEach(e => e.classList.remove('a11y-reading-highlight')); }
  }

  /* Dwell click */
  let dwellTimer = null, dwellTarget = null, dwellIndicator = null;
  function applyDwell () {
    if (state.dwellClick && !dwellIndicator) {
      dwellIndicator = document.createElement('div'); dwellIndicator.className = 'a11y-dwell-ring';
      document.body.appendChild(dwellIndicator);
      document.addEventListener('mousemove', dwellMove);
      document.addEventListener('mouseout', dwellCancel);
    } else if (!state.dwellClick && dwellIndicator) {
      dwellCancel(); document.removeEventListener('mousemove', dwellMove); document.removeEventListener('mouseout', dwellCancel);
      dwellIndicator.remove(); dwellIndicator = null;
    }
  }
  function dwellMove (e) {
    const target = e.target.closest('a,button,[role="button"],input,label');
    if (target === dwellTarget) return;
    dwellCancel(); dwellTarget = target;
    if (target) {
      const r = target.getBoundingClientRect();
      dwellIndicator.style.left = (r.left + r.width/2) + 'px';
      dwellIndicator.style.top = (r.top + r.height/2) + 'px';
      dwellIndicator.classList.add('active');
      dwellIndicator.style.animationDuration = state.dwellMs + 'ms';
      dwellTimer = setTimeout(() => { if (dwellTarget) dwellTarget.click(); dwellCancel(); }, state.dwellMs);
    }
  }
  function dwellCancel () { if (dwellTimer) clearTimeout(dwellTimer); dwellTimer = null; dwellTarget = null; if (dwellIndicator) dwellIndicator.classList.remove('active'); }

  /* Master apply */
  function applyAll () {
    applyCssVars(); applyTheme(); applyClassToggles();
    applyBionic(); applyRuler(); applyNoise(); updateNoiseVolume();
    applyPointerSpeak(); applyTabReader(); applyDwell();
    saveLS();
    document.dispatchEvent(new CustomEvent('a11y:change', { detail: { ...state } }));
  }

  /* ------------------------ UI ------------------------ */
  let menuEl, triggerEl;
  function buildMenu () {
    const anchor = document.querySelector('[data-a11y-menu-anchor]');
    if (!anchor) return;

    triggerEl = document.createElement('button');
    triggerEl.className = 'a11y-trigger';
    triggerEl.setAttribute('aria-label', 'Accessibility and personalisation');
    triggerEl.setAttribute('aria-expanded', 'false');
    triggerEl.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="4" r="2"/><path d="M12 6v6m0 0l-4 10m4-10l4 10M8 10h8"/></svg><span>access</span><svg class="chev" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>`;

    menuEl = document.createElement('div');
    menuEl.className = 'a11y-menu';
    menuEl.setAttribute('role', 'dialog');
    menuEl.setAttribute('aria-label', 'Accessibility and personalisation');
    menuEl.innerHTML = renderMenu();

    anchor.appendChild(triggerEl); anchor.appendChild(menuEl);
    wire();
    syncControls();
  }

  function renderMenu () {
    return `
      <div class="a11y-head">
        <div>
          <div class="eyebrow">accessibility · personalisation</div>
          <div class="title">Built for you.</div>
          <div class="sub">Every knob below is yours. Tune the page to your body and mind. Saved on this device, never sent anywhere.</div>
        </div>
        <div class="a11y-head-actions">
          <button class="a11y-reset" data-action="reset-all" aria-label="Reset everything to defaults" title="Reset everything">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg>
            <span>reset</span>
          </button>
          <button class="a11y-close" aria-label="Close"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg></button>
        </div>
      </div>

      <div class="a11y-tabs" role="tablist" aria-label="accessibility sections">
        <button class="on" data-tab="presets" role="tab" id="a11y-tab-presets" aria-controls="a11y-pan-presets" aria-selected="true" tabindex="0">presets</button>
        <button data-tab="vision" role="tab" id="a11y-tab-vision" aria-controls="a11y-pan-vision" aria-selected="false" tabindex="-1">vision</button>
        <button data-tab="reading" role="tab" id="a11y-tab-reading" aria-controls="a11y-pan-reading" aria-selected="false" tabindex="-1">reading</button>
        <button data-tab="motion" role="tab" id="a11y-tab-motion" aria-controls="a11y-pan-motion" aria-selected="false" tabindex="-1">motion</button>
        <button data-tab="pointer" role="tab" id="a11y-tab-pointer" aria-controls="a11y-pan-pointer" aria-selected="false" tabindex="-1">pointer</button>
        <button data-tab="audio" role="tab" id="a11y-tab-audio" aria-controls="a11y-pan-audio" aria-selected="false" tabindex="-1">audio</button>
        <button data-tab="speech" role="tab" id="a11y-tab-speech" aria-controls="a11y-pan-speech" aria-selected="false" tabindex="-1">speech</button>
      </div>

      <div class="a11y-panel" data-panel="presets" role="tabpanel" id="a11y-pan-presets" aria-labelledby="a11y-tab-presets">
        <div class="group-label">start from a preset</div>
        <div class="presets">
          <button data-preset="low-vision">low vision</button>
          <button data-preset="dyslexia">dyslexia</button>
          <button data-preset="adhd">ADHD</button>
          <button data-preset="autism">autism-friendly</button>
          <button data-preset="motor">motor</button>
          <button data-preset="screen-reader">screen reader</button>
        </div>
        <div class="group-label">or save your own</div>
        <div class="profile-row">
          <input class="a11y-input" id="a11y-profile-name" placeholder="e.g. morning, reading, focus"/>
          <button class="a11y-btn-primary" data-action="save-profile">save profile</button>
        </div>
        <div class="saved-profiles"></div>
        <div class="group-label">danger zone</div>
        <button class="a11y-btn-ghost" data-preset="reset">reset everything</button>
      </div>

      <div class="a11y-panel" data-panel="vision" role="tabpanel" id="a11y-pan-vision" aria-labelledby="a11y-tab-vision" hidden>
        <div class="group-label">theme</div>
        <div class="seg" role="radiogroup">
          <button data-theme="auto">auto</button><button data-theme="dark">dark</button><button data-theme="light">light</button>
        </div>
        <label class="row"><span>High contrast<em>text goes full warm-black or cream</em></span><input type="checkbox" data-k="highContrast"></label>
        <div class="group-label">colour-blindness filter</div>
        <div class="seg five" role="radiogroup">
          <button data-cb="off">off</button><button data-cb="protanopia">prot</button><button data-cb="deuteranopia">deut</button><button data-cb="tritanopia">trit</button><button data-cb="achromatopsia">mono</button>
        </div>
        <div class="group-label">accent hue · if amber itself is hard to see</div>
        <label class="slider"><span>hue</span><input type="range" data-k="amberHue" min="0" max="180" step="2"><em data-v="amberHue">36°</em></label>
      </div>

      <div class="a11y-panel" data-panel="reading" role="tabpanel" id="a11y-pan-reading" aria-labelledby="a11y-tab-reading" hidden>
        <div class="group-label">font</div>
        <div class="seg four" role="radiogroup">
          <button data-family="brand">brand</button><button data-family="dyslexic">dyslexic</button><button data-family="mono">mono</button><button data-family="serif">serif</button>
        </div>
        <label class="slider"><span>text size</span><input type="range" data-k="fontScale" min="0.85" max="1.6" step="0.05"><em data-v="fontScale">100%</em></label>
        <label class="slider"><span>letter spacing</span><input type="range" data-k="letterSpacing" min="0" max="0.12" step="0.01"><em data-v="letterSpacing">0</em></label>
        <label class="slider"><span>word spacing</span><input type="range" data-k="wordSpacing" min="0" max="0.4" step="0.02"><em data-v="wordSpacing">0</em></label>
        <label class="slider"><span>line height</span><input type="range" data-k="lineHeight" min="1.3" max="2.2" step="0.05"><em data-v="lineHeight">1.6</em></label>
        <label class="slider"><span>paragraph spacing</span><input type="range" data-k="paragraphSpacing" min="0.6" max="2.4" step="0.1"><em data-v="paragraphSpacing">1×</em></label>
        <div class="group-label">bionic reading</div>
        <label class="row"><span>Bolden first letters<em>word shapes you can grab in one glance</em></span><input type="checkbox" data-k="bionic"></label>
        <label class="slider"><span>bionic strength</span><input type="range" data-k="bionicStrength" min="0.25" max="0.7" step="0.05"><em data-v="bionicStrength">45%</em></label>
        <label class="row"><span>Reading ruler<em>amber line tracks your cursor, line by line</em></span><input type="checkbox" data-k="readingRuler"></label>
      </div>

      <div class="a11y-panel" data-panel="motion" role="tabpanel" id="a11y-pan-motion" aria-labelledby="a11y-tab-motion" hidden>
        <label class="row"><span>Reduce motion<em>stops animations and smooth scroll</em></span><input type="checkbox" data-k="reduceMotion"></label>
        <label class="slider"><span>animation speed</span><input type="range" data-k="slowAnim" min="0.25" max="2" step="0.05"><em data-v="slowAnim">1×</em></label>
        <label class="row"><span>Focus mode<em>dims everything that isn't under the cursor</em></span><input type="checkbox" data-k="focusMode"></label>
        <label class="row"><span>Simplify density<em>hides decorative chrome and glow</em></span><input type="checkbox" data-k="simplifyDensity"></label>
      </div>

      <div class="a11y-panel" data-panel="pointer" role="tabpanel" id="a11y-pan-pointer" aria-labelledby="a11y-tab-pointer" hidden>
        <label class="slider"><span>cursor size</span><input type="range" data-k="cursorSize" min="1" max="3" step="0.1"><em data-v="cursorSize">1×</em></label>
        <label class="slider"><span>focus ring thickness</span><input type="range" data-k="focusRingSize" min="1" max="6" step="1"><em data-v="focusRingSize">2px</em></label>
        <div class="group-label">link underlines</div>
        <div class="seg" role="radiogroup">
          <button data-link="always">always</button><button data-link="hover">on hover</button><button data-link="never">never</button>
        </div>
        <label class="row"><span>Dwell click<em>hover on a control and it clicks itself</em></span><input type="checkbox" data-k="dwellClick"></label>
        <label class="slider"><span>dwell time</span><input type="range" data-k="dwellMs" min="600" max="3000" step="100"><em data-v="dwellMs">1200ms</em></label>
      </div>

      <div class="a11y-panel" data-panel="audio" role="tabpanel" id="a11y-pan-audio" aria-labelledby="a11y-tab-audio" hidden>
        <div class="group-label">ambient noise</div>
        <div class="seg four" role="radiogroup">
          <button data-noise="off">off</button><button data-noise="brown">brown</button><button data-noise="pink">pink</button><button data-noise="rain">rain</button>
        </div>
        <label class="slider"><span>noise volume</span><input type="range" data-k="noiseVolume" min="0" max="0.4" step="0.01"><em data-v="noiseVolume">12%</em></label>
        <label class="row"><span>UI sounds<em>soft chime on focus and click</em></span><input type="checkbox" data-k="uiSounds"></label>
      </div>

      <div class="a11y-panel" data-panel="speech" role="tabpanel" id="a11y-pan-speech" aria-labelledby="a11y-tab-speech" hidden>
        <label class="row"><span>Recorded voiceovers<em>plays narration on decks, blogs, and essays that ship with audio</em></span><input type="checkbox" data-k="voiceover"></label>
        <label class="row"><span>Speak on hover<em>voiceover follows the pointer</em></span><input type="checkbox" data-k="pointerSpeak"></label>
        <label class="row"><span>Read page aloud<em>sequential, stops when toggled off</em></span><input type="checkbox" data-k="tabReader"></label>
        <label class="slider"><span>speech rate</span><input type="range" data-k="speechRate" min="0.6" max="1.8" step="0.05"><em data-v="speechRate">1×</em></label>
        <label class="slider"><span>speech pitch</span><input type="range" data-k="speechPitch" min="0.6" max="1.6" step="0.05"><em data-v="speechPitch">1×</em></label>
        <div class="group-label">voice</div>
        <select class="a11y-input" data-k="speechVoice"></select>
        <button class="a11y-btn-ghost" data-action="speech-test">test voice</button>
      </div>

      <div class="a11y-foot">
        <div><strong>Built for you.</strong> Saved on this device.</div>
        <button class="a11y-btn-ghost" data-action="export">export settings</button>
      </div>
    `;
  }

  function populateVoiceSelect () {
    if (!menuEl) return;
    const sel = menuEl.querySelector('select[data-k="speechVoice"]'); if (!sel) return;
    sel.innerHTML = '<option value="">default voice</option>' + voices.map(v =>
      `<option value="${v.voiceURI}">${v.name} · ${v.lang}</option>`
    ).join('');
    sel.value = state.speechVoice;
  }

  function formatValue (k, v) {
    if (k === 'fontScale' || k === 'slowAnim' || k === 'cursorSize') return Math.round(v * 100) + '%';
    if (k === 'amberHue') return v + '°';
    if (k === 'focusRingSize') return v + 'px';
    if (k === 'dwellMs') return v + 'ms';
    if (k === 'noiseVolume') return Math.round(v * 100) + '%';
    if (k === 'bionicStrength') return Math.round(v * 100) + '%';
    if (k === 'paragraphSpacing') return Number(v).toFixed(1) + '×';
    if (k === 'letterSpacing' || k === 'wordSpacing') return Number(v).toFixed(2) + 'em';
    if (k === 'speechRate' || k === 'speechPitch') return Number(v).toFixed(2) + '×';
    return Number(v).toFixed(2);
  }

  function syncControls () {
    if (!menuEl) return;
    menuEl.querySelectorAll('[data-theme]').forEach(b => b.classList.toggle('on', b.dataset.theme === state.theme));
    menuEl.querySelectorAll('[data-cb]').forEach(b => b.classList.toggle('on', b.dataset.cb === state.cbMode));
    menuEl.querySelectorAll('[data-family]').forEach(b => b.classList.toggle('on', b.dataset.family === state.fontFamily));
    menuEl.querySelectorAll('[data-noise]').forEach(b => b.classList.toggle('on', b.dataset.noise === state.noise));
    menuEl.querySelectorAll('[data-link]').forEach(b => b.classList.toggle('on', b.dataset.link === state.linkUnderlines));
    menuEl.querySelectorAll('input[type="checkbox"][data-k]').forEach(i => { i.checked = !!state[i.dataset.k]; });
    menuEl.querySelectorAll('input[type="range"][data-k]').forEach(i => { i.value = state[i.dataset.k]; });
    menuEl.querySelectorAll('[data-v]').forEach(e => { e.textContent = formatValue(e.dataset.v, state[e.dataset.v]); });
    const sel = menuEl.querySelector('select[data-k="speechVoice"]'); if (sel) sel.value = state.speechVoice;
    renderSavedProfiles();
  }

  function renderSavedProfiles () {
    const host = menuEl && menuEl.querySelector('.saved-profiles'); if (!host) return;
    const names = Object.keys(profiles);
    host.innerHTML = names.length
      ? names.map(n => `<div class="profile-chip ${n===state.activeProfile?'active':''}"><button data-load="${n}">${n}</button><button class="x" data-del="${n}" aria-label="delete ${n}">×</button></div>`).join('')
      : '<div class="a11y-empty">No profiles yet.</div>';
  }

  function wire () {
    menuEl.querySelector('.a11y-close').addEventListener('click', closeMenu);
    triggerEl.addEventListener('click', (e) => { e.stopPropagation(); toggleMenu(); });
    document.addEventListener('click', (e) => { if (!menuEl.contains(e.target) && e.target !== triggerEl) closeMenu(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });

    /* tabs — roving tabindex + arrow/home/end nav (WAI-ARIA authoring practices) */
    const tabs = Array.from(menuEl.querySelectorAll('.a11y-tabs button'));
    function activateTab (btn, focus) {
      tabs.forEach(b => {
        const on = b === btn;
        b.classList.toggle('on', on);
        b.setAttribute('aria-selected', on ? 'true' : 'false');
        b.setAttribute('tabindex', on ? '0' : '-1');
      });
      menuEl.querySelectorAll('.a11y-panel').forEach(p => p.hidden = p.dataset.panel !== btn.dataset.tab);
      if (focus) btn.focus();
    }
    tabs.forEach((btn, i) => {
      btn.addEventListener('click', () => activateTab(btn, false));
      btn.addEventListener('keydown', (e) => {
        let next = null;
        if (e.key === 'ArrowRight') next = tabs[(i + 1) % tabs.length];
        else if (e.key === 'ArrowLeft') next = tabs[(i - 1 + tabs.length) % tabs.length];
        else if (e.key === 'Home') next = tabs[0];
        else if (e.key === 'End') next = tabs[tabs.length - 1];
        if (next) { e.preventDefault(); activateTab(next, true); }
      });
    });

    /* segmented radios */
    menuEl.querySelectorAll('[data-theme]').forEach(b => b.addEventListener('click', () => { state.theme = b.dataset.theme; apply(); }));
    menuEl.querySelectorAll('[data-cb]').forEach(b => b.addEventListener('click', () => { state.cbMode = b.dataset.cb; apply(); }));
    menuEl.querySelectorAll('[data-family]').forEach(b => b.addEventListener('click', () => { state.fontFamily = b.dataset.family; apply(); }));
    menuEl.querySelectorAll('[data-noise]').forEach(b => b.addEventListener('click', () => { state.noise = b.dataset.noise; apply(); }));
    menuEl.querySelectorAll('[data-link]').forEach(b => b.addEventListener('click', () => { state.linkUnderlines = b.dataset.link; apply(); }));

    /* checkboxes */
    menuEl.querySelectorAll('input[type="checkbox"][data-k]').forEach(i => {
      i.addEventListener('change', () => { state[i.dataset.k] = i.checked; apply(); });
    });

    /* sliders */
    menuEl.querySelectorAll('input[type="range"][data-k]').forEach(i => {
      i.addEventListener('input', () => {
        state[i.dataset.k] = i.dataset.k === 'dwellMs' || i.dataset.k === 'focusRingSize' ? parseInt(i.value) : parseFloat(i.value);
        const label = menuEl.querySelector(`[data-v="${i.dataset.k}"]`); if (label) label.textContent = formatValue(i.dataset.k, state[i.dataset.k]);
        apply();
      });
    });

    /* voice select */
    const vs = menuEl.querySelector('select[data-k="speechVoice"]');
    if (vs) vs.addEventListener('change', () => { state.speechVoice = vs.value; apply(); });

    /* reset button in header */
    const resetBtn = menuEl.querySelector('[data-action="reset-all"]');
    if (resetBtn) resetBtn.addEventListener('click', () => {
      Object.assign(state, defaults); state.activeProfile = '';
      syncControls(); apply();
    });

    /* presets */
    menuEl.querySelectorAll('[data-preset]').forEach(b => b.addEventListener('click', () => {
      const p = PRESETS[b.dataset.preset];
      if (b.dataset.preset === 'reset') { Object.assign(state, defaults); state.activeProfile = ''; }
      else Object.assign(state, p);
      syncControls(); apply();
    }));

    /* profiles */
    menuEl.querySelector('[data-action="save-profile"]').addEventListener('click', () => {
      const name = menuEl.querySelector('#a11y-profile-name').value.trim(); if (!name) return;
      const snapshot = {}; Object.keys(defaults).forEach(k => snapshot[k] = state[k]);
      delete snapshot.activeProfile;
      profiles[name] = snapshot; saveProfiles();
      menuEl.querySelector('#a11y-profile-name').value = '';
      state.activeProfile = name; renderSavedProfiles(); saveLS();
    });
    menuEl.addEventListener('click', (e) => {
      const ld = e.target.closest('[data-load]');
      if (ld) { Object.assign(state, profiles[ld.dataset.load]); state.activeProfile = ld.dataset.load; syncControls(); apply(); return; }
      const del = e.target.closest('[data-del]');
      if (del) { delete profiles[del.dataset.del]; if (state.activeProfile === del.dataset.del) state.activeProfile = ''; saveProfiles(); renderSavedProfiles(); }
    });

    /* export */
    menuEl.querySelector('[data-action="export"]').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify({ state, profiles }, null, 2)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = '8gi-a11y-settings.json'; a.click();
    });

    /* voice test */
    menuEl.querySelector('[data-action="speech-test"]').addEventListener('click', () => {
      speak('The eight connects. This is your voice, at your rate, reading to you.');
    });

    /* load voices async */
    loadVoices(); setTimeout(populateVoiceSelect, 400);
  }

  function focusableInMenu () {
    return Array.from(menuEl.querySelectorAll(
      'button, [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )).filter(el => !el.hasAttribute('hidden') && !el.closest('[hidden]') && el.offsetParent !== null);
  }
  function trapTab (e) {
    if (e.key !== 'Tab') return;
    const list = focusableInMenu(); if (!list.length) return;
    const first = list[0], last = list[list.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || !menuEl.contains(active))) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus(); }
  }
  function toggleMenu () {
    const open = menuEl.classList.toggle('open');
    triggerEl.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) {
      menuEl.addEventListener('keydown', trapTab);
      const selected = menuEl.querySelector('.a11y-tabs button.on') || menuEl.querySelector('.a11y-close');
      if (selected) setTimeout(() => selected.focus(), 40);
    } else {
      menuEl.removeEventListener('keydown', trapTab);
      triggerEl.focus();
    }
  }
  function closeMenu () {
    if (!menuEl.classList.contains('open')) return;
    const wasFocusInside = menuEl.contains(document.activeElement);
    menuEl.classList.remove('open'); triggerEl.setAttribute('aria-expanded', 'false');
    menuEl.removeEventListener('keydown', trapTab);
    if (wasFocusInside) triggerEl.focus();
  }

  function apply () { applyAll(); }

  /* Boot */
  function boot () { buildMenu(); applyAll(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.A11Y = { state, profiles, apply: applyAll, presets: PRESETS };
})();
