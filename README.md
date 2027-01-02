# DVOJ-SERVIS: Totálny chaos Ultra — 2.2.0
Original 3D kooperatívna autodielňa pre dvoch mechanikov. Sedem dní, 13 áut, spoločný dlh 10 000 €, reputácia a finálny Hypercar. Od výhry k voľnej hre alebo novej kampani.

**Spustenie:** https://nosayy.github.io/DEEP-SIGNAL/?v=220. Otvorte rovnaký odkaz na dvoch zariadeniach. Prvý hráč vytvorí miestnosť, druhý zadá šesťmiestny kód. Hostiteľ musí ostať online. Mobil najlepšie na šírku: joystick, zdvihnúť/položiť/rozbaliť, použiť, hodiť. PC: WASD/šípky, E/F/G. Prácu preruší pohyb, pustenie predmetu alebo zásah; pri hustení stlačte STOP medzi 90–100 %.

## Vizuálny upgrade
Päť originálnych GLB modelov vytvorených v Blenderi 4.3.2 cez bpy. Garáž s cutaway pohľadom, hydraulické vybavenie a vylepšenia, štyri artikulované autá, 27 prenosných dielov/náradia a dvaja animovateľní mechanici. PBR mapy Base Color, normal, packed roughness/metallic, emission na vybraných materiáloch; JPEG 512/1024 px. ACES, lokálna PMREM environment mapa, jedno 1024² tieňové svetlo, adaptívne DPR do 1.5, 160 častíc pre požiar, hasenie, iskry, lakovanie a konfety. Bez náročného bloom/postprocessingu. Päť súborov spolu 7.997 MB (7.63 MiB). Build krok nie je potrebný.

## Mechaniky
Diagnostika OBD, kolesá/brzdy/tlmiče/tlak, kapota/olej/rozvody/chladiaca, požiar, batéria/nabíjačka/alternátor/poistka/istič, sklo/svetlá/výfuk/kladivo/lak. Fyzika predmetov, knock-out, mláky, šrot, zdvihák, objednávanie dielov, deväť vylepšení a splátky dlhu. Hostiteľ riadi zdieľaný stav, hosť posiela validované akcie; pri odpojení sa kampaň zastaví a opätovné spojenie v rovnakej karte obnoví stav. Uloženie relácie v sessionStorage hostiteľa; 1.0 uložená relácia sa migruje na 2.0. Nejde o nezávislý persistentný server.

## Reprodukcia a QA
`node --test tests/*.test.mjs` (Node 22+). Vizuálne podklady: `blender -b -t 2 --python tools/blender/garage.py` a analogicky equipment.py, cars.py, props.py, players.py. Pozri [vizuálny plán](docs/VISUAL-UPGRADE.md).
19 automatických testov vrátane kampane, všetkých mechaník, GLB hierarchie, vnorených textúr a dátového rozpočtu. Dve lokálne browserové inštancie cez testovací transport načítali GLB, všetky štyri autá, zdvihnutú kapotu, oddelené koleso, výpadok prúdu, vylepšenia a synchronizáciu, OBD opravu cez dotykový HUD a obnovenie stavu po opätovnom pripojení. Prvé meranie v 794×375 softvérovom WebGL: 287 draw calls, 60 975 trojuholníkov (vrátane tieňov). Skutočné internetové spojenie cez PeerJS a 60 FPS na fyzickom smartfóne vyžadujú zariadenie; softvérový WebGL test nie je meranie reálneho mobilného GPU.

Three.js 0.170.0 a PeerJS 1.5.4 sa načítavajú z CDN.

## 2.1.0 — Sólo hra
V hlavnom menu zvoľ **HRAŤ SÓLO**. Celá sedemdňová kampaň, všetkých 13 zákaziek, splátky, obchod, Hypercar a voľná hra fungujú s jedným mechanikom bez PeerJS miestnosti. Čas zákazníka je 2,3× dlhší a oheň sa šíri po 20 s (CO-OP ostáva 10 s). Menu, objednávky a denník v sólo režime pozastavia čas. Lokálne uloženie sólo kampane je oddelené od hostiteľských CO-OP relácií, obnoví sa aj po reloadnutí; nová kampaň vyžaduje potvrdenie. Online režim naďalej vyžaduje dvoch hráčov.
Overenie 2.1: 22/22 automatických testov (celá sólo aj CO-OP kampaň), syntax všetkých modulov a Chromium mobilný viewport s vypnutým PeerJS: spustenie, pohyb, dotykové zdvihnutie OBD, skenovanie, pauza, obnovenie po reloadnutí, ďalší deň a reset. Fyzický mobil ostáva na skúšku.

## 2.2.0 — Rozšírenie dielne
Po každom dni možno investovať do nových prístavok: sklad za 600 € (20 súčasných objednávok, 10 % zľava na diely, reálny výdaj balíkov a druhý objednávkový terminál), lakovňa/miešareň za 800 € (druhé krídlo, príprava správnej farby na existujúcom spreji a rýchlejšie lakovanie). Krídla sú originálny Blender PBR model `expansions.glb` (274 008 B); sprístupnia sa až nákupom, hráči sa do nich pohybujú z pôvodnej haly a stav sa zdieľa v CO-OPe. Primárny servisný zdvihák a jedna aktívna zákazka zostávajú; druhé nezávislé servisné miesto je ďalší samostatný blok.
Sólo uloženia majú samostatnú schému, 2.1.0 automaticky migruje. Nepodporované alebo poškodené uloženie sa neprepíše bez výslovného potvrdenia; nefunkčné úložisko signalizuje HUD. Staršie CO-OP uloženia sa migrujú bez zmeny režimu.
