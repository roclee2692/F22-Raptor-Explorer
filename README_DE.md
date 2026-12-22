# F-22 Raptor 3D-Explorer

Eine interaktive Lehranwendung zur F-22-Struktur mit React, TypeScript, Three.js und React Three Fiber. Das Modell wird im Code erzeugt und bietet auswählbare Bauteile, eine reversible Explosionsansicht, Kameraansichten und ein Lehrpanel.

## Start

Node.js 18+ und npm werden benötigt:

```bash
npm ci
npm run dev
```

Öffne <http://127.0.0.1:5196>. Für den Produktionsbuild: `npm run build`; Vorschau: `npm run preview`.

## Funktionen

Unterstützt werden eine reversible Explosionsansicht von 0–100 %, Wiedergabe/Pause/Wiederherstellung, Drehen/Zoomen/Verschieben, acht Kameraansichten, Bauteilmarkierung und Fokus, Beschriftungen, Isolieren/Transparenz/Ausblenden, Fahrwerkssteuerung und synchronisierte Auswahl. Tasten: Leertaste, R, 1–8, H/T/F und Esc.

## Öffentliche Referenzen und Grenzen

Das Modell ist eine vereinfachte Lehrvisualisierung, kein offizielles CAD-, Zulassungs- oder Konstruktionsmodell. Öffentliche Referenzwerte sind etwa 18,90 m Länge, 13,56 m Spannweite, 5,08 m Höhe, zwei F119-PW-100-Triebwerke und zweidimensionale Schubvektordüsen. Quellen: [US-Air-Force-Fact-Sheet](https://www.af.mil/About-Us/Fact-Sheets/Display/Article/104506/f-22-raptor/About-Us/f-22-raptor/) und [Lockheed-Martin-Produktkarte](https://www.lockheedmartin.com/content/dam/lockheed-martin/aero/documents/f22/F-22-Product-Card.pdf). Querschnitte, Innenaufbau, Texturen, Radar-/Cockpit-/Waffenfachdetails, Spalten und nicht belegte Winkel sind didaktische Näherungen.

Im Audit liefen `npm ci`, `npm run typecheck` und `npm run build` in einer Linux-Cloud-Umgebung erfolgreich. Es gibt kein Testskript und keinen GitHub-Actions-Workflow; eine Browser-/WebGL-Abnahme wird nicht behauptet.

## Lizenz

MIT License; siehe [LICENSE](LICENSE).
