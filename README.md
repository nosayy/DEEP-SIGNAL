# DEEP SIGNAL
**0.5.0 – Prežitie, výskum a nástroje (QA build).**

Android-first podmorská FPS kooperatívna adventúra pre dvoch rovnocenných potápačov. Voľný prieskum, suroviny, spoločný sklad, lov jedlých rýb, hlad, výroba dvoch tlakových oblekov (44 → 70 → 100 m), skutočný zostup z plytkého šelfu pri povrchu až do približne 87 m a tmavnutie vody podľa hĺbky. Štart v plávajúcom ochrannom module, živý útes a ryby; západný vrak je mimo hlavnej osi prieskumu. Hlbinná geóda je nový objav za tlakovým limitom Mk I. Voliteľná výskumná schránka z vraku odomyká recept na silnejšie hlbinné svetlo. Voda a jedlo: hlad a hydratácia, varenie rýb, pitie a priame podávanie zásob partnerovi; štartovací zásobník a vlastný napájaný odsoľovač. Výskum: skener, zber vlákna rezačkou, spoločné objavy a rýchlejšie plutvy. Stavba: zober stavebný minerál, vyber habitat, turbínu alebo sklad, namier na dno a potvrď vhodný náhľad. Habitat (4), turbína (2), sklad (1) a odsoľovač (3) stoja minerál z osobného batohu. Prúdová turbína napája dve spotrebné jednotky v dosahu 10 m, habitaty majú prednosť pred odsoľovačmi; napájaný habitat dopĺňa kyslík a sprístupňuje výrobu. Vstup cez poklop, demontáž s vrátením surovín, spoločný progres. Starý vrak sa stáva voliteľným objavom; krátky 0.1.0 tréning zostáva samostatný.

- GitHub Pages: https://nosayy.github.io/DEEP-SIGNAL/
- Android: najlepšie na šírku; joystick, ťahanie kamery, stúpanie/klesanie, kontextová interakcia.
- PC: WASD, myš / drag, Space/C, Shift, E, F.
- CO-OP: public PeerJS signaling / WebRTC. Pri prísnom NAT môže byť potrebný TURN; skutočné internetové CO-OP nie je ešte potvrdené. Hostiteľ musí ostať online.
- Uloženie: samostatný lokálny solo a hostiteľský CO-OP svet v prehliadači; svety 0.2.0 až 0.4.0 sa migrujú do 0.5.0; hosť zatiaľ nemôže samostatne pokračovať v hostiteľovom svete. Žiadny platený backend.
- Zatiaľ kompaktný svet s tromi výškovými pásmami, prvé štyri stavebné moduly; prepojovacie chodby a vozidlá ešte nie sú hotové. Fyzický dvojmobilový CO-OP test až pri finálnom kandidátovi podľa používateľa.

[Design pôvodnej misie](docs/DESIGN.md) · [Nový survival plán](docs/SURVIVAL-PLAN.md)

Vývoj: `npm ci`, `npm test`. Statické súbory odkazujú na verziované Three.js a PeerJS cez CDN. DevDependencies slúžia len na testovanie. `CHROME=/cesta/k/chromiu node tests/browser-fixture.mjs` testuje pôvodnú misiu; `node tests/browser-survival.mjs` testuje survival svet cez lokálny testovací transport (nie WebRTC). Test rozloženia sveta: `node tests/browser-layout.mjs`; jedlo: `node tests/browser-food.mjs`; výstavba dvoch klientov: `node tests/browser-building.mjs`; výskum a strava: `node tests/browser-life-support.mjs`; odsoľovač: `node tests/browser-purifier.mjs`. Skutočný lokálny TURN pokus zatiaľ timeoutoval.

Credits: originálna procedurálna grafika, zvuky a mechaniky. Three.js (MIT), PeerJS (MIT).
