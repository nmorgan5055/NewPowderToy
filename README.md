# Granule

A falling-sand chemistry sandbox that runs entirely in the browser. It works like a powder game: you draw
particles and watch them fall, flow, melt and react. Underneath, it is a physics and chemistry simulation.
It has all 94 naturally occurring elements, compounds defined by their chemical formulas, and reactions that
are balanced equations driven by real thermodynamic data.

There is no build step and no dependencies: plain HTML, CSS and JavaScript modules, so GitHub Pages can host it as-is.

## Play locally

ES modules don't load from `file://`, so serve the folder with any static server:

```sh
python3 -m http.server 8000
# then open http://localhost:8000
```

## Publish on GitHub Pages

1. Go to **Settings → Pages**.
2. Under **Build and deployment**, choose **Deploy from a branch**, pick `main` and `/ (root)`, and save.
3. After a minute the game is live at `https://<your-username>.github.io/NewPowderToy/`.

## Controls

| Input | Action |
| --- | --- |
| Left drag | Draw the selected substance or tool |
| Right drag | Erase |
| Mouse wheel, `[` `]` | Brush size |
| `Space` | Pause / resume |
| `F` | Step one frame |
| `H` | Heat view |
| `P` | Periodic table |
| `/` | Search substances |
| `-` `=` | Slower / faster time |

Hover over any particle to see its temperature. For a solution, hovering also shows its pH, ion concentrations and any suspended precipitate.

## The model

**Scale.** One particle is 1 cm³ of a single species: a substance in one phase, such as ice, water or steam.
The empty background is room air (78% N₂, 21% O₂, 0.04% CO₂), so things burn and corrode the way they do on a
lab bench. The wall and the lab equipment (battery, hot plate, cold plate, lamp, source, drain) are idealised apparatus.

**Substances.** The 94 natural elements are built from tabulated properties: atomic mass, melting and boiling
points, density, latent heats, thermal conductivity, standard entropy and natural isotopes. More than 120 compounds
are defined by their formula, and molar mass, composition and element balance all come from that formula. Each
compound also has ΔHf°, S°, its phase-change data and, for salts, the ions it dissolves into. A few fine powder
mixtures (gunpowder, thermite, flash powder) are single species, because a 1 cm grid cannot resolve individual grains.

**Reactions.** Every reaction is a balanced equation, and each one is checked for element and charge balance at load.
About 880 reactions come from:

- explicit equations, such as acid–base, combustion, nitric acid on copper and gunpowder
- generated families: dissolution of every soluble salt, metals in acid, metals in water, metal displacement
  (the full activity series), oxidation of every metal, halogenation, halogen displacement, acidic and basic
  oxides with water, carbon and hydrogen smelting, and aluminothermy

A reaction runs only when it is thermodynamically allowed. Its ΔG = ΔH° − TΔS° + RT ln Q is computed from the
species data, with activity coefficients from extended Debye–Hückel. It proceeds at an Arrhenius rate and
releases its real reaction enthalpy. Nothing is tuned per pair: the activity series, the solubility of
NaCl (6.1 M), K<sub>sp</sub> of AgCl (1.8 × 10⁻¹⁰) and the decomposition temperature of limestone all follow from
the tabulated data.

**Solutions.** Water particles carry up to four dissolved species, each with a concentration in mol/L, plus a
suspended precipitate. Salts dissolve up to their solubility. A precipitate forms when the ion product exceeds
K<sub>sp</sub>, redissolves when the solution is undersaturated, and settles out as a solid. Solutions mix by
diffusion and convection, freeze and boil at shifted temperatures, and leave their solutes behind when they
evaporate.

**Heat.** Heat moves by conduction (real conductivities, with convection in fluids), by radiation between hot
neighbours, and to the room through exposed faces. Phase changes absorb and release their latent heat.

**Electricity.** A battery powers every conductor connected to it. Electrodes in a solution electrolyse it, so
brine gives hydrogen and chlorine and copper plates out of copper sulfate. Electric sparks fire explosives.

**Radioactivity.** Each particle of a radioactive element is one isotope. It decays with that isotope's real
half-life through the full decay chain, and the decay heats it.

**Time.** Everything runs in physical time. The Time slider goes from 0.001× (slow motion) up to a billion years
per real second.

### Known limits

- Particles move at most one cell per frame, so at fast time rates falling and flowing lag behind the clock.
- Air is treated as an unlimited reservoir of oxygen.
- Wood (as cellulose), TNT and nitroglycerin use estimated thermodynamic data.
- Burning fronts in powder mixtures advance at their measured burn rate (thermite) or by hot-gas ignition
  (gunpowder), because a 1 cm cell is too coarse to model the thin reaction layer.

## Files

| File | Contents |
| --- | --- |
| `js/periodic.js` | Element data, isotopes and decay chains |
| `js/data/compounds.js` | Compounds, aqueous ions and air composition |
| `js/data/reactions.js` | Explicit reaction equations and their kinetics |
| `js/formula.js` | Chemical formula parser |
| `js/species.js` | Builds substances and species (substance × phase) with thermodynamic data |
| `js/chemistry.js` | Compiles, balances and indexes reactions, and generates reaction families |
| `js/sim.js` | The world: motion, heat, reactions, solutions, electricity, decay |
| `js/render.js` | Drawing, flame, incandescence and solution colours |
| `js/main.js` | Palette, tools, time control, save/load, demo scene |
