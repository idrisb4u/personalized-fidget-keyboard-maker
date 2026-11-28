# KeyForge 3D — Personalized Fidget Keyboard Maker

A real-time WYSIWYG 3D CAD studio for designing and exporting 3D-printable **Cherry MX mechanical switch** fidget keyboards.

## Features

- **Configurable Key Count & Layouts**: 1 to 9 keys in **Straight Line**, **Vertical Stick**, **Right Angle (L)**, **Compact Grid**, **T-Cluster / WASD**, and **Staggered Rows**.
- **Per-Key Customization**: Click any key directly in the 3D viewport or inspector to set individual **letters/labels** across **8 bundled 3D fonts** (`Modern Sans`, `Classic Serif`, `Tech Mono`, `Comic Sans`, `Bubble`, `Calligraphy`, `Fine Script`, `Retro Pixel`), **24 crisp vector cliparts**, or **blank** caps, plus **Raised (Embossed)** or **Recessed (Debossed)** 3D relief and custom colorways.
- **Keyring Loop**: Optional integrated keyring hole with configurable anchor side (`Left`, `Top`, `Right`) and hole diameter (`3.5mm–6.5mm`).
- **Cherry MX Standard Compatibility & Hidden-Switch Case**:
  - Minimal-filament recessed bezel (`7.8 mm` shroud above plate, `1.6 mm` printable 3-wall outer rim, `9.8–10.2 mm` lower cavity) conceals the mechanical switch housing & stem while protecting `8.3 mm` switch pins
  - Compact `4.5 mm`-tall keyring lug with `1.8 mm` ring wall (`3.2 mm` default hole)
  - Selectable **Sound Profile** (`Loud`: 5.6 mm ports + 45° vaulted resonance tunnels + crisp 1.25 mm caps; `High Pitch`: tight isolated cavities + 3.3 mm ports + 1.35 mm caps; `Soft`: 1.4 mm sealed floor + heavy 1.75 mm caps) with matching interactive click-test audio
  - `19.05 mm` standard 1u key pitch
  - `14.0 mm` (+ configurable print tolerance) switch cutouts in a `1.5 mm` snap-in plate
  - `16.4 mm` internal clip-clearance pockets with `45°` support-free chamfer (prints upright with zero supports)
  - `5.5 mm` keycap `+` cross stem with selectable fit tolerance (`Tight` / `Standard` / `Loose`)
- **WYSIWYG 3D Viewport**: Assembled, Exploded Stem, and Print Bed view modes with interactive click-test switch travel & synthesized tactile sound.
- **Multi-STL Export**: Export the Base STL and each individual Keycap STL separately or bundled in a `.zip` archive with a print guide.

## Development

```bash
npm install
npm run dev
npm test
npm run build
```
