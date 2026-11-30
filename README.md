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

**Save/Load** keep one sandbox in your browser. **Export/Import** save and open `.grn` files.

## Elements

- **Powders:** Sand, Salt, Snow, Stone, Ash, Rust, Baking Soda, Dry Ice, Magnesia
- **Liquids:** Water, Brine, Oil, Hydrochloric Acid, Lye, Lava, Liquid N₂
- **Gases:** Fire, Steam, Smoke, Methane, Hydrogen, Oxygen, CO₂
- **Solids:** Wall, Brick, Wood, Plant, Glass, Ice
- **Metals:** Iron, Copper, Sodium, Magnesium
- **Explosive:** Gunpowder, Nitroglycerin, TNT, Thermite
- **Electric:** Battery, Lamp, Iron, Copper
- **Special:** Cloner, Void, Heater, Cooler
- **Tools:** Eraser, Heat, Cool, Spark

## Chemistry

Melting, boiling and ignition points, densities, and reaction products come from real data. Some of the reactions:

| Reaction | What happens in the game |
| --- | --- |
| 2Na + 2H₂O → 2NaOH + H₂ | Sodium floats on water, makes lye, and the hot hydrogen ignites. Sodium is stable under oil. |
| Fe + 2HCl → FeCl₂ + H₂ | Acid dissolves iron (and magnesium, faster) and releases hydrogen bubbles. |
| NaHCO₃ + HCl → NaCl + H₂O + CO₂ | Baking soda fizzes in acid; the CO₂ sinks and pools because it is heavier than air. |
| NaOH + HCl → NaCl + H₂O | Lye neutralises acid into brine and gives off heat. |
| Fe₂O₃ + 2Al → Al₂O₃ + 2Fe | Thermite needs about 1500 °C to ignite (an ordinary flame won't do it, burning magnesium will) and leaves molten iron. |
| CH₄ + 2O₂ → CO₂ + 2H₂O | Methane burns with a blue flame into CO₂ and steam. Hydrogen burns into water only. |
| 6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂ | Plants turn CO₂ into oxygen. |
| Iron + water + O₂ → rust | Iron rusts slowly in water and about five times faster in brine. Copper never rusts. |

More of the rules:

- Fires need air. Anything burning that is cut off from air, or covered in CO₂, goes out. Self-oxidising fuels (gunpowder, thermite, magnesium) keep burning anyway, and water or CO₂ only makes burning magnesium and sodium worse.
- Water doesn't put out an oil fire; CO₂ or dry ice does.
- TNT only burns in a fire. A blast or an electric spark (a blasting cap) detonates it. Nitroglycerin goes off at 218 °C, from a blast, or from a spark.
- Hydrochloric acid leaves glass, copper, wood and stone alone.
- Salt melts ice down to -21 °C, and the brine that forms is colder than the ice was.
- Gases rise or sink by their real density compared with air, and get lighter as they heat up. Hydrogen shoots up; CO₂ pools on the floor until a fire heats it.
- Brine boils at 108 °C and freezes at -21 °C, giving back its salt. Liquid nitrogen freezes CO₂ into dry ice, and dry ice turns straight back into gas above -78.5 °C.
- Molten material remembers what it was: lava cools into stone, molten iron into iron, molten sand into glass.

**Simplified for gameplay:** reaction speeds, heat flow and heat capacity (gases are given more heat capacity than they really have, so the solver stays stable), explosion sizes, and latent heat (boiling and melting don't absorb extra energy). Solids don't fall or float, so ice made by freezing water stays where it formed instead of floating.

## Code layout

| File | What it does |
| --- | --- |
| `js/elements.js` | Element definitions: colors, density, heat conduction, melting/boiling points, flammability |
| `js/sim.js` | The simulation grid: movement, heat diffusion, fire, explosions, electricity, save format |
| `js/render.js` | Turns the grid into pixels (normal and heat views) |
| `js/main.js` | UI, input, save/load, demo scene, main loop |

To add an element, add an entry to the `defs` list in `js/elements.js`. Most behavior comes from its properties. For anything special, add a function to `behaviours` in `js/sim.js` under the same key.
