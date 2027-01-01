# DEEP SIGNAL
**0.1.0 – Stratený signál / prvá hrateľná kapitola (QA build).**

Android-first podmorská FPS kooperatívna adventúra. Dvaja rovnocenní potápači, jedna expedícia. Vytvor miestnosť, partner zadá kód. Aktivujte dva ventily pri vraku, obaja uchopte výskumnú schránku a dopravte ju na základňu. Tréning je samostatný offline režim s asistenciou.

- GitHub Pages: https://nosayy.github.io/DEEP-SIGNAL/
- Android: najlepšie na šírku; joystick, ťahanie kamery, stúpanie/klesanie, kontextová interakcia.
- PC: WASD, myš / drag, Space/C, Shift, E, F.
- CO-OP: public PeerJS signaling / WebRTC. Pri prísnom NAT môže byť potrebný TURN; nezaručujeme všetky siete. Hostiteľ musí ostať online.
- Žiadny platený backend. Hra je v prehliadači; bez bundlera. Two-phone a POCO merania sú používateľská akceptačná brána.

[Design](docs/DESIGN.md) · [Plan](docs/PLAN.md)

Vývoj: `npm ci`, `npm test`. Statické súbory odkazujú na verziované Three.js a PeerJS cez CDN. DevDependencies slúžia len na testovanie. `CHROME=/cesta/k/chromiu node tests/browser-fixture.mjs` simuluje transport v dvoch prehliadačoch; skutočný WebRTC test `node tests/browser.mjs` pri lokálnom TURN spojení zatiaľ timeoutoval.

Credits: originálna procedurálna grafika, zvuky a mechaniky. Three.js (MIT), PeerJS (MIT).
