"""Which picture and paint each symbol in the game's text gets.

Pictures are from game-icons.net (CC BY 3.0, by Lorc, Delapouite, Skoll and contributors).
"""
RED, ORANGE, AMBER, YELLOW = (0.80, 0.045, 0.035), (0.95, 0.22, 0.015), (0.95, 0.42, 0.02), (1.0, 0.62, 0.03)
GREEN, TEAL, CYAN, BLUE = (0.16, 0.62, 0.06), (0.02, 0.58, 0.40), (0.05, 0.60, 0.95), (0.05, 0.22, 0.95)
VIOLET, PINK, BONE, STEEL = (0.32, 0.10, 0.95), (0.95, 0.14, 0.50), (0.82, 0.74, 0.58), (0.36, 0.44, 0.52)
BROWN, OLIVE, ICE = (0.42, 0.19, 0.06), (0.27, 0.36, 0.08), (0.42, 0.78, 1.0)

ICONS = {
    # money, goals, menus
    '🧠': ('brain', PINK), '💎': ('cut-diamond', CYAN), '💵': ('cash', GREEN), '💰': ('swap-bag', AMBER),
    '⭐': ('round-star', YELLOW), '🏆': ('trophy', YELLOW), '🏅': ('medal', AMBER), '🔒': ('padlock', STEEL),
    '💪': ('biceps', ORANGE), '📋': ('notebook', AMBER), '🎒': ('backpack', OLIVE), '💾': ('save', CYAN),
    '⚙': ('gears', STEEL), '🎬': ('clapperboard', BONE), '✉': ('envelope', BONE), '👥': ('three-friends', CYAN),
    '📺': ('tv', VIOLET), '📤': ('share', BONE), '🎲': ('perspective-dice-six-faces-random', BONE),
    '⚔': ('crossed-swords', STEEL), '🛒': ('shopping-cart', AMBER), '🖼': ('photo-camera', STEEL),
    # modes
    '♾': ('infinity', AMBER), '🎖': ('star-medal', YELLOW), '📅': ('calendar', CYAN), '💀': ('death-skull', BONE),
    '☠': ('skull-crossed-bones', RED), '🚁': ('helicopter', OLIVE),
    # perks, training and upgrades
    '💥': ('mine-explosion', ORANGE), '🔫': ('heavy-bullets', AMBER), '✋': ('reload-gun-barrel', STEEL),
    '🔄': ('reload-gun-barrel', STEEL), '🗃': ('machine-gun-magazine', STEEL), '👟': ('running-shoe', TEAL),
    '❤': ('heart-plus', RED), '🧲': ('magnet', RED), '🎯': ('bullseye', RED), '🏹': ('supersonic-bullet', CYAN),
    '↪': ('ricochet', AMBER), '🧛': ('fangs', RED), '🍀': ('clover', GREEN), '❄': ('snowflake-2', ICE),
    '🌀': ('vortex', VIOLET), '🧨': ('dynamite', RED), '🔱': ('striking-arrows', CYAN), '🪚': ('circular-saw', STEEL),
    '🛸': ('delivery-drone', TEAL), '🔋': ('battery-pack-alt', GREEN), '💨': ('sprint', CYAN), '🚀': ('missile-swarm', ORANGE),
    '🔥': ('flame', ORANGE), '☄': ('cluster-bomb', ORANGE), '💠': ('ice-bolt', ICE), '🛰': ('defense-satellite', TEAL),
    '🩸': ('droplets', RED), '⚡': ('power-lightning', YELLOW), '👑': ('queen-crown', YELLOW), '🌩': ('heavy-lightning', YELLOW),
    '🛡': ('checked-shield', BLUE), '💣': ('flash-grenade', OLIVE), '👼': ('heart-beats', YELLOW), '☢': ('radioactive', YELLOW),
    # shop and kit
    '🩹': ('medical-pack', RED), '⛑': ('first-aid-kit', GREEN), '🚑': ('first-aid-kit', RED), '🤖': ('sentry-gun', OLIVE),
    '💢': ('land-mine', ORANGE), '🧱': ('brick-wall', BROWN), '📦': ('wooden-crate', BROWN), '💡': ('light-bulb', YELLOW),
    # gear
    '🦺': ('kevlar-vest', OLIVE), '🥋': ('abdominal-armor', BLUE), '🩳': ('trousers', TEAL), '🦔': ('spiked-shoulder-armor', RED),
    '🐾': ('rabbit-head', BONE), '👝': ('knapsack', BROWN), '🦷': ('tooth', YELLOW), '🫙': ('mason-jar', PINK),
    # badges
    '🐣': ('egg-eye', YELLOW), '🔟': ('rank-1', AMBER), '🥈': ('rank-2', STEEL), '🥇': ('rank-3', YELLOW),
    '⏱': ('stopwatch', CYAN), '🍖': ('ham-shank', ORANGE), '⛓': ('crossed-chains', STEEL), '💯': ('laurel-crown', YELLOW),
    '🥩': ('meat-cleaver', RED), '🎳': ('bowling-strike', VIOLET), '🌪': ('tornado', TEAL), '🚆': ('subway-train', STEEL),
    '🛢': ('oil-drum', RED), '🍍': ('pineapple', AMBER), '🕊': ('dove', BONE), '🧟': ('shambling-zombie', GREEN),
    '✝': ('gothic-cross', YELLOW), '👻': ('ghost', ICE), '🤢': ('slime', GREEN), '🩺': ('stethoscope', TEAL),
    '🕸': ('spider-web', BONE), '🧊': ('ice-cube', ICE), '📌': ('pin', RED), '♨': ('steam-blast', BONE),
    '🦾': ('mechanical-arm', STEEL), '🚨': ('siren', RED), '🧬': ('dna2', GREEN), '🔴': ('laser-warning', RED),
    '🪳': ('leeching-worm', PINK), '🫧': ('bubbles', VIOLET), '🔁': ('cycle', AMBER), '🧮': ('abacus', BROWN),
    '🪲': ('beetle-shell', VIOLET), '💊': ('pill', TEAL),
    # the coin you pick up, from ../loot (no paint: pack.py takes its picture from there)
    '🪙': ('coin', None),
}
