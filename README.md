# VLNA — 1D finite-element wave table

[Česky](README.cs.md)

Web app for Jiří Majzlík’s **VLNA** scheme: plane 1D waves on a chain of elements with \(\Delta x_i = C_i\Delta t\), state \((I, H)\), even then odd interfaces. The notes continue the earlier VLNA program of Hrdlička and Věříš (1971–1990).

## Run

```bash
cd docs
python3 -m http.server 8765 --bind 127.0.0.1
```

Open [http://127.0.0.1:8765/](http://127.0.0.1:8765/).

The published page is [https://danvac.github.io/vlna/](https://danvac.github.io/vlna/). The same description, algorithm notes, and source links are on the page itself, under **About VLNA**.

## What the page shows

- **Presets:** empty stack, hammer → anvil, sandwich with free-field pads, steel bar with impedance inserts, and **Bez chyb** (shaped steel stress plus PMMA inserts)
- **Layers:** \(\rho\), \(C\), \(Z\), element count \(n\) (even, \(n \ge 2\); an odd \(n\) is raised to the next even number), initial \(u_0\) and \(\sigma_0\). Download or upload the layer table as CSV
- **Step controls:** \(\Delta t\), area \(S\), step delay, max steps, and an impedance-plane probe. **Reset**, **Step**, and **Play** / **Pause** run the table
- **Status:** time \(t\), step / max steps, next interface parity, and energy ratio \(E/E_0\)
- **Sample at \((t, x)\):** pick a recorded step and element, or type \(t\) and \(x\) to snap to the nearest cell
- **Plots:** spatial profile of \(\sigma\) and \(u_p\), and the impedance plane at the probe
- **Table 1:** \(I\) and \(H\) versus time (columns are elements)
- **Table 2:** \(I\) and \(H\) versus distance (rows are \(x\), columns are time)

Downloads: layer CSV, sample at \((t, x)\), full Table 1, Table 2, initial/final \(I(x);H(x)\), and the probe interface history. The tables keep the initial state and the latest 80 steps.

## Algorithm

- \(Z_i = \rho_i C_i\), \(m_i = Z_i S\Delta t\), \(I = \sigma S\Delta t\), \(H = m u_p\)
- Even steps: interfaces 2|3, 4|5, … (eqs. 34, 36, 38)
- Odd steps: interfaces 1|2, 3|4, …
- Each layer needs an even number of identical elements, at least two
- Edge pads use free-field impedance \(Z_0 = \rho_0 C_0\) (non-zero)
- Unpaired elements copy previous \(I,H\) (↓)

## Hammer → anvil cycle

On the hammer → anvil preset the compression front reaches the right free-field pad. The last anvil elements then unload (\(I \approx 0\)) and keep a particle speed near the original hammer speed \(u_0\), so each of those elements holds \(H \approx m u_0\). The next step launches a tensile wave (\(-I\)) running \(-\!x\), while particles (\(+H\)) still move \(+x\). When that front reaches the left hammer–pad interface, the hammer unloads and its elements recover \(u_0\). That stress-free motion is not an equilibrium with the anvil, so a new compression wave forms. The process repeats; hammer and anvil drift to the right as a sum of those velocity increments.

## Known limits

- No internal losses (heat, sound radiation)
- After impact the hammer and body stay one piece, so tensile waves also cross that joint

## License

The code in this repository is licensed under the [MIT License](LICENSE).

## Source

Jiří Majzlík, VLNA notes on [Wikimedia Commons](https://commons.wikimedia.org/wiki/Special:ListFiles/Ji%C5%99%C3%AD_Majzl%C3%ADk). The notes cite the earlier program VLNA by Hrdlička and Věříš (Synthesia Pardubice, 1971–1990).

**Graphic impedance-plane solution.** *Grafická metoda řešení interakce dvojice pružných vln na impedančním rozhraní* — interaction of two elastic waves at one impedance interface, including the \(\sigma\)–\(u_p\) construction used by the probe plot. The three Commons files are successive 2024 versions of the same note:

- [VLNA grafické řešení 2024 III.pdf](https://commons.wikimedia.org/wiki/File:VLNA_grafick%C3%A9_%C5%99e%C5%A1en%C3%AD_2024_III.pdf) (16 Dec 2024)
- [VLNA grafické řešení 2024 V.pdf](https://commons.wikimedia.org/wiki/File:VLNA_grafick%C3%A9_%C5%99e%C5%A1en%C3%AD_2024_V.pdf) (13 Dec 2024)
- [VLNA grafické řešení 2024.pdf](https://commons.wikimedia.org/wiki/File:VLNA_grafick%C3%A9_%C5%99e%C5%A1en%C3%AD_2024.pdf) (5 Dec 2024)

**Layered finite-element scheme.** *Výpočet mnohonásobných interakcí pružných vln podél 1D soustavy impedančně odlišných konečných prvků* — the VLNA table itself: \(\Delta x_i = C_i\Delta t\), impulse \(I\) and momentum \(H\), even then odd interfaces, eqs. (34), (36), (38), and a worked clamped-bar and hanging-body example.

- [VLNAvrstvenásoustava úprava II živá expedice III.pdf](https://commons.wikimedia.org/wiki/File:VLNAvrstven%C3%A1soustava_%C3%BAprava_II_%C5%BEiv%C3%A1_expedice_III.pdf) (26 Oct 2024)
