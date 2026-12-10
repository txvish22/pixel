# Asset and dependency credits

Pixel Studio generates its terrain, normal textures, plants, stones, sky, icon and scene layouts from source. It ships no downloaded game assets. Classic is preserved from the project's original 0.2 preview.

- Three.js and its examples including Water are MIT licensed. The offline distribution includes the license in NOTICE.txt.
- Electron supplies the desktop shell under MIT. Chromium and third-party notices accompany the Windows package in LICENSE and LICENSES.chromium.html.
- esbuild (MIT), Prettier (MIT) and Electron Packager (BSD-2-Clause) are development tools. See studio/package-lock.json for the pinned build graph.
- Imported models, textures and project content remain the responsibility of their authors.
- Cannon ES 0.20.0 provides collision detection, constraints and rigid-body dynamics under the MIT license. Its notice is bundled with the editor and embedded in exported players. The relic chimes are synthesized by Pixel via Web Audio.

## Pending material integration

The sources in studio/materials.json are CC0 assets from [Poly Haven](https://polyhaven.com/license). The manifest pins the diffuse, OpenGL normal and packed ambient occlusion, roughness and metalness JPEGs at 1K. The downloader verifies SHA-256. This checkpoint does not bundle the new maps in the runtime.

- [Grass Path 2](https://polyhaven.com/a/grass_path_2), [Coast Sand Rocks 02](https://polyhaven.com/a/coast_sand_rocks_02) and [Brown Planks 03](https://polyhaven.com/a/brown_planks_03) by Rob Tuytel.
- [Rocky Terrain 02](https://polyhaven.com/a/rocky_terrain_02) by Amal Kumar.
