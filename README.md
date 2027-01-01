# DVOJ-SERVIS: Totálny chaos Ultra — 1.0.0
Originálny 3D greybox pre dvoch mechanikov. 7 dní, 13 áut, spoločný dlh 10 000 €, reputácia a finálny Hypercar. Od výhry k voľnej hre alebo novej kampani.

**Spustenie:** https://nosayy.github.io/DEEP-SIGNAL/ (použitý už vyprázdnený repozitár). Na dvoch zariadeniach otvorte rovnaký odkaz. Prvý vytvorí miestnosť, druhý zadá 6-miestny kód. Hostiteľ musí ostať online. Mobil najlepšie na šírku: joystick, zdvihnúť/položiť/rozbaliť, použiť, hodiť. PC: WASD/šípky, E/F/G. Prácu preruší pohyb, pustenie predmetu alebo zásah; pri hustení stlačte STOP medzi 90–100 %.

Opravy: diagnostika OBD, kolesá/brzdy/tlmiče/tlak, kapota/olej/rozvody/chladiaca, požiar, batéria/nabíjačka/alternátor/poistka/istič, sklo/svetlá/výfuk/kladivo/lak. Fyzika predmetov, knock-out, mláky, šrot, zdvihák, objednávanie dielov, deväť vylepšení a splátky dlhu. Hostiteľ riadi zdieľaný stav, hosť posiela validované akcie; pri odpojení sa kampaň zastaví a opätovné spojenie v rovnakej karte obnoví stav. Uloženie relácie je v sessionStorage hostiteľa; nejde o nezávislý persistentný server.

**QA:** 14/14 automatických testov prešlo, vrátane všetkých 7 dní, 13 zákaziek, finále, výhry, novej kampane, prehry, voľnej hry, dielov a nehôd. Dve lokálne browserové inštancie cez testovací transport overili lobby, synchronizáciu, pohyb, dotykový joystick, prvú zákazku cez UI, reconnect, objednanie a rozbalenie dielu, nákup vylepšenia, spoločnú pripravenosť, prehru a reštart. Lokálny natívny WebRTC test nemal žiadnych ICE kandidátov; skutočné internetové spojenie cez PeerJS ešte treba potvrdiť na dvoch fyzických zariadeniach. Žiadny platený backend. Nejde o finálnu grafiku.

Three.js 0.170.0 a PeerJS 1.5.4 sa načítavajú z CDN; hra nemá build krok.
