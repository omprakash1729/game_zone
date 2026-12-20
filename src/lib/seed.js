// Default game catalogue — mirrors the seed rows in supabase/schema.sql.
// `shape` is the dotted formation shown in the hero (see src/particles/shapes.js).
const STD = { price_1: 150, price_2: 200, price_3: 250, max_players: 3, active: true };

export const SEED_GAMES = [
  {
    id: 'gta-vi', title: 'GTA VI', genre: 'Open World · Crime',
    tagline: 'Welcome back to Vice.',
    description: 'Neon nights, fast cars and a sun-drenched state full of trouble.',
    ...STD, price_1: 140, price_2: 140, price_3: 140, sort_order: 1, accent: '#ff4fa3', shape: 'vice', image_url: '/games/gta-vi.webp',
  },
  {
    id: 'god-of-war-ragnarok', title: 'God of War Ragnarök', genre: 'Action · Adventure',
    tagline: 'Fimbulwinter is ending.',
    description: 'Axe in hand, travel the Nine Realms in one of the most cinematic games ever made.',
    ...STD, sort_order: 2, accent: '#e8443a', shape: 'warrior', image_url: '/games/god-of-war-ragnarok.webp',
  },
  {
    id: 'mortal-kombat-2', title: 'Mortal Kombat 2', genre: 'Fighting',
    tagline: 'Get over here.',
    description: 'Brutal one-on-one fights and finishers. Bring a rival and play first to five.',
    ...STD, sort_order: 3, accent: '#ffc400', shape: 'ninja', image_url: '/games/mortal-kombat-2.webp',
  },
  {
    id: 'nba-2k27', title: 'NBA 2K27', genre: 'Sports',
    tagline: 'Run the court with your crew.',
    description: 'Pick your squad, call the plays and settle it on the hardwood.',
    ...STD, sort_order: 4, accent: '#ff3b3b', shape: 'ball', image_url: '/games/nba-2k27.webp',
  },
  {
    id: 'asphalt-8', title: 'Asphalt 8: Airborne', genre: 'Racing',
    tagline: 'Nitro on. Rivals off.',
    description: 'High-speed arcade racing with jumps, drifts and supercars. Race your friends head to head.',
    ...STD, sort_order: 5, accent: '#ff3b30', shape: 'car', image_url: '/games/asphalt-8.webp',
  },
  {
    id: 'ghost-of-tsushima', title: 'Ghost of Tsushima', genre: 'Action · Samurai',
    tagline: 'Honour dies on the battlefield.',
    description: 'Duel, sneak and ride across feudal Japan as the last samurai of Tsushima.',
    ...STD, sort_order: 6, accent: '#e8e2d4', shape: 'samurai', image_url: '/games/ghost-of-tsushima.webp',
  },
  {
    id: 'spider-man-2', title: "Marvel's Spider-Man 2", genre: 'Action · Open World',
    tagline: 'Swing through a living New York.',
    description: 'Two heroes, one city. Web-swing across Manhattan and Brooklyn.',
    ...STD, sort_order: 7, accent: '#e62429', shape: 'spidey', image_url: '/games/spider-man-2.webp',
  },
];
