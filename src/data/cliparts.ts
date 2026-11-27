export interface ClipartItem {
  id: string;
  name: string;
  category: 'symbols' | 'gaming' | 'nature' | 'fun';
  /** SVG path(s) in a 0..100 x 0..100 viewBox, closed solid shapes for crisp 3D extrusion */
  paths: string[];
}

export const CLIPART_LIBRARY: ClipartItem[] = [
  {
    id: 'heart',
    name: 'Heart',
    category: 'symbols',
    paths: [
      'M 50 86 C 48 84 14 60 14 36 C 14 22 25 13 37 13 C 44 13 48 17 50 22 C 52 17 56 13 63 13 C 75 13 86 22 86 36 C 86 60 52 84 50 86 Z',
    ],
  },
  {
    id: 'star',
    name: 'Star',
    category: 'symbols',
    paths: [
      'M 50 10 L 61.8 34.5 L 88.8 38.2 L 69.2 57.1 L 74.0 84.0 L 50 71.2 L 26.0 84.0 L 30.8 57.1 L 11.2 38.2 L 38.2 34.5 Z',
    ],
  },
  {
    id: 'bolt',
    name: 'Lightning',
    category: 'symbols',
    paths: [
      'M 56 10 L 22 54 L 46 54 L 38 90 L 78 44 L 54 44 Z',
    ],
  },
  {
    id: 'diamond',
    name: 'Diamond',
    category: 'symbols',
    paths: [
      'M 30 18 L 70 18 L 88 40 L 50 86 L 12 40 Z',
    ],
  },
  {
    id: 'crown',
    name: 'Crown',
    category: 'symbols',
    paths: [
      'M 14 78 L 14 32 L 34 50 L 50 22 L 66 50 L 86 32 L 86 78 Z',
    ],
  },
  {
    id: 'flame',
    name: 'Flame',
    category: 'nature',
    paths: [
      'M 52 10 C 52 10 78 32 78 58 C 78 75 66 88 50 88 C 34 88 22 75 22 58 C 22 44 30 33 36 27 C 36 27 35 40 43 44 C 41 30 48 16 52 10 Z',
    ],
  },
  {
    id: 'moon',
    name: 'Crescent',
    category: 'nature',
    paths: [
      'M 62 14 C 38 14 20 31 20 52 C 20 73 38 88 60 88 C 71 88 80 83 86 76 C 72 78 56 68 54 51 C 52 35 61 21 75 16 C 71 14 66 14 62 14 Z',
    ],
  },
  {
    id: 'sun',
    name: 'Sun',
    category: 'nature',
    paths: [
      'M 50 27 A 23 23 0 1 0 50 73 A 23 23 0 1 0 50 27 Z',
      'M 46 8 L 54 8 L 54 21 L 46 21 Z',
      'M 46 79 L 54 79 L 54 92 L 46 92 Z',
      'M 8 46 L 21 46 L 21 54 L 8 54 Z',
      'M 79 46 L 92 46 L 92 54 L 79 54 Z',
      'M 20 26 L 26 20 L 34 28 L 28 34 Z',
      'M 66 72 L 72 66 L 80 74 L 74 80 Z',
      'M 74 20 L 80 26 L 72 34 L 66 28 Z',
      'M 28 66 L 34 72 L 26 80 L 20 74 Z',
    ],
  },
  {
    id: 'paw',
    name: 'Paw Print',
    category: 'nature',
    paths: [
      'M 50 48 C 36 48 26 60 28 74 C 29 82 37 86 44 84 C 48 83 52 83 56 84 C 63 86 71 82 72 74 C 74 60 64 48 50 48 Z',
      'M 22 36 A 8 10 0 1 0 22 56 A 8 10 0 1 0 22 36 Z',
      'M 78 36 A 8 10 0 1 0 78 56 A 8 10 0 1 0 78 36 Z',
      'M 38 18 A 8 11 0 1 0 38 40 A 8 11 0 1 0 38 18 Z',
      'M 62 18 A 8 11 0 1 0 62 40 A 8 11 0 1 0 62 18 Z',
    ],
  },
  {
    id: 'clover',
    name: 'Clover',
    category: 'nature',
    paths: [
      'M 50 48 C 36 48 28 32 38 20 C 46 12 54 12 62 20 C 72 32 64 48 50 48 Z',
      'M 50 52 C 36 52 28 68 38 80 C 46 88 54 88 62 80 C 72 68 64 52 50 52 Z',
      'M 48 50 C 48 36 32 28 20 38 C 12 46 12 54 20 62 C 32 72 48 64 48 50 Z',
      'M 52 50 C 52 36 68 28 80 38 C 88 46 88 54 80 62 C 68 72 52 64 52 50 Z',
    ],
  },
  {
    id: 'rocket',
    name: 'Rocket',
    category: 'fun',
    paths: [
      'M 50 10 C 64 26 68 46 66 66 L 78 78 L 62 76 L 56 84 L 44 84 L 38 76 L 22 78 L 34 66 C 32 46 36 26 50 10 Z',
    ],
  },
  {
    id: 'smile',
    name: 'Happy Face',
    category: 'fun',
    paths: [
      'M 50 12 A 38 38 0 1 0 50 88 A 38 38 0 1 0 50 12 Z M 37 36 A 5 5 0 1 1 37 46 A 5 5 0 1 1 37 36 Z M 63 36 A 5 5 0 1 1 63 46 A 5 5 0 1 1 63 36 Z M 31 58 L 38 54 C 42 62 58 62 62 54 L 69 58 C 63 72 37 72 31 58 Z',
    ],
  },
  {
    id: 'ghost',
    name: 'Ghost',
    category: 'fun',
    paths: [
      'M 50 14 C 31 14 20 28 20 48 L 20 86 L 32 76 L 41 86 L 50 76 L 59 86 L 68 76 L 80 86 L 80 48 C 80 28 69 14 50 14 Z M 38 40 A 5.5 6.5 0 1 1 38 53 A 5.5 6.5 0 1 1 38 40 Z M 62 40 A 5.5 6.5 0 1 1 62 53 A 5.5 6.5 0 1 1 62 40 Z',
    ],
  },
  {
    id: 'music',
    name: 'Music Note',
    category: 'fun',
    paths: [
      'M 42 16 L 80 10 L 80 68 C 80 77 72 84 62 84 C 53 84 47 78 47 70 C 47 62 54 56 63 56 C 67 56 70 57 72 59 L 72 28 L 42 33 L 42 74 C 42 83 34 90 24 90 C 15 90 9 84 9 76 C 9 68 16 62 25 62 C 29 62 32 63 34 65 L 34 17 Z',
    ],
  },
  {
    id: 'coffee',
    name: 'Coffee',
    category: 'fun',
    paths: [
      'M 20 34 L 68 34 L 68 62 C 68 75 58 84 44 84 C 30 84 20 75 20 62 Z',
      'M 68 40 L 76 40 C 83 40 87 45 87 52 C 87 59 83 64 76 64 L 68 64 L 68 57 L 75 57 C 78 57 80 55 80 52 C 80 49 78 47 75 47 L 68 47 Z',
      'M 32 14 L 39 14 L 39 27 L 32 27 Z',
      'M 49 12 L 56 12 L 56 27 L 49 27 Z',
    ],
  },
  {
    id: 'gamepad',
    name: 'Controller',
    category: 'gaming',
    paths: [
      'M 28 28 L 72 28 C 83 28 90 39 90 54 C 90 68 83 76 74 76 C 68 76 64 70 60 64 L 40 64 C 36 70 32 76 26 76 C 17 76 10 68 10 54 C 10 39 17 28 28 28 Z M 27 40 L 27 46 L 21 46 L 21 52 L 27 52 L 27 58 L 33 58 L 33 52 L 39 52 L 39 46 L 33 46 L 33 40 Z M 69 40 A 4.5 4.5 0 1 1 69 49 A 4.5 4.5 0 1 1 69 40 Z M 61 49 A 4.5 4.5 0 1 1 61 58 A 4.5 4.5 0 1 1 61 49 Z',
    ],
  },
  {
    id: 'sword',
    name: 'Sword',
    category: 'gaming',
    paths: [
      'M 78 12 L 88 22 L 46 64 L 56 74 L 49 81 L 37 69 L 22 84 L 16 78 L 31 63 L 19 51 L 26 44 L 36 54 Z',
    ],
  },
  {
    id: 'shield',
    name: 'Shield',
    category: 'gaming',
    paths: [
      'M 50 12 L 82 24 L 82 52 C 82 70 67 83 50 90 C 33 83 18 70 18 52 L 18 24 Z',
    ],
  },
  {
    id: 'skull',
    name: 'Skull',
    category: 'gaming',
    paths: [
      'M 50 14 C 28 14 18 28 18 47 C 18 58 23 66 30 70 L 30 84 L 41 84 L 41 75 L 46 75 L 46 84 L 54 84 L 54 75 L 59 75 L 59 84 L 70 84 L 70 70 C 77 66 82 58 82 47 C 82 28 72 14 50 14 Z M 35 44 A 7 7 0 1 1 35 58 A 7 7 0 1 1 35 44 Z M 65 44 A 7 7 0 1 1 65 58 A 7 7 0 1 1 65 44 Z',
    ],
  },
  {
    id: 'arrow-up',
    name: 'Arrow Up',
    category: 'symbols',
    paths: [
      'M 50 14 L 84 50 L 63 50 L 63 86 L 37 86 L 37 50 L 16 50 Z',
    ],
  },
  {
    id: 'check',
    name: 'Checkmark',
    category: 'symbols',
    paths: [
      'M 82 22 L 90 30 L 41 79 L 12 50 L 20 42 L 41 63 Z',
    ],
  },
  {
    id: 'gear',
    name: 'Gear',
    category: 'symbols',
    paths: [
      'M 44 10 L 56 10 L 58 21 C 62 22 65 24 68 26 L 78 20 L 86 28 L 80 38 C 82 41 83 45 84 48 L 94 50 L 94 62 L 83 64 C 82 68 80 71 78 74 L 84 84 L 76 92 L 66 86 C 63 88 59 89 56 90 L 54 100 L 42 100 L 40 90 C 36 89 33 87 30 85 L 20 91 L 12 83 L 18 73 C 16 70 15 66 14 63 L 4 61 L 4 49 L 15 47 C 16 43 18 40 20 37 L 14 27 L 22 19 L 32 25 C 35 23 39 22 42 21 Z M 50 38 A 14 14 0 1 0 50 66 A 14 14 0 1 0 50 38 Z',
    ],
  },
  {
    id: 'play',
    name: 'Play',
    category: 'symbols',
    paths: [
      'M 26 16 L 82 50 L 26 84 Z',
    ],
  },
  {
    id: 'cat',
    name: 'Cat Face',
    category: 'fun',
    paths: [
      'M 20 18 L 36 34 C 41 32 45 31 50 31 C 55 31 59 32 64 34 L 80 18 L 82 54 C 82 72 68 84 50 84 C 32 84 18 72 18 54 Z M 36 48 A 5 6 0 1 1 36 60 A 5 6 0 1 1 36 48 Z M 64 48 A 5 6 0 1 1 64 60 A 5 6 0 1 1 64 48 Z M 45 64 L 55 64 L 50 71 Z',
    ],
  },
];

export function getClipartById(id: string): ClipartItem {
  return CLIPART_LIBRARY.find((c) => c.id === id) ?? CLIPART_LIBRARY[0];
}
