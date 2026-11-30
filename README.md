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
| `-` / `=` | Slower / faster simulated time |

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

## Real physics, real time

The sandbox runs on a physical clock. Use the **Time** slider (or `-` / `=`) to choose how much simulated time passes per real second: from 0.001× slow motion, through real time, up to a billion years per second. The clock in the top bar shows the simulated time that has passed.

**Scale:** one particle is a 1 cm cube of material, in a slab 1 cm thick that loses heat to a 22 °C room.

**Heat** uses real thermal conductivities (W/m·K), heat capacities and emissivities:
- Melting and boiling absorb real latent heat, so boiling water stays at 100 °C.
- Hot things cool by convection and radiation: a 1 cm lava blob crusts over in under a minute, and an ice cube takes over an hour to melt.
- The exchange between each pair of neighbours is solved exactly, so it is stable at any time rate.

**Reactions** have measured rates, stoichiometry and enthalpy:
- **Contact rates:** each reaction proceeds at a real rate in mol per cm² of contact per second, and speeds up with temperature (Arrhenius, capped at 100× where real reactions become transport-limited).
- **Real quantities:** a particle is only used up once its moles have reacted. 1 cm³ of zinc needs about 18 cm³ of concentrated HCl, and one bubble of chlorine converts only a sliver of a sodium lump.
- **Real energies:** heat released is the reaction enthalpy. Dissolving magnesium in acid boils it; baking soda in acid gets colder.
- **Gas output:** gas comes out in real amounts (1 cm³ at room conditions = 1/24 200 mol). Under a liquid it pushes the liquid up and rises as bubbles; gas with nowhere to go is vented.

Measured in the simulation:

| What | Time |
| --- | --- |
| 1 cm³ magnesium in concentrated HCl | ~10 s (it boils the acid) |
| 1 cm³ zinc in concentrated HCl | ~12 min |
| 1 cm³ iron in concentrated HCl | ~2 h |
| 4 cm³ sodium in water | ~3 s, with burning hydrogen |
| Iron in brine rusting through | decades |
| Limestone at 950 °C turning to quicklime | ~10 min |
| 60 cm³ of liquid nitrogen boiling off | ~3 min |
| Wood pressed on a 900 °C plate catching fire | a few seconds |

**Radioactivity** uses real isotopes and half-lives:
- **Decay chains:** natural uranium is 99.27% U-238, 0.72% U-235 and 0.005% U-234, chosen per particle. The full decay chains are followed (U-238 → Th-234 → … → Rn-222 → … → Pb-206, the thorium and actinium series, and the neptunium series).
- **Long-lived isotopes of common elements:** K-40, Rb-87, Sm-147, Lu-176, Re-187 and In-115.
- **Rates and heating:** each particle decays with probability 1 − e^(−λ·dt). The decay energy heats it, which is why polonium-210 melts and boils itself.
- **Timescales:** radon halves in 3.8 days. Uranium needs a billion-years-per-second rate to visibly turn into lead.

**Electricity** flows instantly through everything connected to a battery:
- Lamps light, noble gases glow, and blasting caps fire.
- Brine electrolyses at the electrodes, assuming about 1 A per electrode contact: roughly one 1 cm³ bubble every 8 s.

**Fire:**
- **Air:** combustion needs air; CO₂ and water put out ordinary fires but not burning metals.
- **Burn times:** wood takes minutes, oil a few minutes, methane and hydrogen burn at their flame speeds.
- **Ignition:** things ignite when they, or the face touching something hot, reach their ignition temperature.

**Limits of a particle grid**, stated plainly:
- Particles move at most one cell per step. At fast time rates, falling and flowing cannot keep up with the clock (they are real-time at 1× and slower).
- Heat moves at most one cell per step.
- A particle always fills one cell, so a gas cannot expand to its real volume.
- Natural convection in liquids and gases is approximated by a higher effective conductivity.
- Isotopes are tracked for elements, not inside compounds.

## Chemistry

All 94 naturally occurring elements are available, and compounds are built from their elements, so formulas, names, colours, melting/boiling points and gas densities follow from their composition. The rules include:
- the activity series and metal displacement
- solubility rules and precipitation
- halogen reactions and displacement
- acid–base neutralisation, carbonates and sulfides
- thermal decomposition and smelting
- electrolysis and flame tests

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
