import {icon} from './widgets.js'
import crestBannerUrl from './startup/crest_banner.webp'
import menuHeroUrl from './startup/menu_hero.webp'
import menuPortraitUrl from './startup/menu_portrait.webp'
import loadingPlateUrl from './startup/loading_plate.webp'

const TIPS = [
  'Logs stack at juniper groves — only a Clicker Hauler or a posted Master can lift them to the Lumber Camp.',
  'Place Mist Arbors within 26 m of a Water Tower. At 43°C, upgraded workshops and Clicker foundries halt without mist.',
  'Close idle steam valves under Heartwell → Supply to shed torque load before a seized turbine stalls the valley.',
  'Hunters dress and cook wild game at their linked lodge before carrying finished meals into town bins.',
  'Out in the frontier basins, a local Mini Coal Generator supplies 50 steam even if a washout severs the Tow Rails.',
  'Tow Rails carry electrical power and double satellite freight wagons from 28 to 56 units per crossing.',
  'The central aquifer loses recharge in Year Two. Survey and connect frontier springs before the second summer.',
  'Keep spare parts stocked for the Heartwell turbines — a single working wheel pumps at only 34% lift pressure.'
]

const GUIDE_CARDS = [
  ['well', 'Heartwell & Steam Torque', 'Each healthy turbine generates 100 steam torque and feeds the electrical grid. Coal fires the boiler first, with timber as backup.'],
  ['water', 'Water Towers & 17 m Mist', 'Towers store 180 water and pipe mist arbors up to 26 m. Active arbors cool a 17 m radius, protecting homes and hot forges above 43°C.'],
  ['fleet', 'Stockpiles and freight', 'Mine before you build a processor. Workers, Masters and Haulers move ore, coal and scrap. Only a Master or Hauler can lift logs. Clickers use coal or timber while active, day and night.'],
  ['frontier', 'Satellites & Tandem Power', 'Cut ridge passes to found satellite towns. Local Mini Coal Generators supply 50 basin steam; Tow Rails carry electricity and 56-unit freight.']
]

const get = key => { try { return localStorage.getItem(key) } catch { return null } }
const put = (key, v) => { try { localStorage.setItem(key, v); return true } catch { return false } }

export function detectMobile() {
  return window.matchMedia?.('(pointer: coarse)').matches || Math.min(window.innerWidth, window.innerHeight) <= 520
}

export function loadPrefs(saveKey) {
  const legacyLite = get(saveKey + '.lite') === 'true'
  const rawQuality = get(saveKey + '.quality')
  const quality = ['auto', 'low', 'medium', 'high'].includes(rawQuality) ? rawQuality : (legacyLite ? 'low' : 'auto')
  const rawFps = get(saveKey + '.fps')
  const fps = ['auto', '60', '30'].includes(rawFps) ? rawFps : 'auto'
  const audio = get(saveKey + '.audio') !== 'false'
  const rawMotion = get(saveKey + '.motion')
  const reducedMotion = rawMotion != null ? rawMotion === 'reduced' : !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  return { quality, fps, audio, reducedMotion }
}

export function savePrefs(saveKey, prefs) {
  put(saveKey + '.quality', prefs.quality)
  put(saveKey + '.lite', String(prefs.quality === 'low'))
  put(saveKey + '.fps', prefs.fps)
  put(saveKey + '.audio', String(prefs.audio))
  put(saveKey + '.motion', prefs.reducedMotion ? 'reduced' : 'full')
}

export function resolveProfile(prefs) {
  const mobile = detectMobile()
  const tier = prefs.quality === 'auto' ? (mobile ? 'medium' : 'high') : prefs.quality
  if (tier === 'low') {
    return { tier: 'low', lite: true, shadows: false, shadowSize: 1024, maxDpr: 1.1, maxPixels: 840000, lowGround: true }
  }
  if (tier === 'medium') {
    return { tier: 'medium', lite: false, shadows: true, shadowSize: 1024, maxDpr: mobile ? 1.5 : 1.75, maxPixels: 1480000, lowGround: mobile }
  }
  return { tier: 'high', lite: false, shadows: true, shadowSize: mobile ? 1024 : 1536, maxDpr: 2, maxPixels: 2400000, lowGround: false }
}

export function readSaveSummary(saveKey) {
  try {
    const raw = get(saveKey)
    if (!raw) return null
    const s = JSON.parse(raw)
    if (s?.schema !== 1 || !Number.isFinite(s.time) || !Array.isArray(s.people) || !s.people.length) return null
    const day = Math.floor(s.day || (s.time / 24 + 1))
    const trust = Math.round(s.trust ?? 65)
    const water = Math.floor(s.res?.water ?? 0)
    const satellites = (s.regions || []).filter(r => r.satellite).length
    return {
      day,
      season: s.season || 'Clear',
      residents: s.people.length,
      trust,
      water,
      won: !!s.won,
      lost: !!s.lost,
      satellites
    }
  } catch {
    return null
  }
}

function motesMarkup() {
  let out = ''
  for (let i = 0; i < 14; i++) {
    const left = (i * 7.3 + 4) % 94
    const size = 2.5 + (i % 4) * 1.4
    const dur = 11 + (i % 5) * 3.2
    const delay = -((i * 2.1) % 14)
    const dx = ((i % 3) - 1) * 36 + 18
    const op = (0.28 + (i % 3) * 0.12).toFixed(2)
    out += `<i style="left:${left.toFixed(1)}%;width:${size}px;height:${size}px;--d:${dur}s;--dl:${delay}s;--dx:${dx}px;--o:${op}"></i>`
  }
  return out
}

export class StartupFlow {
  constructor({ saveKey, prefs, onStart, onPrefsChange, onSoundFx, onUnlockAudio }) {
    this.saveKey = saveKey
    this.prefs = prefs
    this.onStart = onStart
    this.onPrefsChange = onPrefsChange
    this.onSoundFx = onSoundFx
    this.onUnlockAudio = onUnlockAudio
    this.stage = 'boot'
    this.drawer = null // 'settings' | 'guide' | 'confirmNew' | null
    this.tipIndex = Math.floor(Math.random() * TIPS.length)
    this.tipTimer = null
    this.gameLoaded = false
    this.root = document.getElementById('startup')
    this.bootEl = document.getElementById('boot')
    this._bindEvents()
  }

  _bindEvents() {
    if (!this.root) return
    this.root.addEventListener('click', e => {
      const btn = e.target.closest('[data-st]')
      if (!btn) {
        if (e.target.classList.contains('st-backdrop')) {
          this.drawer = null
          this.renderMenu()
        }
        return
      }
      this.onUnlockAudio?.()
      const [act, val] = btn.dataset.st.split(':')
      this._handle(act, val)
    })
    window.addEventListener('keydown', e => {
      if (this.stage === 'boot' && (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape')) {
        this._skipBoot?.()
      } else if (this.stage === 'menu') {
        if (e.key === 'Escape' && this.drawer) {
          this.drawer = null
          this.renderMenu()
        }
      }
    })
  }

  async beginBoot() {
    this.stage = 'boot'
    // Preload fonts and active orientation key art during the studio crest reveal.
    const portrait = window.matchMedia?.('(orientation: portrait) and (max-width: 900px)').matches
    const preload = url => new Promise(res => {
      const img = new Image()
      img.onload = img.onerror = res
      img.src = url
    })
    const artReady = Promise.all([
      document.fonts?.ready?.catch(() => {}) || Promise.resolve(),
      preload(portrait ? menuPortraitUrl : menuHeroUrl)
    ])
    if (this.bootEl) {
      this.bootEl.classList.add('active')
      this.bootEl.style.pointerEvents = 'auto'
    }
    const minHold = new Promise(resolve => {
      let done = false
      const finish = () => { if (!done) { done = true; resolve() } }
      const t = setTimeout(finish, 1550)
      this._skipBoot = () => { clearTimeout(t); finish() }
      setTimeout(() => {
        this.bootEl?.addEventListener('pointerdown', this._skipBoot, { once: true })
      }, 320)
    })
    await Promise.all([artReady, minHold])
    this._skipBoot = null
    this.showMenu()
    // Warm the loading screen backdrop quietly while player reads the menu.
    const warm = new Image()
    warm.src = loadingPlateUrl
  }

  showMenu(isReturn = false) {
    this.stage = 'menu'
    this.drawer = null
    this.isReturn = isReturn
    this.renderMenu()
    if (this.root) {
      this.root.hidden = false
      this.root.classList.remove('hidden')
      this.root.classList.toggle('reduced', !!this.prefs.reducedMotion)
    }
    if (this.bootEl) {
      this.bootEl.style.opacity = '0'
      this.bootEl.style.pointerEvents = 'none'
      setTimeout(() => { this.bootEl?.remove(); this.bootEl = null }, 620)
    }
  }

  renderMenu() {
    if (!this.root) return
    const save = readSaveSummary(this.saveKey)
    const hasSave = !!save
    const primaryLabel = this.isReturn && this.gameLoaded
      ? 'Resume Valley'
      : hasSave ? 'Continue Valley' : 'Begin Valley'
    const primarySub = this.isReturn && this.gameLoaded
      ? 'Return immediately to the active settlement'
      : hasSave ? 'Resume your saved frontier settlement' : 'Day 1 · 24 residents · Stalled west turbine'
    const dossier = save
      ? `<div class="st-dossier" aria-label="Saved campaign summary">
          <strong>Day ${save.day}</strong>
          <span>${save.season}</span>
          <span>${save.residents} Pop</span>
          <span>${save.trust}% Trust</span>
          <span class="water">${save.water} Water</span>
        </div>`
      : ''
    const tierName = { auto: 'Auto', low: 'Battery', medium: 'Balanced', high: 'High' }[this.prefs.quality]
    const drawerHtml = this.drawer === 'settings'
      ? this._settingsModal()
      : this.drawer === 'guide'
        ? this._guideModal()
        : this.drawer === 'confirmNew'
          ? this._confirmNewModal(save)
          : ''

    this.root.innerHTML = `
      <section class="st-stage st-menu active" aria-label="Almond Valley Main Menu">
        <div class="st-art">
          <picture>
            <source media="(orientation: portrait) and (max-width: 900px)" srcset="${menuPortraitUrl}">
            <img src="${menuHeroUrl}" alt="" decoding="async" fetchpriority="high">
          </picture>
          <div class="st-scrim"></div>
          <div class="st-motes" aria-hidden="true">${motesMarkup()}</div>
        </div>
        <div class="st-shell">
          <header class="st-topbar">
            <span class="st-studio"><b>BLACK HOUSE</b> · ASHES × AETHER</span>
            <div class="st-top-actions">
              <button class="st-icon-btn" data-st="toggleAudio" aria-label="${this.prefs.audio ? 'Mute audio' : 'Enable audio'}" title="${this.prefs.audio ? 'Sound on' : 'Sound off'}">
                ${icon(this.prefs.audio ? 'bell' : 'close')}
              </button>
            </div>
          </header>

          <div class="st-brand">
            <div class="st-crest">
              <img class="st-logo" src="${crestBannerUrl}" alt="Almond Valley crest">
              <div class="st-title-wrap">
                <h1>ALMOND VALLEY</h1>
              </div>
            </div>
            <div class="st-rule" aria-hidden="true"></div>
            <p class="st-tagline">Keep the Heartwell turning. Lead a desert frontier settlement through Double Noon beneath twin suns.</p>
          </div>

          <nav class="st-deck" aria-label="Main Menu">
            ${dossier}
            <button class="st-cta primary" data-st="${hasSave ? 'continue' : 'new'}" id="stPrimaryBtn">
              <span>${primaryLabel}<small>${primarySub}</small></span>
              ${icon('next')}
            </button>
            ${hasSave ? `<button class="st-cta secondary" data-st="askNew">
              <span>New Valley<small>Start fresh from Day 1 at dawn</small></span>
              ${icon('flag')}
            </button>` : ''}
            <div class="st-row">
              <button class="st-mini" data-st="drawer:settings">${icon('wrench')}<span>Settings</span></button>
              <button class="st-mini" data-st="drawer:guide">${icon('book')}<span>Field Guide</span></button>
            </div>
          </nav>

          <footer class="st-foot">
            <span>Valley Life · v5</span>
            <span>Graphics: ${tierName}</span>
          </footer>
        </div>
        ${drawerHtml}
      </section>
      <section class="st-stage st-loading" aria-label="Loading Almond Valley" aria-live="polite">
        <div class="st-art">
          <img src="${loadingPlateUrl}" alt="" decoding="async">
          <div class="st-scrim"></div>
        </div>
        <div class="st-load-shell">
          <div class="st-load-top">
            <div class="st-load-id">
              <img class="st-load-logo" src="${crestBannerUrl}" alt="">
              <div><b>ALMOND VALLEY</b></div>
            </div>
            <span class="st-load-badge">${tierName} · ${this.prefs.fps === '30' ? '30 FPS' : 'Smooth'}</span>
          </div>
          <div class="st-load-deck">
            <div class="st-tip" data-st="nextTip" role="button" tabindex="0" aria-label="Next frontier tip">
              <small><span>Frontier Dispatch</span><span>Tap for next</span></small>
              <p id="stTipText">${TIPS[this.tipIndex]}</p>
            </div>
            <div class="st-meter-row">
              <span class="st-meter-phase" id="stPhase">Preparing valley survey…</span>
              <span class="st-meter-pct" id="stPct">0%</span>
            </div>
            <div class="st-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" id="stBarWrap">
              <i id="stBarFill"></i>
            </div>
          </div>
        </div>
      </section>
    `
  }

  _settingsModal() {
    const p = this.prefs
    const seg = (key, opts, cur, cls = '') => `<div class="st-seg ${cls}">${opts.map(([v, lbl]) =>
      `<button class="${cur === v ? 'on' : ''}" data-st="pref:${key}=${v}" aria-pressed="${cur === v}">${lbl}</button>`
    ).join('')}</div>`
    return `<div class="st-backdrop">
      <div class="st-modal" role="dialog" aria-modal="true" aria-label="Settings">
        <div class="st-modal-head">
          <div><small>Performance & Comfort</small><h2>Settings</h2></div>
          <button class="st-icon-btn" data-st="closeDrawer" aria-label="Close settings">${icon('close')}</button>
        </div>
        <div class="st-modal-body">
          <div class="st-field">
            <label>Graphics Quality</label>
            ${seg('quality', [['auto', 'Auto'], ['low', 'Battery'], ['medium', 'Balanced'], ['high', 'High']], p.quality)}
            <p>Auto picks Balanced on phones (1024px shadows, cached ground) and High on desktop.</p>
          </div>
          <div class="st-field">
            <label>Frame Pacing</label>
            ${seg('fps', [['auto', 'Smart'], ['60', 'Smooth'], ['30', '30 FPS']], p.fps, 'tri')}
            <p>Smart runs full display refresh during play & camera drags, and saves power while paused.</p>
          </div>
          <div class="st-field">
            <label>Audio & Motion</label>
            <div class="st-seg bi">
              <button class="${p.audio ? 'on' : ''}" data-st="toggleAudio" aria-pressed="${p.audio}">${p.audio ? 'Sound: On' : 'Sound: Off'}</button>
              <button class="${p.reducedMotion ? 'on' : ''}" data-st="toggleMotion" aria-pressed="${p.reducedMotion}">${p.reducedMotion ? 'Motion: Reduced' : 'Motion: Full'}</button>
            </div>
          </div>
          <button class="st-cta primary" data-st="closeDrawer"><span>Done</span>${icon('check')}</button>
        </div>
      </div>
    </div>`
  }

  _guideModal() {
    return `<div class="st-backdrop">
      <div class="st-modal" role="dialog" aria-modal="true" aria-label="Frontier Field Guide">
        <div class="st-modal-head">
          <div><small>Essential Systems</small><h2>Field Guide</h2></div>
          <button class="st-icon-btn" data-st="closeDrawer" aria-label="Close field guide">${icon('close')}</button>
        </div>
        <div class="st-modal-body">
          ${GUIDE_CARDS.map(([ico, title, desc]) =>
            `<div class="st-guide-card">${icon(ico)}<div><b>${title}</b><span>${desc}</span></div></div>`
          ).join('')}
          <button class="st-cta primary" data-st="closeDrawer"><span>Close Guide</span>${icon('check')}</button>
        </div>
      </div>
    </div>`
  }

  _confirmNewModal(save) {
    return `<div class="st-backdrop">
      <div class="st-modal" role="dialog" aria-modal="true" aria-label="Start a New Valley">
        <div class="st-modal-head">
          <div><small>Replace Local Save</small><h2>Start a New Valley?</h2></div>
          <button class="st-icon-btn" data-st="closeDrawer" aria-label="Cancel">${icon('close')}</button>
        </div>
        <div class="st-modal-body">
          <p style="color:#e6d4bc;line-height:1.45">Your current Day ${save?.day ?? 1} valley (${save?.residents ?? 24} residents) will be replaced with a fresh Day 1 dawn settlement.</p>
          <div class="st-confirm-actions">
            <button class="st-mini" data-st="closeDrawer"><span>Keep Save</span></button>
            <button class="st-cta primary" style="min-height:46px;font-size:15.5px" data-st="new"><span>Begin Fresh</span>${icon('next')}</button>
          </div>
        </div>
      </div>
    </div>`
  }

  _handle(act, val) {
    if (act === 'drawer') {
      this.onSoundFx?.('tap')
      this.drawer = val
      this.renderMenu()
    } else if (act === 'closeDrawer') {
      this.onSoundFx?.('tap')
      this.drawer = null
      this.renderMenu()
    } else if (act === 'askNew') {
      this.onSoundFx?.('tap')
      this.drawer = 'confirmNew'
      this.renderMenu()
    } else if (act === 'toggleAudio') {
      this.prefs.audio = !this.prefs.audio
      savePrefs(this.saveKey, this.prefs)
      this.onPrefsChange?.(this.prefs)
      this.renderMenu()
    } else if (act === 'toggleMotion') {
      this.prefs.reducedMotion = !this.prefs.reducedMotion
      savePrefs(this.saveKey, this.prefs)
      this.root?.classList.toggle('reduced', !!this.prefs.reducedMotion)
      this.onPrefsChange?.(this.prefs)
      this.renderMenu()
    } else if (act === 'pref') {
      const [k, v] = val.split('=')
      this.prefs[k] = v
      savePrefs(this.saveKey, this.prefs)
      this.onSoundFx?.('tap')
      this.onPrefsChange?.(this.prefs)
      this.renderMenu()
    } else if (act === 'nextTip') {
      this.tipIndex = (this.tipIndex + 1) % TIPS.length
      const el = document.getElementById('stTipText')
      if (el) el.textContent = TIPS[this.tipIndex]
    } else if (act === 'continue' || act === 'new') {
      this.onSoundFx?.('order')
      this.launch(act === 'new')
    }
  }

  async launch(fresh = false) {
    this.drawer = null
    if (this.gameLoaded && !fresh) {
      this.stage = 'game'
      this.root?.classList.add('hidden')
      setTimeout(() => { if (this.stage === 'game' && this.root) this.root.hidden = true }, 560)
      await this.onStart?.({ fresh: false, resumeLive: true, onProgress: () => {} })
      return
    }
    this.stage = 'loading'
    const menuEl = this.root?.querySelector('.st-menu')
    const loadEl = this.root?.querySelector('.st-loading')
    menuEl?.classList.remove('active')
    loadEl?.classList.add('active')
    this.setProgress(4, 'Initializing canyon renderer…')
    clearInterval(this.tipTimer)
    this.tipTimer = setInterval(() => {
      this.tipIndex = (this.tipIndex + 1) % TIPS.length
      const el = document.getElementById('stTipText')
      if (el) el.textContent = TIPS[this.tipIndex]
    }, 5200)
    // Give the browser one frame to paint the loading screen cleanly before heavy WebGL init.
    await new Promise(r => setTimeout(r, 32))
    try {
      await this.onStart?.({
        fresh,
        resumeLive: false,
        onProgress: (pct, label) => this.setProgress(pct, label)
      })
      this.gameLoaded = true
      this.setProgress(100, 'Valley ready')
      await new Promise(r => setTimeout(r, 220))
      clearInterval(this.tipTimer)
      this.stage = 'game'
      this.root?.classList.add('hidden')
      setTimeout(() => { if (this.stage === 'game' && this.root) this.root.hidden = true }, 580)
    } catch (e) {
      clearInterval(this.tipTimer)
      console.error(e)
      this.setProgress(0, 'Could not initialize WebGL 2. Check graphics settings and reload.')
    }
  }

  setProgress(pct, label) {
    const clamped = Math.max(0, Math.min(100, Math.round(pct)))
    const phaseEl = document.getElementById('stPhase')
    const pctEl = document.getElementById('stPct')
    const fillEl = document.getElementById('stBarFill')
    const wrapEl = document.getElementById('stBarWrap')
    if (phaseEl && label) phaseEl.textContent = label
    if (pctEl) pctEl.textContent = clamped + '%'
    if (fillEl) fillEl.style.width = clamped + '%'
    if (wrapEl) wrapEl.setAttribute('aria-valuenow', String(clamped))
  }
}
