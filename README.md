# DEEP SIGNAL
**0.3.0 – Povrchový úkryt, živý šelf a hlbinný zlom (QA build).**

Android-first podmorská FPS kooperatívna adventúra pre dvoch rovnocenných potápačov. Voľný prieskum, suroviny, spoločný sklad, lov jedlých rýb, hlad, výroba dvoch tlakových oblekov (44 → 70 → 100 m), skutočný zostup z plytkého šelfu pri povrchu až do približne 87 m a tmavnutie vody podľa hĺbky. Štart v plávajúcom ochrannom module, živý útes a ryby; západný vrak je mimo hlavnej osi prieskumu. Hlbinná geóda je nový objav za tlakovým limitom Mk I. Voliteľná výskumná schránka z vraku odomyká recept na silnejšie hlbinné svetlo. Starý vrak sa stáva voliteľným objavom; krátky 0.1.0 tréning zostáva samostatný.

- GitHub Pages: https://nosayy.github.io/DEEP-SIGNAL/
- Android: najlepšie na šírku; joystick, ťahanie kamery, stúpanie/klesanie, kontextová interakcia.
- PC: WASD, myš / drag, Space/C, Shift, E, F.
- CO-OP: public PeerJS signaling / WebRTC. Pri prísnom NAT môže byť potrebný TURN; skutočné internetové CO-OP nie je ešte potvrdené. Hostiteľ musí ostať online.
- Uloženie: samostatný lokálny solo a hostiteľský CO-OP svet v prehliadači; 0.2.0 uložený svet sa migruje do 0.3.0; hosť zatiaľ nemôže samostatne pokračovať v hostiteľovom svete. Žiadny platený backend.
- Zatiaľ kompaktný svet s tromi výškovými pásmami, bez výstavby základní a vozidiel. Fyzický dvojmobilový CO-OP test až pri finálnom kandidátovi podľa používateľa.

[Design pôvodnej misie](docs/DESIGN.md) · [Nový survival plán](docs/SURVIVAL-PLAN.md)

Vývoj: `npm ci`, `npm test`. Statické súbory odkazujú na verziované Three.js a PeerJS cez CDN. DevDependencies slúžia len na testovanie. `CHROME=/cesta/k/chromiu node tests/browser-fixture.mjs` testuje pôvodnú misiu; `node tests/browser-survival.mjs` testuje survival svet cez lokálny testovací transport (nie WebRTC). Test rozloženia sveta: `node tests/browser-layout.mjs`; jedlo: `node tests/browser-food.mjs`. Skutočný lokálny TURN pokus zatiaľ timeoutoval.

Credits: originálna procedurálna grafika, zvuky a mechaniky. Three.js (MIT), PeerJS (MIT).
