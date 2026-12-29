/** What killed you, in plain words, and the one thing to do about it next time. Keys are Game.lastHitBy ids. */
const DEATHS: Record<string, [string, string]> = {
  walker: ['a Walker', 'Keep moving: a crowd only wins when it corners you.'],
  runner: ['a Runner', 'Runners are fast but weak. Dash through them, then turn and shoot.'],
  tank: ['a Tank', 'Tanks are slow. Back away and never let one trap you against a wall.'],
  bloater: ['a Bloater', 'Shoot Bloaters from far away: they burst into poison.'],
  spitter: ['a Spitter', 'Step sideways when a Spitter stops: its acid flies straight.'],
  screamer: ['a Screamer', 'Kill the Screamer first: it speeds up everyone around it.'],
  shield: ['a Shield Brute', 'Shields stop bullets from the front. Use a grenade or get around it.'],
  leaper: ['a Leaper', 'A Leaper crouches before it jumps. Dash sideways then.'],
  necro: ['a Necromancer', 'Kill the Necromancer first or the dead keep coming back.'],
  roller: ['a Roller', 'Rollers charge in a straight line. Step out of the marked lane.'],
  dog: ['the dogs', 'Dogs come as a pack. Save a grenade or your dash for them.'],
  electric: ['an Electric Zombie', 'It stops and crackles before it zaps. Back off when it does.'],
  mimic: ['a Mimic', 'Some crates bite. Shoot a crate before you walk up to it.'],
  soldier: ['an Armored Soldier', 'Its armor plates break under fire. Keep shooting while you back up.'],
  crawler: ['a Crawler', 'Crawlers are hard to spot. Watch the floor around you.'],
  bomber: ['a Bomber', 'Shoot Bombers from far away: they run at you and blow up.'],
  burrower: ['a Burrower', 'Watch the ground move and step away before it comes up.'],
  wraith: ['a Wraith', 'Wraiths walk through walls. Cover will not save you.'],
  psyker: ['a Psyker', 'Psykers pull you in. Dash sideways.'],
  webber: ['a Webber', 'Step sideways when a Webber aims: its web flies straight.'],
  medic: ['a Medic', 'Kill the Medic first, or the others never go down.'],
  blob: ['a Mitosis Blob', 'Blobs split when they pop. Blasts and fire get all the pieces.'],
  mutant: ['a Mutant', 'Mutants heal. Burn or freeze them, or keep the fire on.'],
  sludger: ['a Sludger', 'Stay out of the trail it leaves behind.'],
  icer: ['an Icer', 'Icers shatter when they die. Shoot them from far away.'],
  parasite: ['a Parasite', 'Dash to shake a Parasite off your back.'],
  boss: ['The Abomination', 'Watch the ground: every boss attack is marked before it lands.'],
  brood: ['Mother Brood', 'Clear the eggs before they hatch, then hit her.'],
  juggernaut: ['The Juggernaut', 'His back is the weak spot. Dodge the charge, then shoot it.'],
  reaper: ['The Reaper', 'Stay out of the marked sweep, then hit him while he recovers.'],
  sludge: ['The Sludge King', 'Do not stand in the trail he leaves.'],
  titan: ['The Frost Titan', 'Dash through the ice rings and stay off the ice sheets.'],
  zero: ['Patient Zero', 'Dash through the laser when it swings at you.'],
  pool: ['a poison pool', 'Green pools drain you every second. Step or dash out right away.'],
  toxic: ['a Bloater burst', 'Shoot Bloaters from far away: they burst into poison.'],
  blast: ['an explosion', 'Barrels and Bombers blow up. Keep your distance when they do.'],
  nade: ['your own grenade', 'Your grenades hurt you too. Throw, then back off.'],
  spit: ['flying acid', 'Shots that fly at you are slow. Step sideways, not back.'],
  shard: ['ice shards', 'Icers shatter when they die. Shoot them from far away.'],
  web: ['a web', 'Webs slow you down. Step sideways when a Webber aims.'],
  nova: ['an ice ring', 'Dash through the ring: a dash makes you untouchable.'],
  mortar: ['a falling shell', 'Leave the marked circle before it fills up.'],
  spikes: ['ground spikes', 'Spikes come up along the marked line. Step off it.'],
  laser: ['a laser', 'Dash through the beam: a dash makes you untouchable.'],
  steam: ['a steam vent', 'Vents hiss before they blow. Step off when one lights up.'],
  train: ['the train', 'Get off the tracks as soon as you see the warning.'],
  slam: ['a shockwave', 'Back away from a boss when it winds up.'],
};

export function deathCause(id: string): { by: string; tip: string } | null {
  const mini = id.endsWith(' mini');
  const kind = mini ? id.slice(0, -5) : id;
  const d = DEATHS[kind];
  if (d) return { by: mini ? `a small ${d[0].replace(/^(The|the|an?) /, '')}` : d[0], tip: d[1] };
  // Newer zombies without a line of their own still get a name.
  return kind && kind !== 'hazard' ? { by: `a ${kind[0].toUpperCase()}${kind.slice(1)}`, tip: 'Your dash makes you untouchable for a moment. Use it to get out.' } : null;
}

/** Lines of DEATHS that also make sense before a run: what one map throws at you, and what waits on all of them. */
const MAP_TIPS: Record<string, string[]> = {
  gas: ['blast'],
  subway: ['train'],
  graveyard: ['wraith'],
  refinery: ['steam'],
  outpost: ['icer', 'roller', 'mimic'],
  lab: ['laser', 'parasite', 'psyker'],
};
const TIPS = ['walker', 'runner', 'bloater', 'leaper', 'shield', 'dog', 'pool', 'nade'].map((k) => DEATHS[k][1]);
TIPS.push(
  'Your dash makes you untouchable for a moment. Use it to get out.',
  'Some perks evolve once they are maxed and you own their partner.',
);
/** Only true where there are waves, coins and a chopper to call. */
const RUN_TIPS = ['Take the chopper out to keep every brain you found.', 'Fast kills in a row pay extra cash. Keep the chain going.'];

/** A tip for the loading card. On a map with dangers of its own, mostly about those. */
export function loadingTip(map: string, mission = false): string {
  const own = (MAP_TIPS[map] ?? []).map((k) => DEATHS[k][1]);
  const from = own.length && Math.random() < 0.6 ? own : mission ? TIPS : [...TIPS, ...RUN_TIPS];
  return from[Math.floor(Math.random() * from.length)];
}
