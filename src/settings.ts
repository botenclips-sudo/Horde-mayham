/**
 * Player settings (Settings screen), saved per device in localStorage.
 * Aim assist ('horde-aimassist'), mute ('horde-muted') and enemy look ('horde-enemystyle')
 * keep their own older keys so nobody loses what they already picked.
 */
import { kept } from './kept';

export type Quality = 'auto' | 'high' | 'low';
export type ButtonSize = 'small' | 'normal' | 'large';

export interface Settings {
  /** Music volume, 0..100. */
  music: number;
  /** Sound effects volume, 0..100. */
  sfx: number;
  /** auto = start detailed, drop to light zombies if the phone lags; high = never drop; low = light from the start. */
  quality: Quality;
  shake: boolean;
  /** Muzzle flashes, blasts and lightning at full brightness. Off = soft light and no flicker, for sensitive eyes. */
  flashes: boolean;
  /** Danger in yellow and goals in blue, for whoever can't tell red from green (readability.ts). */
  colorBlind: boolean;
  buttonSize: ButtonSize;
  /** Mirrors the touch controls: move with the right thumb, aim and buttons on the left. */
  leftHanded: boolean;
  /** Touch: with the aim thumb free, the gun turns to the nearest zombie and fires by itself. */
  autoFire: boolean;
  /** The people on the radio make a sound when they talk. */
  voices: boolean;
  /** Phone vibration on hits, kills and big moments. */
  haptics: boolean;
  /** Shows how many pictures per second this phone manages (speed.ts). */
  meter: boolean;
  /** Send anonymous play data (sessions, waves reached, menu taps) so the game can be improved. */
  analytics: boolean;
}

/** Whoever asked their phone for less motion starts with soft flashes and a steady picture. */
const CALM = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const DEFAULTS: Settings = { music: 100, sfx: 100, quality: 'auto', shake: !CALM, flashes: !CALM, colorBlind: false, buttonSize: 'normal', leftHanded: false, autoFire: true, voices: true, haptics: true, meter: false, analytics: true };

export const BUTTON_SCALE: Record<ButtonSize, number> = { small: 0.85, normal: 1, large: 1.2 };

export const settings: Settings = { ...DEFAULTS };
const write = kept('horde-settings', (got) => {
  const raw = got as Partial<Settings>;
  const s = settings;
  const pct = (v: unknown, d: number) => (typeof v === 'number' && isFinite(v) ? Math.max(0, Math.min(100, Math.round(v))) : d);
  s.music = pct(raw.music, s.music);
  s.sfx = pct(raw.sfx, s.sfx);
  if (raw.quality === 'auto' || raw.quality === 'high' || raw.quality === 'low') s.quality = raw.quality;
  if (typeof raw.shake === 'boolean') s.shake = raw.shake;
  if (typeof raw.flashes === 'boolean') s.flashes = raw.flashes;
  if (typeof raw.colorBlind === 'boolean') s.colorBlind = raw.colorBlind;
  if (raw.buttonSize === 'small' || raw.buttonSize === 'normal' || raw.buttonSize === 'large') s.buttonSize = raw.buttonSize;
  if (typeof raw.leftHanded === 'boolean') s.leftHanded = raw.leftHanded;
  if (typeof raw.autoFire === 'boolean') s.autoFire = raw.autoFire;
  if (typeof raw.voices === 'boolean') s.voices = raw.voices;
  if (typeof raw.haptics === 'boolean') s.haptics = raw.haptics;
  if (typeof raw.meter === 'boolean') s.meter = raw.meter;
  if (typeof raw.analytics === 'boolean') s.analytics = raw.analytics;
});

/** Changes one setting and saves the lot. */
export function setSetting<K extends keyof Settings>(k: K, v: Settings[K]) {
  settings[k] = v;
  write(settings);
}
