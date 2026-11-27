# KeyForge 3D — Personalized Fidget Keyboard Maker

A real-time WYSIWYG 3D CAD studio for designing and exporting 3D-printable **Cherry MX mechanical switch** fidget keyboards.

## Features

- **Configurable Key Count & Layouts**: 1 to 9 keys in **Straight Line**, **Vertical Stick**, **Right Angle (L)**, **Compact Grid**, **T-Cluster / WASD**, and **Staggered Rows**.
- **Per-Key Customization**: Click any key directly in the 3D viewport or inspector to set individual **letters/labels**, **24 crisp vector cliparts**, or **blank** caps, plus **Raised (Embossed)** or **Recessed (Debossed)** 3D relief and custom colorways.
- **Keyring Loop**: Optional integrated keyring hole with configurable anchor side (`Left`, `Top`, `Right`) and hole diameter (`3.5mm–6.5mm`).
- **Cherry MX Standard Compatibility & Hidden-Switch Case**:
  - Recessed outer bezel shroud (`8.6 mm` default above plate) conceals the mechanical switch housing & stem just like a real mechanical keyboard case
  - Tunable **Acoustic Chamber** (`Deep Thock` 2.0 mm solid bottom soundboard, `Crisp Pop` with 4.5 mm tuned sound ports, or `Open Base`) and thickened keycap walls (`1.55 mm` walls / `1.9 mm` roof)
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
