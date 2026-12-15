# Pixel Studio

[Download the preview builds](https://github.com/txvish22/pixel/releases) · [Project page](https://txvish22.github.io/pixel/)

Extract **Pixel-Windows-x64.zip** and launch **Pixel.exe** with the other files beside it. For a browser, extract **Pixel-Web.zip** and open **index.html**. Both builds work offline with WebGL 2. Windows binaries are unsigned.

Studio is the active editor and renderer. See the [baseline audit](studio/AUDIT.md) and [verification results](studio/VERIFICATION.md). Pixel manages its projects, terrain, camera and world systems. Three.js provides WebGL rendering and Electron provides the desktop window. See [credits](ATTRIBUTION.md) and the [change log](CHANGELOG.md).

The first build uses curl to fetch checksum-pinned Poly Haven assets into studio/.materials. Subsequent builds can use this cache. Run `npm ci`, `npm test`, `npm run build` and optionally `npm run windows` in `studio/` with Node 22.12+ or 24. Open `dist/index.html` or use the packaged app under `out/`. Version changes on main run the release workflow, which publishes the tested commit, packages and SHA-256 manifest.

## Build and play

**Fern Hollow** opens on a woodland trail. Press **Play** and walk toward the pier. Collect the three rings, press V for third person, P to pause, R to restart or Escape to return to editing. Use **Environment** for weather and time of day. Open **Performance** to record local timing data. The Web ZIP also includes a standalone **Fern-Hollow.html** game.

To try the original shorter course choose **New → Relic Run → Play**. Collect three relics with WASD, mouse drag and Space. Use V to switch views and Escape to stop. **Export game** creates a self-contained HTML player. See [authoring and runtime guide](studio/AUTHORING.md) for controls, importing, recovery, physics and known limits.

## Classic

The recovered C11 editor is in [desktop/](desktop/README.md). The Classic ZIP retains native .pxscene editing and Windows game export.

## original Godot prototype

The sections below describe the earlier procedural terrain prototype retained on `main`, not the standalone desktop editor.

a procedural world generation playground. the plan is to turn this into a proper world-building tool, one working feature at a time.

## what's in it right now

- seeded 3d terrain made from layered noise
- elevation-based terrain colors
- basic water, sky and directional lighting
- orbit camera with zoom
- seed box so you can revisit a world
- copy seed button for sharing a world with someone else
- terrain height and detail sliders
- regional temperature and moisture fields that create broad biome zones
- elevation-aware climate cooling and biome-based terrain colours
- random seed button for quick exploring
- remembers the last seed and settings between launches

## run it

1. install Godot 4.3 or newer: https://godotengine.org/download
2. clone this repo
3. open the folder with `project.godot` in Godot
4. press **F5**

no asset packs or plugins needed.

## controls

- hold right mouse button and move to orbit
- scroll to zoom
- press escape to release the mouse

## roadmap

- [x] first 3d terrain prototype
- [x] seeded generation
- [x] basic lighting and water
- [x] terrain height and detail controls
- [x] save the last-used world settings
- [x] copy a seed to the clipboard
- [ ] live terrain regeneration while adjusting settings
- [x] first regional biome colours driven by temperature and moisture
- [ ] editable climate controls and a biome legend
- [x] save and load world presets
- [ ] rivers and erosion
- [ ] export heightmaps and meshes
- [ ] visual node graph

## layout

```
pixel/
├── scenes/
│   └── main.tscn
├── scripts/
│   ├── main.gd
│   ├── orbit_camera.gd
│   └── world_generator.gd
├── project.godot
└── .github/workflows/godot.yml
```

github actions also opens the project headlessly and tries to boot the scene on pushes and pull requests.

the biome colours are an early procedural approximation, not a full climate simulation yet. the goal is real features and small commits, not pretending it's finished already.
