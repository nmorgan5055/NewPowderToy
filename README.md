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

- **Powders:** Sand, Salt, Snow, Stone, Ash
- **Liquids:** Water, Salt Water, Oil, Acid, Lava, Liquid N₂
- **Gases:** Steam, Smoke, Methane, Fire
- **Solids:** Wall, Brick, Wood, Plant, Glass, Ice, Metal
- **Explosive:** Gunpowder, Nitro, TNT
- **Electric:** Metal, Battery, Lamp
- **Special:** Cloner, Void, Heater, Cooler
- **Tools:** Eraser, Heat, Cool, Spark

## Code layout

| File | What it does |
| --- | --- |
| `js/elements.js` | Element definitions: colors, density, heat conduction, melting/boiling points, flammability |
| `js/sim.js` | The simulation grid: movement, heat diffusion, fire, explosions, electricity, save format |
| `js/render.js` | Turns the grid into pixels (normal and heat views) |
| `js/main.js` | UI, input, save/load, demo scene, main loop |

To add an element, add an entry to the `defs` list in `js/elements.js`. Most behavior comes from its properties. For anything special, add a function to `behaviours` in `js/sim.js` under the same key.
