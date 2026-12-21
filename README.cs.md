# VLNA — 1D tabulka vln metodou konečných prvků

[English](README.md)

Webová aplikace schématu **VLNA** Jiřího Majzlíka: rovinné 1D vlny na řetězci prvků s \(\Delta x_i = C_i\Delta t\), stavem \((I, H)\) a výpočtem nejprve na sudých, potom na lichých rozhraních. Poznámky navazují na starší program VLNA Hrdličky a Věříše (1971–1990).

## Spuštění

```bash
cd docs
python3 -m http.server 8765 --bind 127.0.0.1
```

Otevřete [http://127.0.0.1:8765/](http://127.0.0.1:8765/).

Zveřejněná stránka je [https://danvac.github.io/vlna/](https://danvac.github.io/vlna/). Stejný popis, poznámky k algoritmu a odkazy na zdroje jsou i přímo na stránce v části **About VLNA**. Rozhraní aplikace je anglicky.

## Co stránka ukazuje

- **Předvolby:** prázdná sestava, kladivo → kovadlina, sendvič s výplněmi volného pole, ocelová tyč s impedančními vložkami a **Bez chyb** (tvarované napětí v oceli a vložky z PMMA)
- **Vrstvy:** \(\rho\), \(C\), \(Z\), počet prvků \(n\) (sudé, \(n \ge 2\); liché \(n\) se zvýší na nejbližší sudé číslo), počáteční \(u_0\) a \(\sigma_0\). Tabulku vrstev lze stáhnout nebo nahrát jako CSV
- **Řízení kroku:** \(\Delta t\), plocha \(S\), prodleva mezi kroky, maximální počet kroků a sonda impedanční roviny. Tabulku spouští **Reset**, **Step** a **Play** / **Pause**
- **Stav:** čas \(t\), krok / max. kroků, parita dalšího rozhraní a poměr energií \(E/E_0\)
- **Vzorek v \((t, x)\):** výběr zaznamenaného kroku a prvku, nebo zadání \(t\) a \(x\) s přichycením k nejbližší buňce
- **Grafy:** prostorový průběh \(\sigma\) a \(u_p\) a impedanční rovina v místě sondy
- **Tabulka 1:** \(I\) a \(H\) v čase (sloupce jsou prvky)
- **Tabulka 2:** \(I\) a \(H\) podle vzdálenosti (řádky jsou \(x\), sloupce jsou čas)

Ke stažení: CSV vrstev, vzorek v \((t, x)\), celá tabulka 1, tabulka 2, počáteční a konečné \(I(x);H(x)\) a historie rozhraní sondy. Tabulky drží počáteční stav a posledních 80 kroků.

## Algoritmus

- \(Z_i = \rho_i C_i\), \(m_i = Z_i S\Delta t\), \(I = \sigma S\Delta t\), \(H = m u_p\)
- Sudé kroky: rozhraní 2|3, 4|5, … (rov. 34, 36, 38)
- Liché kroky: rozhraní 1|2, 3|4, …
- Každá vrstva potřebuje sudý počet stejných prvků, alespoň dva
- Okrajové výplně používají impedanci volného pole \(Z_0 = \rho_0 C_0\) (nenulovou)
- Nespárované prvky kopírují předchozí \(I,H\) (↓)

## Cyklus kladivo → kovadlina

U předvolby kladivo → kovadlina dojde čelo tlakové vlny k pravé výplni volného pole. Poslední prvky kovadliny se odlehčí (\(I \approx 0\)) a ponechají si rychlost částic blízkou původní rychlosti kladiva \(u_0\), takže každý z nich nese \(H \approx m u_0\). Další krok vyšle tahovou vlnu (\(-I\)) ve směru \(-\!x\), zatímco částice (\(+H\)) se stále pohybují \(+x\). Až toto čelo dojde k levému rozhraní kladivo–výplň, kladivo se odlehčí a jeho prvky znovu získají \(u_0\). Tento pohyb bez napětí není v rovnováze s kovadlinou, vznikne nová tlaková vlna a děj se opakuje. Kladivo i kovadlina se posouvají \(+x\) jako součet těchto přírůstků rychlosti.

## Známá omezení

- Bez vnitřních ztrát (teplo, vyzařování zvuku)
- Po nárazu zůstávají kladivo a těleso jedním kusem, takže tahové vlny procházejí i tímto spojem

## Licence

Kód v tomto repozitáři je šířen pod [licencí MIT](LICENSE).

## Zdroj

Jiří Majzlík, poznámky VLNA na [Wikimedia Commons](https://commons.wikimedia.org/wiki/Special:ListFiles/Ji%C5%99%C3%AD_Majzl%C3%ADk). Poznámky citují starší program VLNA Hrdličky a Věříše (Synthesia Pardubice, 1971–1990).

**Grafické řešení v impedanční rovině.** *Grafická metoda řešení interakce dvojice pružných vln na impedančním rozhraní* — interakce dvou pružných vln na jednom impedančním rozhraní, včetně konstrukce \(\sigma\)–\(u_p\), kterou používá graf sondy. Tři soubory na Commons jsou postupné verze téže poznámky z roku 2024:

- [VLNA grafické řešení 2024 III.pdf](https://commons.wikimedia.org/wiki/File:VLNA_grafick%C3%A9_%C5%99e%C5%A1en%C3%AD_2024_III.pdf) (16. 12. 2024)
- [VLNA grafické řešení 2024 V.pdf](https://commons.wikimedia.org/wiki/File:VLNA_grafick%C3%A9_%C5%99e%C5%A1en%C3%AD_2024_V.pdf) (13. 12. 2024)
- [VLNA grafické řešení 2024.pdf](https://commons.wikimedia.org/wiki/File:VLNA_grafick%C3%A9_%C5%99e%C5%A1en%C3%AD_2024.pdf) (5. 12. 2024)

**Schéma vrstvené soustavy konečných prvků.** *Výpočet mnohonásobných interakcí pružných vln podél 1D soustavy impedančně odlišných konečných prvků* — samotná tabulka VLNA: \(\Delta x_i = C_i\Delta t\), impuls \(I\) a hybnost \(H\), sudá a lichá rozhraní, rov. (34), (36), (38) a řešený příklad vetknutá tyč–těleso.

- [VLNAvrstvenásoustava úprava II živá expedice III.pdf](https://commons.wikimedia.org/wiki/File:VLNAvrstven%C3%A1soustava_%C3%BAprava_II_%C5%BEiv%C3%A1_expedice_III.pdf) (26. 10. 2024)
