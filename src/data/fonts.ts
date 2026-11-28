import { KeyFontId } from '../types/fidget';
import playfairUrl from '../assets/fonts/playfair-700.woff?url';
import monoUrl from '../assets/fonts/jetbrains-mono-700.woff?url';
import comicUrl from '../assets/fonts/comic-neue-700.woff?url';
import bubbleUrl from '../assets/fonts/titan-one-400.woff?url';
import pacificoUrl from '../assets/fonts/pacifico-400.woff?url';
import scriptUrl from '../assets/fonts/dancing-script-700.woff?url';
import pixelUrl from '../assets/fonts/press-start-2p-400.woff?url';

export interface FontOption {
  id: KeyFontId;
  name: string;
  category: 'typical' | 'expressive';
  sample: string;
  cssFamily: string;
  assetUrl?: string;
  fileName?: string;
}

export const KEY_FONT_OPTIONS: FontOption[] = [
  {
    id: 'sans',
    name: 'Modern Sans',
    category: 'typical',
    sample: 'Aa',
    cssFamily: "'Inter', sans-serif",
  },
  {
    id: 'serif',
    name: 'Classic Serif',
    category: 'typical',
    sample: 'Aa',
    cssFamily: "'KeyForgeSerif', Georgia, serif",
    assetUrl: playfairUrl,
    fileName: 'playfair-700.woff',
  },
  {
    id: 'mono',
    name: 'Tech Mono',
    category: 'typical',
    sample: '0x',
    cssFamily: "'KeyForgeMono', monospace",
    assetUrl: monoUrl,
    fileName: 'jetbrains-mono-700.woff',
  },
  {
    id: 'comic',
    name: 'Comic Sans',
    category: 'expressive',
    sample: 'Hi!',
    cssFamily: "'KeyForgeComic', cursive",
    assetUrl: comicUrl,
    fileName: 'comic-neue-700.woff',
  },
  {
    id: 'bubble',
    name: 'Bubble',
    category: 'expressive',
    sample: 'Pop',
    cssFamily: "'KeyForgeBubble', fantasy",
    assetUrl: bubbleUrl,
    fileName: 'titan-one-400.woff',
  },
  {
    id: 'calligraphy',
    name: 'Calligraphy',
    category: 'expressive',
    sample: 'Joy',
    cssFamily: "'KeyForgeCalligraphy', cursive",
    assetUrl: pacificoUrl,
    fileName: 'pacifico-400.woff',
  },
  {
    id: 'script',
    name: 'Fine Script',
    category: 'expressive',
    sample: 'Luv',
    cssFamily: "'KeyForgeScript', cursive",
    assetUrl: scriptUrl,
    fileName: 'dancing-script-700.woff',
  },
  {
    id: 'pixel',
    name: 'Retro Pixel',
    category: 'expressive',
    sample: '8b',
    cssFamily: "'KeyForgePixel', monospace",
    assetUrl: pixelUrl,
    fileName: 'press-start-2p-400.woff',
  },
];
