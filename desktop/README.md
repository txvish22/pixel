# Pixel for Windows

Extract the portable ZIP and double-click **Pixel.exe** on 64-bit Windows 10 or 11. The editor opens a procedurally built ravine with two ruins, a stream, palms and three relics. It runs offline. The game objective is to collect all three relics.

## Make a scene

1. Choose **New** for an empty object list on the generated landscape, or **Example** for the ruins expedition.
2. Select a model in the asset palette and click **Add**. Objects appear ahead of the camera. Click an object in the viewport or scene hierarchy to inspect it. The green ring marks your selection. The palette includes nine placeable assets, including ferns, ruined walls, obelisks and wooden crates. Terrain and background scenery are generated as a single landscape.
3. Enter X and Z for horizontal position, an elevation offset above local ground, Y rotation in degrees and uniform scale. Click **Apply transform**.
4. Place at least one Sun relic to give your expedition a completion condition. Press **Play**, collect the relics, then **Stop** to resume editing. A scene without relics supports exploration.
5. Use **Save** to choose a local .pxscene file. **Open** restores its layout. **Export game** writes a separate Windows executable containing the current scene. Launch that executable directly to play.

## Controls

| Action | Input |
| --- | --- |
| Move camera or player | WASD with viewport focus |
| Move a placed object along the terrain | Left-drag the object |
| Raise or lower a placed object | Shift + left-drag |
| Free look | Right-drag |
| Orbit selected object | Alt + right-drag |
| Pan or dolly in editor | Middle-drag or mouse wheel |
| Fly vertically in editor | Q / E |
| Duplicate selected object | Ctrl+D with viewport focus |
| Undo or redo up to 24 edits | Ctrl+Z / Ctrl+Y with viewport focus |
| Save | Ctrl+S with viewport focus |
| Jump, restart or leave a run | Space, R or Escape |

## Build and test

Install Zig 0.13.0 on the build machine. Run desktop/build.cmd. The output is desktop/build/Pixel.exe. The downloadable executable includes the compiled runtime. Source builds use Zig's bundled C compiler and Windows system libraries.

On Linux, the portable core tests build with the following command from the repository root.

```sh
gcc -std=c11 -Wall -Wextra -Werror desktop/tests/core.c desktop/world.c desktop/player.c -lm -o /tmp/pixel-core
/tmp/pixel-core
```

On Windows, Pixel.exe --verify opens the native editor and checks its create, transform, play, stop, local file and standalone export paths using temporary files. The included Windows CI job runs this check when the workflow is installed on GitHub.

## Architecture and design decisions

The desktop target uses portable C11, Win32, WGL and OpenGL. It ships as one executable and requires no engine installation. OpenGL compatibility contexts provide a simple fallback when programmable shading is unavailable. Explicit Vulkan or D3D12 device management would add implementation and validation work to this first native milestone.

| Source | Responsibility |
| --- | --- |
| world.c | Deterministic terrain and vegetation meshes, procedural ruin assets, versioned scene format, ray picking |
| render.c | Perspective projection, camera rays, depth testing, procedural sky and wireframe rendering |
| lighting.c | GLSL surface shading, procedural material variation, directional visibility and distance haze |
| player.c | Terrain following, jumping, approximate solid obstacles and relic triggers |
| pixel.c | Native windows, editor actions, undo history, atomic save, portable game export and play-mode input |

The editable scene stores a seed and typed object instances. The architecture keeps the generated environment separate from user-placed instances. Player movement and collected relics live in a separate runtime structure. The exporter copies the application and appends a validated scene plus a footer identifying its location.

Directional shadows use a 1024-square CPU-rasterized light-space depth map uploaded after scene changes. The fragment shader samples nine neighboring depths. Static geometry and shadows are reused between edits. Rock grain, patches of moss and water coloration are procedural. The water has a view-dependent highlight. A simpler vertex-colored path provides lighting and fog on older OpenGL implementations.

## Current scope

This is a native foundation build with a stylized environment. The hierarchy edits individual placed objects. Background foliage, paths and cliff geometry belong to the generated landscape. The native text scene format is independent of the earlier web prototype’s JSON format. Terrain collision and approximations for editable assets support the exploration game. Background masonry and foliage are visual geometry. The app has no model importer, script runtime, rigid-body simulation, node material editor, animation timeline, physically based renderer or ray tracing yet. There is no RTX 4050 measurement.

Next milestone: import GLB meshes and materials, save asset references, and render the imported objects in the editor and exported game. This will enable more detailed environments like the visual reference.

## Assets and dependencies

The scene, models, shader code and textures are generated by the included source. The app links to system OpenGL, Win32, GDI and common-dialog libraries. The historical Godot project in the repository remains a separate experiment.

## Verification for this build

The core tests passed on Linux with undefined-behavior checking enabled. An offscreen EGL/OpenGL run rendered 141,501 triangles at 1280 × 720 with Mesa llvmpipe (LLVM 19.1.7). Sixty warm frames averaged 63.62 ms each. The capture in the package came from the native rendering code. The Windows x64 GUI executable was cross-compiled and its PE subsystem and imports were inspected. The editor window, native file dialogs and exported executable still need a run on Windows. The Windows CI workflow has been supplied as source and has not run on GitHub for this build.

The offscreen renderer test can be reproduced on a Linux system with Mesa, EGL and OpenGL development headers.

```sh
gcc -O2 -std=c11 desktop/tests/offscreen.c desktop/render.c desktop/lighting.c desktop/world.c -lGL -lEGL -lm -o /tmp/pixel-render
/tmp/pixel-render viewport.ppm
```
