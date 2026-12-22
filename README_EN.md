# F-22 Raptor 3D Explorer

An interactive F-22 structural teaching application built with React, TypeScript, Three.js, and React Three Fiber. It provides a code-generated model, independently selectable parts, reversible exploded-view progress, camera presets, and a teaching panel.

## Run

Requires Node.js 18+ and npm:

```bash
npm ci
npm run dev
```

Open <http://127.0.0.1:5196>. Build with `npm run build` and preview with `npm run preview`.

## Features and controls

The app supports a reversible 0–100% exploded view, play/pause/restore controls, orbit/zoom/pan, eight camera views, part highlighting and focus, labels and guide lines, isolate/transparent/hide modes, landing-gear controls, and synchronized directory/scene selection. Keyboard shortcuts: Space (explode/collapse), R (restore), 1–8 (camera views), H/T/F (hide/transparent/focus selected part), and Escape (clear selection).

## Public references and limits

The model is a simplified teaching visualization, not official CAD, an airworthiness model, or engineering data. Public reference values include approximately 18.90 m length, 13.56 m span, 5.08 m height, two F119-PW-100 engines, and two-dimensional thrust-vectoring nozzles. See the [U.S. Air Force F-22 fact sheet](https://www.af.mil/About-Us/Fact-Sheets/Display/Article/104506/f-22-raptor/About-Us/f-22-raptor/) and [Lockheed Martin product card](https://www.lockheedmartin.com/content/dam/lockheed-martin/aero/documents/f22/F-22-Product-Card.pdf). Cross-sections, internal layout, textures, radar/cockpit/weapons-bay details, gaps, and unsourced angles are approximate teaching choices.

For this audit, `npm ci`, `npm run typecheck`, and `npm run build` passed in a Linux cloud environment. There is no test script or GitHub Actions workflow, so no browser/WebGL acceptance is claimed.

## License

MIT License; see [LICENSE](LICENSE).
