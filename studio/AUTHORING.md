# Editing in Pixel Studio

Choose New to start a template or recover the last autosave. Select empty space and change the project name in the inspector. Save uses that name as a local key and replaces the previous local copy of that name. Save as downloads a portable JSON project including imported bytes. Use separate files for separate scenes. Keep backups before moving the application or clearing browser data.

Use right drag to look, Alt + right drag to orbit, middle drag to pan and the wheel to dolly. WASD, Q/E and Shift control flight. Select a prop or hierarchy row, then press F to frame it. Shift-click for multiple selection. Use 1/2/3 for move, rotation and scale. Snap steps are one unit, 15 degrees or 0.1. Ctrl+D duplicates a subtree. Ctrl+G groups selected roots. Ctrl+K opens commands. Ctrl+Z/Y traverse history. Hide panels for more space or drag a divider. Escape leaves fullscreen.

Drag an asset into the viewport for ground placement. Clicking it places it in front of the perspective camera. Use a self-contained model under 32 MiB. External glTF resources and OBJ companion files are unsupported. Load textures via Override material. Displacement depends on the mesh subdivision. Scene-wide terrain and procedural ground cover are generated layers. Use Landscape to change them. Place separate trees and rocks for individual editing. A brush stroke replays in world coordinates on resolution changes. Existing placed objects keep their positions.

The editor keeps a project data model and builds a separate Three.js hierarchy. The workspace owns selection and transform handles. The geometry factory merges static parts by material, reuses generated geometry per refresh and distributes vegetation in instanced LOD cells. Terrain is a finite 320-unit square. Balanced adjusts pixel density using recent frame times. The profiler reports rendered frames and final-pass draw calls. Measured frame times depend heavily on the GPU.

## Runtime and export

Use New → Relic Run, then Play. Move through the three rings. Drag to look, use WASD to move and Space to jump. Press E beside the first obelisk. V switches cameras, B shows object colliders and R resets player progress. Stop or Escape restores the authored scene. Export game writes one standalone browser HTML file. It bundles the player, notices, logic, renderer and project data. Click in the player to enable sound.

Select an object to add a static or dynamic body, change its mass, surface response, damping or pin constraint. Collider bounds are axis-aligned at startup. Moving rigid bodies use those shapes during simulation. Avoid nesting simulated bodies or applying animation to dynamic bodies. The player is two fixed-rotation spheres. Terrain uses a heightfield or a flat plane. Generated foliage and unconfigured props are scenery. Choose Gameplay to assign a spawn marker, collectible, proximity message or interactable switch. The first spawn marker sets the starting location. Only the proximity or interaction radius decides these events. Spin, float and particle effects are runtime components. Select empty space to change the control scheme, initial camera and gravity.

The editor uses the same runtime as exported players. Editor changes stay in the project while runtime poses, triggers, particles and colliders are discarded on Stop. Built-in logic is declarative. There is no arbitrary user code execution.

## Environment

Drag the hour slider for a live lighting preview. Releasing it refreshes the image-based lighting and saves one undo step. Selecting Dawn, Noon, Dusk or Night pauses automatic cycling. During automatic cycles, solar, lunar and water lighting change each frame. The reflection environment is recaptured at intervals to limit GPU cost. The sky is artistic and does not simulate astronomical positions for a particular location.
