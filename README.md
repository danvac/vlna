# VLNA — 1D finite-element wave table

Web app for the original **VLNA** scheme: plane 1D waves on a chain of elements with \(\Delta x_i = C_i\Delta t\), state \((I, H)\), even then odd interfaces.

## Run

```bash
cd docs
python3 -m http.server 8765 --bind 127.0.0.1
```

Open [http://127.0.0.1:8765/](http://127.0.0.1:8765/).

## What the page shows

- **Presets:** empty stack, hammer → anvil, sandwich with free-field pads, steel bar with impedance inserts, and **Bez chyb** (shaped steel stress plus PMMA inserts)
- **Layers:** \(\rho\), \(C\), \(Z\), element count \(n\) (pairs, \(n \ge 2\)), initial \(u_0\) and \(\sigma_0\). Download or upload the layer table as CSV
- **Step controls:** \(\Delta t\), area \(S\), steps per frame, max steps, and an impedance-plane probe
- **Sample at \((t, x)\):** pick a recorded step and element, or type \(t\) and \(x\) to snap to the nearest cell
- **Plots:** spatial profile of \(\sigma\) and \(u_p\), and the impedance plane at the probe
- **Table 1:** \(I\) and \(H\) versus time (columns are elements)
- **Table 2:** \(I\) and \(H\) versus distance (rows are \(x\), columns are time)

Downloads: layer CSV, sample at \((t, x)\), full Table 1, Table 2, initial/final \(I(x);H(x)\), and the probe interface history.

## Algorithm

- \(Z_i = \rho_i C_i\), \(m_i = Z_i S\Delta t\), \(I = \sigma S\Delta t\), \(H = m u_p\)
- Even steps: interfaces 2|3, 4|5, … (eqs. 34, 36, 38)
- Odd steps: interfaces 1|2, 3|4, …
- Each layer needs at least two identical elements
- Edge pads use free-field impedance \(Z_0 = \rho_0 C_0\) (non-zero)
- Unpaired elements copy previous \(I,H\) (↓)

## Hammer → anvil cycle

The hammer’s total momentum \(H_0\) accumulates in the last body element at the right pad. The next step launches a tensile wave (\(-I\)) running \(-\!x\), while particles (\(+H\)) still move \(+x\). When that front reaches the left hammer–pad interface, \(I+H\) in one step restores the edge-segment momentum to the original \(H_0\). That state is not sustainable, so a second stress wave forms. The process repeats; rod and hammer drift to the right as a sum of those velocity increments.

## Known limits

- No internal losses (heat, sound radiation)
- After impact the hammer and body stay one piece, so tensile waves also cross that joint

## License

The code in this repository is licensed under the [MIT License](LICENSE).

## Source

Jiří Majzlík, VLNA notes on [Wikimedia Commons](https://commons.wikimedia.org/wiki/Special:ListFiles/Ji%C5%99%C3%AD_Majzl%C3%ADk):

- [VLNA grafické řešení 2024 III.pdf](https://commons.wikimedia.org/wiki/File:VLNA_grafick%C3%A9_%C5%99e%C5%A1en%C3%AD_2024_III.pdf)
- [VLNA grafické řešení 2024 V.pdf](https://commons.wikimedia.org/wiki/File:VLNA_grafick%C3%A9_%C5%99e%C5%A1en%C3%AD_2024_V.pdf)
- [VLNA grafické řešení 2024.pdf](https://commons.wikimedia.org/wiki/File:VLNA_grafick%C3%A9_%C5%99e%C5%A1en%C3%AD_2024.pdf)
- [VLNAvrstvenásoustava úprava II živá expedice III.pdf](https://commons.wikimedia.org/wiki/File:VLNAvrstven%C3%A1soustava_%C3%BAprava_II_%C5%BEiv%C3%A1_expedice_III.pdf)
