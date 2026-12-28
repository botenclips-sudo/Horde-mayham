/** The weekly run on the Deploy screen: what the rule is, how long it stays, and what it pays. */
import './weekPage.css';
import { esc } from './html';
import { mapById } from './maps';
import { GOALS, timeLeft, type Week, weekly, weekOf } from './weekly';

/** The rule in a few lines, where and how long, and what comes after it. */
export function weekInfo({ no, rule, map }: Week): string {
  const { best } = weekly.now;
  const next = weekOf(no + 1).rule;
  const facts = [mapById(map).name, timeLeft(), best ? `Best: wave ${best}` : ''].filter(Boolean);
  return (
    `<ul class="wk-signs">${rule.signs.map(([icon, text, without]) => `<li${without ? ' class="no"' : ''}><i>${icon}</i>${esc(text)}</li>`).join('')}</ul>` +
    `<p class="wk-facts">${facts.map(esc).join(' · ')}</p>` +
    `<p class="wk-next">Next Monday: ${next.icon} ${esc(next.name)}</p>`
  );
}

/** The goals, side by side: what each pays, and which are done. */
export function weekGoals(): string {
  const { paid } = weekly.now;
  return GOALS.map(({ wave, brains }, i) => {
    const state = i < paid ? 'done' : i === paid ? 'next' : '';
    return `<span class="wk-goal ${state}"><b>Wave ${wave}</b><i>${i < paid ? '✓' : brains ? `+${brains} 🧠` : '🎒 Free gear'}</i></span>`;
  }).join('');
}
