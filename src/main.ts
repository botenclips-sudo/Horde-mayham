import { setSwarm, swarmOn } from './swarmArt';
import './fonts.css';
import './style.css';
import './tactical.css';
import './shop.css';
import './art.css';
import './title.css';
import './missions.css';
import './hq.css';
import './loading.css';
import './exfil.css';
import './pad.css';
import { esc } from './html';
import { cards, clock, count, type Gain, gains, levelBar, markStars, markWave, playResults, sceneCovers, setResults, setScene, tiles } from './results';
import { TitleArt } from './title';
import { Sfx } from './audio';
import { danger, DANGER_GATE, DANGER_PAY, DANGERS, MAX_DANGER } from './danger';
import { renderContracts } from './contracts';
import { renderRanks, scoreRows } from './ranks';
import { deathCause } from './deaths';
import { foePic, foeTile, killerOf } from './foes';
import { beaten, bossesOn, DRAFT, ROUND, waveAfter, WaveName, waveName } from './rush';
import { PERK_SLOTS } from './pacing';
import { Game, OpResult, RunSave, RunSummary, ShopItem, SUITS } from './game';
import { clickWithAnyFinger, Input } from './input';
import { Pad } from './pad';
import { SPECIAL_DIAMONDS, SPECIAL_REQ, SPECIALS, TRACK_MAX, TRACKS, tuneWeapon } from './upgrades';
import { ButtonSize, Quality, setSetting, settings } from './settings';
import { type NextGoal, type RunReport, Challenge, dailySetup, GUN_UNLOCK, meta, MODES, MUTATORS, RunResult, today, TRAINING, trainingCost, xpToNext } from './meta';
import { MAPS, mapById } from './maps';
import { BOSS_NAMES, evolutionFor, type PerkDef, WEAPONS, type ZombieKind } from './data';
import { goalText, type OpDef, OPS, star3Text, VEST } from './campaign';
import { type CardFacts, challengeCode, challengeLink, isFramed, LIVE_URL, makeShareCard, parseChallenge, SaveOutcome, shareCard, shareFile } from './share';
import { BadgeCtx, BadgeDef, BADGES, badgesInReach, inWaves } from './achievements';
import { Clip, ClipRecorder } from './clips';
import { baking, spare } from './bakery';
import { booting, deploy, openTitle, prepare } from './loading';
import { gunPic } from './gunArt';
import { mapNick, mapPic, mapPicture } from './mapPics';
import { hudPicEl, type HudPic } from './hudArt';
import { watchIcons } from './icons';
import { dealPerks, perkKey, perkPic } from './perkCards';
import { PERK_LIGHT } from './perkAtlas';
import { gearDef, gearValue, RARITIES, RARITY_COLOR, SCRAP_VALUE } from './gear';
import { ADVANCED_TILES_LEVEL, CRATE_COST } from './meta';
import { boardFor, cleanName, lbHint, leaderboardsOn, postScore, topScores } from './leaderboard';
import { MAX_SQUAD, NetMsg, Room } from './net';
import { ftue, initAnalytics, progress, track, trackValue } from './analytics';
import { ads, AdPlacement, AdResult } from './monetize/ads';
import { pay, PACKS } from './monetize/pay';
import { FORCE_MOCK_PAY } from './monetize/config';
import { AD_DIAMONDS, BADGE_DIAMONDS, BRAIN_BUNDLE, LEVEL_DIAMONDS, DIAMOND_PRICE, REVIVE_TOKEN_MAX, SKINS, STASH_BONUS, XP_BOOST_RUNS } from './diamonds';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
watchIcons(document.body);

initAnalytics();

const canvas = $<HTMLCanvasElement>('game');
const input = new Input(canvas);
input.touchMode = window.matchMedia('(pointer: coarse)').matches;
const sfx = new Sfx();

const titleArt = new TitleArt($('menu'));

const screens = ['menu', 'modes', 'coop', 'base', 'perks', 'shop', 'pause', 'revive', 'over', 'settings', 'extract'];
function show(id: string | null) {
  if (id === 'pause') {
    syncSaveButton();
    renderBuild();
  }
  if (id) track('screen', id);
  hideBreather();
  // One dark screen after another: only what is on it moves (see tactical.css).
  document.body.classList.toggle('swap', screens.some((s) => s !== 'menu' && s !== id && !$(s).classList.contains('hidden')));
  for (const s of screens) $(s).classList.toggle('hidden', s !== id);
  canvas.style.cursor = id === null && !input.touchMode ? 'none' : 'default';
}

/** Screen the pause menu was opened from between waves (perks, shop, the break itself), so Resume goes back there. */
let pausedFrom: string | null = null;
function pauseRun() {
  if (game.state === 'between') pausedFrom = 'breather';
  clips.pause(true);
  show('pause');
}

const clips: ClipRecorder = new ClipRecorder(canvas, () => sfx.recordStream(), () => game.quiet);

const game = new Game(canvas, input, sfx, {
  onWaveStart: (w) => {
    progress('start', game.mode, game.op ? game.op.id : game.map.id, w);
    if (w === 1) ftue('03 wave 1 start');
  },
  onWaveEvent: (kind, how) => track('event', kind, how),
  onWaveCleared: () => {
    progress('complete', game.mode, game.op ? game.op.id : game.map.id, game.wave);
    if (game.wave === 1) ftue('05 wave 1 cleared');
    if (game.wave === 3) ftue('06 wave 3 cleared');
    if (game.wave === 5) ftue('07 wave 5 cleared');
    if (game.mode === 'endless' && !game.challenge && !game.net) {
      const opened = danger.cleared(game.danger, game.wave);
      if (opened) dangerOpened = opened;
      if (opened) game.award({ on: 'plate', icon: '☠️', what: 'Unlocked', name: `Danger ${opened}`, gain: `+${opened * DANGER_PAY * 100}% 🧠`, color: '#ff7a5a' });
    }
    clips.pause(true);
    if (game.flowRun) afterClear();
    else showPerks();
  },
  // Dying gets a moment to sink in; after the flight home the screen is dark already.
  onGameOver: (s) => (trackRunEnd(s), clearSave(), setTimeout(() => (game.op ? showOpOver({ op: game.op, won: false, time: game.opProgress().t, hits: s.report.hitsTaken, hpFrac: 0, summary: s }) : showGameOver(s)), s.report.extracted ? 0 : 900)),
  onOpEnd: (r) => (r.won && trackValue(Math.round(r.time), 'op', 'won', r.op.id), setTimeout(() => showOpOver(r), 400)),
  onPause: pauseRun,
  onHighlight: (label) => clips.mark(label),
  onLag: () => clips.giveUp(),
  onReviveOffer: () => {
    clips.pause(true);
    offerRevive();
  },
  // Hot Drop: saving the survivor earns a perk pick right there, mid-wave.
  onRescue: () => {
    ftue('04 survivor rescued');
    clips.pause(true);
    showPerks('Survivor rescued!', resumeWave);
  },
  // Flow runs: the XP bar filled mid-wave. Pick a perk and straight back into it.
  onLevelUp: (lv) => {
    clips.pause(true);
    showPerks(`Level ${lv}!`, resumeWave);
  },
});

// Dev builds only: lets browser tests drive the game.
if (import.meta.env.DEV) (window as unknown as { game: Game }).game = game;

clips.onClip = (c) => {
  if (game.state === 'playing') game.toast(`🎬 Clip saved: ${c.label}`);
  if (!$('over').classList.contains('hidden')) renderClips();
};

// Badges are checked live during a run so they pop the moment you earn them.
let runBadges: BadgeDef[] = [];
setInterval(() => {
  if (game.state !== 'playing') return;
  for (const b of meta.unlockBadges(game.summary().report, game.mode)) {
    runBadges.push(b);
    game.award({ on: 'medal', icon: b.icon, what: 'Badge earned', name: b.name, gain: `+${b.reward} 🧠`, color: '#ffc95a' });
    sfx.play('perk');
  }
}, 1000);

/** A friend's challenge waiting to be played (from a pasted code or a #c= link). */
let challenge: Challenge | null = null;

// ---------------------------------------------------------------- saved runs
// A solo run can be saved and continued later. It is frozen at a wave boundary: between waves it saves as is,
// mid-wave it saves the state the wave started with, so that wave replays from the top.

const SAVE_KEY = 'horde-run-save';
/** The perk for the wave just cleared is still waiting to be picked. */
let perkPending = false;

function readSave(): RunSave | null {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null') as RunSave | null;
    return s && s.v === 1 && s.wave > 0 ? s : null;
  } catch {
    return null;
  }
}
function writeSave(s: RunSave) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(s));
    return true;
  } catch {
    return false;
  }
}
function clearSave() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    /* storage blocked */
  }
}
/** What Save & exit would keep right now (null when this run can't be saved). */
function currentSave(): RunSave | null {
  if (!game.canSave() || game.awaitingRevive) return null;
  if (game.state === 'between') return game.runSave(perkPending);
  return game.waveSave;
}
/** Starting something new ends the saved run for good: bank its XP and brains like a quit would. */
function abandonSave() {
  const s = readSave();
  if (!s) return;
  clearSave();
  meta.finishRun(s.report, s.mode, s.map, s.challenge, danger.of(s.muts));
}
function syncSaveButton() {
  const s = currentSave();
  $('save-exit').classList.toggle('hidden', !s);
  const note = $('save-note');
  note.classList.toggle('hidden', !s);
  if (s) note.textContent = game.state === 'between' ? 'Save & exit keeps this run for later. Quit ends it.' : `Save & exit keeps this run. ${WaveName(s.mode, waveAfter(s.mode, s.wave))} restarts from the top when you continue.`;
}
function syncContinue() {
  const s = readSave();
  $('continue').classList.toggle('hidden', !s);
  if (!s) return;
  const mode = s.challenge ? 'Challenge' : (MODES.find((m) => m.id === s.mode)?.name ?? 'Endless');
  $('continue-sub').textContent = `${waveName(s.mode, waveAfter(s.mode, s.wave)).toUpperCase()} · ${mapById(s.map).name.toUpperCase()}${s.mode === 'endless' && !s.challenge ? '' : ` · ${mode.toUpperCase()}`}`;
}
function continueRun() {
  const s = readSave();
  if (!s) return syncContinue();
  sfx.unlock();
  goFullscreen();
  const map = mapById(s.map).id;
  void deploy({ map, mode: `Continue · ${waveName(s.mode, waveAfter(s.mode, s.wave))}`, ...mapWork(map, waveAfter(s.mode, s.wave)), go: () => resumeRun(s) });
}

function resumeRun(s: RunSave) {
  challenge = null;
  pausedFrom = null;
  runBadges = [];
  game.loadRun(s);
  trackValue(s.wave, 'run', 'continue', s.mode);
  clips.start();
  clips.pause(true);
  if (s.perkPending) showPerks();
  else if (game.levelsQueued > 0 || game.chopperWaiting()) afterClear();
  else showShop();
}

function resumeWave() {
  show(null);
  game.resume();
  clips.pause(false);
}

/**
 * Flow runs, after a wave: any level-ups still owed, then the shop after some waves (shopWave), otherwise a few
 * seconds' breather with a Shop button before the next wave rolls in by itself.
 */
function afterClear(picks = game.levelsQueued) {
  // The chopper asks first: whoever goes home has no use for a perk.
  if (game.chopperWaiting()) {
    showExtract();
    return;
  }
  while (game.levelsQueued > 0 && !game.rollPerks(1).length) {
    game.levelsQueued--;
    game.maxedLevel();
  }
  if (game.levelsQueued > 0) {
    sfx.play('xplevel');
    showPerks(picks > 1 ? `Perk ${picks - game.levelsQueued + 1} of ${picks}` : `Level ${game.level + 1}!`, () => {
      game.levelsQueued--;
      afterClear(picks);
    });
    return;
  }
  if (game.shopWave()) showShop();
  else showBreather();
}

/** Every 5th wave of an extraction run: the chopper is back. Bank the haul or stay for more. */
function showExtract() {
  const haul = game.haul();
  const now = game.haulMult();
  const next = now + 0.25;
  const rush = game.mode === 'bossrush';
  $('extract-title').textContent = rush && game.wave === ROUND * 10 ? 'All seven bosses are down' : 'The chopper is back';
  $('extract-go-haul').textContent = `🧠 ${Math.round(haul * now)}`;
  $('extract-go-sub').textContent = `${now > 1 ? `${haul} ×${now}. ` : ''}The run ends here, as a win.`;
  $('extract-stay-haul').textContent = `×${next}`;
  $('extract-stay-sub').textContent = `After ${waveName(game.mode, game.wave + (rush ? 10 : 5))}. Die before that and you lose half: 🧠 ${Math.ceil(haul / 2)}.`;
  show('extract');
  sfx.play('radio');
  game.callChopper();
}

/** Pause screen: this run's level, armor and perks. */
function renderBuild() {
  const chips = game.buildSummary().map((text) => {
    const el = document.createElement('span');
    el.textContent = text;
    return el;
  });
  $('pause-build').replaceChildren(...chips);
}

/** Seconds between two waves. You walk around in it, so it runs on the game's clock. */
const BREATHER_S = 3;
let breatherT = 0;
function showBreather(left = BREATHER_S) {
  show(null);
  const { wave, boss, mini } = game.ahead();
  const shop = game.wavesToShop();
  $('breather').classList.remove('hidden');
  $('breather').classList.toggle('boss', !!boss);
  $('breather-title').textContent = `NEXT: WAVE ${wave}`;
  $('breather-note').textContent = boss ? `${mini ? 'MINI-BOSS' : 'BOSS'}: ${boss}` : shop === 1 ? 'Supply drop after it' : `Supply drop in ${shop} waves`;
  $('breather-cash').textContent = `🪙 ${Math.floor(game.cash)}`;
  breatherT = left;
  $('breather-count').textContent = String(Math.ceil(left));
  game.calm = true;
}
/** Every frame of the break: counts down, then the wave rolls in by itself. */
function tickBreather(dt: number) {
  if (!game.calm) return;
  const was = Math.ceil(breatherT);
  breatherT -= dt;
  $('breather').style.setProperty('--left', String(Math.max(0, breatherT / BREATHER_S)));
  const now = Math.ceil(breatherT);
  if (now === was) return;
  if (now <= 0) {
    $('next-wave').click();
    return;
  }
  $('breather-count').textContent = String(now);
  sfx.play('tick', 0.6 + (3 - now) * 0.2);
}
function hideBreather() {
  game.calm = false;
  $('breather').classList.add('hidden');
}

function showPerks(title = `Wave ${game.wave} cleared!`, after: () => void = showShop) {
  $('perks-title').textContent = title;
  const roll = game.rollPerks(3);
  // Every perk already maxed: nothing to pick, carry straight on.
  if (!roll.length) {
    perkPending = false;
    after();
    return;
  }
  const offers = roll.map((perk) => ({ perk, have: game.perkCounts.get(perk.id) ?? 0, hint: evoHint(perk) }));
  const hero = () => (after === showShop ? null : game.heroAt());
  dealPerks($('perk-cards'), offers, hero, (perk) => {
    perkPending = false;
    track('perk', perk.rarity === 'evolution' ? 'evolution' : 'pick', perk.id);
    game.pickPerk(perk);
    after();
  });
  renderPerkSlots();
  // Reroll: a couple per run, to chase a build.
  const rr = $<HTMLButtonElement>('perk-reroll');
  rr.classList.toggle('hidden', game.rerolls <= 0);
  rr.textContent = `🎲 REROLL (${game.rerolls})`;
  rr.onclick = () => {
    if (game.rerolls <= 0) return;
    game.rerolls--;
    track('perk', 'reroll');
    sfx.play('ui');
    showPerks(title, after);
  };
  perkPending = after === showShop; // a Hot Drop rescue pick is mid-wave, not a wave-clear pick
  show('perks');
}

/** The strip over the perk cards: what this run is made of, and how much room is left. */
function renderPerkSlots() {
  const el = $('perk-build');
  el.classList.toggle('hidden', !game.flowRun);
  const build = game.build();
  const slots = Array.from({ length: Math.max(PERK_SLOTS, build.length) }, (_, i) => {
    const p = build[i];
    if (!p) return '<i></i>';
    const n = game.perkCounts.get(p.id)!;
    return `<i class="on" style="--c:${PERK_LIGHT[p.id]}">${perkPic(p.id)}<b class="${n >= p.max ? 'max' : ''}">${n >= p.max ? 'MAX' : n}</b></i>`;
  });
  el.innerHTML = `<span>YOUR BUILD</span>${slots.join('')}${build.length >= PERK_SLOTS ? '<span>FULL: LEVEL IT UP</span>' : ''}`;
}

/** Small print on a perk card: which evolution it builds toward, so players can plan a build. */
function evoHint(perk: PerkDef) {
  const max = '<b class="max">MAX</b>';
  const pic = (id: string, maxed = false) => `<i>${perkPic(id)}${maxed ? max : ''}</i>`;
  if (perk.recipe) return `${pic(perk.recipe[0], true)}+${pic(perk.recipe[1])}`;
  const e = evolutionFor(perk.id);
  if (!e || game.perkCounts.get(e.evo.id)) return '';
  return `${e.maxed ? `${max} +` : '+'}${pic(e.other.id, !e.maxed)}→${pic(e.evo.id)}<span>${e.evo.name}</span>`;
}

/** The whole gun list is unfolded in the shop. */
let allGuns = false;

/** The picture of a supply in the shop. */
const supplyPic = (id: string) => hudPicEl(id === 'heal' ? 'medkit' : (id.replace('kit:', '') as HudPic));

/** One shop column (upgrades, new guns, supplies) with its cards. */
function shopColumn(wrap: HTMLElement, title: string, items: ShopItem[]) {
  const col = document.createElement('div');
  col.className = 'shop-col';
  const head = document.createElement('h3');
  head.textContent = title;
  col.appendChild(head);
  for (const item of items) {
    const b = document.createElement('button');
    b.className = 'shop-item';
    b.dataset.id = item.id;
    b.disabled = !item.enabled;
    const gun = /^(buy|up):/.test(item.id) ? WEAPONS.find((w) => w.id === item.id.split(':')[1]) : undefined;
    const pic = gun ? gunCase(gun) : `<div class="gun-case">${supplyPic(item.id)}</div>`;
    b.innerHTML = `<div class="shop-pic">${pic}<div class="price"></div></div><div><div class="label"></div><div class="sub"></div></div>`;
    b.classList.toggle('supply', !gun);
    b.querySelector('.label')!.textContent = item.label;
    b.querySelector('.sub')!.textContent = item.sub;
    b.querySelector('.price')!.textContent = `🪙 ${item.price}`;
    // Bars help you choose a gun you don't have; for an upgrade the line of text says it all.
    if (gun && item.id.startsWith('buy:')) b.lastElementChild!.insertAdjacentHTML('beforeend', gunStats(gun, tuneWeapon(gun, meta.data.upgrades[gun.id])));
    b.addEventListener('click', () => {
      if (game.buy(item.id)) {
        track('shop', 'buy', item.id.replace(':', '-'));
        showShop();
      }
    });
    col.appendChild(b);
  }
  if (!items.length) {
    const none = document.createElement('p');
    none.className = 'tiny';
    none.textContent = 'All maxed out.';
    col.appendChild(none);
  }
  wrap.appendChild(col);
  return col;
}

function showShop() {
  $('shop-cash').textContent = `🪙 ${Math.floor(game.cash)}`;
  // Who you are shopping for, when it is a boss.
  const { wave, kind, boss, mini } = game.ahead();
  const title = $('shop-title');
  title.classList.toggle('vs', !!kind);
  if (kind) {
    title.innerHTML = `<b>${esc(boss)}</b><i>${esc(mini ? 'Mini-boss' : game.mode === 'bossrush' && wave <= ROUND * 10 ? `Boss ${wave / 10} of ${ROUND}` : 'Boss')} is next</i>`;
    title.prepend(foeTile(kind));
  } else title.innerHTML = '<b>SUPPLY</b> // Field armory';
  if (!game.net) $('next-wave').textContent = kind ? 'FIGHT' : 'NEXT WAVE';
  const wrap = $('shop-items');
  wrap.innerHTML = '';
  const items = game.shopItems();
  const isUp = (i: ShopItem) => i.id.startsWith('up:');
  const isGun = (i: ShopItem) => i.id.startsWith('buy:');
  const affordableFirst = (a: ShopItem, b: ShopItem) => Number(b.enabled) - Number(a.enabled);
  // The gun in your hands is the one you most likely want better.
  const held = `up:${game.weapons[game.wi].def.id}`;
  const heldFirst = (a: ShopItem, b: ShopItem) => Number(b.id === held) - Number(a.id === held);
  shopColumn(wrap, 'Upgrade', items.filter(isUp).sort((a, b) => heldFirst(a, b) || affordableFirst(a, b)));
  // The best guns you can pay for come first, then the next one to save up for. The rest fold away.
  const guns = items.filter(isGun).sort((a, b) => affordableFirst(a, b) || (a.enabled ? b.price - a.price : a.price - b.price));
  const canBuy = Math.min(3, guns.filter((i) => i.enabled).length);
  const shown = allGuns ? guns : guns.slice(0, canBuy).concat(guns.filter((i) => !i.enabled).slice(0, canBuy ? 1 : 2));
  const col = shopColumn(wrap, 'New guns', shown);
  if (allGuns || shown.length < guns.length) {
    const more = document.createElement('button');
    more.className = 'shop-more';
    more.textContent = allGuns ? 'SHOW LESS' : `ALL ${guns.length} GUNS`;
    more.addEventListener('click', () => {
      sfx.play('ui');
      allGuns = !allGuns;
      showShop();
    });
    col.appendChild(more);
  }
  shopColumn(wrap, 'Supplies', items.filter((i) => !isUp(i) && !isGun(i)).sort(affordableFirst));
  show('shop');
}

let shareCanvas: HTMLCanvasElement | null = null;
let shareFacts: CardFacts | null = null;

/** Paints the picture to share: not while the results are still coming in, but before anyone sees its place. */
function sharePicture() {
  if (!shareFacts) return;
  shareCanvas = makeShareCard(shareFacts);
  shareFacts = null;
  $<HTMLImageElement>('share-img').src = shareCanvas.toDataURL('image/jpeg', 0.85);
}

function shareLater(f: CardFacts) {
  shareFacts = f;
  shareCanvas = null;
  $('share-img').removeAttribute('src');
  setTimeout(() => shareFacts === f && sharePicture(), 3200);
}
$('over').addEventListener('scroll', sharePicture, { passive: true });
let lastRes: RunResult | null = null;
let lastBadges: BadgeDef[] = [];
/** The 2x brains ad was already used on this game-over screen. */
let doubled = false;
let lastRun: RunSummary | null = null;
/** How it went, for whoever you share it with: "I survived to wave 12". */
let boast = '';

/** Whoever got you, for the results screen. */
function killerPic() {
  const k = killerOf(game.lastHitBy, game.bossHere());
  return k ? foePic(k) : null;
}
/** The player's soldier in the jacket they wear. */
const soldierPic = () => titleArt.portrait(jacketLight(meta.skinColors()?.[0]));

function showGameOver(s: RunSummary) {
  overMode(null);
  const out = !!s.report.extracted;
  // Say what did it and how to beat it: a death you understand is one you want to put right.
  const cause = out ? null : deathCause(game.lastHitBy);
  $('over-tip').textContent = cause ? cause.tip : '';
  const scene = game.snapshot();
  clips.finish(out ? 'Extraction' : 'Last stand');
  const from = { level: meta.data.level, xp: meta.data.xp };
  const res = meta.finishRun(s.report, game.mode, game.map.id, game.challenge, game.danger);
  if (dangerOpened) res.rewards.push(`☠️ Danger ${dangerOpened} unlocked: harder runs, +${Math.round(dangerOpened * DANGER_PAY * 100)}% 🧠`);
  dangerOpened = 0;
  const badges = [...runBadges, ...res.badges];
  lastRes = res;
  lastBadges = badges;
  doubled = false;
  runBadges = [];
  const far = waveName(game.mode, s.wave);
  lastRun = { ...s, report: inWaves(s.report, game.mode) };
  boast = `I ${out ? 'got out at' : 'survived to'} ${far}`;
  const mood = out ? 'out' : 'death';
  const who = (!out && killerPic()) || soldierPic();
  setResults({
    mood,
    scene,
    portrait: who,
    code: out ? 'EXFIL' : 'KIA',
    where: runLabel(),
    over: cause ? 'Killed by' : '',
    title: out ? (game.mode === 'bossrush' ? 'All seven down!' : 'Extracted!') : cause ? cause.by : 'You got eaten',
  });
  const n = game.mode === 'bossrush' ? 10 : 1;
  markWave(s.wave / n, (meta.data.bests[game.mode] ?? 0) / n, res.newBest, n > 1 ? 'Boss' : 'Wave');
  const notes: string[] = [];
  if (game.challenge) notes.push(res.challengeBeaten ? '<p class="green">⚔ Challenge beaten!</p>' : `<p class="red">⚔ Challenge failed: needed ${waveName(game.mode, waveAfter(game.mode, game.challenge.wave))}</p>`);
  if (out) notes.push(`<p class="green">🚁 Got out at ${far} with the whole haul</p>`);
  else if (s.report.haulLost) notes.push(`<p class="red">🚁 Missed the chopper: lost ${s.report.haulLost} 🧠</p>`);
  $('over-stats').innerHTML = runTiles(s) + notes.join('');
  showRewards();
  renderCloseGoals(s.wave, game.mode, s.report);
  renderDoubleAd();
  shareLater({ run: s, scene, mood, who, by: cause?.by, level: meta.data.level, newBest: res.newBest, far, label: runLabel(), badges });
  $('share-msg').textContent = '';
  $('challenge-out').classList.add('hidden');
  showing = null;
  renderClips();
  renderPostScore(s);
  refreshMenu();
  $('challenge-btn').classList.toggle('hidden', !!game.net);
  coopOverButtons();
  show('over');
  play(from, res);
}

/** The run in four small numbers. */
const runTiles = (s: RunSummary) =>
  tiles([
    ['💀', count(s.kills), 'Kills'],
    ['⛓', count(s.bestCombo, 'x'), 'Combo'],
    ['⏱', clock(s.time), 'Time'],
    ...(s.report.bosses ? ([['👑', count(s.report.bosses), s.report.bosses === 1 ? 'Boss' : 'Bosses']] as [string, string, string][]) : []),
  ]);

function play(from: { level: number; xp: number }, res: RunResult) {
  playResults({ from, gained: res.xpGained, tick: () => sfx.play('tick', 0.3), levelUp: () => sfx.play('levelup') });
}

$('rs-peek').addEventListener('click', () => {
  sfx.play('ui');
  $('rs-peek').scrollIntoView({ behavior: 'smooth', block: 'start' });
});

/** Bar chart of a gun's damage, fire rate, magazine and range, scaled against the whole arsenal. */
type Gun = (typeof WEAPONS)[number];
const GUN_STATS: [string, (w: Gun) => number][] = [
  ['DMG', (w) => w.damage * w.pellets],
  ['RATE', (w) => w.fireRate],
  ['MAG', (w) => w.mag],
  ['RNG', (w) => w.speed * w.life],
];
const GUN_MAX = GUN_STATS.map(([, f]) => Math.max(...WEAPONS.map(f)));
function gunStats(w: Gun, up?: Gun) {
  const rows = GUN_STATS.map(([label, f], i) => {
    // Square root so one extreme gun (minigun rate, rocket damage) doesn't flatten everything else.
    const bar = (g: Gun) => Math.min(100, Math.max(6, Math.round(Math.sqrt(f(g) / GUN_MAX[i]) * 100)));
    const pct = bar(w);
    // The green tail is what the gun's Armory upgrades add on top.
    const extra = up ? Math.max(0, bar(up) - pct) : 0;
    return `<span>${label}</span><i><b style="width:${pct}%"></b>${extra ? `<b class="up" style="width:${extra}%"></b>` : ''}</i>`;
  });
  return `<div class="wstats">${rows.join('')}</div>`;
}

/** A gun on display, lit in the colour it shoots. */
const gunCase = (w: { id: string; color: string }, tags = '') => `<div class="gun-case" style="--c:${w.color}">${gunPic(w.id)}${tags}</div>`;

// ------------------------------------------------------------------ story mode

/** The op picked on the modes screen (index into OPS). */
let opPick = Math.max(0, OPS.findIndex((o, i) => meta.opUnlocked(i) && !meta.data.campaign[o.id]));
if (opPick < 0 || !meta.opUnlocked(opPick)) opPick = 0;
/** What the PLAY AGAIN button does after an op: retry it, or go to the next one. */
let opAfter: { retry: number; next: number } | null = null;
/** Losses in a row on each mission. Command helps after the first (see VEST), so nobody stays stuck. */
const losses = new Map<string, number>();
const vestOf = (op: OpDef) => VEST[Math.min(losses.get(op.id) ?? 0, VEST.length - 1)];
/** "28% less damage", or nothing before the first loss. */
const vestLine = (op: OpDef) => (vestOf(op) < 1 ? `${Math.round((1 - vestOf(op)) * 100)}% less damage` : '');

const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(3 - n);

function startOp(i: number) {
  const op = OPS[i];
  if (!op || !meta.opUnlocked(i)) return;
  sfx.unlock();
  goFullscreen();
  void deploy({ map: op.map, mode: `Story ${i + 1} · ${op.name}`, mission: true, ...mapWork(op.map, op.level, op), go: () => beginOp(op, i) });
}

/** Whether a map's floor is painted and whoever you meet first has their pictures, and how to get there, for the deploy card. */
function mapWork(map: string, wave: number, op: OpDef | null = null) {
  const here = game.ready(map);
  if (here) game.getReady(wave, op);
  return {
    built: here && !baking(),
    build() {
      game.sharpen();
      if (!here) game.setMap(map);
      game.getReady(wave, op);
    },
  };
}

function beginOp(op: OpDef, i: number) {
  abandonSave();
  opPick = i;
  challenge = null;
  game.configureOp(op, vestOf(op));
  game.modeLabel = 'STORY';
  runBadges = [];
  game.newRun();
  track('run', 'start', 'campaign', op.id);
  ftue('02 start run');
  show(null);
  game.startOp();
  clips.start();
}

/** Switches the results screen's big button between a normal run and a story op. */
function overMode(r: { won: boolean; next: boolean } | null) {
  $('again').textContent = r ? (r.won && r.next ? 'NEXT MISSION ▶' : r.won ? 'PLAY AGAIN' : 'RETRY') : 'PLAY AGAIN';
  if (!r) opAfter = null;
}

function showOpOver(r: OpResult) {
  if (!$('over').classList.contains('hidden')) return;
  const scene = game.snapshot();
  clips.finish(r.won ? `${r.op.name} complete` : 'Last stand');
  const i = OPS.findIndex((o) => o.id === r.op.id);
  const s3 = r.op.star3;
  const third = r.won && (s3.type === 'time' ? r.time <= s3.s : r.hits <= s3.n);
  const got = r.won ? 1 + (r.hpFrac >= 0.5 ? 1 : 0) + (third ? 1 : 0) : 0;
  const from = { level: meta.data.level, xp: meta.data.xp };
  const clear = r.won ? meta.clearOp(r.op.id, got) : { brains: 0, first: false, newStars: 0 };
  if (r.won) losses.delete(r.op.id);
  else losses.set(r.op.id, (losses.get(r.op.id) ?? 0) + 1);
  const res = meta.finishRun(r.summary.report, 'campaign', game.map.id, null);
  if (clear.brains) {
    res.rewards.unshift(clear.first ? `First clear: +${clear.brains} 🧠` : `New stars: +${clear.brains} 🧠`);
    res.brainsGained += clear.brains;
  }
  const badges = [...runBadges, ...res.badges];
  runBadges = [];
  lastRes = res;
  lastBadges = badges;
  doubled = false;
  if (r.won) sfx.play('levelup');
  lastRun = r.summary;
  boast = `I ${r.won ? 'finished' : 'fell in'} mission ${i + 1}, ${r.op.name},`;
  // A lost op can also be a broken generator; only talk about your death if you died.
  const died = !r.won && r.hpFrac <= 0;
  const cause = died ? deathCause(game.lastHitBy) : null;
  const mood = r.won ? 'won' : 'lost';
  const who = (died && killerPic()) || soldierPic();
  setResults({
    mood,
    scene,
    portrait: who,
    code: `OP ${i + 1}`,
    where: game.map.name,
    over: r.op.name,
    title: r.won ? 'Mission complete' : 'Mission failed',
  });
  $('over-tip').textContent = [cause?.tip, !r.won && `Next try you get a better vest: ${vestLine(r.op)}.`].filter(Boolean).join(' ');
  markStars(got, meta.data.campaign[r.op.id] ?? 0);
  const row = (ok: boolean, text: string) => `<p class="${ok ? 'gold' : 'dim'}">${ok ? '★' : '☆'} ${esc(text)}</p>`;
  $('over-stats').innerHTML =
    row(r.won, goalText(r.op.goal)) +
    row(r.won && r.hpFrac >= 0.5, 'Finish with half your health or more') +
    row(third, star3Text(s3)) +
    tiles([
      ['💀', count(r.summary.kills), 'Kills'],
      ['⏱', clock(r.time), 'Time'],
      ['💢', count(r.hits), r.hits === 1 ? 'Hit taken' : 'Hits taken'],
    ]);
  showRewards();
  renderCloseGoals(0, 'campaign');
  shareLater({ run: r.summary, scene, mood, who, by: cause?.by, level: meta.data.level, newBest: false, far: '', label: `Story · ${game.map.name}`, badges, op: { name: r.op.name, won: r.won, stars: got } });
  $('share-msg').textContent = '';
  $('challenge-out').classList.add('hidden');
  $('lb-box').classList.add('hidden');
  $('over-ad').classList.add('hidden');
  $('challenge-btn').classList.add('hidden');
  const hasNext = i + 1 < OPS.length && meta.opUnlocked(i + 1);
  overMode({ won: r.won, next: hasNext });
  opAfter = { retry: i, next: r.won && hasNext ? i + 1 : i };
  showing = null;
  renderClips();
  refreshMenu();
  show('over');
  play(from, res);
}


const goalPic = (g: NextGoal) => (g.gun ? gunPic(g.gun) : g.perk ? perkPic(g.perk) : g.icon);

/** The top of the end screen: what is almost yours, so there's a reason for one more run. */
function renderCloseGoals(wave: number, mode: string, r: RunReport | null = null) {
  $('over-goals').replaceChildren(
    ...meta.closeGoals(wave, mode, r).map((g) => {
      const el = document.createElement(g.tab ? 'button' : 'div');
      el.className = `next-goal${g.frac >= 1 ? ' ready' : ''}`;
      el.innerHTML = `<span class="ng-icon">${goalPic(g)}</span><span class="ng-body"><b class="ng-name">${esc(g.text)}</b><span class="ng-sub">${esc(g.frac >= 1 ? 'You can afford it now' : g.sub)}</span><i class="ng-bar"><b style="width:${Math.round(Math.min(1, g.frac) * 100)}%"></b></i></span>`;
      if (g.tab)
        el.addEventListener('click', () => {
          sfx.play('ui');
          leaveResults(g.tab!);
        });
      return el;
    }),
  );
}

/** What the badge list measures against: the last run, plus the best wave and career totals from the save. */
function badgeProgress(): BadgeCtx {
  const d = meta.data;
  const none = { killsByKind: {}, killsByWeapon: {} } as unknown as RunReport;
  const last = lastRun?.report ?? none;
  return { r: { ...last, wave: Math.max(d.best, last.wave ?? 0) }, mode: '', totals: d.totals, challengeBeaten: false };
}

/** What the last run paid, on the results screen. */
function showRewards() {
  const r = lastRes!;
  const badges = lastBadges;
  const brains = r.brainsGained * (doubled ? 2 : 1) + badges.reduce((a, b) => a + b.reward, 0);
  const dia = r.diamondsGained + badges.length * BADGE_DIAMONDS;
  const list: Gain[] = [
    { symbol: '⭐', cls: 'xp', label: r.xpBoosted ? 'XP, doubled' : 'XP', n: r.xpGained },
    { symbol: '🧠', cls: 'pink', label: doubled ? 'Brains, doubled' : 'Brains', n: brains },
  ];
  if (dia) list.push({ symbol: '💎', cls: 'cyan', label: 'Diamonds', n: dia });
  const loot = game.loot.map((it) => {
    const g = gearDef(it.id)!;
    return { icon: g.icon, name: g.name, rarity: it.rarity, color: RARITY_COLOR[it.rarity] };
  });
  $('over-rewards').innerHTML = gains(list) + levelBar(meta.data.level, meta.data.xp) + cards(r.rewards, badges, r.missionsDone, loot);
}

// ------------------------------------------------------------------ base screen

let tab = 'armory';
let gearMsg = '';

function refreshMenu() {
  const d = meta.data;
  $('m-level').textContent = String(d.level);
  $('m-xp').style.width = `${Math.round((d.xp / xpToNext(d.level)) * 100)}%`;
  $('m-brains').textContent = String(d.brains);
  $('b-brains').textContent = String(d.brains);
  $('m-diamonds').textContent = String(d.diamonds);
  $('b-diamonds').textContent = String(d.diamonds);
  $('best').textContent = `wave ${d.best}`;
  $('m-gun').innerHTML = gunPic(d.loadout[0] ?? 'pistol');
  titleArt.wear(jacketLight(meta.skinColors()?.[0]));
  syncContinue();
  renderToday();
  // One clear thing to aim for, right under PLAY.
  const g = meta.nextGoal();
  $('ng-icon').innerHTML = goalPic(g);
  $('ng-text').textContent = g.text;
  $('ng-sub').textContent = g.sub;
  $('ng-bar').style.width = `${Math.round(g.frac * 100)}%`;
  $('next-goal').dataset.tab = g.tab ?? '';
  $('next-goal').classList.toggle('ready', g.frac >= 1);
  // First-time players see only the basics; Gear, Shop, Badges, Ranks and Save show up at level 3.
  const adv = d.level >= ADVANCED_TILES_LEVEL || d.totals.runs >= 5;
  for (const el of document.querySelectorAll<HTMLElement>('#menu .adv')) el.classList.toggle('hidden', !adv || (el.dataset.tab === 'ranks' && !leaderboardsOn()));
  // A dot on the Missions button when today's missions are untouched.
  $('m-missions').classList.toggle('hidden', d.missions.some((m) => m.progress > 0));
}

/** A suit color for the white jacket in the title picture: same hue, never so dark that the padding drowns. */
function jacketLight(hex?: string) {
  if (!hex) return '';
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const top = Math.max(...c, 0.01);
  const k = Math.max(0.42, Math.sqrt(top)) / top;
  return `rgb(${c.map((v) => Math.round(Math.min(1, v * k) * 255)).join(',')})`;
}

/** The daily run, on the title screen: a reason to open the game today, and to come back tomorrow. */
function renderToday() {
  const d = meta.data;
  // A first-time player has one button to press.
  $('today-run').classList.toggle('hidden', d.totals.runs < 1);
  const ds = dailySetup();
  const played = d.daily.day === today() && d.daily.runs > 0;
  const midnight = new Date();
  midnight.setHours(24, 0, 0, 0);
  const hours = Math.max(1, Math.round((midnight.getTime() - Date.now()) / 3.6e6));
  $('today-sub').textContent = played ? `wave ${d.daily.best} · new in ${hours}h` : `${mapNick(ds.map)} · +50 🧠`;
  $('today-run').classList.toggle('fresh', !played);
}

function openBase(t: string) {
  tab = t;
  armGun = null;
  meta.refreshMissions();
  renderBase();
  show('base');
}

function btn(label: string, cost: number | null, onClick: () => void, cls = '') {
  const b = document.createElement('button');
  b.className = `buy ${cost === null ? '' : 'pay'} ${cls}`;
  b.innerHTML = cost === null ? esc(label) : `${esc(label)} <span>🧠 ${cost}</span>`;
  if (cost !== null && meta.data.brains < cost) b.disabled = true;
  b.addEventListener('click', () => {
    onClick();
    refreshMenu();
    renderBase();
  });
  return b;
}

/** A plain button whose handler re-renders by itself (for async flows like ads and checkout). */
function abtn(label: string, onClick: (b: HTMLButtonElement) => void, cls = '') {
  const b = document.createElement('button');
  b.className = `buy ${cls}`;
  b.textContent = label;
  b.addEventListener('click', () => onClick(b));
  return b;
}

/** A buy button priced in diamonds. */
function dbtn(label: string, cost: number, onClick: () => void, cls = '') {
  const b = document.createElement('button');
  b.className = `buy pay dia-buy ${cls}`;
  b.innerHTML = `${esc(label)} <span>💎 ${cost}</span>`;
  if (meta.data.diamonds < cost) b.disabled = true;
  b.addEventListener('click', () => {
    onClick();
    refreshMenu();
    renderBase();
  });
  return b;
}

let storeMsg = '';

function storeCard(title: string, sub: string, cls = '') {
  const card = document.createElement('div');
  card.className = `meta-card store-card ${cls}`;
  card.innerHTML = `<div class="name"></div><div class="sub"></div>`;
  (card.children[0] as HTMLElement).innerHTML = title;
  (card.children[1] as HTMLElement).innerHTML = sub;
  return card;
}

function storeHead(text: string, note = '') {
  const h = document.createElement('h3');
  h.className = 'store-head';
  h.innerHTML = `${esc(text)}${note ? ` <span class="test-tag">${esc(note)}</span>` : ''}`;
  return h;
}

function renderStore(body: HTMLElement) {
  const d = meta.data;
  if (storeMsg) {
    const p = document.createElement('p');
    p.className = 'tag';
    p.innerHTML = `<b class="gold">${esc(storeMsg)}</b>`;
    body.appendChild(p);
    storeMsg = '';
  }
  // Free diamonds first: nobody should feel they have to pay.
  body.appendChild(storeHead('Free diamonds', ads.test ? 'TEST ADS' : ''));
  const free = document.createElement('div');
  free.className = 'meta-grid';
  const left = meta.adDiamondsLeft();
  const adCard = storeCard('📺 Watch an ad', left ? `+${AD_DIAMONDS} 💎 · ${left} left today` : 'Come back tomorrow for more');
  const adB = abtn(left ? `Watch +${AD_DIAMONDS} 💎` : 'All watched today', async () => {
    if (await watchAd('diamonds')) {
      const n = meta.rewardDiamondAd();
      storeMsg = n ? `+${n} 💎 Thanks for watching!` : '';
      sfx.play('power');
    }
    refreshMenu();
    renderBase();
  }, 'pay');
  adB.disabled = !left;
  adCard.appendChild(adB);
  free.appendChild(adCard);
  free.appendChild(storeCard('📋 Daily missions', 'Every mission pays 4 to 12 💎. Three new ones every day.'));
  free.appendChild(storeCard('⬆ Level ups & badges', `+${LEVEL_DIAMONDS} 💎 every level, +${BADGE_DIAMONDS} 💎 every badge.`));
  body.appendChild(free);

  // Until real payments are switched on, test purchases would hand out free diamonds on the live site,
  // so the packs only show in dev builds or with ?mockpay.
  const showPacks = !pay.test || import.meta.env.DEV || FORCE_MOCK_PAY;
  body.appendChild(storeHead('Diamond packs', pay.test && showPacks ? 'TEST MODE · NO REAL MONEY' : ''));
  const packs = document.createElement('div');
  packs.className = 'meta-grid packs';
  if (!showPacks) packs.appendChild(storeCard('💎 Coming soon', 'Diamond packs open here soon. Until then, earn diamonds free from ads, missions, level ups and badges.'));
  for (const pk of showPacks ? PACKS : []) {
    const card = storeCard(`💎 ${pk.diamonds.toLocaleString()}`, `${pk.bonus ? `<span class="green">${pk.bonus} bonus</span>` : 'Starter'}${pk.tag ? ` · <b class="gold">${pk.tag}</b>` : ''}`, 'pack');
    const b = abtn(pk.price, async (b) => {
      b.disabled = true;
      const r = await pay.buy(pk, d.buyer);
      if (r.ok) {
        meta.addDiamonds(r.diamonds);
        storeMsg = `+${r.diamonds.toLocaleString()} 💎 added. Thank you!`;
        sfx.play('levelup');
      } else if (r.redirecting) return;
      else if (r.error) storeMsg = r.error;
      refreshMenu();
      renderBase();
    }, 'price');
    card.appendChild(b);
    packs.appendChild(card);
  }
  body.appendChild(packs);

  body.appendChild(storeHead('Exclusive'));
  const ex = document.createElement('div');
  ex.className = 'meta-grid';
  const prism = WEAPONS.find((w) => w.id === 'prism')!;
  const ownPrism = d.unlocked.includes('prism');
  const pc = storeCard(esc(prism.name), 'Diamond-only gun. A laser that slices through 10 zombies in a line. Weaker against big crowds.', 'exclusive');
  pc.classList.add('gun-card');
  pc.insertAdjacentHTML('afterbegin', gunCase(prism));
  if (ownPrism) pc.appendChild(btn('Owned · equip in Armory', null, () => (tab = 'armory'), 'on'));
  else pc.appendChild(dbtn('Unlock', DIAMOND_PRICE.prism, () => meta.buyPrism() && sfx.play('levelup')));
  ex.appendChild(pc);
  for (const sk of SKINS) {
    const own = d.skins.includes(sk.id);
    const on = d.skin === sk.id;
    const c = storeCard(esc(sk.name), 'Skin: your soldier wears it in every run.', 'exclusive skin');
    const pic = document.createElement('div');
    pic.className = 'skin-pic';
    pic.style.setProperty('--trim', sk.colors[2]);
    pic.append(titleArt.portrait(jacketLight(sk.colors[0])));
    if (on) pic.insertAdjacentHTML('beforeend', '<span class="gun-tag">WEARING</span>');
    c.prepend(pic);
    if (!own) c.appendChild(dbtn('Buy', sk.price, () => meta.buySkin(sk.id) && sfx.play('perk')));
    else c.appendChild(btn(on ? 'Take off' : 'Wear', null, () => meta.wearSkin(on ? '' : sk.id)));
    ex.appendChild(c);
  }
  const st = storeCard('🎒 Bigger stash', d.stash ? `Done: your stash holds ${meta.gearMax()} items.` : `+${STASH_BONUS} gear slots, forever.`);
  if (!d.stash) st.appendChild(dbtn('Expand', DIAMOND_PRICE.stash, () => meta.buyStash() && sfx.play('buy')));
  ex.appendChild(st);
  body.appendChild(ex);

  body.appendChild(storeHead('Boosts'));
  const bo = document.createElement('div');
  bo.className = 'meta-grid';
  const crate = storeCard('📦 Elite crate', 'One piece of gear, always epic, 1 in 5 legendary.');
  crate.appendChild(
    dbtn('Open', DIAMOND_PRICE.eliteCrate, () => {
      const it = meta.buyEliteCrate();
      if (it) {
        sfx.play('levelup');
        storeMsg = `You got: ${gearDef(it.id)!.icon} ${it.rarity} ${gearDef(it.id)!.name}`;
      } else if (d.gear.length >= meta.gearMax()) storeMsg = 'Your stash is full. Scrap something first.';
    }),
  );
  bo.appendChild(crate);
  const br = storeCard(`🧠 ${BRAIN_BUNDLE} brains`, 'Skip some grinding for guns and training.');
  br.appendChild(dbtn('Buy', DIAMOND_PRICE.brains, () => meta.buyBrains() && sfx.play('buy')));
  bo.appendChild(br);
  const rt = storeCard('👼 Revive token', `Get back up on the death screen. You have ${d.reviveTokens}/${REVIVE_TOKEN_MAX}.`);
  if (d.reviveTokens < REVIVE_TOKEN_MAX) rt.appendChild(dbtn('Buy', DIAMOND_PRICE.reviveToken, () => meta.buyReviveToken() && sfx.play('buy')));
  bo.appendChild(rt);
  const xp = storeCard('⭐ Double XP', `2x XP for your next ${XP_BOOST_RUNS} runs.${d.xpBoost ? ` ${d.xpBoost} runs left.` : ''}`);
  xp.appendChild(dbtn('Buy', DIAMOND_PRICE.xpBoost, () => meta.buyXpBoost() && sfx.play('buy')));
  bo.appendChild(xp);
  body.appendChild(bo);
  const fine = document.createElement('p');
  fine.className = 'sub';
  fine.textContent = 'Diamonds live in your save, like brains. Back it up with the Save tab before switching phones.';
  body.appendChild(fine);
}

// ------------------------------------------------------------------ rewarded ads

let adBusy = false;

/** Shows a rewarded ad. True only if the player watched it to the end. */
async function watchAd(place: AdPlacement): Promise<boolean> {
  if (adBusy) return false;
  adBusy = true;
  sfx.duck(true);
  let r: AdResult = 'unavailable';
  try {
    r = await ads.showRewarded(place);
  } finally {
    sfx.duck(false);
    adBusy = false;
  }
  if (r === 'unavailable') notice('No ad available right now. Try again in a minute.');
  return r === 'rewarded';
}

let noticeT = 0;
function notice(text: string) {
  const n = $('notice');
  n.textContent = text;
  n.classList.remove('hidden');
  clearTimeout(noticeT);
  noticeT = window.setTimeout(() => n.classList.add('hidden'), 3500);
}

/** Game-over offer: watch an ad to double the brains from this run. */
function renderDoubleAd() {
  const b = $<HTMLButtonElement>('over-ad');
  const n = lastRes?.brainsGained ?? 0;
  b.classList.toggle('hidden', doubled || n < 10);
  b.disabled = false;
  b.textContent = `📺 Watch an ad: double your brains, +${n} 🧠`;
}

$('over-ad').addEventListener('click', async () => {
  if (!lastRes || doubled) return;
  const b = $<HTMLButtonElement>('over-ad');
  b.disabled = true;
  if (await watchAd('double')) {
    doubled = true;
    renderCloseGoals(lastRun?.wave ?? 0, game.mode, lastRun?.report);
    meta.addBrains(lastRes.brainsGained);
    sfx.play('levelup');
    showRewards();
    refreshMenu();
  }
  renderDoubleAd();
});

// ------------------------------------------------------------------ revive offer

const REVIVE_SECONDS = 10;
let rvLeft = 0;
let rvTimer = 0;

function offerRevive() {
  rvLeft = REVIVE_SECONDS;
  $('rv-msg').textContent = ads.test && import.meta.env.DEV ? 'Test ads: no ad network connected yet.' : '';
  const by = deathCause(game.lastHitBy)?.by;
  setScene($('revive'), {
    mood: 'death',
    scene: game.snapshot(),
    portrait: killerPic() ?? soldierPic(),
    over: by ? `${by[0].toUpperCase()}${by.slice(1)} got you` : '',
    title: "You're down",
  });
  renderRevive();
  show('revive');
  clearInterval(rvTimer);
  rvTimer = window.setInterval(() => {
    if (adBusy) return; // the clock stops while an ad plays
    rvLeft -= 0.1;
    showReviveClock();
    if (rvLeft <= 0) giveUp();
  }, 100);
}

/** The ring runs down, and every second is a heartbeat. */
function showReviveClock() {
  const s = Math.max(0, Math.ceil(rvLeft - 0.001));
  $('rv-ring').style.strokeDashoffset = String(1 - Math.max(0, rvLeft / REVIVE_SECONDS));
  if ($('rv-left').textContent === String(s)) return;
  $('rv-left').textContent = String(s);
  sfx.play('heart');
  const box = $('revive');
  box.classList.toggle('last', s <= 3);
  box.classList.remove('beat');
  void box.offsetWidth; // so the same animation starts over
  box.classList.add('beat');
}

function renderRevive() {
  const d = meta.data;
  const tok = $<HTMLButtonElement>('rv-token');
  tok.innerHTML = `👼<b>Revive token</b><i>You have ${d.reviveTokens}</i>`;
  tok.disabled = d.reviveTokens <= 0;
  const dia = $<HTMLButtonElement>('rv-dia');
  dia.innerHTML = `💎<b>${DIAMOND_PRICE.reviveNow} diamonds</b><i>You have ${d.diamonds}</i>`;
  dia.disabled = d.diamonds < DIAMOND_PRICE.reviveNow;
  $('rv-left').textContent = '';
  showReviveClock();
}

function revived() {
  clearInterval(rvTimer);
  refreshMenu();
  show(null);
  game.reviveNow();
  clips.pause(false);
}

function giveUp() {
  clearInterval(rvTimer);
  if (!game.awaitingRevive) return;
  show(null);
  game.endRun();
}

$('rv-ad').addEventListener('click', async () => {
  sfx.unlock();
  if (await watchAd('revive')) revived();
  else if (game.awaitingRevive) $('rv-msg').textContent = 'No reward without watching it all. You can still use a token or diamonds.';
});
$('rv-token').addEventListener('click', () => meta.useReviveToken() && revived());
$('rv-dia').addEventListener('click', () => meta.spendDiamonds(DIAMOND_PRICE.reviveNow) && revived());
$('rv-no').addEventListener('click', giveUp);
$('rv-back').addEventListener('click', giveUp);

/** The gun whose upgrade tree is open in the Armory (null = the gun grid). */
let armGun: string | null = null;
const UP_MAX = TRACK_MAX * 4 + 1;

/** Switches between the gun grid and one gun's tree, starting at the top of the screen. */
function openTree(id: string | null) {
  armGun = id;
  setTimeout(() => ($('base').scrollTop = 0));
}

/** One gun's upgrade tree: four tracks and the special. */
function renderUpgrades(body: HTMLElement, id: string) {
  const w = WEAPONS.find((x) => x.id === id)!;
  const u = meta.upgrades(id);
  const head = document.createElement('div');
  head.className = 'up-head';
  head.appendChild(btn('‹ All guns', null, () => openTree(null), 'up-back'));
  head.insertAdjacentHTML(
    'beforeend',
    `${gunCase(w)}<div class="up-stats"><div class="name">${esc(w.name)}</div><div class="sub">Upgrades ${meta.upgradePoints(id)}/${UP_MAX} · green = from upgrades</div>${gunStats(w, tuneWeapon(w, u))}</div>`,
  );
  body.appendChild(head);
  const list = document.createElement('div');
  list.className = 'up-tree';
  TRACKS.forEach((t, i) => {
    const lv = u[i];
    const row = document.createElement('div');
    row.className = `up-row${lv >= TRACK_MAX ? ' maxed' : ''}`;
    const pips = Array.from({ length: TRACK_MAX }, (_, k) => `<i class="${k < lv ? 'on' : ''}${k === SPECIAL_REQ - 1 ? ' req' : ''}"></i>`).join('');
    const now = lv ? esc(t.desc(lv)) : 'Not upgraded';
    const next = lv < TRACK_MAX ? ` <span class="dim">→ next</span> <span class="hud">${esc(t.desc(lv + 1))}</span>` : ' · <span class="hud">MAX</span>';
    row.innerHTML = `<div class="up-ic">${t.icon}</div><div class="up-txt"><div class="name">${esc(t.name)} <small>${lv}/${TRACK_MAX}</small></div><div class="up-pips">${pips}</div><div class="sub">${now}${next}</div></div>`;
    if (lv < TRACK_MAX) row.appendChild(btn('Upgrade', meta.trackCost(id, i), () => meta.buyTrack(id, i) && sfx.play('buy')));
    list.appendChild(row);
  });
  const sp = SPECIALS[id];
  if (sp) {
    const ready = meta.specialReady(id);
    const row = document.createElement('div');
    row.className = `up-row special${u[4] ? ' maxed' : ready ? '' : ' locked'}`;
    const need = u[4] ? 'Unlocked' : ready ? 'Ready to unlock' : `Needs every track at level ${SPECIAL_REQ}`;
    row.innerHTML = `<div class="up-ic">★</div><div class="up-txt"><div class="name">Special: ${esc(sp.name)}</div><div class="sub">${esc(sp.desc)}</div><div class="sub dim">${need}</div></div>`;
    if (!u[4]) {
      const b1 = btn('Unlock', meta.specialCost(id), () => meta.buySpecial(id) && sfx.play('perk'));
      const b2 = dbtn('Unlock', SPECIAL_DIAMONDS, () => meta.buySpecial(id, true) && sfx.play('perk'));
      if (!ready) b1.disabled = b2.disabled = true;
      const bs = document.createElement('div');
      bs.className = 'up-buys';
      bs.append(b1, b2);
      row.appendChild(bs);
    }
    list.appendChild(row);
  }
  body.appendChild(list);
}

function renderBase() {
  for (const b of document.querySelectorAll<HTMLButtonElement>('#base .tabs button')) b.classList.toggle('on', b.dataset.tab === tab);
  $('b-brains').textContent = String(meta.data.brains);
  $('base-title').textContent = tab === 'store' ? 'Shop' : tab[0].toUpperCase() + tab.slice(1);
  $('b-diamonds').textContent = String(meta.data.diamonds);
  const body = $('base-body');
  body.innerHTML = '';
  const d = meta.data;
  if (tab === 'armory' && armGun && d.unlocked.includes(armGun)) renderUpgrades(body, armGun);
  else if (tab === 'armory') {
    armGun = null;
    const lo = document.createElement('p');
    lo.className = 'tag';
    const second = meta.slots() < 2 ? 'Second slot unlocks at level 3.' : '';
    lo.innerHTML = `You start with <b>${d.loadout.slice(0, meta.slots()).map((id) => esc(WEAPONS.find((w) => w.id === id)!.name)).join(' + ')}</b>. ${second || 'Upgrades last forever, also on guns you buy mid-run.'}`;
    body.appendChild(lo);
    if (d.refund) {
      const n = document.createElement('p');
      n.className = 'tag refund';
      n.innerHTML = `Gun Mastery is now the <b>Upgrade Tree</b>. You got back <b class="pink">${d.refund} 🧠</b> to spend however you like.`;
      body.appendChild(n);
      d.refund = 0;
      meta.save();
    }
    const grid = document.createElement('div');
    grid.className = 'meta-grid gun-grid';
    // What you carry, then what you own, then what you can save up for, cheapest first.
    const rank = (w: Gun) => (d.unlocked.includes(w.id) ? (d.loadout.includes(w.id) ? -2 : -1) : (GUN_UNLOCK[w.id] ?? 1e6));
    for (const w of [...WEAPONS].sort((a, b) => rank(a) - rank(b))) {
      const owned = d.unlocked.includes(w.id);
      const pts = meta.upgradePoints(w.id);
      const inLo = owned && d.loadout.slice(0, meta.slots()).includes(w.id);
      const card = document.createElement('div');
      card.className = `meta-card gun-card${owned ? '' : ' locked'}${inLo ? ' equipped' : ''}`;
      const star = meta.upgrades(w.id)[4] ? ' <span class="cyan">★</span>' : '';
      const tags = `${inLo ? '<span class="gun-tag">EQUIPPED</span>' : ''}${pts ? `<span class="gun-tag up">+${pts}</span>` : ''}`;
      card.innerHTML = `${gunCase(w, tags)}<div class="name">${esc(w.name)}${star}</div>${gunStats(w, owned ? tuneWeapon(w, d.upgrades[w.id]) : undefined)}`;
      const buys = document.createElement('div');
      buys.className = 'gun-buys';
      if (!owned && w.exclusive) buys.appendChild(btn('💎 In the Shop', null, () => (tab = 'store')));
      else if (!owned) buys.appendChild(btn('Unlock', GUN_UNLOCK[w.id], () => meta.unlockGun(w.id) && sfx.play('buy')));
      else {
        // The last gun in the loadout can't be taken off.
        if (!inLo || d.loadout.length > 1) buys.appendChild(btn(inLo ? 'Take off' : 'Equip', null, () => meta.equip(w.id)));
        buys.appendChild(btn(pts >= UP_MAX ? 'Upgrades ✔' : 'Upgrade ›', null, () => openTree(w.id), 'up-open'));
      }
      card.appendChild(buys);
      grid.appendChild(card);
    }
    body.appendChild(grid);
  } else if (tab === 'training') {
    const grid = document.createElement('div');
    grid.className = 'meta-grid';
    for (const t of TRAINING) {
      const lv = meta.train(t.id);
      const card = document.createElement('div');
      card.className = `meta-card tr${lv >= t.max ? ' equipped' : ''}`;
      const pips = Array.from({ length: t.max }, (_, i) => `<i${i < lv ? ' class="on"' : ''}></i>`).join('');
      card.innerHTML =
        `<div class="tr-top"><span class="tr-ic">${t.icon}</span><div><div class="name">${esc(t.name)}</div><div class="tr-pips" role="img" aria-label="Level ${lv} of ${t.max}">${pips}</div></div></div>` +
        `<div class="sub">${lv ? `Now: <b>${esc(t.desc(lv))}</b>` : 'Not trained yet'}<br>${lv < t.max ? `Next: <b class="green">${esc(t.desc(lv + 1))}</b>` : 'Maxed out'}</div>`;
      if (lv < t.max) card.appendChild(btn('Train', trainingCost(t, lv), () => meta.buyTraining(t.id) && sfx.play('perk')));
      grid.appendChild(card);
    }
    body.appendChild(grid);
  } else if (tab === 'missions') {
    renderContracts(body, (id) => dbtn('🎲 Swap', DIAMOND_PRICE.reroll, () => meta.rerollMission(id) && sfx.play('buy'), 'reroll'));
  } else if (tab === 'ranks') {
    renderRanks(body, () => tab === 'ranks');
  } else if (tab === 'store') {
    renderStore(body);
  } else if (tab === 'gear') {
    const slots = document.createElement('div');
    slots.className = 'gear-slots';
    for (const slot of ['armor', 'trinket'] as const) {
      const it = d.gear.find((g) => g.uid === d.equipped[slot]);
      const el = document.createElement('div');
      el.className = 'gear-slot';
      el.innerHTML = it
        ? `<span class="tr-ic">${gearDef(it.id)!.icon}</span><div><div class="sub">${slot.toUpperCase()}</div><div class="name" style="color:${RARITY_COLOR[it.rarity]}">${esc(gearDef(it.id)!.name)}</div><div class="sub">${esc(gearDef(it.id)!.desc(gearValue(it)))}</div></div>`
        : `<span class="tr-ic none">${slot === 'armor' ? '🦺' : '🦷'}</span><div><div class="sub">${slot.toUpperCase()}</div><div class="name dim">Empty</div><div class="sub">Kill bosses for loot crates</div></div>`;
      slots.appendChild(el);
    }
    const crate = document.createElement('div');
    crate.className = 'gear-slot';
    crate.innerHTML = '<span class="tr-ic">📦</span><div><div class="sub">SUPPLY CRATE</div><div class="name">Random gear</div></div>';
    crate.lastElementChild!.appendChild(
      btn('Open', CRATE_COST, () => {
        const it = meta.buyCrate();
        if (it) {
          sfx.play(it.rarity === 'legendary' || it.rarity === 'epic' ? 'levelup' : 'power');
          gearMsg = `You got: ${gearDef(it.id)!.icon} ${it.rarity} ${gearDef(it.id)!.name}`;
        }
      }),
    );
    slots.appendChild(crate);
    body.appendChild(slots);
    const p = document.createElement('p');
    p.className = 'tag';
    p.innerHTML = gearMsg ? `<b class="gold">${esc(gearMsg)}</b>` : `Stash ${d.gear.length}/${meta.gearMax()}. Tap Equip to wear it, Scrap to turn it into brains.`;
    gearMsg = '';
    body.appendChild(p);
    const grid = document.createElement('div');
    grid.className = 'meta-grid';
    const sorted = [...d.gear].sort((a, b) => RARITIES.indexOf(b.rarity) - RARITIES.indexOf(a.rarity));
    for (const it of sorted) {
      const g = gearDef(it.id)!;
      const on = d.equipped[g.slot] === it.uid;
      const card = document.createElement('div');
      card.className = `meta-card tr${on ? ' equipped' : ''}`;
      card.style.borderColor = RARITY_COLOR[it.rarity];
      card.innerHTML = `<div class="tr-top"><span class="tr-ic">${g.icon}</span><div><div class="name" style="color:${RARITY_COLOR[it.rarity]}">${esc(g.name)}</div><div class="sub">${it.rarity} ${g.slot}</div></div></div><div class="sub"><b>${esc(g.desc(gearValue(it)))}</b></div>`;
      const acts = document.createElement('div');
      acts.className = 'gun-buys gear-acts';
      acts.appendChild(btn(on ? 'Equipped' : 'Equip', null, () => meta.equipGear(it.uid), on ? 'on' : ''));
      if (!on) acts.appendChild(btn(`Scrap +${SCRAP_VALUE[it.rarity]} 🧠`, null, () => meta.scrapGear(it.uid)));
      card.appendChild(acts);
      grid.appendChild(card);
    }
    body.appendChild(grid);
  } else if (tab === 'badges') {
    const have = new Set(d.badges);
    const p = document.createElement('p');
    p.className = 'tag';
    p.textContent = `${have.size} of ${BADGES.length} badges. Each one pays brains once.`;
    body.appendChild(p);
    const grid = document.createElement('div');
    grid.className = 'badge-grid';
    // What you are closest to comes first, then the rest to earn, then the ones you have.
    const reach = new Map(badgesInReach(d.badges, badgeProgress()).map((x) => [x.def.id, x]));
    const order = [...[...reach.values()].map((x) => x.def), ...BADGES.filter((b) => !have.has(b.id) && !reach.has(b.id)), ...BADGES.filter((b) => have.has(b.id))];
    for (const b of order) {
      const at = reach.get(b.id);
      const el = document.createElement('div');
      el.className = `badge${have.has(b.id) ? ' got' : at ? ' near' : ''}`;
      const from = /^w\d/.test(b.id) ? 'Best' : b.id === 'runs25' || b.id === 'k10k' ? 'So far' : 'Last run';
      el.innerHTML =
        `<div class="bi rs-card ${have.has(b.id) ? 'medal' : 'plate'}"><span class="rs-disc">${b.icon}</span></div><div class="bt"><div class="name">${esc(b.name)}</div><div class="sub">${esc(b.desc)} · ${have.has(b.id) ? '<span class="green">Earned</span>' : `<span class="pink nb">${b.reward} 🧠</span>`}</div>` +
        (at ? `<div class="sub">${from}: <b>${at.n.toLocaleString()}</b> of ${b.goal!.toLocaleString()}</div><i class="ng-bar"><b style="width:${Math.round(at.frac * 100)}%"></b></i>` : '') +
        '</div>';
      grid.appendChild(el);
    }
    body.appendChild(grid);
    const h = document.createElement('p');
    h.className = 'tag';
    h.innerHTML = '<b>Your top runs</b>';
    body.appendChild(h);
    const list = document.createElement('ol');
    list.className = 'rk-list own';
    list.innerHTML = d.records.length
      ? d.records
          .map((r, i) => `<li><i>${i + 1}</i><b>${WaveName(r.mode, r.wave)}</b><span>${esc(MODES.find((m) => m.id === r.mode)?.name ?? r.mode)} · ${esc(mapById(r.map).name)}</span><em>${r.kills.toLocaleString('en-US')} 💀</em><span>${esc(r.day)}</span></li>`)
          .join('')
      : '<li class="rk-none"><span>No runs yet. Go get eaten.</span></li>';
    body.appendChild(list);
  } else {
    const t = d.totals;
    body.innerHTML = `<p class="tag">${t.runs} runs · ${t.kills.toLocaleString()} kills · ${t.bosses} bosses · best wave ${d.best}</p>
      <p class="sub">Your progress is saved on this device. Copy this code somewhere safe to move it to another browser or phone.</p>
      <textarea id="save-code" readonly rows="2"></textarea>
      <div class="row"><button id="save-copy" class="buy">Copy code</button></div>
      <p class="sub">Paste a code here to load it (this replaces your current progress):</p>
      <textarea id="load-code" rows="2"></textarea>
      <div class="row"><button id="save-load" class="buy">Load code</button><span id="save-msg" class="sub"></span></div>`;
    const code = $<HTMLTextAreaElement>('save-code');
    code.value = meta.exportCode();
    $('save-copy').addEventListener('click', () => {
      code.select();
      navigator.clipboard?.writeText(code.value).catch(() => document.execCommand('copy'));
      $('save-msg').textContent = 'Copied.';
    });
    $('save-load').addEventListener('click', () => {
      const ok = meta.importCode($<HTMLTextAreaElement>('load-code').value);
      refreshMenu();
      if (ok) renderBase();
      else $('save-msg').textContent = "That code didn't work.";
    });
  }
}

for (const b of document.querySelectorAll<HTMLButtonElement>('.base-btn, #base .tabs button'))
  b.addEventListener('click', () => {
    sfx.unlock();
    if ($('base').classList.contains('hidden')) openBase(b.dataset.tab!);
    else {
      tab = b.dataset.tab!;
      armGun = null;
      renderBase();
    }
  });
$('today-run').addEventListener('click', () => {
  challenge = null;
  meta.data.mode = 'daily';
  meta.save();
  openModes();
});
$('next-goal').addEventListener('click', () => {
  sfx.unlock();
  sfx.play('ui');
  const t = $('next-goal').dataset.tab;
  if (t) openBase(t);
  else $('play').click();
});
$('base-back').addEventListener('click', () => {
  // Inside a gun's upgrade tree, back returns to the gun grid first.
  if (tab === 'armory' && armGun) {
    armGun = null;
    renderBase();
    return;
  }
  refreshMenu();
  show('menu');
});
/** From the end screen to an HQ tab: the finished run is put away first. */
function leaveResults(to: string) {
  leaveCoop();
  game.newRun();
  game.state = 'menu';
  openBase(to);
}
$('to-base').addEventListener('click', () => leaveResults('armory'));
$('share').addEventListener('click', async () => {
  sharePicture();
  if (!shareCanvas || !lastRun) return;
  let r: SaveOutcome;
  if (showing) {
    const name = showing.label.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    r = await shareFile(showing.blob, `horde-mayhem-${name}.${showing.ext}`, `${showing.label}! ${boast} in Horde Mayhem 🧟 Can you beat it?`);
  } else r = await shareCard(shareCanvas, boast);
  $('share-msg').textContent = saveMessage(r, !!showing);
});

function saveMessage(r: SaveOutcome, video: boolean) {
  if (r === 'shared' || r === 'saved') return r === 'saved' ? 'Saved.' : '';
  if (r === 'declined') return '';
  // Some embeds block both the share sheet and downloads, so point at what still works.
  return video ? "This browser didn't save the clip. Try the game in Chrome on your phone." : 'If nothing downloaded, long-press the image to save it, then post it anywhere.';
}

// ------------------------------------------------------------------ leaderboards

function renderPostScore(s: RunSummary) {
  const box = $('lb-box');
  const board = game.challenge ? '' : boardFor(game.mode, today());
  if (!leaderboardsOn() || !board || s.wave < 1) {
    box.classList.add('hidden');
    return;
  }
  box.classList.remove('hidden');
  const label = board === 'endless' ? 'the Endless leaderboard' : "today's Daily leaderboard";
  box.innerHTML = `<div class="lb-row"><input id="lb-name" maxlength="16" placeholder="Your name" autocomplete="off" /><button id="lb-post" class="buy">🏆 Post wave ${s.wave}</button></div><p id="lb-msg" class="tiny"></p><ol id="lb-list" class="rk-list"></ol>`;
  const nameEl = $<HTMLInputElement>('lb-name');
  nameEl.value = meta.data.player;
  $('lb-post').addEventListener('click', async () => {
    const name = cleanName(nameEl.value);
    if (!name) {
      $('lb-msg').textContent = 'Pick a name first.';
      return;
    }
    meta.data.player = name;
    meta.save();
    const b = $<HTMLButtonElement>('lb-post');
    b.disabled = true;
    $('lb-msg').textContent = 'Posting…';
    try {
      await postScore(board, { name, wave: s.wave, kills: s.kills, map: game.map.id });
      const rows = await topScores(board, 50);
      const rank = rows.findIndex((r) => r.name.toLowerCase() === name.toLowerCase()) + 1;
      $('lb-msg').textContent = rank ? `You're #${rank} on ${label}.` : `Posted to ${label}.`;
      $('lb-list').innerHTML = scoreRows(rows.slice(0, 5), name);
      box.querySelector('.lb-row')!.classList.add('hidden');
    } catch (e) {
      b.disabled = false;
      $('lb-msg').textContent = `Couldn't reach the leaderboard (${lbHint(e)}). Try again in a moment.`;
    }
  });
}

if (!leaderboardsOn()) for (const b of document.querySelectorAll<HTMLElement>('[data-tab="ranks"]')) b.classList.add('hidden');

// ------------------------------------------------------------------ clips on the game-over screen

let showing: Clip | null = null;

function renderClips() {
  const row = $('clip-row');
  row.innerHTML = '';
  const img = $<HTMLImageElement>('share-img');
  const vid = $<HTMLVideoElement>('share-vid');
  if (!clips.clips.length) {
    row.classList.add('hidden');
    return;
  }
  row.classList.remove('hidden');
  const chip = (label: string, on: boolean, click: () => void) => {
    const b = document.createElement('button');
    b.className = `chip${on ? ' on' : ''}`;
    b.textContent = label;
    b.addEventListener('click', click);
    row.appendChild(b);
  };
  chip('🖼 Card', !showing, () => {
    showing = null;
    renderClips();
  });
  for (const c of clips.clips)
    chip(`🎬 ${c.label}`, showing === c, () => {
      showing = c;
      renderClips();
    });
  img.classList.toggle('hidden', !!showing);
  vid.classList.toggle('hidden', !showing);
  if (showing && vid.src !== showing.url) {
    vid.src = showing.url;
    void vid.play().catch(() => {});
  } else if (!showing) vid.pause();
  $('share').textContent = showing ? '📤 Share this clip' : '📤 Share your run';
  $('share-msg').textContent = '';
}

$('challenge-btn').addEventListener('click', async () => {
  if (!lastRun) return;
  const c: Challenge = { mode: game.challenge?.mode ?? game.mode, map: game.map.id, muts: [...game.mutators].filter((m) => MUTATORS.some((x) => x.id === m)), wave: lastRun.wave, kills: lastRun.kills };
  const code = challengeCode(c);
  const link = challengeLink(code);
  const where = `${mapById(c.map).name}${c.mode === 'endless' ? '' : ` (${MODES.find((m) => m.id === c.mode)!.name})`}`;
  const text = link.includes('#c=')
    ? `I reached ${waveName(c.mode, c.wave)} on ${where} in Horde Mayhem 🧟 Beat it: ${link}`
    : `I reached ${waveName(c.mode, c.wave)} on ${where} in Horde Mayhem 🧟 Beat it: open ${link} and enter challenge code ${code}`;
  $('challenge-out').classList.remove('hidden');
  $<HTMLInputElement>('challenge-code').value = code;
  try {
    if (navigator.share) {
      await navigator.share({ text });
      return;
    }
  } catch (e) {
    if ((e as Error).name === 'AbortError') return;
  }
  try {
    await navigator.clipboard.writeText(text);
    $('share-msg').textContent = 'Challenge copied. Paste it to a friend.';
  } catch {
    $('share-msg').textContent = 'Send your friend this code:';
  }
});

function goFullscreen() {
  if (!input.touchMode) return;
  try {
    const el = document.documentElement;
    if (!document.fullscreenElement && el.requestFullscreen) {
      el.requestFullscreen()
        .then(() => (screen.orientation as unknown as { lock?: (o: string) => Promise<void> }).lock?.('landscape'))
        .catch(() => {});
    }
  } catch {
    /* not allowed here, play windowed */
  }
}

function runLabel() {
  const m = MODES.find((x) => x.id === game.mode)!;
  const muts = MUTATORS.filter((x) => game.mutators.has(x.id)).map((x) => x.name);
  return [m.name, ...(game.danger ? [`Danger ${game.danger}`] : []), game.map.name, ...muts].join(' · ');
}

// ------------------------------------------------------------------ mode & map picker

function openModes() {
  sfx.unlock();
  peek = '';
  $('ch-row').classList.add('hidden');
  renderModes();
  show('modes');
}

/** A locked map the player tapped to look at. */
let peek = '';

const byUnlock = () => [...MAPS].sort((a, b) => a.unlock - b.unlock);

/** Shows a map's picture on the stage; a new one fades in over the old one. */
function stagePic(id: string, locked: boolean, box = $('ms-pics')) {
  box.classList.toggle('locked', locked);
  if (!locked) prepare(id);
  if (box.dataset.map === id) return;
  box.dataset.map = id;
  const old = [...box.children];
  const im = new Image();
  im.alt = '';
  im.onload = () => {
    if (box.dataset.map !== id) return;
    box.appendChild(im);
    setTimeout(() => old.forEach((o) => o.remove()), 450);
  };
  im.src = mapPicture(id);
}

function renderModes() {
  const d = meta.data;
  const cards = $('mode-cards');
  cards.innerHTML = '';
  for (const m of MODES) {
    if (m.hidden) continue;
    const locked = d.level < m.unlock;
    const b = document.createElement('button');
    b.className = `ms-mode${d.mode === m.id && !challenge ? ' on' : ''}`;
    b.disabled = locked;
    const best = d.bests[m.id] ? `Best: ${waveName(m.id, d.bests[m.id])}` : m.id === 'campaign' ? `${Object.keys(d.campaign).length} of ${OPS.length} done` : 'Not played yet';
    b.innerHTML = `<span class="mi">${m.icon}</span><span class="mt"><b>${esc(m.name)}</b><small>${locked ? `Unlocks at level ${m.unlock}` : best}</small></span>`;
    b.addEventListener('click', () => {
      challenge = null;
      peek = '';
      d.mode = m.id;
      meta.save();
      game.configure(m.id);
      renderModes();
    });
    cards.appendChild(b);
  }
  const row = $('map-row');
  row.innerHTML = '';
  row.classList.remove('hidden');
  $('danger-row').classList.add('hidden');
  $('ms-extra').replaceChildren();
  const name = $('ms-name');
  const info = $('mode-info');
  const start = $<HTMLButtonElement>('start');
  start.disabled = false;
  start.textContent = 'START';
  if (challenge) {
    const c = challenge;
    const muts = c.muts.map((id) => MUTATORS.find((x) => x.id === id)!.name);
    row.classList.add('hidden');
    stagePic(c.map, false);
    name.textContent = `Beat ${waveName(c.mode, c.wave)}`;
    info.innerHTML = `<p><b>⚔ Challenge</b> on ${esc(mapById(c.map).name)}, ${esc(MODES.find((m) => m.id === c.mode)!.name)}${muts.length ? `<br>${esc(muts.join(', '))}` : ''}</p><button id="ch-clear" class="ms-code">Cancel</button>`;
    $('ch-clear').addEventListener('click', () => {
      challenge = null;
      game.configure(d.mode);
      renderModes();
    });
  } else if (d.mode === 'campaign') {
    if (!meta.opUnlocked(opPick)) opPick = 0;
    OPS.forEach((op, i) => {
      const open = meta.opUnlocked(i);
      const b = document.createElement('button');
      b.className = `ms-map op${opPick === i ? ' on' : ''}${open ? '' : ' locked'}`;
      b.disabled = !open;
      b.setAttribute('aria-label', op.name);
      b.innerHTML = `${mapPic(op.map)}<b>${i + 1}</b><span>${open ? stars(d.campaign[op.id] ?? 0) : '🔒'}</span>`;
      b.addEventListener('click', () => {
        opPick = i;
        renderModes();
      });
      row.appendChild(b);
    });
    const op = OPS[opPick];
    const guns = op.guns.map((g) => WEAPONS.find((w) => w.id === g)?.name ?? g).join(' + ');
    stagePic(op.map, false);
    name.textContent = op.name;
    info.innerHTML =
      `<p class="ms-brief">“${esc(op.brief)}”</p>` +
      `<p>🎯 ${esc(goalText(op.goal))}${d.campaign[op.id] ? '' : ` · +${op.reward} 🧠`}<br>⭐ ${esc(star3Text(op.star3))}</p>` +
      `<p class="ms-kit">${op.guns.map(gunPic).join('')}${(op.kit ?? []).map(hudPicEl).join('')}${[...new Set(op.perks)].map((id) => perkPic(id)).join('')}</p>` +
      `<p>${esc(guns)}${op.gunLevel > 1 ? ` <b class="gold">Lv${op.gunLevel}</b>` : ''}</p>` +
      (vestOf(op) < 1 ? `<p><b class="gold">🛡️ Command sent a better vest: ${vestLine(op)}</b></p>` : '');
  } else if (d.mode === 'daily') {
    const ds = dailySetup();
    const muts = ds.mutators.map((id) => MUTATORS.find((x) => x.id === id)!);
    const played = d.daily.day === today() ? d.daily : { best: 0, runs: 0 };
    row.classList.add('hidden');
    stagePic(ds.map, false);
    name.textContent = mapById(ds.map).name;
    info.innerHTML =
      `<p>The same run for everyone, new every day.</p>` +
      muts.map((x) => `<p class="ms-mut"><b>${esc(x.name)}</b> ${esc(x.desc)}</p>`).join('') +
      `<p><b class="gold">${played.runs ? `Your best today: wave ${played.best}` : 'First run today pays +50 🧠'}</b></p>`;
  } else {
    const cur = mapById(peek || d.map);
    const locked = d.level < cur.unlock;
    stagePic(cur.id, locked);
    name.textContent = cur.name;
    info.innerHTML = `<p>${esc(cur.desc)}</p>${locked ? `<p><b class="gold">🔒 Unlocks at level ${cur.unlock}</b></p>` : `<p>${d.mode === 'bossrush' ? `${esc(MODES.find((m) => m.id === d.mode)!.desc)}<br>Pick ${DRAFT} perks and shop before the first one.` : d.mode === 'hardcore' ? '' : esc(MODES.find((m) => m.id === d.mode)!.desc)}</p>`}`;
    if (!locked && d.mode === 'bossrush') renderBosses(cur.boss);
    if (!locked && d.mode === 'hardcore') renderRules();
    if (locked) {
      start.disabled = true;
      start.textContent = `🔒 LEVEL ${cur.unlock}`;
    }
    for (const mp of byUnlock()) {
      const shut = d.level < mp.unlock;
      const b = document.createElement('button');
      b.className = `ms-map named${cur.id === mp.id ? ' on' : ''}${shut ? ' locked' : ''}`;
      b.setAttribute('aria-label', mp.name + (shut ? `, unlocks at level ${mp.unlock}` : ''));
      b.innerHTML = `${mapPic(mp.id)}<b>${mapNick(mp.id)}</b>${shut ? `<span>🔒 ${mp.unlock}</span>` : ''}`;
      b.addEventListener('click', () => {
        challenge = null;
        peek = shut ? mp.id : '';
        if (!shut) {
          d.map = mp.id;
          meta.save();
          game.configure(d.mode);
        }
        renderModes();
      });
      row.appendChild(b);
    }
    if (d.mode === 'endless' && !locked) renderDanger();
  }
}

/** Boss Rush: who is waiting, in the order they come, and how many of them you have beaten in one go. */
function renderBosses(home?: ZombieKind) {
  const done = beaten(meta.data.bests.bossrush ?? 0, meta.data.badges.includes('rush7'));
  $('ms-extra').replaceChildren(
    ...bossesOn(home).map((kind, i) => {
      const el = foeTile(kind);
      el.classList.toggle('done', i < done);
      el.classList.toggle('next', i === done);
      el.title = BOSS_NAMES[kind]!;
      el.insertAdjacentHTML('beforeend', `<b>${i < done ? '✓' : i + 1}</b>`);
      return el;
    }),
  );
}

/** Hardcore: what is different, at a glance. */
function renderRules() {
  const rules: [string, string, boolean][] = [
    [hudPicEl('medkit'), 'No medkits', true],
    ['👼', 'No second chance', true],
    ['🚁', 'Chopper every 5 waves', false],
    ['🧠', 'Brains x2', false],
  ];
  $('ms-extra').innerHTML = rules.map(([pic, text, no]) => `<span class="ms-rule${no ? ' no' : ''}"><i>${pic}</i>${text}</span>`).join('');
}

/** The danger level this run opened, for the game over screen. */
let dangerOpened = 0;

/** Endless only: the danger ladder under the maps. */
function renderDanger() {
  const box = $('danger-row');
  box.classList.remove('hidden');
  box.innerHTML = '<span class="dg-label">DANGER</span>';
  for (let i = 0; i <= MAX_DANGER; i++) {
    const b = document.createElement('button');
    const locked = i > danger.open;
    b.className = `dg-chip${i === danger.pick ? ' on' : ''}`;
    b.disabled = locked;
    b.textContent = locked ? '🔒' : i ? String(i) : 'OFF';
    b.setAttribute('aria-label', i ? `Danger ${i}` : 'Danger off');
    b.addEventListener('click', () => {
      sfx.play('ui');
      danger.pick = i;
      game.configure('endless');
      renderModes();
    });
    box.appendChild(b);
  }
  const text = document.createElement('span');
  text.className = 'dg-text';
  const p = danger.pick;
  const next = danger.open < MAX_DANGER ? `Beat wave ${DANGER_GATE}${danger.open ? ` on danger ${danger.open}` : ''} to open danger ${danger.open + 1}` : 'Every level is open';
  text.innerHTML = p ? `<b>+${Math.round(p * DANGER_PAY * 100)}% 🧠</b> ${DANGERS.slice(0, p).map((x) => esc(x.desc)).join(' · ')}` : next;
  box.appendChild(text);
}

function startRun() {
  sfx.unlock();
  goFullscreen();
  const d = meta.data;
  // Fall back if a saved choice is no longer unlocked (e.g. after loading a save code).
  if (d.level < (MODES.find((m) => m.id === d.mode)?.unlock ?? 1)) d.mode = 'endless';
  if (d.level < mapById(d.map).unlock) d.map = 'lot';
  if (d.mode === 'campaign' && !challenge) {
    startOp(opPick);
    return;
  }
  const map = challenge ? challenge.map : d.mode === 'daily' ? dailySetup().map : d.map;
  const name = MODES.find((m) => m.id === (challenge?.mode ?? d.mode))!.name;
  const mode = challenge ? `Challenge · ${name}` : d.mode === 'endless' && danger.pick ? `${name} · danger ${danger.pick}` : name;
  void deploy({ map, mode, ...mapWork(map, (challenge?.mode ?? d.mode) === 'bossrush' ? 10 : 1), go: beginRun });
}

function beginRun() {
  const d = meta.data;
  abandonSave();
  if (challenge) {
    game.configure(challenge.mode, challenge);
    game.modeLabel = `CHALLENGE · ${MODES.find((m) => m.id === challenge!.mode)!.name.toUpperCase()}`;
  } else {
    game.configure(d.mode);
    game.modeLabel = d.mode === 'endless' ? (game.danger ? `DANGER ${game.danger}` : '') : MODES.find((m) => m.id === d.mode)!.name.toUpperCase();
  }
  runBadges = [];
  game.newRun();
  track('run', 'start', game.mode, game.map.id);
  ftue('02 start run');
  show(null);
  clips.start();
  if (game.mode === 'bossrush') {
    // The draft and the shop come first.
    clips.pause(true);
    afterClear();
  } else game.startWave();
}

/** Analytics for a finished run: how it ended, how far, how long, and what killed them. */
function trackRunEnd(s: RunSummary) {
  const where = game.op ? game.op.id : game.map.id;
  if (s.report.extracted) trackValue(s.wave, 'run', 'extracted', game.mode);
  else {
    progress('fail', game.mode, where, Math.max(1, s.wave), s.kills);
    trackValue(s.wave, 'run', 'death', game.mode, game.lastHitBy || 'unknown');
  }
  trackValue(s.wave, 'run', 'wave reached', game.mode);
  trackValue(Math.round(s.time / 6) / 10, 'run', 'minutes', game.mode);
  ftue(s.report.extracted ? '08 first run extracted' : '08 first run over');
}

function acceptChallenge(code: string) {
  const c = parseChallenge(code);
  if (!c) return false;
  challenge = c;
  game.configure(c.mode, c);
  return true;
}

$('ch-open').addEventListener('click', () => {
  if (!$('ch-row').classList.toggle('hidden')) $('ch-code').focus();
});
$('ch-go').addEventListener('click', () => {
  const ok = acceptChallenge($<HTMLInputElement>('ch-code').value);
  $<HTMLInputElement>('ch-code').value = '';
  if (ok) renderModes();
  else $('mode-info').textContent = "That challenge code didn't work.";
});

// Opened from a challenge link: go straight to the fight picker.
{
  const m = location.hash.match(/c=(HM[A-Za-z0-9_-]+)/);
  if (m && acceptChallenge(m[1])) {
    history.replaceState(null, '', location.pathname + location.search);
    renderModes();
    show('modes');
  }
}


// ------------------------------------------------------------------ online co-op

let room: Room | null = null;
let squad: { id: string; name: string; slot: number }[] = [];
let coopMap = 'lot';
const ready = new Set<string>();
let hostReady = false;

function openCoop(code = '') {
  sfx.unlock();
  $<HTMLInputElement>('co-name').value = meta.data.player || '';
  if (code) $<HTMLInputElement>('co-code').value = code;
  setCoopMsg(isFramed() ? '' : code ? 'Pick a name and tap Join.' : '');
  renderCoop();
  show('coop');
}

function setCoopMsg(t: string) {
  $('co-msg').textContent = t;
}

function coopName() {
  const n = cleanName($<HTMLInputElement>('co-name').value) || 'Survivor';
  meta.data.player = n;
  meta.save();
  return n;
}

function renderCoop() {
  if (isFramed()) {
    // Embeds block the connection co-op needs, so point at the real site.
    $('co-pick').innerHTML = `<p class="tag">Co-op needs the full game. Open <a href="${LIVE_URL}" target="_blank" rel="noopener">${LIVE_URL.replace('https://', '')}</a> on each phone.</p>`;
    $('co-who').classList.add('hidden');
    return;
  }
  const r = room;
  $('co-pick').classList.toggle('hidden', !!r);
  $('co-room').classList.toggle('hidden', !r);
  $('co-who').classList.toggle('hidden', !!r);
  $('co-back').querySelector('.back-label')!.textContent = r ? 'LEAVE' : 'BACK';
  $('co-start').classList.toggle('hidden', !r?.isHost);
  if (!r) return;
  $('co-codeview').textContent = r.code;
  const list = $('co-players');
  list.innerHTML = '';
  for (const p of squad) {
    const li = document.createElement('li');
    li.style.borderLeftColor = SUITS[p.slot]?.[2] ?? '#888';
    li.textContent = p.name;
    const tag = document.createElement('span');
    const link = r.isHost && p.id !== r.me ? r.linkOf(p.id) : '';
    tag.textContent = [p.slot === 0 ? 'host' : '', p.id === r.me ? 'you' : '', link === 'relay' ? 'slow link' : ''].filter(Boolean).join(' · ');
    li.appendChild(tag);
    list.appendChild(li);
  }
  for (let i = squad.length; i < MAX_SQUAD; i++) {
    const li = document.createElement('li');
    li.className = 'free';
    li.textContent = 'Open spot';
    list.appendChild(li);
  }
  const map = mapById(coopMap);
  stagePic(map.id, false, $('co-pics'));
  $('co-map').textContent = map.name;
  $('co-info').innerHTML = `<p>${esc(map.desc)}</p>${r.isHost ? '' : '<p><b class="gold">The host picks the map and starts the game.</b></p>'}`;
  const maps = $('co-maps');
  maps.innerHTML = '';
  maps.classList.toggle('hidden', !r.isHost);
  for (const mp of r.isHost ? byUnlock() : []) {
    const locked = meta.data.level < mp.unlock;
    const b = document.createElement('button');
    b.className = `ms-map named${coopMap === mp.id ? ' on' : ''}${locked ? ' locked' : ''}`;
    b.disabled = locked;
    b.setAttribute('aria-label', mp.name);
    b.innerHTML = `${mapPic(mp.id)}<b>${mapNick(mp.id)}</b>${locked ? `<span>🔒 ${mp.unlock}</span>` : ''}`;
    b.addEventListener('click', () => {
      coopMap = mp.id;
      r.broadcast({ t: 'lobby', pl: squad, map: coopMap });
      renderCoop();
    });
    maps.appendChild(b);
  }
  const start = $<HTMLButtonElement>('co-start');
  start.disabled = squad.length < 2;
  start.textContent = squad.length < 2 ? 'WAITING…' : `START (${squad.length})`;
}

function wireRoom(r: Room) {
  room = r;
  r.onmsg = onRoomMsg;
  r.onpeers = hostPeersChanged;
  r.onclose = (why) => {
    if (room !== r) return;
    room = null;
    squad = [];
    const midRun = game.net && (game.state === 'playing' || game.state === 'paused' || game.state === 'between');
    if (midRun) {
      game.toast(why || 'Disconnected');
      game.endRun();
    } else if (game.state === 'over') coopOverButtons();
    else {
      game.leaveSquad();
      setCoopMsg(why);
      renderCoop();
    }
  };
}

function leaveCoop() {
  const r = room;
  room = null;
  squad = [];
  r?.close();
  game.leaveSquad();
  ready.clear();
  hostReady = false;
}

function hostPeersChanged() {
  const r = room;
  if (!r?.isHost) return;
  const ids = [...r.peers.keys()];
  for (const p of squad) if (p.id !== r.me && !ids.includes(p.id) && game.net) game.dropAlly(p.id);
  squad = squad.filter((p) => p.id === r.me || ids.includes(p.id));
  for (const id of ids) {
    if (squad.some((p) => p.id === id)) continue;
    const used = new Set(squad.map((p) => p.slot));
    squad.push({ id, name: r.peers.get(id)!.name, slot: [1, 2, 3].find((s) => !used.has(s)) ?? 1 });
  }
  r.broadcast({ t: 'lobby', pl: squad, map: coopMap });
  if (!$('coop').classList.contains('hidden')) renderCoop();
  tryNextWave();
  if (game.state === 'over') coopOverButtons();
}

function onRoomMsg(from: string, m: NetMsg) {
  const r = room;
  if (!r) return;
  if (!r.isHost && (m.t === 'lobby' || m.t === 'start')) {
    squad = (m.pl as typeof squad) ?? [];
    coopMap = String(m.map ?? 'lot');
    if (m.t === 'start') beginCoopRun();
    else if (!$('coop').classList.contains('hidden')) renderCoop();
    return;
  }
  if (r.isHost && m.t === 'ready') {
    ready.add(from);
    tryNextWave();
    return;
  }
  game.netRecv(from, m);
  if (m.t === 'wave' && !r.isHost) {
    $<HTMLButtonElement>('next-wave').disabled = false;
    $('wait-msg').textContent = '';
    show(null);
    clips.pause(false);
  }
}

function tryNextWave() {
  if (!room?.isHost || !hostReady || game.state !== 'between') return;
  const waiting = game.allies.filter((a) => !ready.has(a.id));
  if (waiting.length) {
    $('wait-msg').textContent = `Waiting for ${waiting.map((a) => a.name).join(', ')}…`;
    return;
  }
  ready.clear();
  hostReady = false;
  $<HTMLButtonElement>('next-wave').disabled = false;
  $('wait-msg').textContent = '';
  show(null);
  game.startWave();
  clips.pause(false);
}

/** Host: everyone in the room starts a run together. */
function coopStart() {
  const r = room;
  if (!r?.isHost || !r.peers.size) return;
  r.open = false;
  r.broadcast({ t: 'start', pl: squad, map: coopMap });
  beginCoopRun();
}

function beginCoopRun() {
  const r = room;
  if (!r) return;
  abandonSave();
  sfx.unlock();
  goFullscreen();
  game.setSquad(r.isHost ? 'host' : 'client', r.me, squad);
  game.netSend = (to, m, fast) => {
    if (!room) return;
    if (to) room.send(to, m, fast);
    else room.broadcast(m, fast);
  };
  challenge = null;
  game.mode = 'coop';
  game.challenge = null;
  game.mutators = new Set();
  game.setMap(coopMap);
  game.modeLabel = `CO-OP · ${squad.length} PLAYERS`;
  runBadges = [];
  ready.clear();
  hostReady = false;
  $<HTMLButtonElement>('next-wave').disabled = false;
  $('wait-msg').textContent = '';
  game.newRun();
  show(null);
  if (r.isHost) game.startWave();
  else game.state = 'playing';
  clips.start();
}

function coopOverButtons() {
  const again = $<HTMLButtonElement>('again');
  again.disabled = false;
  if (!game.net) again.textContent = 'PLAY AGAIN';
  else if (room?.isHost && room.peers.size) again.textContent = 'PLAY AGAIN (SQUAD)';
  else if (room && !room.isHost) {
    again.textContent = 'WAITING FOR HOST…';
    again.disabled = true;
  } else again.textContent = 'BACK TO MENU';
}

$('coop-btn').addEventListener('click', () => openCoop());
$('co-host').addEventListener('click', async () => {
  const name = coopName();
  setCoopMsg('Opening a room…');
  $<HTMLButtonElement>('co-host').disabled = true;
  try {
    const r = await Room.host(name);
    wireRoom(r);
    squad = [{ id: r.me, name, slot: 0 }];
    coopMap = meta.data.level >= mapById(meta.data.map).unlock ? meta.data.map : 'lot';
    setCoopMsg('Send your friends the code, then start when everyone is in.');
  } catch {
    setCoopMsg("Couldn't reach the co-op server. Check your connection and try again.");
  }
  $<HTMLButtonElement>('co-host').disabled = false;
  renderCoop();
});
$('co-join').addEventListener('click', async () => {
  const code = $<HTMLInputElement>('co-code').value.trim().toUpperCase();
  if (!/^[A-Z]{4}$/.test(code)) {
    setCoopMsg('Room codes are 4 letters.');
    return;
  }
  const name = coopName();
  setCoopMsg('Joining…');
  $<HTMLButtonElement>('co-join').disabled = true;
  try {
    const r = await Room.join(code, name);
    wireRoom(r);
    squad = [];
    setCoopMsg('You are in. Waiting for the host to start…');
  } catch (e) {
    const msg = (e as Error).message;
    setCoopMsg(/^(No game|That game)/.test(msg) ? msg : "Couldn't reach the co-op server. Check your connection and try again.");
  }
  $<HTMLButtonElement>('co-join').disabled = false;
  renderCoop();
});
$('co-code').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') $('co-join').click();
});
$('co-start').addEventListener('click', coopStart);
$('co-back').addEventListener('click', () => {
  if (room) {
    leaveCoop();
    setCoopMsg('');
    renderCoop();
  } else show('menu');
});
$('co-share').addEventListener('click', async () => {
  if (!room) return;
  const link = `${isFramed() ? LIVE_URL : location.origin + location.pathname}#join=${room.code}`;
  const text = `Join my Horde Mayhem co-op game 🧟 Room code ${room.code}: ${link}`;
  try {
    if (navigator.share) {
      await navigator.share({ text });
      return;
    }
  } catch (e) {
    if ((e as Error).name === 'AbortError') return;
  }
  try {
    await navigator.clipboard.writeText(text);
    setCoopMsg('Invite copied. Paste it to your friends.');
  } catch {
    setCoopMsg(`Tell your friends the code: ${room.code}`);
  }
});
// The lobby shows who is on a slow (relayed) link; refresh it while it's open.
setInterval(() => {
  if (room && !$('coop').classList.contains('hidden')) renderCoop();
}, 1500);
// Opened from an invite link: go straight to the co-op screen with the code filled in.
{
  const m = location.hash.match(/join=([A-Za-z]{4})/);
  if (m) {
    history.replaceState(null, '', location.pathname + location.search);
    openCoop(m[1].toUpperCase());
  }
}

// Back from Stripe Checkout (or just opening the game): add any diamonds the server says are paid for.
async function claimPurchases() {
  const n = await pay.claim(meta.data.buyer);
  if (!n) return;
  meta.addDiamonds(n);
  refreshMenu();
  if (!$('base').classList.contains('hidden')) renderBase();
  notice(`+${n.toLocaleString()} 💎 from your purchase. Thank you!`);
  sfx.play('levelup');
}
{
  const q = new URLSearchParams(location.search);
  if (q.has('paid') || q.has('canceled')) {
    if (q.has('canceled')) notice('Purchase cancelled. No money was taken.');
    q.delete('paid');
    q.delete('canceled');
    history.replaceState(null, '', location.pathname + (q.toString() ? `?${q}` : '') + location.hash);
  }
  void claimPurchases();
  setTimeout(() => void claimPurchases(), 6000); // the webhook can land a few seconds after the redirect
}

refreshMenu();
// A brand-new player goes straight into a run: five modes, seven maps and a code box are a lot to read before the first shot.
$('play').addEventListener('click', () => (meta.data.totals.runs === 0 && !challenge ? startRun() : openModes()));
$('start').addEventListener('click', startRun);
$('modes-back').addEventListener('click', () => show('menu'));
$('again').addEventListener('click', () => {
  if (game.net) {
    if (room?.isHost && room.peers.size) coopStart();
    else {
      leaveCoop();
      game.newRun();
      game.state = 'menu';
      refreshMenu();
      show('menu');
    }
    return;
  }
  if (opAfter) {
    startOp(opAfter.next);
    return;
  }
  startRun();
});
$('breather-go').addEventListener('click', () => {
  sfx.play('ui');
  hideBreather();
  $('next-wave').click();
});
$('breather-shop').addEventListener('click', () => {
  sfx.play('ui');
  showShop();
});
$('next-wave').addEventListener('click', () => {
  sfx.unlock();
  if (room && game.net) {
    // Co-op: the next wave starts once the whole squad is ready.
    $<HTMLButtonElement>('next-wave').disabled = true;
    if (room.isHost) {
      hostReady = true;
      tryNextWave();
    } else {
      room.broadcast({ t: 'ready' });
      $('wait-msg').textContent = 'Waiting for the squad…';
    }
    return;
  }
  show(null);
  game.startWave();
  clips.pause(false);
});
$('extract-go').addEventListener('click', () => {
  sfx.play('ui');
  trackValue(game.wave, 'extract', 'bank', game.haulMult());
  show(null);
  game.extract();
});
$('extract-stay').addEventListener('click', () => {
  sfx.play('ui');
  trackValue(game.wave, 'extract', 'stay', game.haulMult());
  game.passChopper();
  game.toast(`🚁 Chopper waved off · haul ×${game.haulMult()} next time`);
  afterClear();
});
for (const id of ['perks', 'shop', 'extract'])
  $(`${id}-back`).addEventListener('click', () => {
    pausedFrom = id;
    show('pause');
  });
$('resume').addEventListener('click', () => {
  sfx.unlock();
  if (pausedFrom) {
    if (pausedFrom === 'breather') showBreather(Math.max(2, breatherT));
    else show(pausedFrom);
    pausedFrom = null;
    return;
  }
  show(null);
  game.resume();
  clips.pause(false);
});
$('pause-back').addEventListener('click', () => $('resume').click());
$('over-back').addEventListener('click', () => {
  leaveCoop();
  game.newRun();
  game.state = 'menu';
  refreshMenu();
  show('menu');
});
// Escape works like the on-screen back button of whichever screen is open.
window.addEventListener('keydown', (e) => {
  if (/^[1-3]$/.test(e.key) && !$('perks').classList.contains('hidden')) {
    perkKey(e.key);
    input.clearPressed(); // it picked a card, not a gun
  }
  const open = openScreen();
  if (!open) return;
  // The arrow keys walk from button to button, and Enter presses the one in the frame.
  const way = /^Arrow(Up|Down|Left|Right)$/.exec(e.key)?.[1].toLowerCase() as 'up' | undefined;
  if (e.key === 'Tab') pad.frame.show();
  if (way && !(e.target as HTMLElement).matches('input:not([type=range])')) {
    e.preventDefault();
    if (pad.frame.show()) pad.frame.go(way);
  }
  if (e.key !== 'Escape') return;
  open.querySelector<HTMLButtonElement>('.topbar .back-btn')?.click();
  input.clearPressed(); // so the game does not also read this Escape as "pause" right after resuming
});
$('continue').addEventListener('click', continueRun);
$('save-exit').addEventListener('click', () => {
  const s = currentSave();
  if (!s || !writeSave(s)) {
    $('save-note').textContent = "Couldn't save on this device (storage is blocked).";
    return;
  }
  pausedFrom = null;
  clips.stop();
  refreshMenu();
  game.newRun();
  game.state = 'menu';
  show('menu');
});
$('quit').addEventListener('click', () => {
  if (game.wave > 0) trackValue(game.wave, 'run', 'quit', game.mode);
  clearSave();
  pausedFrom = null;
  clips.stop();
  // Quitting still banks XP, brains and mission progress (but walking out without the chopper costs half the haul).
  game.forfeitHaul();
  if (game.wave > 0) meta.finishRun(game.summary().report, game.mode, game.map.id, game.challenge, game.danger);
  leaveCoop();
  refreshMenu();
  game.newRun();
  game.state = 'menu';
  show('menu');
});
// Phones held upright: the rotate card covers the screen (CSS), and a running fight pauses behind it.
const portrait = window.matchMedia('(orientation: portrait) and (pointer: coarse)');
portrait.addEventListener('change', () => {
  if (portrait.matches) game.pause();
});
document.addEventListener('visibilitychange', () => {
  // Phones kill background tabs: keep a save so the run can be continued if this one never comes back.
  if (document.hidden) {
    const s = currentSave();
    if (s) writeSave(s);
  }
  if (document.hidden && game.wave > 0 && (game.state === 'playing' || game.state === 'paused' || game.state === 'between')) trackValue(game.wave, 'run', 'left app', game.mode);
  if (document.hidden) game.pause();
});
// Touch aim assist, remembered per device.
try {
  game.aimAssist = localStorage.getItem('horde-aimassist') !== '0';
} catch {
  /* storage blocked: keep the default */
}
function setAimAssist(on: boolean) {
  game.aimAssist = on;
  try {
    localStorage.setItem('horde-aimassist', on ? '1' : '0');
  } catch {
    /* storage blocked */
  }
}
sfx.setVolumes(settings.music / 100, settings.sfx / 100);

// ---------------------------------------------------------------- settings screen
/** Screen the settings were opened from (title menu or pause), so Back returns there. */
let settingsFrom = 'menu';
function openSettings(from: string) {
  settingsFrom = from;
  renderSettings();
  show('settings');
  $('settings').scrollTop = 0;
}
$('settings-btn').addEventListener('click', () => openSettings('menu'));
$('settings2').addEventListener('click', () => openSettings('pause'));
$('settings-back').addEventListener('click', () => show(settingsFrom));
$('set-reset').addEventListener('click', () => {
  setSetting('music', 100);
  setSetting('sfx', 100);
  setSetting('quality', 'auto');
  setSetting('shake', true);
  setSetting('buttonSize', 'normal');
  setSetting('leftHanded', false);
  sfx.setVolumes(1, 1);
  sfx.setMuted(false);
  setAimAssist(true);
  setSwarm(true);
  game.applyQuality();
  renderSettings();
});

type Choice = { label: string; on: boolean; pick: () => void };
function segRow(name: string, hint: string, choices: Choice[]) {
  const row = document.createElement('div');
  row.className = 'set-row';
  row.innerHTML = `<div class="set-name">${name}<span class="set-hint">${hint}</span></div><div class="seg"></div>`;
  const seg = row.querySelector('.seg')!;
  for (const c of choices) {
    const b = document.createElement('button');
    b.textContent = c.label;
    b.className = c.on ? 'on' : '';
    b.setAttribute('aria-pressed', String(c.on));
    b.addEventListener('click', () => {
      c.pick();
      renderSettings();
    });
    seg.appendChild(b);
  }
  return row;
}
function sliderRow(name: string, value: number, set: (v: number) => void, test: () => void) {
  const row = document.createElement('div');
  row.className = 'set-row';
  row.innerHTML = `<div class="set-name">${name}<b class="set-val">${value}%</b></div><input type="range" class="set-range" min="0" max="100" step="5" aria-label="${name}" />`;
  const r = row.querySelector<HTMLInputElement>('input')!;
  const val = row.querySelector('.set-val')!;
  const paint = () => r.style.setProperty('--fill', `${r.value}%`);
  r.value = String(value);
  paint();
  r.addEventListener('input', () => {
    val.textContent = `${r.value}%`;
    paint();
    set(Number(r.value));
  });
  r.addEventListener('change', test);
  return row;
}
function linkRow(name: string, hint: string, el: HTMLElement) {
  const row = document.createElement('div');
  row.className = 'set-row';
  row.innerHTML = `<div class="set-name">${name}<span class="set-hint">${hint}</span></div>`;
  el.className = 'set-link';
  row.appendChild(el);
  return row;
}
function section(title: string, rows: HTMLElement[]) {
  const s = document.createElement('section');
  s.className = 'set-sec';
  s.innerHTML = `<div class="t-label">${title}</div>`;
  for (const r of rows) s.appendChild(r);
  return s;
}
function renderSettings() {
  const body = $('set-body');
  body.innerHTML = '';
  const onOff = (v: boolean, set: (v: boolean) => void): Choice[] => [
    { label: 'On', on: v, pick: () => set(true) },
    { label: 'Off', on: !v, pick: () => set(false) },
  ];
  const vol = () => sfx.setVolumes(settings.music / 100, settings.sfx / 100);
  body.appendChild(
    section('Sound', [
      segRow('Sound', 'Everything on or off (M key)', onOff(!sfx.muted, (v) => (sfx.unlock(), sfx.setMuted(!v)))),
      sliderRow('Music', settings.music, (v) => (setSetting('music', v), vol()), () => {}),
      sliderRow('Effects', settings.sfx, (v) => (setSetting('sfx', v), vol()), () => (sfx.unlock(), sfx.play('shotgun'))),
    ]),
  );
  const q = (v: Quality, label: string): Choice => ({ label, on: settings.quality === v, pick: () => (setSetting('quality', v), game.applyQuality()) });
  body.appendChild(
    section('Graphics', [
      segRow('Quality', settings.quality === 'auto' ? 'As sharp as your phone can keep up with' : settings.quality === 'high' ? 'Full detail, always' : 'Smoothest on older phones', [q('auto', 'Auto'), q('high', 'High'), q('low', 'Low')]),
      segRow('Enemies', 'Alien bugs or classic zombies', [
        { label: '🪲 Swarm', on: swarmOn(), pick: () => setSwarm(true) },
        { label: '🧟 Classic', on: !swarmOn(), pick: () => setSwarm(false) },
      ]),
      segRow('Screen shake', 'Big explosions, recoil and hits you take', onOff(settings.shake, (v) => setSetting('shake', v))),
      segRow('Vibration', 'Hits tick, kills knock, damage thuds', onOff(settings.haptics, (v) => setSetting('haptics', v))),
    ]),
  );
  const size = (v: ButtonSize, label: string): Choice => ({ label, on: settings.buttonSize === v, pick: () => setSetting('buttonSize', v) });
  body.appendChild(
    section('Controls', [
      segRow('Auto-fire', 'Shoots the nearest zombie while your aim thumb is free', onOff(settings.autoFire, (v) => setSetting('autoFire', v))),
      segRow('Aim assist', 'Bends touch aim toward zombies', onOff(game.aimAssist, setAimAssist)),
      segRow('Button size', 'Dash, grenade, swap, reload', [size('small', 'S'), size('normal', 'M'), size('large', 'L')]),
      segRow('Hand', settings.leftHanded ? 'Move right, aim + buttons left' : 'Move left, aim + buttons right', [
        { label: 'Right', on: !settings.leftHanded, pick: () => setSetting('leftHanded', false) },
        { label: 'Left', on: settings.leftHanded, pick: () => setSetting('leftHanded', true) },
      ]),
    ]),
  );
  const gameRows: HTMLElement[] = [];
  if (ClipRecorder.supported()) {
    const why = clips.resting ? 'Off by itself: filming slowed your fights down' : 'Records your best moments, ready to share after a run';
    gameRows.push(segRow('Highlight clips', why, onOff(clips.enabled && !clips.resting, (v) => clips.setEnabled(v))));
  }
  if (settingsFrom === 'menu') {
    const save = document.createElement('button');
    save.textContent = '💾 Open';
    save.addEventListener('click', () => openBase('save'));
    gameRows.push(linkRow('Save code', 'Back up your progress or move it to another phone', save));
  }
  const mail = document.createElement('a');
  mail.href = 'mailto:lowtorchgames.support@gmail.com?subject=Horde%20Mayhem%20support';
  mail.target = '_blank';
  mail.rel = 'noopener';
  mail.textContent = '✉ Email us';
  gameRows.push(linkRow('Support', 'Bugs, ideas, anything', mail));
  body.appendChild(section('Game', gameRows));
  body.appendChild(
    section('Privacy', [
      segRow('Share play data', 'Anonymous stats (waves, deaths, menu taps) that help improve the game', onOff(settings.analytics, (v) => {
        // Logged while it's still on: an opt-out is sent before stopping, an opt-in right after starting.
        if (!v) track('settings', 'analytics', 'off');
        setSetting('analytics', v);
        if (v) track('settings', 'analytics', 'on');
      })),
    ]),
  );
  const how = document.createElement('div');
  how.className = 'set-help';
  how.innerHTML = `<p><b>Phone</b> Left thumb moves, right thumb aims and fires. Buttons for dash, grenade, swap, reload and anything you deploy.</p>
    <p><b>PC</b> WASD move, mouse aim and fire, Space dash, G grenade, F deploy, Q or 1-9 swap, R reload, M mute, P pause.</p>
    <p><b>Co-op</b> Host a game and send your friends the room code. If someone goes down, stand next to them to revive.</p>`;
  body.appendChild(section('How to play', [how]));
}
window.addEventListener('keydown', (e) => {
  if (e.key.toLowerCase() === 'm') {
    sfx.toggleMute();
    if (!$('settings').classList.contains('hidden')) renderSettings();
  }
});
// A tiny buzz on every menu button press so taps feel solid on phones.
// Every menu button also gets a soft click sound (mouse too).
document.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest('button');
  if (b && !b.disabled && game.state !== 'playing' && !game.calm) sfx.play('ui');
  // Which menu buttons people actually use (buttons with an id only; perk cards etc. are tracked on their own).
  if (b && !b.disabled && b.id) track('tap', b.id);
});
document.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'touch') return;
  const b = (e.target as HTMLElement).closest('button');
  if (b && !b.disabled) navigator.vibrate?.(8);
});
clickWithAnyFinger();
// Any first touch anywhere unlocks audio on mobile browsers.
window.addEventListener('pointerdown', () => sfx.unlock(), { once: true });

const openScreen = () => {
  const id = screens.find((s) => !$(s).classList.contains('hidden'));
  return id ? $(id) : null;
};
const pad = new Pad({
  input,
  menu: openScreen,
  bar: () => (game.calm ? $('breather') : null),
  changed(on) {
    document.body.classList.toggle('pad', on);
    game.haptics.rumble = on ? (ms, power) => pad.rumble(ms, power) : null;
    if (!on) input.touchMode = window.matchMedia('(pointer: coarse)').matches;
  },
});
// Its battery died, or it was pulled out: nobody is holding the soldier any more.
window.addEventListener('gamepaddisconnected', () => pad.on && game.pause());

let last = performance.now();
function frame(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  pad.poll(dt);
  const covered = titleArt.frame(game.state === 'menu', dt) || sceneCovers() || booting();
  game.update(dt);
  tickBreather(dt);
  game.netTick(dt);
  // The title picture and the results screen hide the game: don't draw what nobody sees.
  if (!covered) {
    game.render(dt);
    clips.shoot(now);
  }
  // No fight going on: a good moment to make the pictures for the next one.
  if (!game.live) spare(6);
  else if (game.calm) spare(3);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

void openTitle(() => sfx.prepare()).then(() => {
  // For the tests: here once the loading screen is out of the way.
  if (import.meta.env.DEV) Object.assign(window, { game, clips, pad, coop: () => room, ui: { show, showBreather, showPerks, showShop, openBase, openModes, openCoop } });
  // Keep the whole game on the phone (see pwa/sw.js), once nothing else needs the connection.
  if (!import.meta.env.PROD || !__PWA__ || !('serviceWorker' in navigator) || !isSecureContext) return;
  const thrifty = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
  navigator.serviceWorker.register('./sw.js').catch(() => {});
  if (!thrifty) setTimeout(() => void navigator.serviceWorker.ready.then((r) => r.active?.postMessage({ keep: import.meta.url })), 8000);
});
