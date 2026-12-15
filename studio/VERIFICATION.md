# Pixel Studio 0.9.0 preview verification

The [release job](https://github.com/txvish22/pixel/actions/runs/49524278044) built commit db3e64c. A change to the site download links or this verification note does not change the packaged program.

## Checks

- The Classic C11 core suite passed. The native Classic Windows UI was not exercised.
- The Studio test suite passed 24 tests. Coverage includes template migration, GLB and glTF loading, scene isolation, runtime triggers, terrain triangle collision, brush replay, BC1 encoding, scripted interactions, animation playback and camera obstruction. A fixed-step walkthrough reached the far pier and collected all three rings.
- On the Linux release runner, headless Chrome rendered the offline editor with software WebGL 2. The check reads viewport pixels, checks GL errors, switches to night and rain, enters Play, pauses, stops, filters the asset collection, places an asset, applies a script, undoes and redoes changes, and renders Eco.
- A separate browser process rendered the packaged Fern-Hollow.html, verified the scripted start message and paused. This smoke test is separate from the deterministic walkthrough.
- The locally packaged game and editor contained identical material data. All 19 embedded payloads matched the SHA-256 values in materials.json.

## Performance

Run `node tests/cpu.mjs` from studio after installing dependencies. On this Linux workspace with Node 24.24.0, two independent batches of nine measured runs after one warm-up each gave medians of 149 and 169 ms for Fern Hollow terrain construction, 16 and 18 ms for hardwood and undergrowth assembly and 0.024 and 0.026 ms per simulation advance over a 420-tick walk. The CPU-only test uses fallback plant geometry without browser textures. It excludes loading, shader compilation, GPU work, rendering and UI.

For an actual graphics measurement open Performance, choose Measure 10 seconds and save the timing JSON. Use the same viewport, scene, route and quality for each run. The release tests deliberately control frame scheduling, so their runtime cannot be converted to gameplay FPS. There is no measured RTX 4050 result or interactive Windows sign-off.

## Current bounds

This is a single-scene editor with a 320-unit terrain, a procedural sky environment, local shadowed mist and a bounded event language. It does not stream an infinite world or support arbitrary native scripts. Building and foliage geometry are generated. Generated vegetation has no colliders. Water uses planar reflection and depth shading with no fluid simulation. The desktop edition uses Electron and WebGL 2. Standalone Studio game exports are HTML. The separately packaged Classic editor retains its native Windows exporter.
