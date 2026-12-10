# Asset and dependency credits

Pixel Studio generates its terrain, normal textures, plants, stones, sky, icon and scene layouts from source. It ships no downloaded game assets. Classic is preserved from the project's original 0.2 preview.

- Three.js and its examples including Water are MIT licensed. The offline distribution includes the license in NOTICE.txt.
- Electron supplies the desktop shell under MIT. Chromium and third-party notices accompany the Windows package in LICENSE and LICENSES.chromium.html.
- esbuild (MIT), Prettier (MIT) and Electron Packager (BSD-2-Clause) are development tools. See studio/package-lock.json for the pinned build graph.
- Imported models, textures and project content remain the responsibility of their authors.
- Cannon ES 0.20.0 provides collision detection, constraints and rigid-body dynamics under the MIT license. Its notice is bundled with the editor and embedded in exported players. The relic chimes are synthesized by Pixel via Web Audio.
