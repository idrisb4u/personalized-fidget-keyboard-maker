import { parse, OpenTypeFont } from 'opentype.js';
import { KEY_FONT_OPTIONS } from '../data/fonts';
import { KeyFontId } from '../types/fidget';

const loadedFonts = new Map<KeyFontId, OpenTypeFont>();
let initPromise: Promise<void> | null = null;

async function readFontBuffer(assetUrl: string, fileName: string): Promise<ArrayBuffer> {
  if (typeof window !== 'undefined') {
    const res = await fetch(assetUrl);
    if (!res.ok) throw new Error(`Failed to fetch font ${fileName}: ${res.status}`);
    return res.arrayBuffer();
  }

  // Node / Vitest path (dynamic specifier keeps Vite browser bundle clean)
  const fsName = 'node:' + 'fs';
  const pathName = 'node:' + 'path';
  const fs = (await import(/* @vite-ignore */ fsName)) as {
    readFileSync: (p: string) => Uint8Array;
  };
  const path = (await import(/* @vite-ignore */ pathName)) as {
    resolve: (...parts: string[]) => string;
  };
  const filePath = path.resolve(
    /* @vite-ignore */ decodeURIComponent(new URL('../assets/fonts/' + fileName, import.meta.url).pathname.replace(/^\/([a-zA-Z]:)/, '$1'))
  );
  const bytes = fs.readFileSync(filePath);
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

/**
 * Preloads and parses all OpenType/WOFF/TTF fonts and registers CSS @font-face rules
 * so both the 3D extruder and UI font picker buttons render accurately.
 */
export async function initFonts(): Promise<void> {
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const tasks = KEY_FONT_OPTIONS.filter((opt) => opt.assetUrl && opt.fileName).map(
      async (opt) => {
        const buffer = await readFontBuffer(opt.assetUrl!, opt.fileName!);
        const parsed = parse(buffer);
        loadedFonts.set(opt.id, parsed);

        if (typeof window !== 'undefined' && typeof FontFace !== 'undefined') {
          try {
            const familyName = opt.cssFamily.split(',')[0].replace(/['"]/g, '').trim();
            const face = new FontFace(familyName, buffer.slice(0));
            await face.load();
            document.fonts.add(face);
          } catch {
            // Cosmetic CSS preview fallback; OpenType 3D extrusion still works
          }
        }
      }
    );
    await Promise.all(tasks);
  })();

  return initPromise;
}

export function getOpenTypeFont(fontId: KeyFontId): OpenTypeFont | null {
  return loadedFonts.get(fontId) ?? null;
}
