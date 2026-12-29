import './old';
import { repaintSwarm, setSwarm, swarmOn } from './swarmArt';
import { repaintClassic } from './zombieArt';
import { repaintRigs } from './bossRig';
import './fonts.css';
import './style.css';
import './tactical.css';
import './shop.css';
import './art.css';
import './title.css';
import './missions.css';
import './hq.css';
import './bench.css';
import './loading.css';
import './exfil.css';
import './pad.css';
import { esc, sentence } from './html';
import { cards, clock, count, type Gain, gains, levelBar, markStars, markWave, playResults, sceneCovers, setResults, setScene, tiles } from './results';
import { TitleArt } from './title';
import { Sfx } from './audio';
import { loadKit } from './sfx/kit';
import { danger, DANGER_GATE, DANGER_PAY, DANGERS, MAX_DANGER } from './danger';
import { endingCovers, endingDue, playEnding, wantEnding } from './ending';
import { renderContracts } from './contracts';
import { renderBadges } from './badgePage';
import { facePic, speakerOf, speech } from './radio';
import { renderRanks, scoreRows } from './ranks';
import { renderTraining } from './trainingPage';
import { edgeText, FOES, guide, KINDS, ROMAN, tidings } from './guide';
import { lookUp, renderGuide } from './guidePage';
import { deathCause } from './deaths';
import { foePic, foeTile, killerOf } from './foes';
import { othersThan, thisWeek, usual, weekly } from './weekly';
import { weekGoals, weekInfo } from './weekPage';
import { beaten, bossesOn, DRAFT, ROUND, waveAfter, WaveName, waveName } from './rush';
import { FIRST_BOSS, PERK_SLOTS } from './pacing';
import { Briefing, carriesHaul, Game, halveHaul, ONE_SITTING, OpResult, RunSave, RunSummary, ShopItem, SUITS, WEAPON_BLURB } from './game';
import { type DueRun, dueRun, keepDue, keepSaved, leaveRun, savedRun, takeRun, whenNobodyPlays } from './runs';
import { readNews } from './kept';
import { clickWithAnyFinger, Input } from './input';
import { guardTaps, opens, TOO_SOON } from './taps';
import { askToInstall, canInstall, mayOffer, onInstallChange } from './install';
import { Pad } from './pad';
import { SPECIAL_DIAMONDS, SPECIAL_REQ, SPECIALS, TRACK_MAX, TRACKS, tuneWeapon } from './upgrades';
import { ButtonSize, Quality, setSetting, settings } from './settings';
import { speed } from './speed';
import { type NextGoal, type RunReport, Challenge, dailySetup, GUN_UNLOCK, meta, MODES, MUTATORS, RunResult, today, xpToNext } from './meta';
import { MAPS, mapById } from './maps';
import { BOSS_KINDS, BOSS_NAMES, evolutionFor, gunPower, gunReach, type PerkDef, perkText, WEAPONS, type ZombieKind } from './data';
import { goalText, type OpDef, OPS, star3Text, VEST } from './campaign';
import { type CardFacts, challengeCode, challengeLink, isFramed, LIVE_URL, makeShareCard, parseChallenge, SaveOutcome, shareCard, shareFile } from './share';
import { BadgeCtx, BadgeDef, badgesInReach, inWaves } from './achievements';
import { Clip, ClipRecorder } from './clips';
import { LINK, phoneBack } from './back';
import { baking, spare } from './bakery';
import { FIGHT, inTurn, LATER, SOON } from './load';
import { booting, deploy, openTitle, prepare } from './loading';
import { gunPic, gunsIn, wantGuns } from './gunArt';
import { mapNick, mapPic, mapPicture } from './mapPics';
import { hudPicEl, type HudPic } from './hudArt';
import { watchIcons } from './icons';
import { renderPause } from './pausePage';
import { dealPerks, justDealt, perkKey, perkPic, wantPerks } from './perkCards';
import { PERK_LIGHT } from './perkAtlas';
import { gearDef, type GearItem, RARITY_COLOR } from './gear';
import { gearPic, playCrate, renderGear, stopCrate } from './gearPage';
import { renderSave } from './savePage';
import { card, type Choice, choiceRow, linkRow, noteRow, sliderRow, switchRow } from './settingsPage';
import { freeStrip, renderStorePage, type StoreKit } from './storePage';
import { ADVANCED_TILES_LEVEL, CRATE_COST } from './meta';
import { boardFor, cleanName, lbClosed, lbHint, leaderboardsOn, placeOf, postScore, samePlayer, topScores } from './leaderboard';
import { Call, CALLED_OFF, MAX_SQUAD, NetMsg, Room, TOO_OLD } from './net';
import { isNew, type NewThing, readNew, renderNew, safeAndNot } from './whatsNew';
import { BUILT } from './version';
import { ftue, initAnalytics, progress, track, trackValue } from './analytics';
import { ads, AdPlacement, AdResult } from './monetize/ads';
import { pay, PACKS } from './monetize/pay';
import { FORCE_MOCK_PAY } from './monetize/config';
import { BADGE_DIAMONDS, DIAMOND_PRICE } from './diamonds';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
watchIcons(document.body);

initAnalytics();

const canvas = $<HTMLCanvasElement>('game');
const input = new Input(canvas);
input.touchMode = window.matchMedia('(pointer: coarse)').matches;
const sfx = new Sfx();

const titleArt = new TitleArt($('menu'));

const screens = ['menu', 'modes', 'coop', 'base', 'crate', 'perks', 'shop', 'pause', 'revive', 'ending', 'over', 'settings', 'whatsnew', 'extract'];
function show(id: string | null) {
  // A page that a card of "What's new" has opened leads back to the cards.
  if (id === 'menu' && touring) return openNew(newFrom);
  if (id === null) touring = false;
  if (id) track('screen', id);
  sfx.say(null);
  // Pausing is your own doing. The others can come up under a finger that was meant for the fight.
  if (id && id !== 'pause' && screens.every((s) => $(s).classList.contains('hidden'))) opens();
  hideBreather();
  // One dark screen after another: only what is on it moves (see tactical.css).
  document.body.classList.toggle('swap', screens.some((s) => s !== 'menu' && s !== id && !$(s).classList.contains('hidden')));
  for (const s of screens) $(s).classList.toggle('hidden', s !== id);
  if (id === 'pause') fillPause();
  canvas.style.cursor = id === null && !input.touchMode ? 'none' : 'default';
}

/** Where you are, what you have, and a Quit button that has not been tapped yet. */
function fillPause() {
  const where = game.op ? [`Mission ${OPS.indexOf(game.op) + 1}`, game.op.name] : [WaveName(game.mode, Math.max(1, game.wave)), game.mode === 'bossrush' ? '' : game.modeLabel, game.map.name];
  $('pause-where').textContent = where.filter(Boolean).join(' · ');
  askQuit(false);
  renderPause($('pause-run'), game);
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
  covered: () => !!openScreen(),
  onWaveStart: (w) => {
    keep();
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
    if (game.net) {
      owed++;
      pickOwed();
    } else if (game.flowRun) afterClear();
    else showPerks();
  },
  // What the run has earned is yours at once, even if you close the game now. Dying gets a moment to sink in before
  // you see it; after the flight home the screen is dark already.
  onGameOver: (s) => {
    trackRunEnd(s);
    const wait = s.report.extracted ? 0 : 900;
    if (game.op) {
      const end = opEnd ?? settleOp(game.opResult(false));
      setTimeout(() => showOpOver(end), wait);
    } else {
      const paid = settle(s);
      setTimeout(() => showGameOver(s, paid), wait);
    }
  },
  onOpWon: (r) => (opEnd = settleOp(r)),
  onOpEnd: (r) => {
    if (r.won) trackValue(Math.round(r.time), 'op', 'won', r.op.id);
    const end = opEnd ?? settleOp(r);
    const results = () => showOpOver(end);
    // The last one, for the first time: the story ends before the counting starts.
    setTimeout(r.won && r.op === OPS[OPS.length - 1] && endingDue() ? () => openEnding(results) : results, 400);
  },
  onPause: pauseRun,
  onHighlight: (label) => clips.mark(label),
  // The first rank comes with nearly every kind in the first run, and a boss that falls has its own show.
  onHunt: (kind, rank) => {
    if (rank < 2 || BOSS_KINDS.has(kind)) return;
    game.award({ on: 'plate', icon: '', foe: kind, what: `Hunter rank ${ROMAN[rank]}`, name: FOES[kind]![0], gain: edgeText(rank), color: '#ffc95a' });
    sfx.play('perk');
  },
  onLag: () => clips.giveUp(),
  onReviveOffer: () => {
    clips.pause(true);
    keep();
    offerRevive();
  },
  onRescue: () => ftue('04 survivor rescued'),
  // Missions have no break between waves: what you have saved up is picked here, and straight back into it.
  onPicks: () => {
    clips.pause(true);
    pickSaved(resumeWave);
  },
});

// Dev builds only: lets browser tests drive the game.
if (import.meta.env.DEV) (window as unknown as { game: Game }).game = game;

clips.onClip = (c) => {
  // The first runs have enough to read. It waits for you on the results.
  if (game.state === 'playing' && meta.data.totals.runs > 2) game.toast(`🎬 Clip saved: ${c.label}`);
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
// A solo run can be saved and continued later (runs.ts). It is frozen at a wave boundary: between waves it saves as is,
// mid-wave it saves the state the wave started with, so that wave replays from the top.

/** The perk for the wave just cleared is still waiting to be picked. */
let perkPending = false;

/** What Save & exit would keep right now (null when this run can't be saved). */
function currentSave(): RunSave | null {
  if (!game.canSave() || game.awaitingRevive) return null;
  if (game.state === 'between') return game.runSave(perkPending || game.bonusPicks > 0);
  return game.waveSave;
}
const inRun = () => ['playing', 'paused', 'between'].includes(game.state);
let kept: RunSave | null = null;
/** Keeps the run you are in, in case this is the last we hear of it. Co-op has its own way (rememberSquad). */
function keep() {
  if (!inRun() || game.net || game.wave < 1 || opEnd) return;
  const s = currentSave();
  if (s) {
    // Mid-wave it is the same one again and again.
    if (s === kept) return;
    keepSaved((kept = s));
    return void keepDue(null);
  }
  const { report } = game.summary();
  if (game.awaitingRevive) {
    // You are down. If nobody comes back, that costs what dying costs.
    game.forfeitHaul(report);
    keepSaved((kept = null));
  }
  keepDue({ mode: game.mode, map: game.map.id, challenge: game.challenge, danger: game.danger, day: game.day, report });
}
setInterval(keep, 3000);

/** A run begins. If it takes the place of the one that waits to be continued, that one ends for good, like quitting it. */
function beginNew() {
  takeRun(runGone);
  payDue();
  const s = game.savable && savedRun();
  if (!s) return;
  keepSaved(null);
  if (carriesHaul(s.mode, s.challenge)) halveHaul(s.report);
  payUnseen({ mode: s.mode, map: s.map, challenge: s.challenge, danger: danger.of(s.muts), day: today(), report: s.report });
}
/** The run is over, one way or another, and paid. */
function runOver() {
  if (game.net) return;
  keepDue(null);
  if (game.savable) keepSaved(null);
  leaveRun();
}
/** Pays the last run if the game was closed in the middle of it. */
function payDue() {
  const d = dueRun();
  if (!d) return;
  keepDue(null);
  payUnseen(d);
}
/** Pays a run that has no results screen any more. */
function payUnseen(r: DueRun) {
  const { level } = meta.data;
  const res = meta.finishRun({ ...Game.emptyReport(), ...r.report }, r.mode, r.map, r.challenge, r.danger, r.day);
  const brains = res.brainsGained + res.badges.reduce((a, b) => a + b.reward, 0);
  const up = meta.data.level > level ? `. You are level ${meta.data.level} now` : '';
  void titleUp.then(() => {
    refreshMenu();
    // Whoever is in the next fight already has other things to look at.
    if (!inRun()) notice(`Your last run counts: +${res.xpGained.toLocaleString()} XP, +${brains.toLocaleString()} 🧠${up}`, 6000);
  });
}
/**
 * Starting a run ends the one that waits to be continued. That takes two taps, like quitting does: the first one says
 * what it costs.
 */
let endAsked = -1e9;
function askEnd() {
  const s = savedRun();
  const since = performance.now() - endAsked;
  if (!s || (since > TOO_SOON && since < 6000)) return false;
  if (since < 6000) return true;
  endAsked = performance.now();
  const { brains } = s.report;
  if (carriesHaul(s.mode, s.challenge)) halveHaul(s.report);
  const left = s.report.brains;
  const keeps = left ? ` You keep ${left < brains ? `${left} of its ${brains}` : `its ${brains}`} brains.` : '';
  notice(`Your saved run at ${waveName(s.mode, waveAfter(s.mode, s.wave))} ends when you start a new one.${keeps} Tap again to start.`, 6000);
  return true;
}
/** Another copy of the game went on with the run that you were in here, or began one. */
function runGone() {
  if (game.net || !inRun()) return;
  clearInterval(rvTimer);
  clips.stop();
  toTitle();
  notice('The game goes on in another window.');
}
/** Puts the run away and shows the title. */
function toTitle() {
  pausedFrom = null;
  opEnd = null;
  game.newRun();
  game.state = 'menu';
  refreshMenu();
  show('menu');
}
/** What Save & exit does, under its button. */
function syncSaveButton() {
  const s = currentSave();
  $('save-exit').classList.toggle('hidden', !s);
  $('save-note').textContent = !s ? '' : game.state === 'between' ? 'Save & exit keeps this run for later.' : `Save & exit keeps this run. ${WaveName(s.mode, waveAfter(s.mode, s.wave))} starts over when you continue.`;
}
/** Quit ends the run for good, so it takes two taps: the first one says what it costs. */
let quitAsked = 0;
let quitAt = -1e9;
function askQuit(on: boolean) {
  clearTimeout(quitAsked);
  const b = $('quit');
  b.classList.toggle('sure', on);
  b.textContent = on ? 'Tap again to quit' : game.op ? 'Leave mission' : 'Quit run';
  syncSaveButton();
  if (!on) return;
  quitAt = performance.now();
  const haul = game.haul();
  $('save-note').textContent = game.op
    ? 'The mission ends here, without a reward.'
    : game.net
      ? 'You leave the squad. Your XP and brains are safe.'
      : game.extractable() && haul > 1
        ? `The run ends here, and you only keep ${Math.floor(haul / 2)} of your ${haul} brains.`
        : 'The run ends here. Your XP and brains are safe.';
  quitAsked = window.setTimeout(() => askQuit(false), 5000);
}
function syncContinue() {
  const s = savedRun();
  $('continue').classList.toggle('hidden', !s);
  if (!s) return;
  const mode = s.challenge ? 'Challenge' : (MODES.find((m) => m.id === s.mode)?.name ?? 'Endless');
  const where = s.mode === 'endless' && !s.challenge ? mapById(s.map).name : mode;
  $('continue-sub').textContent = `${waveName(s.mode, waveAfter(s.mode, s.wave))} · ${where}`.toUpperCase();
}
function continueRun() {
  const s = savedRun();
  if (!s) return syncContinue();
  sfx.unlock();
  goFullscreen();
  const map = mapById(s.map).id;
  void deploy({ map, mode: `Continue · ${waveName(s.mode, waveAfter(s.mode, s.wave))}`, ...mapWork(map, waveAfter(s.mode, s.wave)), go: () => resumeRun(s) });
}

function resumeRun(s: RunSave) {
  takeRun(runGone);
  payDue();
  challenge = null;
  pausedFrom = null;
  runBadges = [];
  game.loadRun(s);
  trackValue(s.wave, 'run', 'continue', s.mode);
  clips.start();
  clips.pause(true);
  if (s.perkPending) game.bonusPicks = 1;
  if (game.picks > 0 || game.chopperWaiting()) afterClear(true);
  else showShop();
}

function resumeWave() {
  show(null);
  game.resume();
  clips.pause(false);
}

/**
 * Flow runs, after a wave: either a stop, with all the perks you have saved up and the shop after some waves
 * (shopWave), or a few seconds' breather before the next wave rolls in by itself. Its button makes it a stop.
 */
function afterClear(stop = game.stopDue) {
  // The chopper asks first: whoever goes home has no use for a perk.
  if (game.chopperWaiting()) return showExtract();
  if (!stop) return showBreather();
  pickSaved(() => {
    if (!game.shopWave()) return showBreather();
    game.sinceStop = 0;
    showShop();
  });
}

/** All the perks you have saved up, one after the other. */
function pickSaved(then: () => void, of = game.picks) {
  while (game.picks > 0 && !game.rollPerks(1).length) {
    game.picked();
    game.maxedLevel();
  }
  if (!game.picks) return then();
  game.sinceStop = 0;
  sfx.play('xplevel');
  const nth = of > 1 ? `Perk ${of - game.picks + 1} of ${of}` : '';
  const title = game.bonusPicks ? `Survivor rescued! ${nth}` : nth || `Level ${game.level}!`;
  showPerks(title, () => {
    game.picked();
    pickSaved(then, of);
  });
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

/** Seconds between two waves. You walk around in it, so it runs on the game's clock. */
const BREATHER_S = 3;
let breatherT = 0;
function showBreather(left = BREATHER_S) {
  show(null);
  const { wave, boss, mini, cast, faces } = game.ahead();
  const shop = game.wavesToShop();
  const el = $('breather');
  el.classList.remove('hidden');
  opens();
  el.classList.toggle('boss', !!boss);
  el.classList.toggle('led', !!faces.length);
  // Who is coming, when there is something to say about them.
  const isNew = cast?.id.startsWith('new:');
  $('breather-wave').textContent = !faces.length ? '' : boss ? `${mini ? 'Mini-boss' : 'Boss'} in wave ${wave}` : `${isNew ? 'New in' : 'Next:'} wave ${wave}`;
  $('breather-title').textContent = boss || cast?.name || `NEXT: WAVE ${wave}`;
  $('breather-note').textContent = boss ? '' : cast ? sentence(cast.tip) : shop === 1 ? 'Supply drop after it' : `Supply drop in ${shop} waves`;
  $('breather-faces').replaceChildren(...faces.map((k) => foeTile(k)));
  $('breather-cash').textContent = `🪙 ${Math.floor(game.cash)}`;
  $('breather-perks').textContent = game.picks ? `+${game.picks} ${game.picks > 1 ? 'PERKS' : 'PERK'}` : '';
  game.calm = true;
  // On a narrow phone, or with large thumb buttons, the faces shrink and move over.
  el.classList.remove('tight');
  el.classList.toggle('tight', el.offsetWidth / 2 + 8 > game.elbowRoom());
  el.classList.toggle('lefty', settings.leftHanded);
  breatherT = left;
  $('breather-count').textContent = String(Math.ceil(left));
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
  // The perk of the wave just cleared, or one you have saved up?
  const calm = after === showShop || !!game.net;
  if (game.rule?.id === 'roulette' && calm) {
    // Which perk is best goes by the gun that comes next.
    game.wheel = null;
    title = `Next gun: ${game.weapons[0].def.name}`;
  }
  $('perks-title').textContent = title;
  const roll = game.rollPerks(3);
  // Every perk already maxed: nothing to pick, carry straight on.
  if (!roll.length) {
    perkPending = false;
    after();
    return;
  }
  const offers = roll.map((perk) => {
    const have = game.perkCounts.get(perk.id) ?? 0;
    const adds = game.dose(perk);
    return { perk, have, adds, text: perkText(perk, game.weapons[game.wi]?.def, adds), hint: evoHint(perk) };
  });
  const hero = () => (calm ? null : game.heroAt());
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
    if (game.rerolls <= 0 || justDealt()) return;
    game.rerolls--;
    track('perk', 'reroll');
    sfx.play('ui');
    showPerks(title, after);
  };
  perkPending = calm;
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
  // No room for a new one: only those get better.
  const full = game.flowRun && build.length >= PERK_SLOTS;
  el.innerHTML = `<span class="${full ? 'full' : ''}">${full ? 'BUILD FULL' : 'YOUR BUILD'}</span>${slots.join('')}`;
  $('perks-what').textContent = full ? 'Level one up' : 'Pick a perk';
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

/** Gun Roulette sells no guns, but these. */
const WHEEL_PIC: Record<string, string> = { spin: '<span class="shop-symbol">🎲</span>', luck: '<span class="shop-symbol">🍀</span>' };

/** Other guns run through the case, slower and slower, before yours stays in it. */
function spinCase() {
  if (!settings.flashes) return;
  const box = document.querySelector('#shop .mine')!;
  const { def } = game.weapons[0];
  const guns = [...othersThan(def, 9), def];
  box.classList.add('spinning');
  guns.forEach((g, i) =>
    setTimeout(() => {
      if (!box.isConnected) return;
      box.querySelector('.gunpic')!.outerHTML = gunPic(g.id);
      const last = g === def;
      if (last) box.classList.replace('spinning', 'landed');
      sfx.play(last ? 'pick' : 'tick', last ? 1 : 0.5);
    }, 45 * i + 9 * i * i),
  );
}

/** The picture of a supply in the shop. */
const supplyPic = (id: string) => hudPicEl(id === 'heal' ? 'medkit' : (id.replace('kit:', '') as HudPic));

/** The most any gun in the shop, or in your hands, does to a crowd and to a boss. */
let top: [number, number] = [1, 1];
/** What a gun on sale does at the level it comes at, with the Armory's upgrades. */
function powerOf(item: ShopItem) {
  const w = WEAPONS.find((o) => o.id === item.id.split(':')[1])!;
  return gunPower(tuneWeapon(w, meta.data.upgrades[w.id]), item.level);
}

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
    if (!item.id.startsWith('buy:')) b.dataset.again = item.id;
    const gun = /^(buy|up):/.test(item.id) ? WEAPONS.find((w) => w.id === item.id.split(':')[1]) : undefined;
    const pic = gun ? gunCase(gun, item.level! > 1 ? `<span class="gun-tag">LV ${item.level}</span>` : '') : `<div class="gun-case">${WHEEL_PIC[item.id] ?? supplyPic(item.id)}</div>`;
    b.innerHTML = `<div class="shop-pic">${pic}<div class="price"></div></div><div><div class="label"></div><div class="sub"></div></div>`;
    b.classList.toggle('supply', !gun);
    b.querySelector('.label')!.textContent = item.label;
    b.querySelector('.sub')!.textContent = item.sub;
    b.querySelector('.price')!.textContent = `🪙 ${item.price}`;
    // What is it good for, and is it better than what you have? For an upgrade the line of text says it all.
    if (gun && item.id.startsWith('buy:')) b.lastElementChild!.insertAdjacentHTML('beforeend', powerBars(powerOf(item), { top, mine: game.bestPower() }));
    b.addEventListener('click', () => {
      if (game.buy(item.id)) {
        track('shop', 'buy', item.id.replace(':', '-'));
        showShop();
        if (item.id === 'spin') spinCase();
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
  // Who you are shopping for.
  const { wave, kind, boss, mini, cast, faces } = game.ahead();
  const title = $('shop-title');
  title.classList.toggle('vs', !!faces.length);
  title.classList.toggle('long', (boss || cast?.name || '').length > 17);
  if (faces.length) {
    const what = mini ? 'Mini-boss' : !kind ? `Wave ${wave}` : game.mode === 'bossrush' && wave <= ROUND * 10 ? `Boss ${wave / 10} of ${ROUND}` : 'Boss';
    title.innerHTML = `<span class="foe-row"></span><b>${esc(boss || cast!.name)}</b><i>${esc(what)} is ${missed ? 'on' : 'next'}</i>`;
    title.firstElementChild!.append(...faces.map((k) => foeTile(k)));
  } else title.innerHTML = '<b>SUPPLY</b> // Field armory';
  $('next-wave').textContent = imReady ? 'READY' : missed ? 'JUMP IN' : kind ? 'FIGHT' : 'NEXT WAVE';
  const wrap = $('shop-items');
  wrap.innerHTML = '';
  const items = game.shopItems();
  const best = game.bestPower();
  top = [0, 1].map((i) => Math.max(best[i], ...items.filter((x) => x.id.startsWith('buy:')).map((x) => powerOf(x)[i]))) as [number, number];
  const isUp = (i: ShopItem) => i.id.startsWith('up:');
  const isGun = (i: ShopItem) => i.id.startsWith('buy:');
  const affordableFirst = (a: ShopItem, b: ShopItem) => Number(b.enabled) - Number(a.enabled);
  const wheel = items.filter((i) => i.id in WHEEL_PIC);
  wrap.classList.toggle('wheel', !!wheel.length);
  if (wheel.length) {
    const { def, level } = game.weapons[0];
    const col = shopColumn(wrap, 'Your gun', wheel);
    col.firstElementChild!.insertAdjacentHTML('afterend', `<div class="shop-item mine"><div class="shop-pic">${gunCase(def, `<span class="gun-tag">LV ${level}</span>`)}</div><div><div class="label">${esc(def.name)}</div><div class="sub">${esc(WEAPON_BLURB[def.id])}</div>${powerBars(gunPower(def, level), { top: usual(wave).map((v) => v * 1.5) as [number, number] })}</div></div>`);
    shopColumn(wrap, 'Supplies', items.filter((i) => !(i.id in WHEEL_PIC)).sort(affordableFirst));
    show('shop');
    return;
  }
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
/** The brains of this run have been doubled. */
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

/** What a run has paid. */
interface Paid {
  from: { level: number; xp: number };
  res: RunResult;
  badges: BadgeDef[];
}
function settle(s: RunSummary): Paid {
  const from = { level: meta.data.level, xp: meta.data.xp };
  const res = meta.finishRun(s.report, game.mode, game.map.id, game.challenge, game.danger, game.day);
  if (dangerOpened) res.rewards.push(`☠️ Danger ${dangerOpened} unlocked: harder runs, +${Math.round(dangerOpened * DANGER_PAY * 100)}% 🧠`);
  dangerOpened = 0;
  const badges = [...runBadges, ...res.badges];
  runBadges = [];
  runOver();
  if (game.net) rememberSquad();
  return { from, res, badges };
}

function showGameOver(s: RunSummary, { from, res, badges }: Paid) {
  overMode(null);
  const out = !!s.report.extracted;
  // Say what did it and how to beat it: a death you understand is one you want to put right.
  const cause = out ? null : deathCause(game.lastHitBy);
  $('over-tip').textContent = cause ? cause.tip : '';
  const scene = game.snapshot();
  clips.finish(out ? 'Extraction' : 'Last stand');
  lastRes = res;
  lastBadges = badges;
  doubled = false;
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
  markWave(s.wave / n, (game.rule ? weekly.now.best : (meta.data.bests[game.mode] ?? 0)) / n, res.newBest, n > 1 ? 'Boss' : 'Wave');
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
  $('challenge-btn').classList.toggle('hidden', !!game.net || !!game.rule);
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
  ['RNG', gunReach],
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

/**
 * What a gun does to a crowd and to a boss. `up` = the same gun with the Armory's upgrades: a green tail. `mine` = the
 * most your guns do: a mark on each bar, and the difference in numbers.
 */
function powerBars([a, b]: [number, number], o: { top: [number, number]; up?: [number, number]; mine?: [number, number] }) {
  const rows = [a, b].map((v, i) => {
    const at = (x: number) => Math.min(100, Math.max(4, (x / o.top[i]) * 100));
    const base = o.mine ? Math.min(v, o.mine[i]) : v;
    const extra = at(o.up?.[i] ?? v) - at(base);
    const pct = o.mine ? Math.round((v / o.mine[i] - 1) * 100) : 0;
    const than = o.mine ? `<em class="${pct > 4 ? 'more' : pct < -4 ? 'less' : ''}">${Math.abs(pct) < 5 ? 'SAME' : `${pct > 0 ? '+' : '−'}${Math.abs(pct)}%`}</em>` : '';
    return `<span>${i ? 'BOSSES' : 'CROWDS'}</span><i><b style="width:${at(base)}%"></b>${extra > 0.5 ? `<b class="up" style="width:${extra}%"></b>` : ''}${o.mine ? `<u style="left:${at(o.mine[i])}%"></u>` : ''}</i>${than}`;
  });
  return `<div class="wstats power${o.mine ? ' than' : ''}">${rows.join('')}</div>`;
}

/** The most any gun does to a crowd and to a boss. */
const TOP_POWER: [number, number] = [Math.max(...WEAPONS.map((w) => w.power[0])), Math.max(...WEAPONS.map((w) => w.power[1]))];

/** A gun on display, lit in the colour it shoots. */
function gunCase(w: { id: string; color: string }, tags = '') {
  wantGuns();
  return `<div class="gun-case" style="--c:${w.color}">${gunPic(w.id)}${tags}</div>`;
}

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
      if (!here) game.setMap(map, true);
      game.getReady(wave, op);
    },
    done: () => !game.painting,
  };
}

function beginOp(op: OpDef, i: number) {
  opPick = i;
  if (i === OPS.length - 1) wantEnding();
  challenge = null;
  game.configureOp(op, vestOf(op));
  beginNew();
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

/** The end of the story, and then `after`. */
function openEnding(after: () => void) {
  const d = meta.data;
  const got = OPS.reduce((n, op) => n + (d.campaign[op.id] ?? 0), 0);
  const all = OPS.length * 3;
  show('ending');
  game.epilogue = true;
  playEnding({
    tint: jacketLight(meta.skinColors()?.[0]),
    facts: [
      ['⭐', `${got}/${all}`, 'Stars'],
      ['💀', d.totals.kills.toLocaleString(), 'Killed in all'],
      ['👑', d.totals.bosses, d.totals.bosses === 1 ? 'Boss' : 'Bosses'],
    ],
    more: got < all ? `${all - got} ${all - got === 1 ? 'star is' : 'stars are'} still out there` : 'And every star is yours',
    say: (who, said) => sfx.say(who, said),
    done() {
      game.epilogue = false;
      after();
    },
  });
}

interface OpEnd extends Paid {
  r: OpResult;
  /** The third star, and how many in all. */
  third: boolean;
  got: number;
}
/** The mission you are in has been won and paid, or lost: the results are on their way. */
let opEnd: OpEnd | null = null;
function settleOp(r: OpResult): OpEnd {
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
  runOver();
  return { from, res, badges, r, third, got };
}

function showOpOver({ from, res, badges, r, third, got }: OpEnd) {
  opEnd = null;
  if (!$('over').classList.contains('hidden')) return;
  const scene = game.snapshot();
  clips.finish(r.won ? `${r.op.name} complete` : 'Last stand');
  const i = OPS.findIndex((o) => o.id === r.op.id);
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
    row(third, star3Text(r.op.star3)) +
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
      el.innerHTML = `<span class="ng-icon">${goalPic(g)}</span><span class="ng-body"><b class="ng-name">${esc(g.text)}</b><span class="ng-sub">${esc(g.frac >= 1 ? 'You can afford it' : g.sub.replace('Badge: ', ''))}</span><i class="ng-bar"><b style="width:${Math.round(Math.min(1, g.frac) * 100)}%"></b></i></span>`;
      if (g.foe) el.querySelector('.ng-icon')!.replaceChildren(foeTile(g.foe));
      if (g.tab)
        el.addEventListener('click', () => {
          sfx.play('ui');
          if (g.foe) lookUp(g.foe);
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
    { symbol: '⭐', cls: 'xp', label: r.xpBoosted ? 'XP x2' : 'XP', n: r.xpGained },
    { symbol: '🧠', cls: doubled ? 'pink twice' : 'pink', label: doubled ? 'Brains x2' : 'Brains', n: brains },
  ];
  if (dia) list.push({ symbol: '💎', cls: 'cyan', label: 'Diamonds', n: dia });
  const loot = [...(r.prize ? [r.prize] : []), ...game.loot].map((it) => {
    const g = gearDef(it.id)!;
    return { icon: gearPic(it.id), name: g.name, rarity: it.rarity, color: RARITY_COLOR[it.rarity] };
  });
  $('over-rewards').innerHTML = gains(list) + levelBar(meta.data.level, meta.data.xp) + cards(r.rewards, badges, r.missionsDone, loot, tidings(r));
  for (const el of $('over-rewards').querySelectorAll<HTMLElement>('[data-foe]')) {
    const kind = el.dataset.foe as ZombieKind;
    el.prepend(foeTile(kind));
    el.addEventListener('click', () => {
      sfx.play('ui');
      lookUp(kind);
      leaveResults('guide');
    });
  }
}

// ------------------------------------------------------------------ base screen

let tab = 'armory';

function refreshMenu() {
  const d = meta.data;
  $('m-level').textContent = String(d.level);
  $('m-xp').style.width = `${Math.round((d.xp / xpToNext(d.level)) * 100)}%`;
  $('m-brains').textContent = String(d.brains);
  $('b-brains').textContent = $('c-brains').textContent = String(d.brains);
  $('m-diamonds').textContent = String(d.diamonds);
  $('b-diamonds').textContent = $('c-diamonds').textContent = String(d.diamonds);
  $('best').textContent = `wave ${d.best}`;
  gunsIn(() => ($('m-gun').innerHTML = gunPic(meta.data.loadout[0] ?? 'pistol')));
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
  for (const el of document.querySelectorAll<HTMLElement>('#menu .adv')) el.classList.toggle('hidden', !adv);
  // A dot on the Missions button when today's missions are untouched.
  $('m-missions').classList.toggle('hidden', d.missions.some((m) => m.progress > 0));
  // The home screen is for people who have played it and came back to the title.
  $('install-btn').classList.toggle('hidden', d.totals.runs < 1 || !mayOffer());
  $('whatsnew-btn').classList.toggle('hidden', !isNew(d.totals.runs > 0));
}

/** A suit color for the white jacket in the title picture: same hue, never so dark that the padding drowns. */
function jacketLight(hex?: string) {
  if (!hex) return '';
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const top = Math.max(...c, 0.01);
  const k = Math.max(0.42, Math.sqrt(top)) / top;
  return `rgb(${c.map((v) => Math.round(Math.min(1, v * k) * 255)).join(',')})`;
}

const playedToday = () => meta.data.daily.day === today() && meta.data.daily.runs > 0;

/** The daily run on the title screen, and once that is played the weekly one: a reason to open the game today, and to come back tomorrow. */
function renderToday() {
  const d = meta.data;
  // A first-time player has one button to press.
  $('today-run').classList.toggle('hidden', d.totals.runs < 1);
  const played = playedToday();
  const goal = weekly.next;
  const week = played && !!goal;
  const midnight = new Date();
  midnight.setHours(24, 0, 0, 0);
  const hours = Math.max(1, Math.round((midnight.getTime() - Date.now()) / 3.6e6));
  $('today-name').textContent = week ? thisWeek().rule.name : 'Daily run';
  $('today-sub').textContent = week ? `Wave ${goal.wave} · ${goal.brains ? `+${goal.brains} 🧠` : 'free gear'}` : played ? `wave ${d.daily.best} · new in ${hours}h` : `${mapNick(dailySetup().map)} · +50 🧠`;
  $('today-run').classList.toggle('fresh', !played || week);
  $('today-run').dataset.mode = week ? 'weekly' : 'daily';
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
  const prism = WEAPONS.find((w) => w.id === 'prism')!;
  const go = (t: string) => {
    sfx.play('ui');
    tab = t;
    renderBase();
  };
  const kit: StoreKit = {
    soldier: (color) => titleArt.portrait(jacketLight(color)),
    light: jacketLight,
    button: (label, cost, act) => (cost === null ? btn(label, null, act) : dbtn(label, cost, act)),
    gift: async () => {
      if (await claim('diamonds')) {
        const n = meta.rewardDiamondAd();
        if (n && ads) storeMsg = `+${n} 💎 Thanks for watching!`;
        sfx.play('power');
      }
      refreshMenu();
      renderBase();
    },
    ads: !!ads,
    adNote: ads?.test ? 'TEST ADS' : '',
    prism: gunCase(prism),
    prismPower: powerBars(gunPower(prism), { top: TOP_POWER }),
    openCrate: () => {
      if (!openCrate(true) && d.gear.length >= meta.gearMax()) storeMsg = 'Your stash is full. Scrap something first.';
    },
    sound: (kind) => sfx.play(kind),
    go,
  };
  body.append(freeStrip(kit));

  // Until real payments are switched on, test purchases would hand out free diamonds on the live site,
  // so the packs only show in dev builds or with ?mockpay.
  const showPacks = !pay.test || import.meta.env.DEV || FORCE_MOCK_PAY;
  if (showPacks) body.append(storeHead('Diamond packs', pay.test ? 'TEST MODE · NO REAL MONEY' : ''));
  const packs = document.createElement('div');
  packs.className = 'meta-grid packs';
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
  if (showPacks) body.append(packs);

  renderStorePage(body, kit);
  const fine = document.createElement('p');
  fine.className = 'sub';
  fine.textContent = `${showPacks ? '' : 'Diamond packs open here soon. '}Diamonds live in your save, like brains. Back it up with the Save tab before switching phones.`;
  body.appendChild(fine);
}

// ------------------------------------------------------------------ rewards for the asking

let adBusy = false;

/** May the player have it? Without an ad network yes, at once. With one, only after watching an ad to the end. */
async function claim(place: AdPlacement): Promise<boolean> {
  if (!ads) return true;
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
function notice(text: string, ms = 3500) {
  const n = $('notice');
  n.textContent = text;
  n.classList.remove('hidden');
  clearTimeout(noticeT);
  noticeT = window.setTimeout(() => n.classList.add('hidden'), ms);
}

/** Game-over offer: twice the brains from this run. */
function renderDoubleAd() {
  const b = $<HTMLButtonElement>('over-ad');
  const n = lastRes?.brainsGained ?? 0;
  b.classList.toggle('hidden', n < 10);
  b.classList.toggle('taken', doubled);
  b.disabled = doubled;
  b.textContent = ads ? `📺 Watch an ad: double your brains, +${n} 🧠` : `Double your brains: +${n} 🧠`;
}

$('over-ad').addEventListener('click', async () => {
  if (!lastRes || doubled) return;
  const b = $<HTMLButtonElement>('over-ad');
  b.disabled = true;
  if (await claim('double')) {
    doubled = true;
    $('over').classList.remove('play'); // or the whole page would arrive once more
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
  $('rv-msg').textContent = ads?.test && import.meta.env.DEV ? 'Test ads: no ad network connected yet.' : '';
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
    if (adBusy || document.hidden) return; // the clock stops while an ad plays, and while you take a call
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
  $('rv-ad').textContent = ads ? '📺 WATCH AD TO REVIVE' : '❤ GET BACK UP';
  $('rv-pay').classList.toggle('hidden', !ads); // what is free is not for sale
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
  keep();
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
  if (await claim('revive')) revived();
  else if (game.awaitingRevive) $('rv-msg').textContent = 'No reward without watching it all. You can still use a token or diamonds.';
});
$('rv-token').addEventListener('click', () => meta.useReviveToken() && revived());
$('rv-dia').addEventListener('click', () => meta.spendDiamonds(DIAMOND_PRICE.reviveNow) && revived());
$('rv-no').addEventListener('click', giveUp);
$('rv-back').addEventListener('click', giveUp);

/** The gun whose upgrade tree is open in the Armory (null = the gun grid). */
let armGun: string | null = null;
const UP_MAX = TRACK_MAX * 4 + 1;

/** Puts a gun on the bench, starting at the top of the screen. */
function openTree(id: string) {
  armGun = id;
  setTimeout(() => ($('base').scrollTop = 0));
}

/** The track that was just paid for: its new step lights up once. */
let bought = -1;

/** One gun's upgrade tree on one screen: the gun, its four tracks, and the special they open. */
function renderUpgrades(body: HTMLElement, id: string) {
  const w = WEAPONS.find((x) => x.id === id)!;
  const u = meta.upgrades(id);
  const page = document.createElement('div');
  page.className = 'bench';

  const gun = document.createElement('section');
  gun.className = 'bn-gun';
  gun.innerHTML = `${gunCase(w)}<h3>${esc(w.name)}</h3><p>Upgrades: ${meta.upgradePoints(id)} of ${UP_MAX}</p>${gunStats(w, tuneWeapon(w, u))}`;
  page.append(gun);

  const amount = (t: (typeof TRACKS)[number], lv: number) => (lv ? t.desc(lv).split(' ')[0] : '0%');
  TRACKS.forEach((t, i) => {
    const lv = u[i];
    const max = lv >= TRACK_MAX;
    const el = document.createElement('section');
    el.className = `bn-track${max ? ' max' : ''}`;
    const pips = Array.from({ length: TRACK_MAX }, (_, k) => `<i class="${k < lv ? 'on' : ''}${k === SPECIAL_REQ - 1 ? ' req' : ''}${bought === i && k === lv - 1 ? ' new' : ''}"></i>`).join('');
    el.innerHTML = `<span class="bn-ic">${t.icon}</span><div><b>${esc(t.name)}</b><span class="bn-pips">${pips}</span><p>${amount(t, lv)}${max ? '' : ` <span>→</span> <em>${amount(t, lv + 1)}</em>`}</p></div>`;
    if (max) el.insertAdjacentHTML('beforeend', '<strong>MAX</strong>');
    else {
      const buy = () => {
        if (!meta.buyTrack(id, i)) return;
        bought = i;
        sfx.play('buy');
      };
      const b = btn('Upgrade', meta.trackCost(id, i), buy);
      b.dataset.again = `${id} ${t.id}`;
      el.append(b);
    }
    page.append(el);
  });

  const sp = SPECIALS[id];
  if (sp) {
    const ready = meta.specialReady(id);
    const el = document.createElement('section');
    el.className = `bn-special${u[4] ? ' max' : ready ? ' ready' : ''}${bought === 4 ? ' new' : ''}`;
    const there = TRACKS.filter((_, i) => u[i] >= SPECIAL_REQ).length;
    const need = u[4] ? '' : `<p class="bn-need">${ready ? '✓ Ready to unlock' : `Get all four to the blue mark (${there} of 4)`}</p>`;
    el.innerHTML = `<span class="bn-ic">★</span><div><b>${esc(sp.name)}</b><p>${esc(sp.desc)}</p>${need}</div>`;
    if (u[4]) el.insertAdjacentHTML('beforeend', '<strong>YOURS</strong>');
    else {
      const got = (diamonds: boolean) => () => {
        if (!meta.buySpecial(id, diamonds)) return;
        bought = 4;
        sfx.play('perk');
      };
      const b1 = btn('Unlock', meta.specialCost(id), got(false));
      const b2 = dbtn('Unlock', SPECIAL_DIAMONDS, got(true));
      if (!ready) b1.disabled = b2.disabled = true;
      el.append(b1, b2);
    }
    page.append(el);
  }
  bought = -1;
  body.append(page);
}

/** Buys a crate and opens it on a screen of its own. False if there is no money or no room for what is in it. */
function openCrate(elite: boolean): boolean {
  const on = { ...meta.data.equipped };
  const it: GearItem | null = elite ? meta.buyEliteCrate() : meta.buyCrate();
  if (!it) return false;
  const before = meta.data.gear.find((g) => g.uid === on[gearDef(it.id)!.slot]);
  const d = meta.data;
  const [cost, purse, sign] = elite ? [DIAMOND_PRICE.eliteCrate, d.diamonds, '💎'] : [CRATE_COST, d.brains, '🧠'];
  $('crate-title').textContent = elite ? 'Elite crate' : 'Supply crate';
  refreshMenu();
  show('crate');
  playCrate($('crate-show'), it, {
    before,
    elite,
    again: purse >= cost && d.gear.length < meta.gearMax() ? { label: `Open another <span>${sign} ${cost}</span>`, open: () => openCrate(elite) } : undefined,
    on: (what, got) => {
      const rare = got.rarity === 'epic' || got.rarity === 'legendary';
      sfx.play(what === 'land' ? 'thud' : what === 'shake' ? 'clank' : got.rarity === 'legendary' ? 'evolve' : rare ? 'levelup' : 'power');
      game.haptics.tick(1);
      game.haptics.play(what === 'open' ? (rare ? 'streak' : 'reward') : what === 'land' ? 'kill' : 'grab');
    },
    done: closeCrate,
  });
  return true;
}

function closeCrate() {
  stopCrate();
  refreshMenu();
  renderBase();
  show('base');
}
$('crate-back').addEventListener('click', closeCrate);

function renderBase() {
  for (const b of document.querySelectorAll<HTMLButtonElement>('#base .tabs button')) b.classList.toggle('on', b.dataset.tab === tab);
  $('b-brains').textContent = String(meta.data.brains);
  $('base-title').textContent = tab === 'store' ? 'Shop' : tab[0].toUpperCase() + tab.slice(1);
  $('b-diamonds').textContent = String(meta.data.diamonds);
  $('b-guide').classList.toggle('hidden', !guide.anyNews || tab === 'guide');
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
      card.innerHTML = `${gunCase(w, tags)}<div class="name">${esc(w.name)}${star}</div>${powerBars(gunPower(w), { top: TOP_POWER, up: owned ? gunPower(tuneWeapon(w, d.upgrades[w.id])) : undefined })}`;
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
    renderTraining(body, () => {
      sfx.play('perk');
      refreshMenu();
      renderBase();
    });
  } else if (tab === 'missions') {
    renderContracts(body, (id) => dbtn('🎲 Swap', DIAMOND_PRICE.reroll, () => meta.rerollMission(id) && sfx.play('buy'), 'reroll'));
  } else if (tab === 'guide') {
    renderGuide(body, () => sfx.play('ui'));
  } else if (tab === 'ranks') {
    renderRanks(body, () => tab === 'ranks');
  } else if (tab === 'store') {
    renderStore(body);
  } else if (tab === 'gear') {
    renderGear(body, soldierPic(), btn, () => openCrate(false));
  } else if (tab === 'badges') {
    renderBadges(body, badgesInReach(d.badges, badgeProgress()));
  } else {
    renderSave(body, () => {
      refreshMenu();
      renderBase();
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
/** Straight to one of the modes on the deploy page. */
function openMode(mode: string) {
  challenge = null;
  meta.data.mode = mode;
  meta.save();
  openModes();
}
$('today-run').addEventListener('click', () => openMode($('today-run').dataset.mode!));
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

let asked = 0;
/** Offers to post the run once its board has answered, with the place it would take. No world ranks yet: not a word about them. */
async function renderPostScore(s: RunSummary) {
  const box = $('lb-box');
  const board = game.challenge ? '' : boardFor(game.mode, game.day);
  const map = game.map.id;
  const ask = ++asked;
  box.classList.add('hidden');
  if (!leaderboardsOn() || !board || s.wave < 1) return;
  const where = board === 'endless' ? 'in the world' : 'today';
  let line = '';
  try {
    const rows = await topScores(board);
    const { place, own } = placeOf(rows, s, meta.data.player);
    if (!rows.length) line = 'Nobody is on this board yet. Be the first!';
    else if (own) line = `Your wave ${own} is #${place} ${where}.`;
    else if (place <= 100) line = `That would be #${place} ${where}.`;
  } catch (e) {
    if (lbClosed(e)) return;
  }
  if (ask !== asked) return;
  box.classList.remove('hidden');
  box.innerHTML = `<div class="lb-row"><input id="lb-name" maxlength="16" placeholder="Your name" autocomplete="off" /><button id="lb-post" class="buy">🏆 Post wave ${s.wave}</button></div><p id="lb-msg" class="tiny"></p><ol id="lb-list" class="rk-list"></ol>`;
  $('lb-msg').textContent = line;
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
      await postScore(board, { name, wave: s.wave, kills: s.kills, map });
      const rows = await topScores(board);
      const rank = rows.findIndex((r) => samePlayer(r, name)) + 1;
      $('lb-msg').textContent = rank ? `You're #${rank} ${where}.` : 'Your score is posted.';
      $('lb-list').innerHTML = scoreRows(rows, name, 5);
      box.querySelector('.lb-row')!.classList.add('hidden');
    } catch (e) {
      b.disabled = false;
      $('lb-msg').textContent = `Couldn't reach the leaderboard (${lbHint(e)}). Try again in a moment.`;
    }
  });
}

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
  return [game.rule?.name ?? m.name, ...(game.danger ? [`Danger ${game.danger}`] : []), game.map.name, ...muts].join(' · ');
}

// ------------------------------------------------------------------ mode & map picker

function openModes() {
  sfx.unlock();
  peek = '';
  $('ch-row').classList.add('hidden');
  // In this order: a new page cuts off who is talking, and the briefing starts to talk.
  show('modes');
  renderModes();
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
  const pick = (mode: string) => {
    challenge = null;
    peek = '';
    d.mode = mode;
    meta.save();
    game.configure(mode);
    renderModes();
  };
  for (const m of MODES) {
    if (m.hidden) continue;
    // The daily and the weekly run share a card.
    const events = m.id === 'daily';
    const locked = d.level < m.unlock;
    const b = document.createElement('button');
    b.className = `ms-mode${(d.mode === m.id || (events && d.mode === 'weekly')) && !challenge ? ' on' : ''}`;
    b.dataset.mode = m.id;
    b.disabled = locked;
    const best = events ? `Daily, ${thisWeek().rule.name}` : d.bests[m.id] ? `Best: ${waveName(m.id, d.bests[m.id])}` : m.id === 'campaign' ? `${Object.keys(d.campaign).length} of ${OPS.length} done` : 'Not played yet';
    b.innerHTML = `<span class="mi">${m.icon}</span><span class="mt"><b>${events ? 'Events' : esc(m.name)}</b><small>${locked ? `Unlocks at level ${m.unlock}` : esc(best)}</small></span>`;
    // Whoever has played today's run gets to see the week's.
    const weeklyFirst = events && (d.mode === 'weekly' || (d.mode !== 'daily' && playedToday() && !!weekly.next));
    b.addEventListener('click', () => pick(weeklyFirst ? 'weekly' : m.id));
    cards.appendChild(b);
  }
  const row = $('map-row');
  row.innerHTML = '';
  row.classList.remove('hidden');
  $('danger-row').classList.add('hidden');
  $('ms-extra').replaceChildren();
  $('ms-pics').parentElement!.classList.toggle('told', d.mode === 'campaign' && !challenge);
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
    wantGuns();
    wantPerks();
    const guns = op.guns.map((g) => `<span class="ms-gun">${gunPic(g)}<small>${esc(WEAPONS.find((w) => w.id === g)?.name ?? g)}</small></span>`);
    if (op.gunLevel > 1) guns.push(`<b class="gold">Lv${op.gunLevel}</b>`);
    stagePic(op.map, false);
    name.textContent = op.name;
    info.innerHTML =
      `<div class="ms-brief"><b class="${speakerOf(op.by)}">${esc(op.by)}</b><p>“${esc(op.brief)}”</p></div>` +
      `<p class="ms-goals"><span>🎯 ${esc(goalText(op.goal))}${d.campaign[op.id] ? '' : ` · +${op.reward} 🧠`}</span><span>⭐ ${esc(star3Text(op.star3))}</span></p>` +
      `<p class="ms-kit">${guns.join('')}${(op.kit ?? []).map(hudPicEl).join('')}${[...new Set(op.perks)].map((id) => perkPic(id)).join('')}` +
      // After a loss command sends a better one.
      `${vestOf(op) < 1 ? `<span class="ms-gun ms-vest"><i>🛡️</i><small>Better vest</small></span>` : ''}</p>`;
    info.querySelector('.ms-brief')!.prepend(facePic(op.by, op.brief, (who, said) => sfx.say(who, said)));
    if (d.campaign[OPS[OPS.length - 1].id]) {
      wantEnding();
      const again = document.createElement('button');
      again.className = 'ms-code ms-end';
      again.textContent = '▶ Ending';
      again.addEventListener('click', () => openEnding(openModes));
      $('ms-extra').append(again);
    }
  } else if (d.mode === 'daily' || d.mode === 'weekly') {
    const ds = dailySetup();
    const week = thisWeek();
    const event = (mode: string, map: string, when: string, what: string) => {
      const b = document.createElement('button');
      b.className = `ms-map event${d.mode === mode ? ' on' : ''}`;
      b.dataset.event = mode;
      b.innerHTML = `${mapPic(map)}<span>${when}<b>${esc(what)}</b></span>`;
      b.addEventListener('click', () => pick(mode));
      row.appendChild(b);
    };
    event('daily', ds.map, 'Today', 'Daily run');
    event('weekly', week.map, 'This week', week.rule.name);
    if (d.mode === 'weekly') {
      stagePic(week.map, false);
      name.textContent = week.rule.name;
      info.innerHTML = weekInfo(week);
      $('ms-extra').innerHTML = weekGoals();
      return;
    }
    const muts = ds.mutators.map((id) => MUTATORS.find((x) => x.id === id)!);
    const played = d.daily.day === today() ? d.daily : { best: 0, runs: 0 };
    stagePic(ds.map, false);
    name.textContent = mapById(ds.map).name;
    info.innerHTML =
      `<p>The same run for everyone, new every day.</p>` +
      muts.map((x) => `<p class="ms-mut"><b>${esc(x.name)}</b> ${esc(x.desc)}</p>`).join('') +
      `<p><b class="gold">${played.runs ? `Your best today: wave ${played.best}` : 'First run today pays +50 🧠'}</b></p>`;
    info.append(homeBoss(ds.map));
  } else {
    const cur = mapById(peek || d.map);
    const locked = d.level < cur.unlock;
    stagePic(cur.id, locked);
    name.textContent = cur.name;
    info.innerHTML = `<p>${esc(cur.desc)}</p>${locked ? `<p><b class="gold">🔒 Unlocks at level ${cur.unlock}</b></p>` : `${d.mode === 'bossrush' ? `<p>${esc(MODES.find((m) => m.id === d.mode)!.desc)}<br>Pick ${DRAFT} perks and shop before the first one.</p>` : ''}`}`;
    if (d.mode !== 'bossrush') info.append(homeBoss(cur.id));
    else if (!locked) renderBosses(cur.boss);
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

/** Who lives on this map, and when you meet. */
function homeBoss(map: string): HTMLElement {
  const { boss } = mapById(map);
  const el = document.createElement('div');
  el.className = 'ms-home';
  el.innerHTML = `<p>Wave ${FIRST_BOSS.wave}<b>${BOSS_NAMES[boss]}</b></p>`;
  el.prepend(foeTile(boss));
  return el;
}

/** Boss Rush: who is waiting, in the order they come, and how many of them you have beaten in one go. */
function renderBosses(home: ZombieKind) {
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
  const d = meta.data;
  // Fall back if a saved choice is no longer unlocked (e.g. after loading a save code).
  if (d.level < (MODES.find((m) => m.id === d.mode)?.unlock ?? 1)) d.mode = 'endless';
  if (d.level < mapById(d.map).unlock) d.map = 'lot';
  if ((challenge || !ONE_SITTING.includes(d.mode)) && askEnd()) return;
  goFullscreen();
  if (d.mode === 'campaign' && !challenge) {
    startOp(opPick);
    return;
  }
  const week = !challenge && d.mode === 'weekly' ? thisWeek() : null;
  const map = challenge ? challenge.map : week ? week.map : d.mode === 'daily' ? dailySetup().map : d.map;
  const name = week ? week.rule.name : MODES.find((m) => m.id === (challenge?.mode ?? d.mode))!.name;
  const mode = challenge ? `Challenge · ${name}` : d.mode === 'endless' && danger.pick ? `${name} · danger ${danger.pick}` : name;
  void deploy({ map, mode, ...mapWork(map, (challenge?.mode ?? d.mode) === 'bossrush' ? 10 : 1), go: beginRun });
}

function beginRun() {
  const d = meta.data;
  if (challenge) {
    game.configure(challenge.mode, challenge);
    game.modeLabel = `CHALLENGE · ${MODES.find((m) => m.id === challenge!.mode)!.name.toUpperCase()}`;
  } else {
    game.configure(d.mode);
    game.modeLabel = d.mode === 'endless' ? (game.danger ? `DANGER ${game.danger}` : '') : (game.rule ?? MODES.find((m) => m.id === d.mode)!).name.toUpperCase();
  }
  beginNew();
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
    history.replaceState(history.state, '', location.pathname + location.search);
    renderModes();
    show('modes');
  }
}


// ------------------------------------------------------------------ online co-op

type Mate = { id: string; name: string; slot: number };
let room: Room | null = null;
let squad: Mate[] = [];
let coopMap = 'lot';
const ready = new Set<string>();
/** You have picked your things and want the next wave. */
let imReady = false;
/** Guests: the wave that the others began without you. You get in once you have picked your things. */
let missed: NetMsg | null = null;
/** Perks you still have to pick, and if they are for waves that you weren't there for. */
let owed = 0;
let catchUp = false;
/** Set while you knock on a friend's door: gives up. */
const knocking: Call = {};
const lobbyText = (r: Room) => (r.isHost ? 'Send your friends the code, then start when everyone is in.' : 'You are in. Waiting for the host to start…');
const inSquadRun = () => !!game.net && ['playing', 'paused', 'between'].includes(game.state);

function openCoop(code = '') {
  sfx.unlock();
  $<HTMLInputElement>('co-name').value = meta.data.player || '';
  if (code) $<HTMLInputElement>('co-code').value = code;
  // Whoever comes with an invite is here to join, and sees nothing else to do.
  $('co-pick').classList.toggle('invited', !!code);
  $('co-in-title').textContent = code ? 'Your friend is waiting' : 'Join a friend';
  $('co-in-text').textContent = code ? 'This is their room code. Pick a name and tap Join.' : 'Type the 4 letters your friend sent you.';
  $('co-join').className = code ? 'big' : 'buy';
  setCoopMsg('');
  if (!$('co-squad').childElementCount) {
    $('co-squad').append(...SUITS.map((s) => titleArt.portrait(jacketLight(s[2]))));
    $('co-squad').insertAdjacentHTML('beforeend', '<p><b>Four soldiers, one horde</b>Everyone brings their own guns and gear. Coins, bosses and crates count for all of you, and friends can pick you up.</p>');
  }
  renderCoop();
  show('coop');
}

/** `update` offers the newest version, and comes back here with the room code when there is one. */
function setCoopMsg(t: string, update = false, code = '') {
  $('co-msg').textContent = t;
  $('co-update').classList.toggle('hidden', !update);
  $('co-update').onclick = () => {
    if (code) location.hash = `join=${code}`;
    location.reload();
  };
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
    for (const el of $('co-pick').querySelectorAll('.co-who, section:not(.co-framed)')) el.classList.add('hidden');
    if (!$('co-pick').querySelector('.co-framed'))
      $('co-pick').insertAdjacentHTML(
        'beforeend',
        `<section class="co-framed"><h3>Play it on the real site</h3><p>Co-op can't connect from inside this page. Open the game on each phone:</p><p><a href="${LIVE_URL}" target="_blank" rel="noopener">${LIVE_URL.replace('https://', '')}</a></p></section>`,
      );
    return;
  }
  const r = room;
  $('co-pick').classList.toggle('hidden', !!r);
  $('co-room').classList.toggle('hidden', !r);
  $('co-who').classList.toggle('hidden', !!r);
  $('co-back').querySelector('.back-label')!.textContent = r ? 'LEAVE' : knocking.off ? 'CANCEL' : 'BACK';
  $('co-start').classList.toggle('hidden', !r?.isHost);
  if (!r) return;
  $('co-codeview').textContent = r.code;
  const list = $('co-players');
  list.innerHTML = '';
  for (const p of squad) {
    const li = document.createElement('li');
    const color = SUITS[p.slot]?.[2] ?? '#888888';
    li.style.setProperty('--c', color);
    const face = document.createElement('i');
    face.append(titleArt.portrait(jacketLight(color)));
    const name = document.createElement('b');
    name.textContent = p.name;
    name.translate = false;
    li.append(face, name);
    const tag = document.createElement('small');
    tag.textContent = [p.slot === 0 ? 'host' : '', p.id === r.me ? 'you' : '', r.linkOf(p.id)].filter(Boolean).join(' · ');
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
  // Its pictures come in while you wait for each other.
  prepare(map.id);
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
  r.onback = (id) => r.isHost && bringIn(id);
  r.onmismatch = (name, older) =>
    older ? setCoopMsg(`${name} has an older version. They have to close the game and open it again.`) : setCoopMsg(`${name} has a newer version than yours.`, true);
  r.onaway = (id, on) => game.setAway(id, on);
  r.online = (up) => setCoopMsg(up ? lobbyText(r) : 'No connection right now. Trying again…');
  r.onclose = (why) => {
    if (room !== r) return;
    room = null;
    squad = [];
    forgetSquad();
    if (inSquadRun()) {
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
  forgetSquad();
  r?.close();
  game.leaveSquad();
  newBreak();
}

/** Nobody is ready yet. */
function newBreak() {
  ready.clear();
  imReady = false;
  missed = null;
  $<HTMLButtonElement>('next-wave').disabled = false;
  $('wait-msg').textContent = '';
}

/** Friends who both kept the name in the box can still be told apart. */
function ownName(name: string) {
  let own = name;
  for (let n = 2; squad.some((p) => p.name === own); n++) own = `${name} ${n}`;
  return own;
}

function hostPeersChanged() {
  const r = room;
  if (!r?.isHost) return;
  const ids = [...r.peers.keys()];
  squad = squad.filter((p) => p.id === r.me || ids.includes(p.id));
  const fresh = ids.filter((id) => !squad.some((p) => p.id === id));
  for (const id of fresh) {
    const used = new Set(squad.map((p) => p.slot));
    squad.push({ id, name: ownName(r.peers.get(id)!.name), slot: [1, 2, 3].find((s) => !used.has(s)) ?? 1 });
  }
  syncRun();
  tellSquad();
  fresh.forEach(bringIn);
  if (!$('coop').classList.contains('hidden')) renderCoop();
  tryNextWave();
  if (game.state === 'over') coopOverButtons();
  rememberSquad();
}

/** Somebody came into the run that is going on, or left it. */
function syncRun() {
  if (!inSquadRun()) return;
  game.syncSquad(squad);
  game.modeLabel = `CO-OP · ${squad.length} PLAYERS`;
}

/** Host: who is in the room, and where it goes. */
function tellSquad(only?: string) {
  const m = { t: 'lobby', pl: squad, map: coopMap, run: inSquadRun() };
  if (only) room?.send(only, m);
  else room?.broadcast(m);
}

/** Host: somebody comes into the run that is going on, for the first time or back after their phone closed the game. */
function bringIn(id: string) {
  if (inSquadRun()) room?.send(id, { t: 'start', pl: squad, map: coopMap, news: game.briefing() });
  else tellSquad(id);
}

function onRoomMsg(from: string, m: NetMsg) {
  const r = room;
  if (!r) return;
  if (r.isHost) {
    if (m.t !== 'ready') return game.netRecv(from, m);
    ready.add(from);
    return tryNextWave();
  }
  if (m.t === 'lobby' || m.t === 'start') {
    squad = (m.pl as Mate[]) ?? [];
    coopMap = String(m.map ?? 'lot');
    const news = m.news as Briefing | undefined;
    if (m.t === 'start') {
      if (news && inSquadRun()) startOver(news);
      else beginCoopRun({ news });
    } else if (inSquadRun()) {
      // The host's phone closed the game, and it doesn't remember our run.
      if (m.run) syncRun();
      else game.endRun();
    } else {
      if (!m.run) squadRunOver();
      if (!$('coop').classList.contains('hidden')) renderCoop();
    }
    return;
  }
  // The others go on without you, because you were away or are still loading. The horde leaves you alone until you are in.
  if (m.t === 'wave' && game.state === 'between' && !imReady) {
    missed = m;
    $('wait-msg').textContent = 'The wave is on. Jump in when you are ready.';
    if (!$('shop').classList.contains('hidden')) showShop();
    return;
  }
  // They finished it too: in and out again, for your share of it.
  if (missed && (m.t === 'clear' || m.t === 'over')) enterWave(missed);
  if (m.t === 'wave') enterWave(m);
  else game.netRecv(from, m);
}

/** Guests: into the wave. `late`: it is on already, so you land beside a friend. */
function enterWave(wave: NetMsg, late = false) {
  newBreak();
  game.netRecv('', wave);
  if (late) game.landLate();
  show(null);
  clips.pause(false);
  rememberSquad();
}

/** The perks you may pick, one after the other, then the shop. */
function pickOwed() {
  if (owed <= 0) {
    catchUp = false;
    return showShop();
  }
  showPerks(catchUp ? `Catch up: ${owed} ${owed > 1 ? 'perks' : 'perk'}` : owed > 1 ? `${owed} perks to pick` : undefined, () => {
    owed--;
    pickOwed();
  });
}

/** Host: who hasn't picked their things yet. Whoever is away gets a moment to come back, and jumps in later if it takes longer. */
function waitingFor() {
  const names = game.allies.filter((a) => !ready.has(a.id) && game.awayFor(a) < 8).map((a) => a.name + (game.awayFor(a) ? ' (away)' : ''));
  return names.length ? `Waiting for ${names.join(', ')}…` : '';
}

function tryNextWave() {
  if (!room?.isHost || !imReady || game.state !== 'between' || document.hidden) return;
  const waiting = waitingFor();
  $('wait-msg').textContent = waiting;
  if (!waiting) hostWave();
}

function hostWave() {
  rememberSquad();
  newBreak();
  show(null);
  game.startWave();
  clips.pause(false);
}

/** The host leaves you alone while you are in another app, in the pause menu or behind the others. */
const tellBusy = () => room?.busy(document.hidden || (!!game.net && game.state === 'paused') || !!missed);

/** Another app came to the front, or the game is back. */
function squadVisible() {
  const r = room;
  if (!r) return;
  tellBusy();
  if (document.hidden) {
    // Now, because this phone may be asleep in a moment.
    rememberSquad();
    game.netNow();
    r.post();
    return;
  }
  r.wake();
  // A wave that began in the meantime waits behind the pause menu.
  if (game.net && game.state === 'playing') game.pause();
  tryNextWave();
}
window.addEventListener('online', () => room?.wake());
window.addEventListener('pagehide', () => {
  keep();
  rememberSquad();
  room?.leaving();
});

/** Phones dim and lock when nobody touches them: while you wait for friends, choose a perk or play with a controller. */
let awake: WakeLockSentinel | 'asking' | null = null;
async function keepAwake() {
  const want = !document.hidden && (!!room || !!knocking.off || game.state === 'playing' || game.state === 'between');
  if (!want) {
    if (awake && awake !== 'asking') void awake.release();
    return;
  }
  if (awake || !navigator.wakeLock) return;
  awake = 'asking';
  const lock = await navigator.wakeLock.request('screen').catch(() => null);
  awake = lock;
  // Gone by itself when another app comes to the front.
  lock?.addEventListener('release', () => (awake = null));
}

// ---- Phones close a game that is out of sight, and co-op begins with leaving it: the code has to get to the friends.
// So the phone keeps a note of the room and of your run, and takes you back when the page opens again.

interface SquadNote {
  at: number;
  code: string;
  me: string;
  host: boolean;
  squad: Mate[];
  map: string;
  run: RunSave | null;
}
const NOTE_KEY = 'horde-squad';
const NOTE_LASTS = 600000;
let noted: RunSave | null = null;
/** What you had in the run that you are on your way back to. */
let backWith: RunSave | null = null;
/** Only one tab keeps the note: two tabs of one browser are two players. */
const keepsNote = new Promise<boolean>((ok) => {
  if (!navigator.locks) return ok(true);
  // The page that was here before may take a moment to let go of it.
  navigator.locks.request('horde-squad', { signal: AbortSignal.timeout(2500) }, () => new Promise<never>(() => ok(true))).catch(() => ok(false));
});

function rememberSquad() {
  const r = room;
  if (!r) return;
  // A host goes on from the last break: the rest of the wave is gone with the page.
  if (!inSquadRun()) noted = backWith;
  else if (!r.isHost || game.state === 'between') noted = game.runSave(perkPending);
  const note: SquadNote = { at: Date.now(), code: r.code, me: r.me, host: r.isHost, squad, map: coopMap, run: noted };
  void keepsNote.then((mine) => {
    if (!mine || room !== r) return;
    try {
      localStorage.setItem(NOTE_KEY, JSON.stringify(note));
    } catch {
      /* storage blocked: then there is no way back */
    }
  });
}

/** There is no way back into the squad's run: what you had in it is yours. */
function squadRunOver() {
  const s = backWith;
  backWith = null;
  if (s) payUnseen({ mode: 'coop', map: s.map, challenge: null, danger: 0, day: today(), report: s.report });
}

function forgetSquad() {
  squadRunOver();
  void keepsNote.then((mine) => {
    if (!mine) return;
    try {
      localStorage.removeItem(NOTE_KEY);
    } catch {
      /* storage blocked */
    }
  });
}

/** `invite`: the code in the link that opened the page. */
async function backToSquad(invite = '') {
  if (!(await keepsNote) || room || knocking.off) return;
  let was: SquadNote | null = null;
  try {
    was = JSON.parse(localStorage.getItem(NOTE_KEY) ?? 'null');
  } catch {
    /* storage blocked, or not a note */
  }
  if (!was) return;
  backWith = was.run;
  if (Date.now() - was.at > NOTE_LASTS || (invite && invite !== was.code)) return forgetSquad();
  openCoop(was.code);
  if (was.host) await openRoom(was);
  else await joinRoom(was.code, was);
}

/** Host: everyone in the room starts a run together. */
function coopStart() {
  const r = room;
  if (!r?.isHost || !r.peers.size) return;
  r.broadcast({ t: 'start', pl: squad, map: coopMap });
  beginCoopRun({});
}

/**
 * Everybody lands behind the loading card, and the first wave starts when all are there. With `news` you come into a run
 * that is going on. `run`: what you had in it before your phone closed the game.
 */
function beginCoopRun({ news, run = news && backWith }: { news?: Briefing; run?: RunSave | null }) {
  const r = room;
  if (!r) return;
  if (run) backWith = null;
  squadRunOver();
  sfx.unlock();
  goFullscreen();
  challenge = null;
  game.mode = 'coop';
  game.rule = null;
  game.challenge = null;
  game.mutators = new Set();
  game.setMap(coopMap, true);
  game.modeLabel = `CO-OP · ${squad.length} PLAYERS`;
  runBadges = [];
  newBreak();
  owed = 0;
  game.setSquad(r.isHost ? 'host' : 'client', r.me, squad);
  game.netSend = (to, m, fast) => {
    if (to) room?.send(to, m, fast);
    else room?.broadcast(m, fast);
  };
  game.newRun();
  game.state = 'between';
  if (run) game.restore(run);
  // Somebody may be in another app at this moment.
  for (const p of r.peers.values()) if (p.away) game.setAway(p.id, true);
  show(null);
  if (news) {
    game.comeIn(news);
    missed = news.on;
    if (missed) $('wait-msg').textContent = 'The wave is on. Jump in when you are ready.';
    if (!run) game.welcome(news.cash);
  }
  // Newcomers pick a perk for each wave they missed.
  if (run) owed = run.perkPending ? 1 : 0;
  else if (news) owed = Math.min(5, news.cleared);
  catchUp = !!news && !run;
  const late = !!(news || run);
  if (late) pickOwed();
  tellBusy();
  rememberSquad();
  let landed = 0;
  void deploy({
    map: coopMap,
    mode: `Co-op · ${squad.length} players`,
    ...mapWork(coopMap, game.wave + 1),
    squad: late
      ? undefined
      : {
          ready() {
            landed = performance.now();
            if (r.isHost) return;
            imReady = true;
            r.broadcast({ t: 'ready' });
          },
          missing: () => (room !== r || game.state !== 'between' || missed ? '' : !r.isHost ? 'Waiting for the others…' : performance.now() - landed > 12000 ? '' : waitingFor()),
        },
    go() {
      if (room !== r || !inSquadRun()) return;
      clips.start();
      if (late) clips.pause(true);
      else if (r.isHost) hostWave();
      else if (missed) enterWave(missed, true);
    },
  });
}

/** Guests: the host's phone had closed the game. It goes on from the last break, and you keep what you have. */
function startOver(news: Briefing) {
  newBreak();
  game.comeIn(news);
  game.toast('The host is back. The wave starts over.');
  clips.pause(true);
  pickOwed();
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

const coopBusy = (on: boolean) => ['co-host', 'co-join'].forEach((id) => ($<HTMLButtonElement>(id).disabled = on));
$('coop-btn').addEventListener('click', () => openCoop());
$('co-host').addEventListener('click', () => void openRoom());
$('co-join').addEventListener('click', () => {
  // This tap may turn the phone and hide the address bar. When the host starts, nobody taps here.
  goFullscreen();
  void joinRoom($<HTMLInputElement>('co-code').value.trim().toUpperCase());
});

/** `was`: the room this phone had before it closed the game. */
async function openRoom(was?: SquadNote) {
  const name = coopName();
  setCoopMsg(was ? 'Opening your room again…' : 'Opening a room…');
  coopBusy(true);
  try {
    const opening = Room.host(name, knocking, was && { code: was.code, me: was.me, guests: was.squad.filter((p) => p.id !== was.me) });
    renderCoop();
    const r = await opening;
    wireRoom(r);
    squad = was?.squad ?? [{ id: r.me, name, slot: 0 }];
    coopMap = was?.map ?? (meta.data.level >= mapById(meta.data.map).unlock ? meta.data.map : 'lot');
    setCoopMsg(lobbyText(r));
    rememberSquad();
    if (backWith) beginCoopRun({ run: backWith });
  } catch (e) {
    coopFailed(e as Error);
  }
  coopBusy(false);
  renderCoop();
}

function coopFailed({ message }: Error, code = '') {
  if (message === TOO_OLD) return setCoopMsg('That game has a newer version than yours.', true, code);
  forgetSquad();
  if (message === CALLED_OFF) setCoopMsg('');
  else setCoopMsg(/^(No game|That game)/.test(message) ? message : "Couldn't reach the co-op server. Check your connection and try again.");
}

/** `was`: who you were in that room before this phone closed the game. */
async function joinRoom(code: string, was?: SquadNote) {
  if (!/^[A-Z]{4}$/.test(code)) return setCoopMsg('Room codes are 4 letters.');
  setCoopMsg(was ? 'Getting you back to your squad…' : 'Joining…');
  coopBusy(true);
  try {
    const slow = was ? 'No answer from your squad yet. Still trying…' : 'No answer yet. Is the code right, and does your friend have the game open? Still trying…';
    const joining = Room.join(code, coopName(), knocking, () => setCoopMsg(slow), was?.me);
    renderCoop();
    const r = await joining;
    wireRoom(r);
    squad = [];
    setCoopMsg(lobbyText(r));
    rememberSquad();
  } catch (e) {
    coopFailed(e as Error, code);
  }
  coopBusy(false);
  renderCoop();
}
$('co-code').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') $('co-join').click();
});
$('co-start').addEventListener('click', coopStart);
$('co-back').addEventListener('click', () => {
  if (knocking.off) knocking.off();
  else if (room) {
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
// Who has a slow link, and who has been away for so long that the wave starts without them.
setInterval(() => {
  if (room && !$('coop').classList.contains('hidden')) renderCoop();
  if (room && game.state === 'between') rememberSquad();
  tryNextWave();
  void keepAwake();
}, 1500);
// Opened from an invite link: go straight to the co-op screen with the code filled in.
{
  const invite = location.hash.match(/join=([A-Za-z]{4})/)?.[1].toUpperCase();
  if (invite) {
    history.replaceState(history.state, '', location.pathname + location.search);
    openCoop(invite);
  }
  void backToSquad(invite);
}
// The shortcuts of the game's icon on the home screen (public/manifest.webmanifest).
{
  const go = location.hash.match(/go=(daily|campaign|coop)$/)?.[1];
  if (go) {
    history.replaceState(history.state, '', location.pathname + location.search);
    if (go === 'coop') openCoop();
    else openMode(go);
  }
}
// The game on the home screen gets every link to it. When it is open already only the end of its address changes: start
// over with that. A run that is on waits on the title.
window.addEventListener('hashchange', () => {
  if (!LINK.test(location.hash)) return;
  // The invite to the room that you are in already, tapped once more.
  if (room && location.hash === `#join=${room.code}`) history.replaceState(history.state, '', location.pathname + location.search);
  else location.reload();
});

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
    history.replaceState(history.state, '', location.pathname + (q.toString() ? `?${q}` : '') + location.hash);
  }
  void claimPurchases();
  setTimeout(() => void claimPurchases(), 6000); // the webhook can land a few seconds after the redirect
}

refreshMenu();
/** What the screen shows may be old: another copy of the game has saved something, or a new day has begun. */
let shownDay = today();
function freshen() {
  const { quality, colorBlind } = settings;
  if (!readNews() && shownDay === today()) return;
  shownDay = today();
  sfx.setVolumes(settings.music / 100, settings.sfx / 100);
  if (settings.quality !== quality) game.applyQuality();
  if (settings.colorBlind !== colorBlind) repaintFoes();
  meta.refreshMissions();
  refreshMenu();
  if (!$('base').classList.contains('hidden')) renderBase();
  if (!$('modes').classList.contains('hidden')) renderModes();
}
window.addEventListener('storage', freshen);
window.addEventListener('pageshow', freshen);
setInterval(freshen, 60000);
// A brand-new player goes straight into a run: five modes, seven maps and a code box are a lot to read before the first shot.
$('play').addEventListener('click', () => (meta.data.totals.runs === 0 && !challenge ? startRun() : openModes()));
$('start').addEventListener('click', startRun);
$('modes-back').addEventListener('click', () => show('menu'));
$('again').addEventListener('click', () => {
  if (game.net) {
    if (room?.isHost && room.peers.size) coopStart();
    else {
      leaveCoop();
      toTitle();
    }
    return;
  }
  if (opAfter && opAfter.next !== opAfter.retry) {
    // The next one starts with why you go there and what gives stars.
    opPick = opAfter.next;
    openModes();
    return;
  }
  if (opAfter) {
    startOp(opAfter.retry);
    return;
  }
  startRun();
});
$('breather-go').addEventListener('click', () => {
  sfx.play('ui');
  hideBreather();
  $('next-wave').click();
});
// Whoever stops by themselves gets everything that waits: the perks, then the shop.
$('breather-shop').addEventListener('click', () => {
  sfx.play('ui');
  pickSaved(showShop);
});
$('next-wave').addEventListener('click', () => {
  sfx.unlock();
  goFullscreen();
  if (room && game.net) {
    if (missed) {
      enterWave(missed, true);
      return;
    }
    // Co-op: the next wave starts once the whole squad is ready.
    $<HTMLButtonElement>('next-wave').disabled = true;
    $('next-wave').textContent = 'READY';
    imReady = true;
    if (room.isHost) tryNextWave();
    else {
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
  goFullscreen();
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
  toTitle();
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
  if (way && !e.altKey && !(e.target as HTMLElement).matches('input:not([type=range])')) {
    e.preventDefault();
    if (pad.frame.show()) pad.frame.go(way);
  }
  if (e.key !== 'Escape') return;
  stepBack();
  input.clearPressed(); // so the game does not also read this Escape as "pause" right after resuming
});
/** Presses the back button of whichever screen is open, or pauses the fight. False on the title: there is no way back from there. */
function stepBack(): boolean {
  const open = openScreen();
  if (open?.id === 'menu') return false;
  if (open) open.querySelector<HTMLButtonElement>('.topbar .back-btn')?.click();
  else game.pause();
  return true;
}
phoneBack(stepBack, () => notice('Press back again to leave'));
// In full screen Android's back button only ends that. Whoever presses it in a fight wants a break.
document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement && input.touchMode && !openScreen()) game.pause();
});
$('continue').addEventListener('click', continueRun);
$('save-exit').addEventListener('click', () => {
  const s = currentSave();
  if (!s || !keepSaved(s)) {
    $('save-note').textContent = "Couldn't save on this device (storage is blocked).";
    return;
  }
  leaveRun();
  clips.stop();
  toTitle();
});
$('quit').addEventListener('click', () => {
  if (!$('quit').classList.contains('sure')) return askQuit(true);
  if (performance.now() - quitAt < TOO_SOON) return;
  if (game.wave > 0) trackValue(game.wave, 'run', 'quit', game.mode);
  clips.stop();
  // Quitting still banks XP, brains and mission progress (but walking out without the chopper costs half the haul).
  game.forfeitHaul();
  if (game.wave > 0 && !opEnd) meta.finishRun(game.summary().report, game.mode, game.map.id, game.challenge, game.danger, game.day);
  runOver();
  leaveCoop();
  toTitle();
});
// Phones held upright: the rotate card covers the screen (CSS), and a running fight pauses behind it.
const portrait = window.matchMedia('(orientation: portrait) and (pointer: coarse)');
portrait.addEventListener('change', () => {
  if (portrait.matches) game.pause();
});
document.addEventListener('visibilitychange', () => {
  // Phones kill background tabs: keep a save so the run can be continued if this one never comes back.
  if (document.hidden) keep();
  else freshen();
  if (document.hidden && game.wave > 0 && (game.state === 'playing' || game.state === 'paused' || game.state === 'between')) trackValue(game.wave, 'run', 'left app', game.mode);
  if (document.hidden) game.pause();
  squadVisible();
  sfx.sleep(document.hidden);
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

// ---------------------------------------------------------------- what is new

/** The screen its Back leads to, and whether one of its cards has opened the page you are on now. */
let newFrom = 'menu';
let touring = false;
function openNew(from: string) {
  newFrom = from;
  touring = false;
  readNew();
  refreshMenu();
  renderNew($('whatsnew-cards'), newThings());
  show('whatsnew');
}
$('whatsnew-btn').addEventListener('click', () => openNew('menu'));
$('whatsnew-back').addEventListener('click', () => (newFrom === 'settings' ? openSettings('menu') : show('menu')));

/** The cards. With new ones comes another ISSUE in whatsNew.ts, or nobody hears about them. */
function newThings(): NewThing[] {
  const week = thisWeek();
  const fight = Object.assign(new Image(), { className: 'wn-map', alt: '', src: mapPicture(week.map) });
  const face = (who: string) => facePic(who, '', () => {});
  const perk = (id: string) => {
    const el = document.createElement('span');
    el.className = 'wn-perk';
    el.innerHTML = perkPic(id);
    return el;
  };
  wantPerks();
  const to = (go: () => void) => () => {
    go();
    touring = true;
  };
  return [
    { id: 'weekly', name: 'Weekly run', text: `A new rule every Monday. This week: ${week.rule.name}.`, pic: [fight], go: to(() => openMode('weekly')) },
    { id: 'guide', name: 'Monster guide', text: `All ${KINDS.length} enemies, with tips. Hunt a kind and you hit it harder.`, pic: [foePic('wraith')], go: to(() => openBase('guide')) },
    { id: 'story', name: 'The whole story', text: 'Commander Hale and Dr. Okafor on the radio, and an ending.', pic: [face('CMDR. HALE'), face('DR. OKAFOR')], go: to(() => openMode('campaign')) },
    { id: 'perks', name: 'Fight without stops', text: 'A level heals you, and its perk waits until the wave is over.', pic: ['frost', 'multi', 'vampire'].map(perk), go: to(() => openBase('armory')) },
    { id: 'coop', name: 'Co-op with one link', text: 'Send it to a friend, and they stand next to you.', pic: SUITS.slice(0, 3).map((s) => titleArt.portrait(jacketLight(s[2]))), go: to(() => openCoop()) },
    { id: 'eyes', name: 'Color-blind mode', text: 'Danger turns yellow and goals turn blue. A switch in Settings.', pic: [safeAndNot()], go: to(() => openSettings('menu')) },
  ];
}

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
const install = async () => track('install', (await askToInstall()) ? 'yes' : 'no');
$('install-btn').addEventListener('click', () => void install());
onInstallChange(() => {
  refreshMenu();
  if (!$('settings').classList.contains('hidden')) renderSettings();
});
$('settings2').addEventListener('click', () => openSettings('pause'));
$('settings-back').addEventListener('click', () => show(settingsFrom));
$('built').textContent = BUILT ? `Version ${BUILT.replace('T', ' ')}` : 'Development version';
$('licences').addEventListener('toggle', async (e) => {
  const box = e.target as HTMLDetailsElement;
  if (box.childElementCount > 1) return;
  for (const [what, text] of (await import('./licences')).LICENCES) {
    const p = document.createElement('pre');
    p.append(Object.assign(document.createElement('b'), { textContent: what }), `\n\n${text}`);
    box.append(p);
  }
});
$('set-reset').addEventListener('click', () => {
  setSetting('music', 100);
  setSetting('sfx', 100);
  setSetting('quality', 'auto');
  setSetting('shake', true);
  setSetting('flashes', true);
  setColorBlind(false);
  setSetting('haptics', true);
  setSetting('voices', true);
  setSetting('autoFire', true);
  setSetting('buttonSize', 'normal');
  setSetting('leftHanded', false);
  setSetting('meter', false);
  sfx.setVolumes(1, 1);
  sfx.setMuted(false);
  setAimAssist(true);
  setSwarm(true);
  game.applyQuality();
  renderSettings();
});

function setColorBlind(on: boolean) {
  if (settings.colorBlind === on) return;
  setSetting('colorBlind', on);
  repaintFoes();
}

/** The outlines of the enemies are part of their pictures, so for another danger color those have to be made again. */
function repaintFoes() {
  repaintSwarm();
  repaintRigs();
  repaintClassic();
}

function renderSettings() {
  const vol = () => sfx.setVolumes(settings.music / 100, settings.sfx / 100);
  const flag = (k: 'shake' | 'flashes' | 'haptics' | 'autoFire' | 'meter') => (v: boolean) => setSetting(k, v);
  const q = (v: Quality, label: string, hint: string): Choice => ({ label, hint, on: settings.quality === v, pick: () => (setSetting('quality', v), game.applyQuality()) });
  const size = (v: ButtonSize, label: string): Choice => ({ label, hint: 'In the fight', on: settings.buttonSize === v, pick: () => setSetting('buttonSize', v) });
  const hand = (left: boolean): Choice => ({ label: left ? 'Left' : 'Right', hint: `Walk with the ${left ? 'right' : 'left'}`, on: settings.leftHanded === left, pick: () => setSetting('leftHanded', left) });

  const picture = [
    choiceRow('Quality', [q('auto', 'Auto', 'Adapts itself'), q('high', 'High', 'Full detail'), q('low', 'Low', 'For old phones')]),
    choiceRow('Enemies', [
      { label: 'Swarm', hint: 'Alien bugs', on: swarmOn(), pick: () => setSwarm(true) },
      { label: 'Classic', hint: 'Zombies', on: !swarmOn(), pick: () => setSwarm(false) },
    ]),
    switchRow('Color-blind mode', 'Danger yellow, goals blue', settings.colorBlind, setColorBlind),
    switchRow('Bright flashes', 'Off is easier on the eyes', settings.flashes, flag('flashes')),
  ];

  const yours: HTMLElement[] = [];
  const way = settingsFrom === 'menu' ? canInstall() : null;
  if (way === 'ask') {
    const b = document.createElement('button');
    b.textContent = 'Install';
    b.addEventListener('click', () => void install());
    yours.push(linkRow('As an app', 'Full screen, offline', b));
  } else if (way === 'hand') yours.push(noteRow('As an app', 'In Safari tap Share, then Add to Home Screen'));
  if (settingsFrom === 'menu') {
    const news = document.createElement('button');
    news.textContent = 'Show';
    news.addEventListener('click', () => openNew('settings'));
    yours.push(linkRow("What's new", 'The latest additions', news));
  }
  yours.push(switchRow('Screen shake', 'Blasts, recoil and hits', settings.shake, flag('shake')));
  if (ClipRecorder.supported()) yours.push(switchRow('Highlight clips', clips.resting ? 'Off by itself: they slowed your fights' : 'Films your best moments', clips.enabled && !clips.resting, (v) => clips.setEnabled(v)));
  if (settingsFrom === 'menu') {
    const save = document.createElement('button');
    save.textContent = 'Open';
    save.addEventListener('click', () => openBase('save'));
    yours.push(linkRow('Save code', 'Back up, or move to a new phone', save));
  }
  yours.push(
    switchRow('Radio voices', 'A murmur while they talk', settings.voices, (v) => {
      setSetting('voices', v);
      sfx.unlock();
      sfx.say(v ? 'hale' : null, speech('Good work, Sweeper.'));
    }),
  );
  yours.push(switchRow('Speed meter', 'FPS during a fight', settings.meter, flag('meter')));
  const mail = document.createElement('a');
  mail.href = 'mailto:lowtorchgames.support@gmail.com?subject=Horde%20Mayhem%20support';
  mail.target = '_blank';
  mail.rel = 'noopener';
  mail.textContent = 'Email us';
  yours.push(
    linkRow('Support', 'Bugs, ideas, anything', mail),
    switchRow('Share play data', 'Anonymous, helps the game', settings.analytics, (v) => {
      // Logged while it's still on: an opt-out is sent before stopping, an opt-in right after starting.
      if (!v) track('settings', 'analytics', 'off');
      setSetting('analytics', v);
      if (v) track('settings', 'analytics', 'on');
    }),
  );
  const how = document.createElement('div');
  how.className = 'sg-how';
  how.innerHTML = `<p><b>Phone</b>Left thumb walks, right thumb aims and fires. The buttons dash, throw, swap and reload.</p>
    <p><b>Computer</b>WASD walks, the mouse aims and fires. Space dash, G grenade, F deploy, Q or 1 to 9 swap, R reload, M mute, P pause.</p>
    <p><b>Co-op</b>Host a game and send your friends the room code. If someone goes down, stand next to them to get them up.</p>`;

  $('set-body').replaceChildren(
    card('Sound', [
      switchRow('Sound', 'All of it', !sfx.muted, (v) => (sfx.unlock(), sfx.setMuted(!v))),
      sliderRow('Music', settings.music, (v) => (setSetting('music', v), vol()), () => {}),
      sliderRow('Effects', settings.sfx, (v) => (setSetting('sfx', v), vol()), () => (sfx.unlock(), sfx.play('shotgun'))),
      switchRow('Vibration', 'Hits, kills and damage', settings.haptics, flag('haptics')),
    ]),
    card('Picture', picture),
    card('Controls', [
      switchRow('Auto-fire', 'While your aim thumb rests', settings.autoFire, flag('autoFire')),
      switchRow('Aim assist', 'Bends your shots to enemies', game.aimAssist, setAimAssist),
      choiceRow('Buttons', [size('small', 'S'), size('normal', 'M'), size('large', 'L')]),
      choiceRow('Aim with', [hand(true), hand(false)]),
    ]),
    card('Your game', yours),
    card('How to play', [how], 'wide'),
  );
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
guardTaps();
// A long press brings up no menu of the browser, except where that is useful: to paste a code, or to keep your picture.
document.addEventListener('contextmenu', (e) => (e.target as Element).closest('input, textarea, #share-img, #share-vid') || e.preventDefault());
// Any first touch anywhere unlocks audio on mobile browsers. An iPhone only listens when the finger leaves the glass.
window.addEventListener('pointerdown', () => sfx.unlock(), { once: true });
for (const e of ['pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(e, () => sfx.wake(), { capture: true, passive: true });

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

/** Behind these the fight stands still: ten pictures of it a second are plenty, and the battery lasts longer. */
const STILL = new Set(['pause', 'settings', 'perks', 'shop', 'revive']);
let last = performance.now();
let drawn = 0;
function frame(now: number) {
  // Asked for first: an error in one frame must not be the end of the game.
  requestAnimationFrame(frame);
  const real = (now - last) / 1000;
  speed.tick(real, game.state === 'playing');
  const dt = Math.min(0.05, real);
  last = now;
  pad.poll(dt);
  const covered = titleArt.frame(game.state === 'menu', dt) || sceneCovers() || endingCovers() || booting();
  game.update(dt);
  tickBreather(dt);
  tellBusy();
  game.netTick(dt);
  const still = !game.live && !game.net && STILL.has(openScreen()?.id ?? '');
  // The title picture and the results screen hide the game: don't draw what nobody sees.
  if (!covered && (!still || now - drawn > 95)) {
    drawn = now;
    game.render(dt);
    clips.shoot(now);
  }
  if (covered || still) game.sharp.idle(real);
  // No fight going on: a good moment to make the pictures for the next one.
  if (!game.live) spare(6);
  else if (game.calm) spare(3);
}
requestAnimationFrame(frame);

const titleUp = openTitle(() => sfx.prepare());
void titleUp.then(() => {
  whenNobodyPlays(payDue);
  // The browser shall not throw the progress away when the phone runs out of space. Firefox would ask the player.
  if (meta.data.totals.runs && !('mozInnerScreenX' in window)) navigator.storage?.persist?.().catch(() => {});
  inTurn('sounds', FIGHT, loadKit);
  inTurn('music', SOON, () => sfx.loadMusic());
  // For the tests: here once the loading screen is out of the way.
  if (import.meta.env.DEV) Object.assign(window, { game, clips, pad, coop: () => room, ui: { show, showBreather, showPerks, showShop, openBase, openModes, openCoop, openNew: () => openNew('menu'), losses } });
  // Keep the whole game on the phone (see pwa/sw.js), once nothing else needs the connection.
  if (!import.meta.env.PROD || !__PWA__ || !('serviceWorker' in navigator) || !isSecureContext) return;
  const thrifty = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
  const keeper = navigator.serviceWorker.register('./sw.js').then(() => navigator.serviceWorker.ready);
  keeper.catch(() => {});
  if (thrifty) return;
  inTurn('offline copy', LATER, async () => {
    const keeps = await keeper;
    // Only the worker of this page's version says yes. Right after an update that is a new one, still in the making.
    const ask = () => [keeps.installing, keeps.waiting, keeps.active].forEach((w) => w?.postMessage({ keep: import.meta.url }));
    keeps.addEventListener('updatefound', ask);
    ask();
    return true;
  });
});
