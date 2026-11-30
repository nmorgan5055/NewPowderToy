# Granule

A falling-sand physics sandbox that runs entirely in the browser. Draw sand, water, fire, lava, metal, explosives and more, and watch them interact. Every particle has a temperature, so things melt, boil, freeze, burn and explode.

No build step and no dependencies: it's plain HTML, CSS and JavaScript modules, so GitHub Pages can host it as-is.

## Play locally

ES modules don't load from `file://`, so serve the folder with any static server:

```sh
python3 -m http.server 8000
# then open http://localhost:8000
```

## Publish on GitHub Pages

1. Push this repo to GitHub.
2. Go to **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, pick `main` and `/ (root)`, and save.
4. After a minute the game is live at `https://<your-username>.github.io/NewPowderToy/`.

## Controls

| Input | Action |
| --- | --- |
| Left drag | Draw the selected element or tool |
| Right drag | Erase |
| Mouse wheel, `[` `]` | Brush size |
| `Space` | Pause / resume |
| `F` | Step one frame |
| `H` | Heat view |
| `P` | Periodic table |

**Save/Load** keep one sandbox in your browser. **Export/Import** save and open `.grn` files.

## Elements

All **94 naturally occurring elements**, from hydrogen to plutonium, are in the **Elements** tab. Press **Periodic table…** or the `P` key to open them. Each one uses real data: atomic mass, melting and boiling points, density, electrode potential, oxidation states, flame colour, and whether it is radioactive.

The other tabs hold everyday materials and prepared chemicals:

- **Powders:** Sand, Salt, Snow, Stone, Ash, Rust, Baking Soda, Dry Ice, Magnesia, Carbon, Sulfur
- **Liquids:** Water, Brine, Oil, Hydrochloric Acid, Lye, Lava, Liquid N₂, Mercury, Bromine
- **Gases:** Fire, Steam, Smoke, Methane, Hydrogen, Oxygen, Nitrogen, CO₂, Helium, Chlorine
- **Solids:** Wall, Brick, Wood, Plant, Glass, Ice
- **Chemicals:** hydrochloric, sulfuric, nitric and hydrofluoric acid; lye; limewater; baking soda; limestone; quicklime; copper oxide; solutions of copper sulfate, silver nitrate, lead nitrate, potassium iodide and barium chloride; SO₂; H₂S
- **Explosive:** Gunpowder, Nitroglycerin, TNT, Thermite
- **Electric:** Battery, Lamp, Iron, Copper, Neon, Argon
- **Special:** Cloner, Void, Heater, Cooler
- **Tools:** Eraser, Heat, Cool, Spark

## How the chemistry works

**Compounds are built from elements.** Each compound particle records which elements it contains (for example a cation and an anion). Its formula, name, colour, melting and boiling points, and gas density are all worked out from that. Iron + chlorine gives iron(III) chloride, FeCl₃. Sulfur + fluorine gives sulfur hexafluoride, SF₆, which is heavier than air because its molar mass is 146 g/mol.

**Phases follow each material's real melting and boiling points.** Iron melts at 1538 °C, gallium at 29.8 °C, and mercury freezes at -38.8 °C. Liquid nitrogen can liquefy oxygen. Carbon and arsenic sublimate. Molten or vaporised material keeps reacting as what it is: molten sodium still reacts, and metal vapour burns in air.

**Reactions come from general rules, not a list of pairs:**

| Rule | Examples |
| --- | --- |
| Activity series (electrode potentials) | Metals above hydrogen dissolve in acid and release H₂ (zinc, iron, magnesium). Copper, silver, gold and platinum don't. |
| Water-reactive metals | Li fizzes, Na melts and the hydrogen ignites, K burns lilac, Rb and Cs explode. Ca, Sr and Ba react steadily. Mg needs hot water. Lanthanides react slowly. |
| Metal displacement | Iron in copper sulfate plates out copper. Copper in silver nitrate grows silver. Silver in copper sulfate does nothing. |
| Solubility rules | AgNO₃ + NaCl → AgCl↓. Pb(NO₃)₂ + KI → yellow PbI₂↓. BaCl₂ + H₂SO₄ → BaSO₄↓. CuSO₄ + NaOH → blue Cu(OH)₂↓. |
| Halogens | Metals burn into halides (Na + Cl₂ → NaCl). Cl₂ displaces iodine from iodide solution. F₂ attacks glass, sulfur, organics and even xenon (XeF₂). H₂ + F₂ explodes; H₂ + Cl₂ needs a spark or heat. |
| Acids and bases | Neutralisation makes salt solutions and heat. Carbonates fizz CO₂. Sulfides give H₂S. Nitric acid dissolves copper and releases brown NO₂. Hot concentrated sulfuric acid gives SO₂. Sulfuric acid chars wood to carbon. HF etches glass and dissolves titanium, which resists HCl. |
| Oxides | Burning elements become their own oxides (CaO, ZnO, P₄O₁₀, SO₂…). Quicklime + water gets hot. P₄O₁₀, SO₂ and NO₂ make acids with water. HgO and Ag₂O decompose when heated. |
| Thermal decomposition | Limestone → quicklime + CO₂ at 825 °C. Baking soda → washing soda + CO₂. Cu(OH)₂ → black CuO. |
| Smelting | Hot carbon reduces iron, copper, zinc, tin and lead oxides to metal. Hydrogen reduces copper oxide. Aluminium does it by thermite. |
| Electrolysis | A spark through brine makes H₂, Cl₂ and lye. Copper and silver salts plate out their metal. Pure water doesn't conduct. |
| Noble gases | Inert. They glow in their real discharge colours when a current passes: neon red-orange, argon violet, xenon blue, helium peach. |
| Radioactivity | Francium and astatine decay almost at once, radon in about 90 frames, polonium slowly (and self-heats until it melts), radium and actinium glow. Uranium and thorium are radioactive but too slow to see. One frame is about one hour of decay. |
| Air | Rb and Cs ignite on contact with air, white phosphorus self-heats until it ignites, and other alkali metals tarnish. Store them under oil or water. |

**Earlier rules still apply:** fires need air; water doesn't stop oil or metal fires; CO₂ smothers ordinary fires; TNT needs a blast or a spark; gases rise or sink by density and temperature.

**Simplified for gameplay:** reaction speeds, heat flow, explosion sizes and decay time (compressed to about one hour per frame). Latent heat isn't modelled. Each element has one common oxidation state per kind of compound. Solutions aren't diluted or concentrated. Solid blocks don't fall or float. Nuclear fission isn't modelled (natural uranium can't sustain a chain reaction anyway).

## Code layout

| File | What it does |
| --- | --- |
| `js/periodic.js` | Data for the 94 elements, plus anion, solubility and compound tables |
| `js/elements.js` | Species definitions: hand-made materials plus generated elements and generic compounds |
| `js/chem.js` | Works out formulas, names, colours, phase points and gas densities from composition |
| `js/reactions.js` | Rule-based chemistry: acids, metals, halogens, precipitation, electrolysis, smelting |
| `js/sim.js` | The simulation grid: movement, heat, phase changes, fire, explosions, electricity, save format |
| `js/render.js` | Turns the grid into pixels (normal and heat views) |
| `js/main.js` | UI, input, save/load, demo scene, main loop |

To add an element, add an entry to the `defs` list in `js/elements.js`. Most behavior comes from its properties. For anything special, add a function to `behaviours` in `js/sim.js` under the same key.
