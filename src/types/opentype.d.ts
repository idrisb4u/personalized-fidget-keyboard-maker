declare module 'opentype.js' {
  export interface PathCommand {
    type: 'M' | 'L' | 'Q' | 'C' | 'Z';
    x?: number;
    y?: number;
    x1?: number;
    y1?: number;
    x2?: number;
    y2?: number;
  }

  export interface OpenTypePath {
    commands: PathCommand[];
  }

  export interface OpenTypeFont {
    getPath(text: string, x: number, y: number, fontSize: number): OpenTypePath;
    charToGlyph(char: string): { index: number };
  }

  export function parse(buffer: ArrayBuffer): OpenTypeFont;
}

declare module '*.woff?url' {
  const src: string;
  export default src;
}

declare module '*.ttf?url' {
  const src: string;
  export default src;
}
