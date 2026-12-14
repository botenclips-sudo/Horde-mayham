/**
 * GameAnalytics keys (gameanalytics.com > your game > Settings > Game information).
 * Both are meant to ship inside the game: the "secret" key only signs events, it can't read your data.
 * Empty = analytics off (the game runs exactly the same, nothing is downloaded or sent).
 * A build can also set them with VITE_GA_GAME_KEY / VITE_GA_SECRET_KEY.
 */
export const GA_GAME_KEY: string = import.meta.env.VITE_GA_GAME_KEY ?? '';
export const GA_SECRET_KEY: string = import.meta.env.VITE_GA_SECRET_KEY ?? '';
