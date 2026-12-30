# Third-Party Open-Source Notices & Attributions

This project builds on outstanding open-source software and hardware documentation. Below is a summary of bundled firmware, runtime dependencies, and attributions.

---

## Bundled Firmware & MicroPython Assets

| Component | Source / Author | License | Usage |
|---|---|---|---|
| **MicroPython for BBC micro:bit V2 (`v2.1.2`)** (`public/firmware/micropython-microbit-v2.hex`) | Micro:bit Educational Foundation & Damien P. George (`microbit-foundation/micropython-microbit-v2`) | MIT | Base runtime `.hex` image used client-side for offline BBC micro:bit V2 `.hex` export. Built-in 5×5 LED `Image` bitmaps and `music` melody definitions in `src/sim/runtime/pyModules.ts` and `src/sim/hal/MicrobitFontAndImages.ts` also follow the MIT-licensed micro:bit MicroPython specification. |
| **MicroPython WebAssembly** (`@micropython/micropython-webassembly-pyscript`) | MicroPython & PyScript contributors | MIT | Prebuilt upstream MicroPython WebAssembly VM executed inside the browser Simulation Web Worker and headless Vitest tests. |
| **`@microbit/microbit-fs`** & **`@microbit/microbit-universal-hex`** | Micro:bit Educational Foundation | MIT | Packs student `.py` files and `maqueen.py` into valid BBC micro:bit V2 MicroPython Intel HEX filesystem images. |
| **`nrf-intel-hex`** | Nordic Semiconductor ASA | MIT | Transitive Intel HEX encoder/decoder used by `@microbit/microbit-fs`. |

---

## Application Dependencies

| Package | License | Role |
|---|---|---|
| **React** & **React DOM** (`react`, `react-dom`) | MIT | UI component rendering |
| **CodeMirror 6** (`codemirror`, `@codemirror/*`) | MIT | Multi-file Python code editor, syntax highlighting, autocomplete & line decorations |
| **Zustand** (`zustand`) | MIT | Lightweight client state management |
| **idb-keyval** (`idb-keyval`) | Apache-2.0 | Local IndexedDB persistence for saved projects, workspaces, and custom courses |
| **Lucide React** (`lucide-react`) | ISC | UI icons |
| **Tailwind CSS** (`tailwindcss`, `@tailwindcss/vite`) | MIT | Utility-first styling |
| **Vite** (`vite`) | MIT | Dev server, Web Worker bundling, and static production builds |
| **TypeScript** (`typescript`) | Apache-2.0 | Static typing |
| **Vitest** (`vitest`) | MIT | Unit and headless MicroPython WASM integration test runner |

---

## Hardware References & Trademark Notice

- DFRobot Maqueen Lite (V4.2 / `ROB0148`) pin mappings and I2C register protocol (`0x10`) were verified against public DFRobot documentation and the open-source `DFRobot/pxt-maqueen` reference repository.
- **Trademark Notice:** BBC and micro:bit are trademarks of the British Broadcasting Corporation / Micro:bit Educational Foundation. DFRobot and Maqueen are trademarks of DFRobot. This project is an independent open-source educational simulator and is not officially affiliated with or endorsed by DFRobot or the Micro:bit Educational Foundation.
