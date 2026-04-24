/**
 * Raining Tacos — dodge-and-shoot arcade game
 */
(function () {
  "use strict";

  const MUSIC_PATHS = [
    "audio/tacos.mp3",
    "audio/tacos.ogg",
    "audio/raining-tacos.mp3",
    "audio/music.mp3",
  ];

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const scoreEl = document.getElementById("score");
  const speedEl = document.getElementById("speed-pct");
  const buffWrap = document.getElementById("buff-wrap");
  const buffLineEl = document.getElementById("buff-line");
  const dualTimerRow = document.getElementById("dual-timer-row");
  const dualTimerFill = document.getElementById("dual-timer-fill");
  const dualTimerLabel = document.getElementById("dual-timer-label");
  const overlay = document.getElementById("overlay");
  const overlayTitle = document.getElementById("overlay-title");
  const overlayText = document.getElementById("overlay-text");
  const overlayLbWrap = document.getElementById("overlay-lb");
  const btnStart = document.getElementById("btn-start");
  const btnResume = document.getElementById("btn-resume");
  const btnPause = document.getElementById("btn-pause");
  const btnMute = document.getElementById("btn-mute");
  const homingBanner = document.getElementById("homing-banner");
  const chocoBanner = document.getElementById("choco-banner");
  const levelEl = document.getElementById("level");
  const levelUpBanner = document.getElementById("level-up-banner");
  const levelUpTitleEl = document.getElementById("level-up-title");
  const levelUpSubEl = document.getElementById("level-up-sub");
  const continuesEl = document.getElementById("continues");
  const continueBanner = document.getElementById("continue-banner");
  const continueTitleEl = document.getElementById("continue-title");
  const continueSubEl = document.getElementById("continue-sub");

  const leaderboardEl = document.getElementById("leaderboard");
  const dailyLeaderboardEl = document.getElementById("dailyLeaderboard");
  const recentGamesEl = document.getElementById("recentGames");
  const activePlayersEl = document.getElementById("activePlayers");
  const totalGamesEl = document.getElementById("totalGames");

  let scoreSubmitted = false;
  let lbInFlight = null;
  let hbInFlight = false;

  const music = new Audio();
  music.loop = true;
  music.preload = "auto";

  let musicReady = false;
  let musicMuted = false;

  function tryLoadMusic(i) {
    if (i >= MUSIC_PATHS.length) return;
    music.src = MUSIC_PATHS[i];
    music.load();
    music.addEventListener(
      "canplaythrough",
      () => {
        musicReady = true;
      },
      { once: true }
    );
    music.addEventListener(
      "error",
      () => tryLoadMusic(i + 1),
      { once: true }
    );
  }
  tryLoadMusic(0);

  let sfxCtx = null;
  function sfxContext() {
    if (!sfxCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) sfxCtx = new AC();
    }
    return sfxCtx;
  }

  function playShootSound() {
    if (musicMuted) return;
    const ac = sfxContext();
    if (!ac) return;
    if (ac.state === "suspended") ac.resume().catch(() => {});
    const t0 = ac.currentTime;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = "square";
    osc.frequency.setValueAtTime(920, t0);
    osc.frequency.exponentialRampToValueAtTime(180, t0 + 0.07);
    g.gain.setValueAtTime(0.1, t0);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.09);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + 0.1);
  }

  function playPowerUpSound() {
    if (musicMuted) return;
    const ac = sfxContext();
    if (!ac) return;
    if (ac.state === "suspended") ac.resume().catch(() => {});
    const t0 = ac.currentTime;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(523, t0);
    osc.frequency.linearRampToValueAtTime(784, t0 + 0.05);
    osc.frequency.linearRampToValueAtTime(1046, t0 + 0.12);
    g.gain.setValueAtTime(0.12, t0);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.2);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + 0.22);
  }

  function playDualPickupSound() {
    if (musicMuted) return;
    const ac = sfxContext();
    if (!ac) return;
    if (ac.state === "suspended") ac.resume().catch(() => {});
    const t0 = ac.currentTime;
    const master = ac.createGain();
    master.gain.setValueAtTime(0.11, t0);
    master.gain.exponentialRampToValueAtTime(0.001, t0 + 0.18);
    master.connect(ac.destination);
    [392, 523, 659].forEach((hz, i) => {
      const o = ac.createOscillator();
      o.type = "triangle";
      o.frequency.setValueAtTime(hz, t0 + i * 0.02);
      const g = ac.createGain();
      g.gain.setValueAtTime(0, t0 + i * 0.02);
      g.gain.linearRampToValueAtTime(0.08, t0 + i * 0.02 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.2);
      o.connect(g);
      g.connect(master);
      o.start(t0 + i * 0.02);
      o.stop(t0 + 0.22);
    });
  }

  function playHomingShotPickupSound() {
    if (musicMuted) return;
    const ac = sfxContext();
    if (!ac) return;
    if (ac.state === "suspended") ac.resume().catch(() => {});
    const t0 = ac.currentTime;
    for (let i = 0; i < 4; i++) {
      const o = ac.createOscillator();
      o.type = "sine";
      o.frequency.setValueAtTime(660 + i * 180, t0 + i * 0.045);
      const g = ac.createGain();
      g.gain.setValueAtTime(0, t0 + i * 0.045);
      g.gain.linearRampToValueAtTime(0.09, t0 + i * 0.045 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + i * 0.045 + 0.12);
      o.connect(g);
      g.connect(ac.destination);
      o.start(t0 + i * 0.045);
      o.stop(t0 + i * 0.045 + 0.14);
    }
  }

  function playClearStageSound() {
    if (musicMuted) return;
    const ac = sfxContext();
    if (!ac) return;
    if (ac.state === "suspended") ac.resume().catch(() => {});
    const t0 = ac.currentTime;
    const buf = ac.createBuffer(1, ac.sampleRate * 0.35, ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 0.6) * 0.45;
    }
    const src = ac.createBufferSource();
    src.buffer = buf;
    const bp = ac.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(1200, t0);
    bp.frequency.exponentialRampToValueAtTime(180, t0 + 0.28);
    bp.Q.value = 0.85;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.22, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.34);
    src.connect(bp);
    bp.connect(g);
    g.connect(ac.destination);
    src.start(t0);
    const sweep = ac.createOscillator();
    sweep.type = "sine";
    sweep.frequency.setValueAtTime(90, t0);
    sweep.frequency.exponentialRampToValueAtTime(28, t0 + 0.4);
    const gs = ac.createGain();
    gs.gain.setValueAtTime(0.14, t0);
    gs.gain.exponentialRampToValueAtTime(0.001, t0 + 0.45);
    sweep.connect(gs);
    gs.connect(ac.destination);
    sweep.start(t0);
    sweep.stop(t0 + 0.46);
  }

  function playLevelUpBell() {
    if (musicMuted) return;
    const ac = sfxContext();
    if (!ac) return;
    if (ac.state === "suspended") ac.resume().catch(() => {});
    const t0 = ac.currentTime;
    const master = ac.createGain();
    master.gain.setValueAtTime(0, t0);
    master.gain.linearRampToValueAtTime(0.34, t0 + 0.018);
    master.gain.exponentialRampToValueAtTime(0.001, t0 + 1.35);
    master.connect(ac.destination);
    const freqs = [784, 1048, 1318];
    for (let i = 0; i < freqs.length; i++) {
      const t1 = t0 + i * 0.085;
      const o = ac.createOscillator();
      o.type = "sine";
      o.frequency.setValueAtTime(freqs[i], t1);
      const g = ac.createGain();
      g.gain.setValueAtTime(0, t1);
      g.gain.linearRampToValueAtTime(0.17 / (1 + i * 0.22), t1 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t1 + 0.52);
      o.connect(g);
      g.connect(master);
      o.start(t1);
      o.stop(t1 + 0.55);
    }
  }

  function playContinueChime() {
    if (musicMuted) return;
    const ac = sfxContext();
    if (!ac) return;
    if (ac.state === "suspended") ac.resume().catch(() => {});
    const t0 = ac.currentTime;
    const master = ac.createGain();
    master.gain.setValueAtTime(0, t0);
    master.gain.linearRampToValueAtTime(0.28, t0 + 0.02);
    master.gain.exponentialRampToValueAtTime(0.001, t0 + 0.55);
    master.connect(ac.destination);
    const o = ac.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(523, t0);
    o.frequency.exponentialRampToValueAtTime(784, t0 + 0.08);
    const g = ac.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(0.2, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.45);
    o.connect(g);
    g.connect(master);
    o.start(t0);
    o.stop(t0 + 0.48);
  }

  function playExplosionSound(hue) {
    if (musicMuted) return;
    const ac = sfxContext();
    if (!ac) return;
    if (ac.state === "suspended") ac.resume().catch(() => {});
    const t0 = ac.currentTime;
    const root = 95 + (hue % 70);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.09, t0);
    g.gain.exponentialRampToValueAtTime(0.0009, t0 + 0.16);
    g.connect(ac.destination);

    for (let k = 0; k < 3; k++) {
      const osc = ac.createOscillator();
      osc.type = k === 0 ? "triangle" : "sawtooth";
      const f0 = root * (1.4 + k * 0.55);
      osc.frequency.setValueAtTime(f0, t0);
      osc.frequency.exponentialRampToValueAtTime(45 + k * 20, t0 + 0.11 + k * 0.02);
      const gk = ac.createGain();
      gk.gain.value = k === 0 ? 1 : 0.35;
      osc.connect(gk);
      gk.connect(g);
      osc.start(t0);
      osc.stop(t0 + 0.17);
    }
  }

  let homingWhirrNodes = null;

  function stopHomingWhirr() {
    if (!homingWhirrNodes) return;
    try {
      const ac = sfxContext();
      const t = ac ? ac.currentTime : 0;
      if (ac && homingWhirrNodes.g) {
        const g = homingWhirrNodes.g.gain;
        g.cancelScheduledValues(t);
        g.setValueAtTime(0, t);
      }
      homingWhirrNodes.lfo.stop();
      homingWhirrNodes.osc.stop();
    } catch (err) {
      void err;
    }
    homingWhirrNodes = null;
  }

  function startHomingWhirr() {
    stopHomingWhirr();
    if (musicMuted) return;
    const ac = sfxContext();
    if (!ac) return;
    if (ac.state === "suspended") ac.resume().catch(() => {});
    const t0 = ac.currentTime;
    const osc = ac.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(198, t0);
    const lfo = ac.createOscillator();
    lfo.type = "sine";
    lfo.frequency.setValueAtTime(11, t0);
    const lfoGain = ac.createGain();
    lfoGain.gain.setValueAtTime(38, t0);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.055, t0);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(t0);
    lfo.start(t0);
    homingWhirrNodes = { osc, lfo, g };
  }

  function resumeHomingWhirrIfNeeded() {
    if (musicMuted || state.phase !== "playing" || state.paused) return;
    if (state.enemies.some((e) => e.homing)) startHomingWhirr();
  }

  function playHomingDramaSound() {
    if (musicMuted) return;
    const ac = sfxContext();
    if (!ac) return;
    if (ac.state === "suspended") ac.resume().catch(() => {});
    const t0 = ac.currentTime;
    const dur = 2.35;
    const master = ac.createGain();
    master.gain.setValueAtTime(0, t0);
    master.gain.linearRampToValueAtTime(0.42, t0 + 0.06);
    master.gain.setValueAtTime(0.4, t0 + dur - 0.35);
    master.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    master.connect(ac.destination);

    const sub = ac.createOscillator();
    sub.type = "sine";
    sub.frequency.setValueAtTime(38, t0);
    sub.frequency.exponentialRampToValueAtTime(72, t0 + 0.45);
    sub.frequency.exponentialRampToValueAtTime(34, t0 + 0.95);
    const gSub = ac.createGain();
    gSub.gain.setValueAtTime(0.22, t0);
    gSub.gain.setValueAtTime(0.28, t0 + 0.08);
    gSub.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    sub.connect(gSub);
    gSub.connect(master);
    sub.start(t0);
    sub.stop(t0 + dur);

    const brass = ac.createOscillator();
    brass.type = "sawtooth";
    brass.frequency.setValueAtTime(42, t0);
    brass.frequency.exponentialRampToValueAtTime(195, t0 + 0.55);
    brass.frequency.exponentialRampToValueAtTime(48, t0 + 1.15);
    const gBrass = ac.createGain();
    gBrass.gain.setValueAtTime(0.14, t0);
    gBrass.gain.linearRampToValueAtTime(0.32, t0 + 0.12);
    gBrass.gain.setValueAtTime(0.28, t0 + 1.0);
    gBrass.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    brass.connect(gBrass);
    gBrass.connect(master);
    brass.start(t0);
    brass.stop(t0 + dur);

    const siren = ac.createOscillator();
    siren.type = "triangle";
    const gSiren = ac.createGain();
    gSiren.gain.setValueAtTime(0, t0);
    gSiren.gain.linearRampToValueAtTime(0.2, t0 + 0.04);
    gSiren.gain.setValueAtTime(0.18, t0 + 0.5);
    gSiren.gain.setValueAtTime(0.22, t0 + 1.2);
    gSiren.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    siren.connect(gSiren);
    gSiren.connect(master);
    siren.frequency.setValueAtTime(320, t0);
    siren.frequency.linearRampToValueAtTime(920, t0 + 0.22);
    siren.frequency.linearRampToValueAtTime(280, t0 + 0.48);
    siren.frequency.linearRampToValueAtTime(880, t0 + 0.72);
    siren.frequency.linearRampToValueAtTime(300, t0 + 0.98);
    siren.frequency.linearRampToValueAtTime(960, t0 + 1.28);
    siren.frequency.linearRampToValueAtTime(260, t0 + 1.55);
    siren.frequency.linearRampToValueAtTime(780, t0 + 1.85);
    siren.frequency.linearRampToValueAtTime(220, t0 + dur);
    siren.start(t0);
    siren.stop(t0 + dur);

    const siren2 = ac.createOscillator();
    siren2.type = "square";
    const gS2 = ac.createGain();
    gS2.gain.setValueAtTime(0, t0 + 0.02);
    gS2.gain.linearRampToValueAtTime(0.1, t0 + 0.1);
    gS2.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    siren2.connect(gS2);
    gS2.connect(master);
    siren2.frequency.setValueAtTime(480, t0);
    siren2.frequency.linearRampToValueAtTime(1180, t0 + 0.2);
    siren2.frequency.linearRampToValueAtTime(420, t0 + 0.42);
    siren2.frequency.linearRampToValueAtTime(1100, t0 + 0.65);
    siren2.frequency.linearRampToValueAtTime(400, t0 + 0.88);
    siren2.frequency.linearRampToValueAtTime(1050, t0 + 1.12);
    siren2.frequency.linearRampToValueAtTime(380, t0 + 1.38);
    siren2.frequency.linearRampToValueAtTime(900, t0 + 1.68);
    siren2.frequency.linearRampToValueAtTime(340, t0 + dur);
    siren2.start(t0);
    siren2.stop(t0 + dur);

    const stab = ac.createOscillator();
    stab.type = "square";
    stab.frequency.setValueAtTime(140, t0);
    stab.frequency.exponentialRampToValueAtTime(28, t0 + 0.35);
    const gStab = ac.createGain();
    gStab.gain.setValueAtTime(0.16, t0);
    gStab.gain.exponentialRampToValueAtTime(0.001, t0 + 0.4);
    stab.connect(gStab);
    gStab.connect(master);
    stab.start(t0);
    stab.stop(t0 + 0.42);

    const scream = ac.createOscillator();
    scream.type = "sine";
    scream.frequency.setValueAtTime(1320, t0 + 0.05);
    scream.frequency.exponentialRampToValueAtTime(180, t0 + 0.55);
    const gSc = ac.createGain();
    gSc.gain.setValueAtTime(0, t0 + 0.05);
    gSc.gain.linearRampToValueAtTime(0.09, t0 + 0.1);
    gSc.gain.exponentialRampToValueAtTime(0.001, t0 + 0.62);
    scream.connect(gSc);
    gSc.connect(master);
    scream.start(t0 + 0.05);
    scream.stop(t0 + 0.65);
  }

  /**
   * Must match the scale passed to ctx.setTransform in resize(). Do not use
   * window.devicePixelRatio alone for canvas.width/height math — on phones with
   * DPR > 2 that would clear/draw a smaller region than the bitmap and leave
   * garbage stripes (e.g. Pixel 8 Pro).
   */
  let canvasCssDpr = 1;

  function resize() {
    canvasCssDpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    let w = Math.round(rect.width);
    let h = Math.round(rect.height);
    if (w < 2 || h < 2) {
      const vv = window.visualViewport;
      w = Math.max(2, vv ? Math.round(vv.width) : window.innerWidth);
      h = Math.max(2, vv ? Math.round(vv.height) : window.innerHeight);
    }
    canvas.width = Math.floor(w * canvasCssDpr);
    canvas.height = Math.floor(h * canvasCssDpr);
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    ctx.setTransform(canvasCssDpr, 0, 0, canvasCssDpr, 0, 0);
  }
  window.addEventListener("resize", resize);
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", resize);
    window.visualViewport.addEventListener("scroll", resize);
  }
  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(() => resize()).observe(canvas);
  }
  resize();

  const MAX_PARTICLES = 300;
  const MAX_ENEMIES_ALIVE = 72;
  /** Base seconds between rain spawns at speed×1 and no time ramp (lower = denser rain). */
  const BASE_SPAWN_INTERVAL = 0.54;
  /** Elapsed play time ramps spawn rate up to this multiplier (e.g. 2.4 = +140% spawns). */
  const SPAWN_TIME_MAX_FACTOR = 2.4;
  const SPAWN_TIME_FULL_RAMP_SEC = 95;
  /** Layout width (CSS px) at which rain spawn matches desktop baseline; narrower = fewer drops. */
  const SPAWN_WIDTH_FULL_PX = 820;
  const SPAWN_WIDTH_MIN_SCALE = 0.36;
  const RAPID_FIRE_DURATION = 15;
  const RAPID_SHOT_COOLDOWN = 0.085;
  const NORMAL_SHOT_COOLDOWN = 0.22;
  const HOMING_MISSILE_DURATION = 10;
  const DUAL_DURATION = 22;
  const MAX_DUAL_STACKS = 6;
  const MAX_HOMING_SHOT_STACKS = 8;
  const POWERUP_SPAWN_MIN = 7;
  const POWERUP_SPAWN_MAX = 14;
  /** Late-game power-up gaps shrink by up to this multiplier vs the base min/max. */
  const POWERUP_FREQ_MAX_MULT = 2.35;
  const POWERUP_FREQ_RAMP_SEC = 88;
  const POWERUP_SPAWN_GAP_MIN = 2.35;
  const HOMING_WARN_SEC = 2.75;
  const HOMING_INTERVAL_MIN = 30;
  const HOMING_INTERVAL_MAX = 60;
  /** Each new homing taco moves this much faster than the previous spawn (compounds). */
  const HOMING_TACO_SPEEDUP = 1.2;
  const CHOCO_WARN_SEC = 2.75;
  const CHOCO_INTERVAL_MIN = 38;
  const CHOCO_INTERVAL_MAX = 92;
  const CHOCO_GRAVITY = 520;
  /** Large rain uses 2–5 hits; smaller pieces stay 1. */
  const RAIN_HP_SCALE_SOFT = 1.14;
  const RAIN_HP_SCALE_HARD = 2.74;
  /** Cumulative score to reach level 2, then each next gap is prior gap × 1.2. */
  const LEVEL_FIRST_GAP = 1000;
  const LEVEL_GAP_MULT = 1.2;
  const STARTING_CONTINUES = 2;
  const MAX_CONTINUES = 12;
  /** Rarity vs other pickups (total weight includes rapid/dual/homing/clear). */
  const CONTINUE_PICKUP_WEIGHT = 0.072;

  const state = {
    phase: "title",
    score: 0,
    highScore: Number(localStorage.getItem("rainingTacosHigh") || 0),
    speedScale: 1,
    musicRate: 1,
    gameTime: 0,
    nextSpeedAt: 20,
    paused: false,
    keys: Object.create(null),
    touchFire: false,
    touchPointerId: null,
    playerX: 0,
    playerW: 56,
    playerH: 40,
    playerSpeed: 320,
    missiles: [],
    enemies: [],
    particles: [],
    stars: [],
    powerups: [],
    lastShot: 0,
    shotCooldown: NORMAL_SHOT_COOLDOWN,
    rapidFireUntil: -1,
    dualStacks: 0,
    dualUntil: -1,
    homingMissileUntil: -1,
    homingShotStacks: 0,
    nextPowerAt: 0,
    spawnAcc: 0,
    homingPhase: "none",
    homingSpawnAt: 0,
    nextHomingAt: 0,
    homingTacoSpeedMult: 1,
    chocoPhase: "none",
    chocoSpawnAt: 0,
    nextChocoAt: 0,
    chocoLeftToSpawn: 0,
    chocoNextStaggerAt: 0,
    chocoNextFromLeft: true,
    level: 1,
    levelUpHideAt: 0,
    levelUpResumeAt: 0,
    pendingLevelCheck: false,
    continues: STARTING_CONTINUES,
    continueResumeAt: 0,
    continueBannerHideAt: 0,
    rng: Math.random,
  };

  function initStars() {
    state.stars.length = 0;
    const n = Math.floor((canvas.width / canvasCssDpr) * 0.1);
    for (let i = 0; i < n; i++) {
      state.stars.push({
        x: state.rng() * (canvas.width / canvasCssDpr),
        y: state.rng() * (canvas.height / canvasCssDpr),
        s: 0.5 + state.rng() * 1.5,
        tw: state.rng() * Math.PI * 2,
      });
    }
  }
  initStars();
  window.addEventListener("resize", initStars);

  const enemyTypes = [
    { name: "taco", w: 36, h: 28, basePts: 14, hue: 38 },
    { name: "chocoTaco", w: 34, h: 26, basePts: 17, hue: 28 },
    { name: "burrito", w: 44, h: 22, basePts: 16, hue: 28 },
    { name: "nacho", w: 32, h: 18, basePts: 15, hue: 48 },
    { name: "pepper", w: 22, h: 36, basePts: 18, hue: 112 },
    { name: "lime", w: 26, h: 26, basePts: 12, hue: 95 },
    { name: "quesadilla", w: 54, h: 28, basePts: 15, hue: 43 },
    { name: "tamale", w: 30, h: 50, basePts: 17, hue: 36 },
    { name: "avocado", w: 36, h: 42, basePts: 16, hue: 92 },
    { name: "tostada", w: 60, h: 16, basePts: 13, hue: 33 },
    { name: "empanada", w: 42, h: 34, basePts: 15, hue: 30 },
    { name: "churro", w: 18, h: 56, basePts: 18, hue: 26 },
    { name: "salsa", w: 40, h: 40, basePts: 14, hue: 358 },
    { name: "cheese", w: 46, h: 38, basePts: 12, hue: 50 },
    { name: "onion", w: 38, h: 38, basePts: 13, hue: 275 },
    { name: "flan", w: 44, h: 32, basePts: 14, hue: 32 },
    { name: "tomato", w: 34, h: 32, basePts: 15, hue: 4 },
    { name: "cilantro", w: 28, h: 44, basePts: 17, hue: 125 },
  ];

  function rainHitsForScale(scale) {
    if (scale < RAIN_HP_SCALE_SOFT) return 1;
    const t = Math.min(
      1,
      (scale - RAIN_HP_SCALE_SOFT) / (RAIN_HP_SCALE_HARD - RAIN_HP_SCALE_SOFT)
    );
    return Math.min(5, 2 + Math.floor(t * 4));
  }

  function scoreThresholdForLevel(level) {
    if (level <= 1) return 0;
    let total = 0;
    let inc = LEVEL_FIRST_GAP;
    for (let L = 2; L <= level; L++) {
      total += inc;
      inc *= LEVEL_GAP_MULT;
    }
    return total;
  }

  function tryAdvanceLevels() {
    if (state.phase !== "playing") return;
    let guard = 0;
    let leveled = false;
    while (
      guard++ < 28 &&
      state.score >= scoreThresholdForLevel(state.level + 1)
    ) {
      state.level++;
      clearRainAndAwardPoints();
      playLevelUpBell();
      showLevelUpBanner(state.level);
      leveled = true;
    }
    if (leveled) {
      state.levelUpResumeAt = performance.now() + 2000;
    }
    updateHud();
  }

  function showLevelUpBanner(level) {
    if (!levelUpBanner || !levelUpTitleEl || !levelUpSubEl) return;
    levelUpTitleEl.textContent = `Level ${level} reached!`;
    levelUpSubEl.textContent =
      "Screen cleared — bonus points for every drop removed. Play resumes in 2s.";
    levelUpBanner.classList.add("visible");
    levelUpBanner.setAttribute("aria-hidden", "false");
    state.levelUpHideAt = performance.now() + 2800;
  }

  function hideLevelUpBanner() {
    if (!levelUpBanner) return;
    levelUpBanner.classList.remove("visible");
    levelUpBanner.setAttribute("aria-hidden", "true");
    state.levelUpHideAt = 0;
  }

  function showContinueUsedBanner() {
    if (!continueBanner || !continueTitleEl || !continueSubEl) return;
    continueTitleEl.textContent = "Continue used!";
    continueSubEl.textContent =
      "Screen cleared — no bonus score. Playing again in 2 seconds…";
    continueBanner.classList.add("visible");
    continueBanner.setAttribute("aria-hidden", "false");
    state.continueBannerHideAt = performance.now() + 2800;
  }

  function hideContinueBanner() {
    if (!continueBanner) return;
    continueBanner.classList.remove("visible");
    continueBanner.setAttribute("aria-hidden", "true");
    state.continueBannerHideAt = 0;
  }

  function updateContinueBanner() {
    if (!continueBanner || state.continueBannerHideAt <= 0) return;
    if (performance.now() >= state.continueBannerHideAt) hideContinueBanner();
  }

  function updateLevelUpBanner() {
    if (!levelUpBanner || state.levelUpHideAt <= 0) return;
    if (performance.now() >= state.levelUpHideAt) hideLevelUpBanner();
  }

  function randomPowerUpDelay() {
    const mult =
      1 +
      Math.min(
        POWERUP_FREQ_MAX_MULT - 1,
        (state.gameTime / POWERUP_FREQ_RAMP_SEC) * (POWERUP_FREQ_MAX_MULT - 1)
      );
    const lo = Math.max(POWERUP_SPAWN_GAP_MIN, POWERUP_SPAWN_MIN / mult);
    const hi = Math.max(lo + 0.85, POWERUP_SPAWN_MAX / mult);
    return lo + state.rng() * (hi - lo);
  }

  function resetRun() {
    state.score = 0;
    state.level = 1;
    state.levelUpResumeAt = 0;
    state.continueResumeAt = 0;
    state.pendingLevelCheck = false;
    state.continues = STARTING_CONTINUES;
    state.touchFire = false;
    state.touchPointerId = null;
    hideLevelUpBanner();
    hideContinueBanner();
    state.speedScale = 1;
    state.musicRate = 1;
    state.gameTime = 0;
    state.nextSpeedAt = 20;
    state.missiles.length = 0;
    state.enemies.length = 0;
    state.powerups.length = 0;
    state.particles.length = 0;
    state.spawnAcc = 0;
    state.lastShot = 0;
    state.shotCooldown = NORMAL_SHOT_COOLDOWN;
    state.rapidFireUntil = -1;
    state.dualStacks = 0;
    state.dualUntil = -1;
    state.homingMissileUntil = -1;
    state.homingShotStacks = 0;
    state.nextPowerAt = state.gameTime + randomPowerUpDelay();
    state.homingPhase = "none";
    state.homingSpawnAt = 0;
    state.homingTacoSpeedMult = 1;
    scheduleNextHoming();
    state.chocoPhase = "none";
    state.chocoSpawnAt = 0;
    state.chocoLeftToSpawn = 0;
    state.chocoNextStaggerAt = 0;
    state.chocoNextFromLeft = state.rng() < 0.5;
    scheduleNextChoco();
    stopHomingWhirr();
    updateHomingBanner();
    updateChocoBanner();
    music.playbackRate = 1;
    state.playerX = (canvas.width / canvasCssDpr) / 2;
    scoreSubmitted = false;
    updateHud();
    updateBuffHud();
  }

  function updateHud() {
    scoreEl.textContent = String(state.score);
    if (levelEl) levelEl.textContent = String(state.level);
    if (continuesEl) continuesEl.textContent = String(state.continues);
    speedEl.textContent = Math.round(state.speedScale * 100) + "%";
  }

  function updateHomingBanner() {
    if (!homingBanner) return;
    const show =
      state.phase === "playing" && !state.paused && state.homingPhase === "warn";
    homingBanner.classList.toggle("visible", show);
    homingBanner.setAttribute("aria-hidden", show ? "false" : "true");
  }

  function scheduleNextChoco() {
    state.nextChocoAt =
      state.gameTime + CHOCO_INTERVAL_MIN + state.rng() * (CHOCO_INTERVAL_MAX - CHOCO_INTERVAL_MIN);
  }

  function updateChocoBanner() {
    if (!chocoBanner) return;
    const show =
      state.phase === "playing" && !state.paused && state.chocoPhase === "warn";
    chocoBanner.classList.toggle("visible", show);
    chocoBanner.setAttribute("aria-hidden", show ? "false" : "true");
  }

  function scheduleNextHoming() {
    const shrink = Math.max(0.2, 1 - state.gameTime * 0.00245);
    const lo = Math.max(6, HOMING_INTERVAL_MIN * shrink);
    const hi = Math.max(10, HOMING_INTERVAL_MAX * shrink);
    state.nextHomingAt = state.gameTime + lo + state.rng() * (hi - lo);
  }

  function spawnHomingTaco() {
    const W = canvas.width / canvasCssDpr;
    const tacoType = enemyTypes[0];
    const scale = 1.22;
    const w = tacoType.w * scale;
    const h = tacoType.h * scale;
    let x = W * 0.5;
    if (w < W - 4) {
      x = w * 0.5 + state.rng() * (W - w);
    }
    const spd = state.homingTacoSpeedMult;
    state.homingTacoSpeedMult *= HOMING_TACO_SPEEDUP;
    state.enemies.push({
      type: tacoType,
      w,
      h,
      pts: Math.max(30, Math.round(55 / scale)),
      scale,
      x,
      y: -h,
      vx: (state.rng() - 0.5) * 70 * state.speedScale * spd,
      vy: (88 + state.rng() * 35) * state.speedScale * spd,
      rot: 0,
      vr: 0,
      homing: true,
      homingSpeedMult: spd,
      homingFlankSign: state.rng() < 0.5 ? -1 : 1,
      hp: 1,
    });
  }

  function spawnChocoArcTaco(W, H) {
    const chocoType = enemyTypes.find((t) => t.name === "chocoTaco");
    if (!chocoType) return;
    const scale = 1.05;
    const w = chocoType.w * scale;
    const h = chocoType.h * scale;
    const sc = state.speedScale;
    const fromLeft = state.chocoNextFromLeft;
    state.chocoNextFromLeft = !fromLeft;
    const y0 = H * (0.14 + state.rng() * 0.22);
    const vxBase = (235 + state.rng() * 95) * sc * (fromLeft ? 1 : -1);
    const vy0 = -(72 + state.rng() * 88) * sc;
    const x = fromLeft ? -w * 0.65 : W + w * 0.65;
    state.enemies.push({
      type: chocoType,
      w,
      h,
      pts: Math.max(12, Math.round(chocoType.basePts / scale)),
      scale,
      x,
      y: y0,
      vx: vxBase * (0.88 + state.rng() * 0.24),
      vy: vy0,
      rot: Math.atan2(vy0, vxBase) + Math.PI / 2,
      vr: 0,
      chocoArc: true,
      chocoAy: CHOCO_GRAVITY * sc,
      hp: 1,
    });
  }

  function updateDualTimerBar() {
    if (!dualTimerRow || !dualTimerFill || !dualTimerLabel) return;
    if (
      state.phase !== "playing" ||
      state.dualStacks <= 0 ||
      state.gameTime >= state.dualUntil
    ) {
      dualTimerRow.hidden = true;
      return;
    }
    dualTimerRow.hidden = false;
    const rem = state.dualUntil - state.gameTime;
    const pct = Math.min(100, Math.max(0, (rem / DUAL_DURATION) * 100));
    dualTimerFill.style.width = pct + "%";
    dualTimerLabel.textContent = `Dual ×${1 + state.dualStacks}`;
    const track = dualTimerRow.querySelector(".dual-timer-track");
    if (track) track.setAttribute("aria-valuenow", String(Math.round(pct)));
  }

  function updateBuffHud() {
    if (!buffWrap || !buffLineEl) return;
    if (state.phase !== "playing") {
      buffWrap.hidden = true;
      updateDualTimerBar();
      return;
    }
    const parts = [];
    if (state.gameTime < state.rapidFireUntil) {
      parts.push(`Rapid ${Math.ceil(state.rapidFireUntil - state.gameTime)}s`);
    }
    if (state.gameTime < state.homingMissileUntil) {
      parts.push(
        `Seeking ${Math.ceil(state.homingMissileUntil - state.gameTime)}s (×${state.homingShotStacks})`
      );
    }
    if (parts.length === 0) {
      buffWrap.hidden = true;
    } else {
      buffWrap.hidden = false;
      buffLineEl.textContent = parts.join(" · ");
    }
    updateDualTimerBar();
  }

  function maybeBeatHighScore() {
    if (state.score > state.highScore) {
      state.highScore = state.score;
      localStorage.setItem("rainingTacosHigh", String(state.highScore));
    }
  }

  function applySpeedBump() {
    state.speedScale *= 1.1;
    state.musicRate *= 1.1;
    const maxRate = 4;
    music.playbackRate = Math.min(state.musicRate, maxRate);
    state.nextSpeedAt += 20;
    for (const e of state.enemies) {
      e.vx *= 1.1;
      e.vy *= 1.1;
    }
    for (const p of state.powerups) {
      p.vy *= 1.1;
      p.vx *= 1.1;
    }
    for (const e of state.enemies) {
      if (e.homing) {
        e.vx *= 1.1;
        e.vy *= 1.1;
      }
      if (e.chocoArc && typeof e.chocoAy === "number") e.chocoAy *= 1.1;
    }
    updateHud();
  }

  function spawnEnemy() {
    const W = canvas.width / canvasCssDpr;
    const pool = enemyTypes.filter((ty) => ty.name !== "chocoTaco");
    const t = pool[(state.rng() * pool.length) | 0];
    const u = state.rng();
    const scale = 0.38 + Math.pow(u, 0.52) * 2.42;
    const w = t.w * scale;
    const h = t.h * scale;
    const pts = Math.max(1, Math.round(t.basePts / scale));
    let x = W * 0.5;
    if (w < W - 4) {
      x = w * 0.5 + state.rng() * (W - w);
    }
    const drift = Math.min(95, 36 + w * 0.12);
    const hp = rainHitsForScale(scale);
    state.enemies.push({
      type: t,
      w,
      h,
      pts,
      scale,
      hp,
      x,
      y: -h,
      vx: (state.rng() - 0.5) * drift * state.speedScale,
      vy: (80 + state.rng() * 60) * state.speedScale,
      rot: state.rng() * Math.PI * 2,
      vr: (state.rng() - 0.5) * 2,
    });
  }

  function spawnPowerUp() {
    const W = canvas.width / canvasCssDpr;
    const r = 16;
    const x = r + state.rng() * (W - r * 2);
    state.powerups.push({
      kind: pickPowerUpKind(),
      x,
      y: -r,
      r,
      vx: (state.rng() - 0.5) * 28 * state.speedScale,
      vy: (70 + state.rng() * 45) * state.speedScale,
      pulse: state.rng() * Math.PI * 2,
    });
  }

  function burst(x, y, hue, n) {
    let count = n;
    if (state.particles.length >= MAX_PARTICLES) return;
    if (state.particles.length + count > MAX_PARTICLES) {
      count = MAX_PARTICLES - state.particles.length;
    }
    for (let i = 0; i < count; i++) {
      const a = state.rng() * Math.PI * 2;
      const sp = 40 + state.rng() * 120;
      state.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0.35 + state.rng() * 0.35,
        t: 0,
        hue,
      });
    }
  }

  function clearRainInternal(awardScore) {
    const cancelChocoWave =
      state.chocoPhase !== "none" || state.enemies.some((e) => e.chocoArc);
    let hadHoming = false;
    for (let i = state.enemies.length - 1; i >= 0; i--) {
      const e = state.enemies[i];
      if (awardScore) state.score += e.pts;
      if (e.homing) hadHoming = true;
      burst(e.x, e.y, e.type.hue, 10);
    }
    if (hadHoming) {
      stopHomingWhirr();
      scheduleNextHoming();
    }
    state.enemies.length = 0;
    if (awardScore) maybeBeatHighScore();
    updateHud();
    if (cancelChocoWave) {
      state.chocoPhase = "none";
      state.chocoLeftToSpawn = 0;
      state.chocoSpawnAt = 0;
      scheduleNextChoco();
      updateChocoBanner();
    }
  }

  function clearRainAndAwardPoints() {
    clearRainInternal(true);
  }

  function clearRainNoScore() {
    clearRainInternal(false);
  }

  function clearAllEnemies() {
    clearRainAndAwardPoints();
    tryAdvanceLevels();
  }

  function pickPowerUpKind() {
    const table = [
      ["rapid", 1],
      ["dual", 1],
      ["homingShot", 1],
      ["clear", 0.36],
      ["continue", CONTINUE_PICKUP_WEIGHT],
    ];
    let total = 0;
    for (let i = 0; i < table.length; i++) total += table[i][1];
    let r = state.rng() * total;
    for (let i = 0; i < table.length; i++) {
      r -= table[i][1];
      if (r <= 0) return table[i][0];
    }
    return "rapid";
  }

  function drawDog(x, y) {
    const w = state.playerW;
    const h = state.playerH;
    ctx.save();
    ctx.translate(x, y);

    ctx.fillStyle = "#6b4423";
    ctx.beginPath();
    ctx.ellipse(0, 0, w * 0.45, h * 0.35, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#8b5a2b";
    ctx.beginPath();
    ctx.ellipse(-w * 0.35, -h * 0.25, w * 0.12, h * 0.22, -0.3, 0, Math.PI * 2);
    ctx.ellipse(w * 0.35, -h * 0.25, w * 0.12, h * 0.22, 0.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#c4a574";
    ctx.beginPath();
    ctx.ellipse(0, h * 0.08, w * 0.22, h * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#1a1a1a";
    ctx.beginPath();
    ctx.arc(-w * 0.16, -h * 0.02, 4, 0, Math.PI * 2);
    ctx.arc(w * 0.16, -h * 0.02, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#333";
    ctx.beginPath();
    ctx.ellipse(0, h * 0.12, 5, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#4a3728";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-w * 0.2, h * 0.28);
    ctx.quadraticCurveTo(0, h * 0.38, w * 0.2, h * 0.28);
    ctx.stroke();

    ctx.restore();
  }

  function drawMissile(m) {
    const ang = Math.atan2(m.vy, m.vx) + Math.PI / 2;
    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.rotate(ang);
    if (m.homingGuide) {
      ctx.shadowColor = "rgba(224, 64, 251, 0.55)";
      ctx.shadowBlur = 6;
    }
    ctx.fillStyle = m.homingGuide ? "#d946ef" : "#ff4500";
    ctx.beginPath();
    ctx.moveTo(0, -m.len);
    ctx.lineTo(4, 0);
    ctx.lineTo(-4, 0);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = m.homingGuide ? "#f5d0fe" : "#ffcc00";
    ctx.fillRect(-2, 0, 4, 6);
    ctx.restore();
  }

  function drawEnemy(e) {
    const t = e.type;
    const w = e.w;
    const h = e.h;
    const k = Math.max(0.55, Math.min(e.scale, 2.85));
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(e.rot);
    if (typeof e.hitFlashT === "number" && e.hitFlashT > 0) {
      ctx.filter = `brightness(${1.5 + 1.05 * Math.abs(Math.sin(performance.now() / 30))})`;
    }

    switch (t.name) {
      case "taco": {
        if (e.homing) {
          ctx.shadowColor = "rgba(255, 60, 80, 0.65)";
          ctx.shadowBlur = 10 + Math.sin(performance.now() / 120) * 3;
        }
        ctx.fillStyle = `hsl(${t.hue}, 85%, 52%)`;
        ctx.beginPath();
        ctx.moveTo(0, -h * 0.4);
        ctx.lineTo(w * 0.45, h * 0.35);
        ctx.lineTo(-w * 0.45, h * 0.35);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#5d4037";
        ctx.beginPath();
        ctx.ellipse(0, h * 0.08, w * 0.35, h * 0.12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#8bc34a";
        ctx.beginPath();
        ctx.arc(-w * 0.15, 0, Math.max(2.5, 4 * k), 0, Math.PI * 2);
        ctx.arc(w * 0.1, -2 * k, Math.max(2, 3 * k), 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        break;
      }
      case "chocoTaco": {
        ctx.shadowColor = "rgba(141, 110, 99, 0.55)";
        ctx.shadowBlur = 6 + Math.sin(performance.now() / 140) * 2;
        ctx.fillStyle = "#5d4037";
        ctx.beginPath();
        ctx.moveTo(0, -h * 0.38);
        ctx.lineTo(w * 0.44, h * 0.34);
        ctx.lineTo(-w * 0.44, h * 0.34);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "#3e2723";
        ctx.lineWidth = Math.max(1, 1.5 * k);
        ctx.stroke();
        ctx.strokeStyle = "rgba(255,248,230,0.35)";
        ctx.lineWidth = 1;
        for (let i = -2; i <= 2; i++) {
          ctx.beginPath();
          ctx.moveTo(i * w * 0.14, -h * 0.12);
          ctx.lineTo(i * w * 0.1 + w * 0.06, h * 0.22);
          ctx.stroke();
        }
        ctx.fillStyle = "#fff8e1";
        ctx.beginPath();
        ctx.moveTo(-w * 0.08, -h * 0.32);
        ctx.quadraticCurveTo(0, -h * 0.42, w * 0.08, -h * 0.32);
        ctx.lineTo(w * 0.2, -h * 0.05);
        ctx.lineTo(-w * 0.2, -h * 0.05);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#8d6e63";
        ctx.beginPath();
        ctx.ellipse(0, h * 0.06, w * 0.32, h * 0.1, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        break;
      }
      case "burrito": {
        ctx.fillStyle = `hsl(${t.hue}, 45%, 58%)`;
        const rx = Math.min(8 * k, w * 0.2, h * 0.35);
        const bw = w;
        const bh = h;
        const bx = -bw * 0.5;
        const by = -bh * 0.5;
        ctx.beginPath();
        ctx.moveTo(bx + rx, by);
        ctx.lineTo(bx + bw - rx, by);
        ctx.quadraticCurveTo(bx + bw, by, bx + bw, by + rx);
        ctx.lineTo(bx + bw, by + bh - rx);
        ctx.quadraticCurveTo(bx + bw, by + bh, bx + bw - rx, by + bh);
        ctx.lineTo(bx + rx, by + bh);
        ctx.quadraticCurveTo(bx, by + bh, bx, by + bh - rx);
        ctx.lineTo(bx, by + rx);
        ctx.quadraticCurveTo(bx, by, bx + rx, by);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "#6d4c41";
        ctx.lineWidth = Math.max(1, 2 * k);
        ctx.stroke();
        ctx.fillStyle = "#ffcc80";
        ctx.fillRect(-w * 0.35, -2 * k, w * 0.7, 4 * k);
        break;
      }
      case "nacho": {
        ctx.fillStyle = `hsl(${t.hue}, 90%, 55%)`;
        ctx.beginPath();
        ctx.moveTo(-w * 0.5, h * 0.35);
        ctx.lineTo(0, -h * 0.45);
        ctx.lineTo(w * 0.5, h * 0.35);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#ff5722";
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(2.5, 4 * k), 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case "pepper": {
        ctx.fillStyle = `hsl(${t.hue}, 75%, 42%)`;
        ctx.beginPath();
        ctx.ellipse(0, 0, w * 0.35, h * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#2e7d32";
        ctx.strokeStyle = "#1b5e20";
        ctx.lineWidth = Math.max(1, 2 * k);
        ctx.beginPath();
        ctx.moveTo(0, -h * 0.45);
        ctx.lineTo(4 * k, -h * 0.65);
        ctx.stroke();
        break;
      }
      case "lime": {
        ctx.fillStyle = `hsl(${t.hue}, 70%, 48%)`;
        ctx.beginPath();
        ctx.arc(0, 0, w * 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#33691e";
        ctx.lineWidth = Math.max(1, 2 * k);
        ctx.stroke();
        ctx.fillStyle = "#dce775";
        ctx.beginPath();
        ctx.arc(-3 * k, -2 * k, Math.max(3, 6 * k), 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case "quesadilla": {
        ctx.fillStyle = `hsl(${t.hue}, 68%, 56%)`;
        ctx.beginPath();
        ctx.moveTo(-w * 0.48, h * 0.1);
        ctx.quadraticCurveTo(0, -h * 0.48, w * 0.48, h * 0.1);
        ctx.lineTo(w * 0.4, h * 0.4);
        ctx.quadraticCurveTo(0, h * 0.22, -w * 0.4, h * 0.4);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "rgba(121, 85, 72, 0.45)";
        ctx.beginPath();
        ctx.ellipse(w * 0.12, -h * 0.05, w * 0.1, h * 0.08, 0.4, 0, Math.PI * 2);
        ctx.ellipse(-w * 0.18, h * 0.12, w * 0.08, h * 0.06, -0.3, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case "tamale": {
        ctx.fillStyle = `hsl(${t.hue}, 38%, 50%)`;
        ctx.beginPath();
        ctx.moveTo(-w * 0.38, -h * 0.48);
        ctx.lineTo(w * 0.38, -h * 0.48);
        ctx.lineTo(w * 0.32, h * 0.48);
        ctx.lineTo(-w * 0.32, h * 0.48);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "#5d4e37";
        ctx.lineWidth = Math.max(1, 1.5 * k);
        for (let s = -1; s <= 1; s++) {
          ctx.beginPath();
          ctx.moveTo(s * w * 0.22, -h * 0.42);
          ctx.lineTo(s * w * 0.18, h * 0.42);
          ctx.stroke();
        }
        ctx.fillStyle = `hsl(${t.hue + 8}, 55%, 38%)`;
        ctx.fillRect(-w * 0.15, -h * 0.15, w * 0.3, h * 0.35);
        break;
      }
      case "avocado": {
        ctx.fillStyle = `hsl(${t.hue}, 42%, 30%)`;
        ctx.beginPath();
        ctx.moveTo(0, -h * 0.48);
        ctx.bezierCurveTo(w * 0.46, -h * 0.18, w * 0.42, h * 0.32, 0, h * 0.44);
        ctx.bezierCurveTo(-w * 0.42, h * 0.32, -w * 0.46, -h * 0.18, 0, -h * 0.48);
        ctx.fill();
        ctx.fillStyle = "#aed581";
        ctx.beginPath();
        ctx.ellipse(0, h * 0.04, w * 0.24, h * 0.3, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#5d4037";
        ctx.beginPath();
        ctx.ellipse(0, h * 0.1, Math.max(3, 7 * k), Math.max(2.5, 6 * k), 0, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case "tostada": {
        ctx.fillStyle = `hsl(${t.hue}, 52%, 50%)`;
        ctx.beginPath();
        ctx.ellipse(0, 0, w * 0.48, h * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#4e342e";
        ctx.lineWidth = Math.max(1, 2 * k);
        ctx.stroke();
        ctx.fillStyle = "#c62828";
        ctx.beginPath();
        ctx.arc(-w * 0.22, -h * 0.05, Math.max(2, 4 * k), 0, Math.PI * 2);
        ctx.arc(w * 0.18, h * 0.08, Math.max(2, 3.5 * k), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#2e7d32";
        ctx.beginPath();
        ctx.arc(0, -h * 0.12, Math.max(2, 3 * k), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffeb3b";
        ctx.beginPath();
        ctx.arc(w * 0.25, -h * 0.1, Math.max(1.5, 2.5 * k), 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case "empanada": {
        ctx.fillStyle = `hsl(${t.hue}, 52%, 60%)`;
        ctx.beginPath();
        ctx.arc(0, h * 0.06, w * 0.46, Math.PI, 0, true);
        ctx.lineTo(w * 0.46, h * 0.08);
        ctx.quadraticCurveTo(0, h * 0.5, -w * 0.46, h * 0.08);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "#6d4c41";
        ctx.lineWidth = Math.max(1, 1.8 * k);
        ctx.setLineDash([Math.max(3, 4 * k), Math.max(2, 3 * k)]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "rgba(183, 28, 28, 0.5)";
        ctx.beginPath();
        ctx.arc(0, h * 0.02, Math.max(3, 8 * k), 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case "churro": {
        ctx.fillStyle = `hsl(${t.hue}, 58%, 40%)`;
        const seg = 5;
        for (let i = 0; i < seg; i++) {
          const ty = -h * 0.48 + (i / (seg - 1)) * h * 0.92;
          ctx.beginPath();
          ctx.ellipse(0, ty, w * 0.42, h * 0.11, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = `hsl(${t.hue + 15}, 70%, 52%)`;
        ctx.fillRect(-w * 0.12, -h * 0.42, w * 0.24, h * 0.84);
        break;
      }
      case "salsa": {
        ctx.fillStyle = `hsl(${t.hue}, 82%, 46%)`;
        ctx.beginPath();
        ctx.moveTo(0, -h * 0.38);
        ctx.bezierCurveTo(w * 0.52, -h * 0.42, w * 0.48, h * 0.18, w * 0.15, h * 0.42);
        ctx.bezierCurveTo(-w * 0.1, h * 0.48, -w * 0.52, h * 0.2, -w * 0.35, -h * 0.15);
        ctx.bezierCurveTo(-w * 0.48, -h * 0.38, -w * 0.15, -h * 0.48, 0, -h * 0.38);
        ctx.fill();
        ctx.fillStyle = "rgba(0,0,0,0.18)";
        ctx.beginPath();
        ctx.arc(-w * 0.12, h * 0.05, Math.max(1.5, 2.5 * k), 0, Math.PI * 2);
        ctx.arc(w * 0.18, -h * 0.08, Math.max(1.5, 2 * k), 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case "cheese": {
        ctx.fillStyle = `hsl(${t.hue}, 88%, 58%)`;
        ctx.beginPath();
        ctx.moveTo(0, -h * 0.42);
        ctx.lineTo(w * 0.48, h * 0.36);
        ctx.lineTo(-w * 0.38, h * 0.36);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = `hsl(${t.hue}, 45%, 44%)`;
        ctx.beginPath();
        ctx.arc(-w * 0.05, h * 0.02, Math.max(2, 5 * k), 0, Math.PI * 2);
        ctx.arc(w * 0.15, h * 0.12, Math.max(1.5, 4 * k), 0, Math.PI * 2);
        ctx.arc(-w * 0.2, h * 0.18, Math.max(1.5, 3 * k), 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case "onion": {
        ctx.fillStyle = `hsl(${t.hue}, 28%, 72%)`;
        ctx.beginPath();
        ctx.arc(0, 0, w * 0.44, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `hsl(${t.hue}, 38%, 52%)`;
        ctx.lineWidth = Math.max(1, 1.5 * k);
        for (let r = 0.32; r >= 0.1; r -= 0.1) {
          ctx.beginPath();
          ctx.arc(0, 0, w * r, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = "rgba(94, 53, 177, 0.25)";
        ctx.beginPath();
        ctx.arc(0, 0, w * 0.16, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case "flan": {
        ctx.fillStyle = `hsl(${t.hue}, 62%, 54%)`;
        ctx.beginPath();
        ctx.moveTo(-w * 0.32, -h * 0.12);
        ctx.lineTo(w * 0.32, -h * 0.12);
        ctx.lineTo(w * 0.42, h * 0.4);
        ctx.lineTo(-w * 0.42, h * 0.4);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = `hsl(${t.hue}, 48%, 38%)`;
        ctx.beginPath();
        ctx.ellipse(0, -h * 0.22, w * 0.36, h * 0.14, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.35)";
        ctx.beginPath();
        ctx.ellipse(-w * 0.12, -h * 0.28, w * 0.12, h * 0.05, -0.4, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case "tomato": {
        ctx.fillStyle = `hsl(${t.hue}, 78%, 52%)`;
        ctx.beginPath();
        ctx.arc(0, h * 0.06, w * 0.44, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#2e7d32";
        ctx.beginPath();
        ctx.ellipse(0, -h * 0.32, w * 0.1, h * 0.12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#1b5e20";
        ctx.lineWidth = Math.max(1, k);
        ctx.beginPath();
        ctx.moveTo(0, -h * 0.38);
        ctx.lineTo(3 * k, -h * 0.5);
        ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,0.25)";
        ctx.beginPath();
        ctx.ellipse(-w * 0.18, -h * 0.02, w * 0.14, h * 0.1, -0.5, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case "cilantro": {
        ctx.strokeStyle = `hsl(${t.hue}, 55%, 38%)`;
        ctx.lineWidth = Math.max(1.5, 2.2 * k);
        ctx.lineCap = "round";
        for (let b = -3; b <= 3; b++) {
          ctx.beginPath();
          ctx.moveTo(b * w * 0.12, h * 0.42);
          ctx.quadraticCurveTo(b * w * 0.18 + w * 0.08, 0, b * w * 0.05, -h * 0.44);
          ctx.stroke();
        }
        ctx.fillStyle = `hsl(${t.hue}, 65%, 42%)`;
        for (let b = -2; b <= 2; b++) {
          ctx.beginPath();
          ctx.ellipse(b * w * 0.14, -h * 0.38, w * 0.14, h * 0.1, b * 0.25, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.lineCap = "butt";
        break;
      }
      default:
        break;
    }
    ctx.restore();
  }

  function drawPowerUp(p) {
    const kind = p.kind || "rapid";
    const t = performance.now() / 1000;
    const phase = t * 4.4 + p.pulse;
    const pulse = Math.sin(phase);
    const pulseScale = 1 + 0.1 * pulse;
    const glowFactor = 0.55 + 0.45 * (0.5 + 0.5 * pulse);
    let haloRgb = "255, 220, 80";
    if (kind === "dual") haloRgb = "56, 189, 248";
    else if (kind === "clear") haloRgb = "165, 180, 252";
    else if (kind === "homingShot") haloRgb = "244, 114, 182";
    else if (kind === "continue") haloRgb = "52, 211, 153";

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(pulseScale, pulseScale);

    const haloR = p.r * (1.58 + 0.22 * glowFactor);
    const halo = ctx.createRadialGradient(0, 0, p.r * 0.1, 0, 0, haloR);
    const aCore = 0.38 + 0.42 * glowFactor;
    const aMid = 0.14 + 0.18 * glowFactor;
    halo.addColorStop(0, `rgba(${haloRgb},${aCore})`);
    halo.addColorStop(0.42, `rgba(${haloRgb},${aMid})`);
    halo.addColorStop(0.78, `rgba(${haloRgb},${0.05 * glowFactor})`);
    halo.addColorStop(1, `rgba(${haloRgb},0)`);
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, haloR, 0, Math.PI * 2);
    ctx.fill();

    const ringPulse = 0.5 + 0.5 * Math.sin(phase * 1.65);
    ctx.strokeStyle = `rgba(${haloRgb},${0.12 + 0.32 * ringPulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, p.r * (1.12 + 0.14 * pulse), 0, Math.PI * 2);
    ctx.stroke();

    if (kind === "rapid") {
      ctx.shadowColor = "rgba(255, 220, 80, 0.95)";
      ctx.shadowBlur = 10 + 22 * glowFactor;
      ctx.fillStyle = `rgba(255, 230, 100, ${0.78 + glowFactor * 0.2})`;
      ctx.beginPath();
      ctx.moveTo(0, -p.r * 0.95);
      ctx.lineTo(p.r * 0.55, p.r * 0.2);
      ctx.lineTo(p.r * 0.2, p.r * 0.2);
      ctx.lineTo(p.r * 0.35, p.r * 0.95);
      ctx.lineTo(-p.r * 0.35, p.r * 0.95);
      ctx.lineTo(-p.r * 0.2, p.r * 0.2);
      ctx.lineTo(-p.r * 0.55, p.r * 0.2);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(255, 180, 40, 0.95)";
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (kind === "dual") {
      ctx.shadowColor = "rgba(56, 189, 248, 0.95)";
      ctx.shadowBlur = 8 + 20 * glowFactor;
      ctx.fillStyle = `rgba(125, 211, 252, ${0.74 + glowFactor * 0.22})`;
      ctx.fillRect(-p.r * 0.52, -p.r * 0.75, p.r * 0.32, p.r * 1.45);
      ctx.fillRect(p.r * 0.2, -p.r * 0.75, p.r * 0.32, p.r * 1.45);
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(14, 165, 233, 0.95)";
      ctx.lineWidth = 2;
      ctx.strokeRect(-p.r * 0.52, -p.r * 0.75, p.r * 0.32, p.r * 1.45);
      ctx.strokeRect(p.r * 0.2, -p.r * 0.75, p.r * 0.32, p.r * 1.45);
    } else if (kind === "clear") {
      ctx.shadowColor = "rgba(199, 210, 254, 0.95)";
      ctx.shadowBlur = 12 + 24 * glowFactor;
      ctx.fillStyle = `rgba(224, 231, 255, ${0.68 + glowFactor * 0.28})`;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
        const ox = Math.cos(a) * p.r * 0.85;
        const oy = Math.sin(a) * p.r * 0.85;
        if (i === 0) ctx.moveTo(ox, oy);
        else ctx.lineTo(ox, oy);
      }
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(129, 140, 248, 0.95)";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = "rgba(99, 102, 241, 0.9)";
      ctx.beginPath();
      ctx.arc(0, 0, p.r * 0.28, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === "homingShot") {
      ctx.shadowColor = "rgba(236, 72, 153, 0.95)";
      ctx.shadowBlur = 10 + 22 * glowFactor;
      ctx.strokeStyle = `rgba(251, 113, 133, ${0.82 + glowFactor * 0.16})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, p.r * 0.72, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-p.r * 0.85, 0);
      ctx.lineTo(p.r * 0.85, 0);
      ctx.moveTo(0, -p.r * 0.85);
      ctx.lineTo(0, p.r * 0.85);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, p.r * 0.22, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(244, 114, 182, 0.95)";
      ctx.fill();
      ctx.shadowBlur = 0;
    } else if (kind === "continue") {
      ctx.shadowColor = "rgba(52, 211, 153, 0.95)";
      ctx.shadowBlur = 10 + 22 * glowFactor;
      ctx.strokeStyle = `rgba(167, 243, 208, ${0.84 + glowFactor * 0.14})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, p.r * 0.25);
      ctx.bezierCurveTo(
        p.r * 0.72,
        -p.r * 0.15,
        p.r * 0.72,
        -p.r * 0.62,
        0,
        -p.r * 0.55
      );
      ctx.bezierCurveTo(
        -p.r * 0.72,
        -p.r * 0.62,
        -p.r * 0.72,
        -p.r * 0.15,
        0,
        p.r * 0.25
      );
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = `rgba(16, 185, 129, ${0.28 + glowFactor * 0.28})`;
      ctx.fill();
      ctx.shadowColor = "rgba(52, 211, 153, 0.9)";
      ctx.shadowBlur = 5 + 12 * glowFactor;
      ctx.fillStyle = "rgba(236, 253, 245, 0.98)";
      ctx.font = `bold ${Math.max(10, p.r * 0.95)}px system-ui,Segoe UI,sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("+1", 0, -p.r * 0.08);
      ctx.shadowBlur = 0;
    }

    ctx.restore();
  }

  function aabb(ax, ay, aw, ah, bx, by, bw, bh) {
    return Math.abs(ax - bx) < (aw + bw) * 0.5 && Math.abs(ay - by) < (ah + bh) * 0.5;
  }

  /** Missile base at (x,y), tip at y-len; full widths mw × len. Uses prior frame pos to avoid tunneling. */
  function missileHitsEnemy(m, e, mw) {
    const pad = 3;
    const px = m._px != null ? m._px : m.x;
    const py = m._py != null ? m._py : m.y;
    const top = Math.min(py - m.len, m.y - m.len) - pad;
    const bot = Math.max(py, m.y) + pad;
    const half = mw * 0.5 + 2;
    const left = Math.min(px, m.x) - half;
    const right = Math.max(px, m.x) + half;
    const mcx = (left + right) * 0.5;
    const mcy = (top + bot) * 0.5;
    const mfw = right - left;
    const mfh = bot - top;
    const ew = e.w * 1.08;
    const eh = e.h * 1.08;
    return aabb(mcx, mcy, mfw, mfh, e.x, e.y, ew, eh);
  }

  /** Union of enemy AABB this frame vs last (centered boxes). */
  function enemyHitsPlayer(e, px, py, phw, phh) {
    const ew = e.w * 0.91;
    const eh = e.h * 0.91;
    const inflateE = 1.04;
    const inflateP = 1.06;
    if (e._px == null || e._py == null) {
      return aabb(px, py, phw * inflateP, phh * inflateP, e.x, e.y, ew * inflateE, eh * inflateE);
    }
    const pl = e._px - ew * 0.5;
    const pr = e._px + ew * 0.5;
    const pt = e._py - eh * 0.5;
    const pb = e._py + eh * 0.5;
    const cl = e.x - ew * 0.5;
    const cr = e.x + ew * 0.5;
    const ct = e.y - eh * 0.5;
    const cb = e.y + eh * 0.5;
    const ul = Math.min(pl, cl);
    const ur = Math.max(pr, cr);
    const ut = Math.min(pt, ct);
    const ub = Math.max(pb, cb);
    const ucx = (ul + ur) * 0.5;
    const ucy = (ut + ub) * 0.5;
    const ufw = (ur - ul) * inflateE;
    const ufh = (ub - ut) * inflateE;
    return aabb(px, py, phw * inflateP, phh * inflateP, ucx, ucy, ufw, ufh);
  }

  function escapeHtmlLb(s) {
    return String(s).replace(/[&<>"']/g, (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
    );
  }

  function getLeaderboardClientId() {
    const key = "rainingTacosClientId";
    let id = localStorage.getItem(key);
    if (!id) {
      id =
        crypto?.randomUUID?.() ||
        "id-" + Math.random().toString(16).slice(2) + Date.now().toString(16);
      localStorage.setItem(key, id);
    }
    return id;
  }

  async function refreshLeaderboard() {
    if (!leaderboardEl || !dailyLeaderboardEl || !recentGamesEl) return;
    if (lbInFlight) return;
    try {
      lbInFlight = new AbortController();
      const res = await fetch("api/leaderboard.php?action=list&limit=10", {
        cache: "no-store",
        signal: lbInFlight.signal,
      });
      const data = await res.json();
      if (!data || !data.ok) throw new Error("bad_response");
      if (activePlayersEl) {
        if (typeof data.activePlayers === "number") {
          activePlayersEl.textContent = `(${data.activePlayers} active)`;
        } else {
          activePlayersEl.textContent = "";
        }
      }
      if (totalGamesEl) {
        if (typeof data.totalGames === "number") {
          totalGamesEl.textContent = `Games played: ${data.totalGames}`;
        } else {
          totalGamesEl.textContent = "Games played: —";
        }
      }
      const rows = data.scores || [];
      if (!rows.length) {
        leaderboardEl.innerHTML = `<div class="muted">No scores yet. Be the first.</div>`;
      } else {
        leaderboardEl.innerHTML = rows
          .map((r, i) => {
            const name = escapeHtmlLb(r.name ?? "???");
            const sc = escapeHtmlLb(r.score ?? 0);
            return `<div class="rank">#${i + 1}</div><div class="name">${name}</div><div class="score">${sc}</div>`;
          })
          .join("");
      }

      const daily = data.dailyTop || [];
      if (!daily.length) {
        dailyLeaderboardEl.innerHTML = `<div class="muted">No runs yet today.</div>`;
      } else {
        dailyLeaderboardEl.innerHTML = daily
          .map((r, i) => {
            const name = escapeHtmlLb(r.name ?? "???");
            const sc = escapeHtmlLb(r.score ?? 0);
            return `<div class="rank">#${i + 1}</div><div class="name">${name}</div><div class="score">${sc}</div>`;
          })
          .join("");
      }

      const recent = data.recentGames || [];
      if (!recent.length) {
        recentGamesEl.innerHTML = `<div class="muted">No recent games.</div>`;
      } else {
        recentGamesEl.innerHTML = recent
          .map((r) => {
            const name = escapeHtmlLb(r.name ?? "???");
            const sc = escapeHtmlLb(r.score ?? 0);
            return `<div class="rank">•</div><div class="name">${name}</div><div class="score">${sc}</div>`;
          })
          .join("");
      }
    } catch {
      leaderboardEl.innerHTML = `<div class="muted">Leaderboard offline (need PHP server).</div>`;
      dailyLeaderboardEl.innerHTML = `<div class="muted">—</div>`;
      recentGamesEl.innerHTML = `<div class="muted">—</div>`;
      if (activePlayersEl) activePlayersEl.textContent = "";
      if (totalGamesEl) totalGamesEl.textContent = "Games played: —";
    } finally {
      lbInFlight = null;
    }
  }

  async function leaderboardHeartbeat() {
    if (hbInFlight) return;
    hbInFlight = true;
    try {
      const body = new URLSearchParams();
      body.set("action", "heartbeat");
      body.set("client_id", getLeaderboardClientId());
      const res = await fetch("api/leaderboard.php", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
        body,
      });
      const data = await res.json().catch(() => null);
      if (data && data.ok && typeof data.activePlayers === "number" && activePlayersEl) {
        activePlayersEl.textContent = `(${data.activePlayers} active)`;
      }
    } catch {
      // ignore
    } finally {
      hbInFlight = false;
    }
  }

  async function submitScoreIfNeeded() {
    if (scoreSubmitted) return;
    scoreSubmitted = true;
    try {
      const best = state.score;
      if (best <= 0) return;
      const defaultName = (localStorage.getItem("rainingTacosName") || "").slice(0, 20);
      let name = defaultName;
      if (window.Swal) {
        const res = await Swal.fire({
          title: "Chef name",
          text: "Submit your run to the global leaderboard",
          input: "text",
          inputValue: defaultName,
          inputAttributes: { maxlength: 20, autocapitalize: "off", autocorrect: "off" },
          showCancelButton: true,
          confirmButtonText: "Submit",
          cancelButtonText: "Skip",
          background: "#0d1117",
          color: "#e6edf3",
          confirmButtonColor: "#f0b429",
          cancelButtonColor: "#30363d",
          inputValidator: (v) => {
            const s = (v || "").trim();
            if (!s) return "Name is required.";
            if (s.length > 20) return "Max 20 characters.";
            return undefined;
          },
        });
        if (!res.isConfirmed) return;
        name = (res.value || "").trim();
      } else {
        name = (
          prompt("Enter your chef name for the global leaderboard:", defaultName) || ""
        ).trim();
        if (!name) return;
      }
      name = name.slice(0, 20);
      localStorage.setItem("rainingTacosName", name);

      const body = new URLSearchParams();
      body.set("action", "submit");
      body.set("name", name);
      body.set("score", String(best));

      await fetch("api/leaderboard.php", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
        body,
      });
    } finally {
      refreshLeaderboard();
    }
  }

  function showOverlay(title, html, showStart, showResume = false) {
    overlay.hidden = false;
    overlayTitle.textContent = title;
    overlayText.innerHTML = html;
    btnStart.style.display = showStart ? "inline-block" : "none";
    if (btnResume) btnResume.hidden = !showResume;
    if (overlayLbWrap) {
      overlayLbWrap.hidden = !showStart;
    }
    if (showStart && leaderboardEl) {
      void refreshLeaderboard();
    }
  }

  function hideOverlay() {
    overlay.hidden = true;
    if (btnResume) btnResume.hidden = true;
  }

  function gameOver() {
    state.phase = "over";
    state.levelUpResumeAt = 0;
    state.continueResumeAt = 0;
    state.pendingLevelCheck = false;
    state.touchFire = false;
    state.touchPointerId = null;
    hideLevelUpBanner();
    hideContinueBanner();
    state.missiles.length = 0;
    state.powerups.length = 0;
    state.homingPhase = "none";
    state.homingSpawnAt = 0;
    state.chocoPhase = "none";
    state.chocoSpawnAt = 0;
    state.chocoLeftToSpawn = 0;
    stopHomingWhirr();
    updateHomingBanner();
    updateChocoBanner();
    updateDualTimerBar();
    maybeBeatHighScore();
    music.pause();
    showOverlay(
      "Game Over",
      `Score: <strong>${state.score}</strong><br>Best: <strong>${state.highScore}</strong><br><br>
      Out of continues — dodge the rain and collect mint <strong>+1</strong> hearts when you can.`,
      true
    );
    btnPause.disabled = true;
    updateBuffHud();
    void submitScoreIfNeeded();
  }

  function startGame() {
    resetRun();
    state.phase = "playing";
    state.paused = false;
    hideOverlay();
    btnPause.textContent = "Pause";
    btnPause.disabled = false;
    if (!musicMuted && musicReady) {
      music.currentTime = 0;
      music.play().catch(() => {});
    }
    const ac = sfxContext();
    if (ac && ac.state === "suspended") ac.resume().catch(() => {});
    updateHud();
  }

  function togglePause() {
    if (state.phase !== "playing") return;
    state.paused = !state.paused;
    btnPause.textContent = state.paused ? "Resume" : "Pause";
    if (state.paused) {
      music.pause();
      stopHomingWhirr();
      showOverlay(
        "Paused",
        "Tap <strong>Resume</strong> below, or press <kbd>P</kbd> / use the Pause control in the top bar.",
        false,
        true
      );
    } else {
      hideOverlay();
      if (!musicMuted && musicReady) music.play().catch(() => {});
      resumeHomingWhirrIfNeeded();
    }
    updateHomingBanner();
    updateChocoBanner();
  }

  btnStart.addEventListener("click", () => {
    if (state.phase === "title" || state.phase === "over") startGame();
  });

  btnPause.addEventListener("click", togglePause);

  if (btnResume) {
    btnResume.addEventListener("click", () => {
      if (state.phase === "playing" && state.paused) togglePause();
    });
  }

  btnMute.addEventListener("click", () => {
    musicMuted = !musicMuted;
    btnMute.textContent = musicMuted ? "Unmute" : "Mute";
    btnMute.setAttribute("aria-pressed", musicMuted ? "true" : "false");
    if (musicMuted) {
      music.pause();
      stopHomingWhirr();
    } else if (state.phase === "playing" && !state.paused && musicReady) {
      music.play().catch(() => {});
      resumeHomingWhirrIfNeeded();
    }
    updateHomingBanner();
    updateChocoBanner();
  });

  window.addEventListener("keydown", (ev) => {
    state.keys[ev.code] = true;
    if (ev.code === "Space") ev.preventDefault();
    if (ev.code === "KeyP") {
      ev.preventDefault();
      togglePause();
    }
    if (ev.code === "Enter" && (state.phase === "title" || state.phase === "over")) {
      if (!overlay.hidden) startGame();
    }
  });

  window.addEventListener("keyup", (ev) => {
    state.keys[ev.code] = false;
  });

  function canvasClientToGameX(clientX) {
    const rect = canvas.getBoundingClientRect();
    const W = canvas.width / canvasCssDpr;
    const rel = (clientX - rect.left) / Math.max(1, rect.width);
    return rel * W;
  }

  function onPointerDown(ev) {
    if (state.phase !== "playing" || state.paused) return;
    if (state.touchPointerId != null) return;
    state.touchPointerId = ev.pointerId;
    state.touchFire = true;
    const W = canvas.width / canvasCssDpr;
    state.playerX = Math.max(
      state.playerW * 0.5,
      Math.min(W - state.playerW * 0.5, canvasClientToGameX(ev.clientX))
    );
    if (canvas.setPointerCapture) {
      try {
        canvas.setPointerCapture(ev.pointerId);
      } catch (err) {
        void err;
      }
    }
    ev.preventDefault();
  }

  function onPointerMove(ev) {
    if (ev.pointerId !== state.touchPointerId) return;
    if (state.phase !== "playing" || state.paused) return;
    const W = canvas.width / canvasCssDpr;
    state.playerX = Math.max(
      state.playerW * 0.5,
      Math.min(W - state.playerW * 0.5, canvasClientToGameX(ev.clientX))
    );
    ev.preventDefault();
  }

  function releaseTouchPointer(ev) {
    if (state.touchPointerId == null) return;
    if (ev.pointerId !== state.touchPointerId) return;
    state.touchPointerId = null;
    state.touchFire = false;
    if (canvas.releasePointerCapture) {
      try {
        canvas.releasePointerCapture(ev.pointerId);
      } catch (err) {
        void err;
      }
    }
  }

  canvas.addEventListener("pointerdown", onPointerDown, { passive: false });
  canvas.addEventListener("pointermove", onPointerMove, { passive: false });
  canvas.addEventListener("pointerup", releaseTouchPointer, { passive: true });
  canvas.addEventListener("pointercancel", releaseTouchPointer, { passive: true });

  let lastT = performance.now();

  function tick(now) {
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;

    const W = canvas.width / canvasCssDpr;
    const H = canvas.height / canvasCssDpr;
    const groundY = H - 72;
    const playerY = groundY - state.playerH * 0.5;
    const playerHitW = state.playerW * 0.72;
    const playerHitH = state.playerH * 0.78;

    if (state.phase === "playing" && !state.paused) {
      const levelUpFrozen =
        state.levelUpResumeAt > 0 && performance.now() < state.levelUpResumeAt;
      const continueFrozen =
        state.continueResumeAt > 0 && performance.now() < state.continueResumeAt;
      const gameplayFrozen = levelUpFrozen || continueFrozen;
      if (!levelUpFrozen && state.levelUpResumeAt > 0) {
        state.levelUpResumeAt = 0;
      }
      if (!continueFrozen && state.continueResumeAt > 0) {
        state.continueResumeAt = 0;
      }

      if (!gameplayFrozen) {
      state.gameTime += dt;
      while (state.dualUntil > 0 && state.gameTime >= state.dualUntil) {
        if (state.dualStacks > 0) state.dualStacks--;
        if (state.dualStacks <= 0) {
          state.dualUntil = -1;
          break;
        }
        state.dualUntil += DUAL_DURATION;
      }
      if (state.gameTime >= state.nextSpeedAt) {
        applySpeedBump();
      }

      let move = 0;
      if (state.keys["ArrowLeft"] || state.keys["KeyA"]) move -= 1;
      if (state.keys["ArrowRight"] || state.keys["KeyD"]) move += 1;
      state.playerX += move * state.playerSpeed * state.speedScale * dt;
      state.playerX = Math.max(
        state.playerW * 0.5,
        Math.min(W - state.playerW * 0.5, state.playerX)
      );

      const activeCooldown =
        state.gameTime < state.rapidFireUntil ? RAPID_SHOT_COOLDOWN : state.shotCooldown;
      if (
        state.keys["Space"] ||
        state.keys["ArrowUp"] ||
        state.keys["KeyW"] ||
        state.touchFire
      ) {
        const t = state.gameTime;
        if (t - state.lastShot >= activeCooldown / state.speedScale) {
          state.lastShot = t;
          playShootSound();
          const lanes =
            state.dualStacks > 0 && state.dualUntil > 0 && state.gameTime < state.dualUntil
              ? 1 + state.dualStacks
              : 1;
          const spread = Math.min(38, 12 + lanes * 2.8);
          const baseVy = -(420 + 80 * state.speedScale);
          const homingOn = state.gameTime < state.homingMissileUntil;
          const hStr = Math.max(1, state.homingShotStacks);
          for (let li = 0; li < lanes; li++) {
            const off = (li - (lanes - 1) / 2) * spread;
            let homingTarget = null;
            if (homingOn && state.enemies.length > 0) {
              homingTarget =
                state.enemies[(state.rng() * state.enemies.length) | 0];
            }
            state.missiles.push({
              x: state.playerX + off,
              y: groundY - state.playerH - 4,
              vx: 0,
              vy: baseVy,
              len: 14,
              homingGuide: homingTarget != null,
              homingTarget,
              homingStr: hStr,
            });
          }
        }
      }

      const timeSpawnFactor =
        1 +
        Math.min(
          SPAWN_TIME_MAX_FACTOR - 1,
          (state.gameTime / SPAWN_TIME_FULL_RAMP_SEC) * (SPAWN_TIME_MAX_FACTOR - 1)
        );
      const widthSpawnScale = Math.max(
        SPAWN_WIDTH_MIN_SCALE,
        Math.min(1, W / SPAWN_WIDTH_FULL_PX)
      );
      const spawnAggression =
        state.speedScale * timeSpawnFactor * widthSpawnScale;
      const spawnInterval = Math.max(0.055, BASE_SPAWN_INTERVAL / spawnAggression);
      state.spawnAcc += dt;
      while (state.spawnAcc >= spawnInterval) {
        state.spawnAcc -= spawnInterval;
        spawnEnemy();
      }

      if (state.gameTime >= state.nextPowerAt) {
        spawnPowerUp();
        state.nextPowerAt = state.gameTime + randomPowerUpDelay();
      }

      const homingAirborne = state.enemies.some((e) => e.homing);
      if (
        !homingAirborne &&
        state.homingPhase === "none" &&
        state.gameTime >= state.nextHomingAt
      ) {
        state.homingPhase = "warn";
        state.homingSpawnAt = state.gameTime + HOMING_WARN_SEC;
        state.nextHomingAt = Number.POSITIVE_INFINITY;
        playHomingDramaSound();
        updateHomingBanner();
      }
      if (state.homingPhase === "warn" && state.gameTime >= state.homingSpawnAt) {
        spawnHomingTaco();
        startHomingWhirr();
        state.homingPhase = "none";
        state.homingSpawnAt = 0;
        updateHomingBanner();
      }

      const chocoAirborne = state.enemies.some((e) => e.chocoArc);
      if (
        !chocoAirborne &&
        state.chocoPhase === "none" &&
        state.gameTime >= state.nextChocoAt
      ) {
        state.chocoPhase = "warn";
        state.chocoSpawnAt = state.gameTime + CHOCO_WARN_SEC;
        state.nextChocoAt = Number.POSITIVE_INFINITY;
        playHomingDramaSound();
        updateChocoBanner();
      }
      if (state.chocoPhase === "warn" && state.gameTime >= state.chocoSpawnAt) {
        state.chocoPhase = "spawning";
        state.chocoLeftToSpawn = 6 + Math.floor(state.rng() * 5);
        state.chocoNextStaggerAt = state.gameTime;
        state.chocoSpawnAt = 0;
        updateChocoBanner();
      }
      if (state.chocoPhase === "spawning") {
        while (
          state.chocoLeftToSpawn > 0 &&
          state.gameTime >= state.chocoNextStaggerAt
        ) {
          spawnChocoArcTaco(W, H);
          state.chocoLeftToSpawn--;
          state.chocoNextStaggerAt += 0.11 + state.rng() * 0.2;
        }
        if (state.chocoLeftToSpawn === 0) {
          state.chocoPhase = "none";
          scheduleNextChoco();
        }
      }

      for (let i = state.missiles.length - 1; i >= 0; i--) {
        const m = state.missiles[i];
        m._px = m.x;
        m._py = m.y;
        if (m.homingGuide && m.homingTarget) {
          let alive = false;
          for (let ei = 0; ei < state.enemies.length; ei++) {
            if (state.enemies[ei] === m.homingTarget) {
              alive = true;
              break;
            }
          }
          if (!alive) {
            m.homingGuide = false;
            m.homingTarget = null;
          } else {
            const best = m.homingTarget;
            const curSp = Math.hypot(m.vx, m.vy);
            const baseSp = Math.max(curSp, 380 + 85 * state.speedScale);
            const dx = best.x - m.x;
            const dy = best.y - m.y;
            const d = Math.hypot(dx, dy) || 1;
            const nx = dx / d;
            const ny = dy / d;
            const hs = typeof m.homingStr === "number" ? m.homingStr : 1;
            const turn = Math.min(1, (2.55 + hs * 0.52) * dt);
            const tx = nx * baseSp;
            const ty = ny * baseSp;
            m.vx += (tx - m.vx) * turn;
            m.vy += (ty - m.vy) * turn;
            const sp = Math.hypot(m.vx, m.vy);
            const cap = 560 * state.speedScale;
            if (sp > cap) {
              m.vx *= cap / sp;
              m.vy *= cap / sp;
            }
          }
        }
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        if (m.y < -20) state.missiles.splice(i, 1);
      }

      for (let i = state.enemies.length - 1; i >= 0; i--) {
        const e = state.enemies[i];
        e._px = e.x;
        e._py = e.y;
        if (typeof e.hitFlashT === "number" && e.hitFlashT > 0) {
          e.hitFlashT = Math.max(0, e.hitFlashT - dt);
        }
        if (e.chocoArc && typeof e.chocoAy === "number") {
          e.vy += e.chocoAy * dt;
          e.rot = Math.atan2(e.vy, e.vx) + Math.PI / 2;
        } else if (e.homing) {
          const hm = typeof e.homingSpeedMult === "number" ? e.homingSpeedMult : 1;
          const px = state.playerX;
          const py = playerY;
          const flankW = Math.max(22, state.playerW * 0.52);
          const centered = Math.abs(e.x - px) < 10;
          let tx;
          if (centered) {
            const sgn = e.homingFlankSign || 1;
            tx = px + sgn * flankW;
          } else if (e.x < px) {
            tx = px - flankW;
          } else {
            tx = px + flankW;
          }
          const ty = py;
          let dx = tx - e.x;
          let dy = ty - e.y;
          let dist = Math.hypot(dx, dy) || 1;
          let nx = dx / dist;
          let ny = dy / dist;
          // Prefer closing sideways while still above the player (missiles go straight up).
          if (e.y < py - 14 && Math.abs(e.x - tx) > state.playerW * 0.35) {
            const sidePush = 0.42;
            const sx = Math.sign(tx - e.x) || e.homingFlankSign || 1;
            const blend = Math.hypot(sx, 0.22) || 1;
            nx = nx * (1 - sidePush) + (sx / blend) * sidePush;
            ny = ny * (1 - sidePush) + (0.22 / blend) * sidePush;
            dist = Math.hypot(nx, ny) || 1;
            nx /= dist;
            ny /= dist;
          }
          const homingSpeed = (195 + 155 * state.speedScale) * 1.15 * hm;
          const aimVx = nx * homingSpeed;
          const aimVy = ny * homingSpeed;
          const steer = Math.min(1, 4.2 * dt);
          e.vx += (aimVx - e.vx) * steer;
          e.vy += (aimVy - e.vy) * steer;
          const overFire =
            Math.abs(e.x - px) < state.playerW * 0.32 && e.y < py + 20;
          const minFall =
            38 * state.speedScale * hm * (overFire ? 0.3 : 0.55);
          e.vy = Math.max(e.vy, minFall);
          const sp = Math.hypot(e.vx, e.vy);
          const cap = 455 * state.speedScale * hm;
          if (sp > cap) {
            e.vx *= cap / sp;
            e.vy *= cap / sp;
          }
          e.rot = Math.atan2(e.vy, e.vx) + Math.PI / 2;
          e.vr = 0;
        }
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        if (!e.homing && !e.chocoArc) {
          e.rot += e.vr * dt;
          if (e.x < e.w * 0.5) e.vx = Math.abs(e.vx);
          if (e.x > W - e.w * 0.5) e.vx = -Math.abs(e.vx);
        } else if (e.homing) {
          e.x = Math.max(e.w * 0.5, Math.min(W - e.w * 0.5, e.x));
        }

        let hit = false;
        for (let j = state.missiles.length - 1; j >= 0; j--) {
          const m = state.missiles[j];
          const mw = m.homingGuide ? 13 : 11;
          if (missileHitsEnemy(m, e, mw)) {
            state.missiles.splice(j, 1);
            hit = true;
            break;
          }
        }
        if (hit) {
          if (typeof e.hp !== "number" || e.hp < 1) e.hp = 1;
          e.hp -= 1;
          if (e.hp <= 0) {
            state.score += e.pts;
            maybeBeatHighScore();
            playExplosionSound(e.type.hue);
            burst(e.x, e.y, e.type.hue, 10);
            if (e.homing) {
              stopHomingWhirr();
              scheduleNextHoming();
            }
            state.enemies.splice(i, 1);
            state.pendingLevelCheck = true;
            updateHud();
          } else {
            e.hitFlashT = 0.16;
            burst(e.x, e.y, e.type.hue, 5);
          }
          continue;
        }

        if (enemyHitsPlayer(e, state.playerX, playerY, playerHitW, playerHitH)) {
          if (e.homing) stopHomingWhirr();
          burst(state.playerX, playerY, -1, 28);
          burst(e.x, e.y, e.type.hue, 12);
          if (state.continues > 0) {
            state.continues--;
            state.missiles.length = 0;
            clearRainNoScore();
            playContinueChime();
            showContinueUsedBanner();
            state.continueResumeAt = performance.now() + 2000;
            updateHud();
            break;
          }
          gameOver();
          break;
        }

        if (e.y - e.h * 0.5 > groundY) {
          if (e.homing) {
            stopHomingWhirr();
            scheduleNextHoming();
          }
          state.enemies.splice(i, 1);
        }
      }

      if (state.pendingLevelCheck) {
        state.pendingLevelCheck = false;
        tryAdvanceLevels();
      }

      if (state.phase === "playing") {
        for (let i = state.powerups.length - 1; i >= 0; i--) {
          const p = state.powerups[i];
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.pulse += dt * 4;
          if (p.x < p.r) p.vx = Math.abs(p.vx);
          if (p.x > W - p.r) p.vx = -Math.abs(p.vx);

          if (aabb(state.playerX, playerY, playerHitW * 1.04, playerHitH * 1.04, p.x, p.y, p.r * 1.85, p.r * 1.85)) {
            const k = p.kind || "rapid";
            if (k === "rapid") {
              state.rapidFireUntil =
                Math.max(state.rapidFireUntil, state.gameTime) + RAPID_FIRE_DURATION;
              playPowerUpSound();
              burst(p.x, p.y, 52, 18);
            } else if (k === "dual") {
              if (state.dualStacks === 0) {
                state.dualUntil = state.gameTime + DUAL_DURATION;
              }
              state.dualStacks = Math.min(MAX_DUAL_STACKS, state.dualStacks + 1);
              playDualPickupSound();
              burst(p.x, p.y, 200, 16);
            } else if (k === "clear") {
              clearAllEnemies();
              playClearStageSound();
              burst(p.x, p.y, 265, 28);
            } else if (k === "homingShot") {
              state.homingMissileUntil =
                Math.max(state.homingMissileUntil, state.gameTime) + HOMING_MISSILE_DURATION;
              state.homingShotStacks = Math.min(
                MAX_HOMING_SHOT_STACKS,
                state.homingShotStacks + 1
              );
              playHomingShotPickupSound();
              burst(p.x, p.y, 320, 18);
            } else if (k === "continue") {
              state.continues = Math.min(MAX_CONTINUES, state.continues + 1);
              playPowerUpSound();
              burst(p.x, p.y, 160, 22);
              updateHud();
            }
            state.powerups.splice(i, 1);
            updateBuffHud();
            continue;
          }

          if (p.y - p.r > groundY + 20) {
            state.powerups.splice(i, 1);
          }
        }

        updateBuffHud();
      }
      }
      updateHomingBanner();
      updateChocoBanner();
    } else if (state.phase === "playing" && state.paused) {
      updateBuffHud();
      updateHomingBanner();
      updateChocoBanner();
    }

    if (state.particles.length > 0) {
      for (let i = state.particles.length - 1; i >= 0; i--) {
        const p = state.particles[i];
        p.t += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 180 * dt;
        if (p.t >= p.life) state.particles.splice(i, 1);
      }
    }

    ctx.fillStyle = "#0d1117";
    ctx.fillRect(0, 0, W, H);

    const tStar = performance.now() / 1000;
    for (const s of state.stars) {
      const tw = 0.6 + Math.sin(tStar * 2 + s.tw) * 0.4;
      ctx.fillStyle = `rgba(255,255,255,${tw * 0.35})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.s, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const e of state.enemies) drawEnemy(e);
    for (const pu of state.powerups) drawPowerUp(pu);
    for (const m of state.missiles) drawMissile(m);

    for (const p of state.particles) {
      const a = 1 - p.t / p.life;
      const alpha = Math.max(0, a);
      ctx.fillStyle =
        p.hue < 0
          ? `hsla(2, 92%, 58%, ${alpha})`
          : `hsla(${p.hue}, 78%, 54%, ${alpha})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3 + 2 * (1 - a), 0, Math.PI * 2);
      ctx.fill();
    }

    drawDog(state.playerX, groundY - state.playerH * 0.5);

    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fillRect(0, groundY, W, H - groundY);

    updateLevelUpBanner();
    updateContinueBanner();
    requestAnimationFrame(tick);
  }

  showOverlay(
    "Raining Tacos",
    `High score: <strong>${state.highScore}</strong><br><br>
    Move: <kbd>←</kbd> <kbd>→</kbd> or <kbd>A</kbd> <kbd>D</kbd><br>
    Shoot missiles: <kbd>Space</kbd> / <kbd>↑</kbd> / <kbd>W</kbd><br>
    Phone: <strong>hold screen to fire</strong>, <strong>drag left/right to move</strong><br>
    Pause: <kbd>P</kbd><br><br>
    `,
    true
  );
  btnPause.disabled = true;

  if (leaderboardEl) {
    refreshLeaderboard();
    setInterval(refreshLeaderboard, 30000);
    setInterval(leaderboardHeartbeat, 15000);
    leaderboardHeartbeat();
  }

  requestAnimationFrame(tick);
})();
