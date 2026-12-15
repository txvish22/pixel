# Editing in Pixel Studio

Choose New to start a template or recover the last autosave. Select empty space and change the project name in the inspector. Save uses that name as a local key and replaces the previous local copy of that name. Save as downloads a portable JSON project including imported bytes. Use separate files for separate scenes. Keep backups before moving the application or clearing browser data.

Use right drag to look, Alt + right drag to orbit, middle drag to pan and the wheel to dolly. WASD, Q/E and Shift control flight. Select a prop or hierarchy row, then press F to frame it. Shift-click for multiple selection. Use 1/2/3 for move, rotation and scale. Snap steps are one unit, 15 degrees or 0.1. Ctrl+D duplicates a subtree. Ctrl+G groups selected roots. Ctrl+K opens commands. Ctrl+Z/Y traverse history. Hide panels for more space or drag a divider. Escape leaves fullscreen.

Drag an asset into the viewport for ground placement. Clicking it places it in front of the perspective camera. Use a self-contained model under 32 MiB. External glTF resources and OBJ companion files are unsupported. Load textures via Override material. Displacement depends on the mesh subdivision. Scene-wide terrain and procedural ground cover are generated layers. Use Landscape to change them. Place separate trees and rocks for individual editing. A brush stroke replays in world coordinates on resolution changes. Existing placed objects keep their positions.

The editor keeps a project data model and builds a separate Three.js hierarchy. The workspace owns selection and transform handles. The geometry factory merges static parts by material, reuses generated geometry per refresh and distributes vegetation in instanced LOD cells. Terrain is a finite 320-unit square. Balanced adjusts pixel density using recent frame times. The profiler reports rendered frames and draw calls across passes. Measured frame times depend heavily on the GPU.

## Runtime and export

Use New → Relic Run, then Play. Move through the three rings. Drag to look, use WASD to move and Space to jump. Press E beside the first obelisk. P pauses or resumes, V switches cameras, B shows object colliders and R resets player progress. Stop or Escape restores the authored scene. Export game writes one standalone browser HTML file. It bundles the player, notices, logic, renderer and project data. Click in the player to enable sound.

Select an object to add a static or dynamic body, change its mass, surface response, damping or pin constraint. Collider bounds are axis-aligned at startup. Moving rigid bodies use those shapes during simulation. Avoid nesting simulated bodies or applying animation to dynamic bodies. The player is two fixed-rotation spheres. Terrain uses a heightfield or a flat plane. Generated foliage and unconfigured props are scenery. Choose Gameplay to assign a spawn marker, collectible, proximity message or interactable switch. The first spawn marker sets the starting location. Only the proximity or interaction radius decides these events. Spin, float and particle effects are runtime components. Select empty space to change the control scheme, initial camera and gravity.

The editor uses the same runtime as exported players. Editor changes stay in the project while runtime poses, triggers, particles and colliders are discarded on Stop. Applied event scripts use the bounded interpreter described below.

## Environment

Drag the hour slider for a live lighting preview. Releasing it refreshes the image-based lighting and saves one undo step. Selecting Dawn, Noon, Dusk or Night pauses automatic cycling. During automatic cycles, solar, lunar and water lighting change each frame. The reflection environment is recaptured at intervals to limit GPU cost. The sky is artistic and does not simulate astronomical positions for a particular location.

## Rendering and terrain

Use Landscape → Texture on a mountain scene. Choose Meadow, Shore, Rock or Natural to blend back to automatic slope shading. Strength controls opacity up to 2. Paint is still available for tint. Strokes replay in world coordinates, and the player collides with sculpted flat projects. A brush changes the surface under an object without moving the object.

Balanced and Ultra use screen-space occlusion, quarter-size separable bloom and 16-bit floating point colour when EXT_color_buffer_float is available. Eco skips those effects, shadows and planar reflections. All modes use multisampling where supported, a saturation and warmth adjustment, ACES and a depth-integrated exponential mist layer. The mist approximates single scattering. The environment is a filtered procedural HDR sky. No external HDRI importer is included.

Performance samples frame intervals and the latest frame's renderer counters across passes. P95 means 95% of sampled intervals were at or below that value. These intervals include UI work and scheduling. Balanced adapts resolution between 65 and 100 percent. Test a release locally with PIXEL_CHROME set to your Chrome executable and run npm run build. GitHub Actions runs the same offline rendering check before packaging.

## Fern Hollow

The forest template uses a seeded understory and tall hardwoods around an undulating trail. Use Light shafts on Balanced or Ultra to integrate sunlight through the local shadow map. This samples a 36-unit segment with 20 or 40 steps. Eco skips the ray march. The shadow camera follows the active view. Canopy cards use an alpha-tested twig atlas generated at startup. Wind affects the visible foliage while its shadow remains at rest. Generated woodland is a visual layer. Use the four corresponding assets to place editable objects.

Choose Weather under Environment. Cloud, haze, sunlight and precipitation fade to the selected state. Rain disturbs the lake surface. Snow and rain are camera-local particles without accumulation, roof collision or wetness simulation. A one-channel elevation map drives shallows and foam. The water surface has no buoyancy solver. Balanced updates reflections every other frame. Ultra updates them each frame. The lodges are exterior props with approximate colliders.

On WebGL devices with S3TC support the engine encodes the pine and grass opacity masks as mipmapped BC1 on load. Other devices keep the original maps. The compressor encodes the green channel sampled by Three's alphaMap. This is a GPU memory optimization for these two masks only.

Open Performance → Measure 10 seconds. Fly a repeatable route after the 1.5 second warm-up. Save timing JSON records the intervals, quality, final resolution, weather, viewport and scene name. A background tab or window resize cancels the capture. Compare runs at the same resolution and preset. This measures editor frame pacing, including scheduling and UI costs.

## Trail game and camera

Open Fern Hollow and press Play. Follow the rings down to the jetty. V switches to a walking hiker. The third-person camera retracts against configured colliders and terrain using a centre ray. Very thin obstructions and objects without a collider can still clip. R restarts collection progress, counters, player and clip playback. Stop and Play again to reset all rigid bodies. For an independent game open Fern-Hollow.html from the Web package. Click the canvas to enable audio.

Click empty space, fly to a useful position and choose Use current view as home. Reset view and reopening the project now use that position. Choose a collection in Assets to filter the library. Imported GLB or embedded glTF assets with animation tracks expose Clip playback. Set a clip, playback speed and Loop, Once or Ping pong. Clips animate below the physics root. Physics proxies do not deform with bones.

## Event scripts

Select an object and open Event script. Write one instruction per line, then choose Apply script before changing selection. Invalid instructions show a line number and leave the last applied script intact. Save or Export game includes applied scripts. This example makes an object respond to repeated presses of E nearby.

```text
start set visits 0
enter say Press E to count a visit
use add visits 1
use say Visits {visits}
use if visits >= 3 note 880
exit say See you on the trail
```

Events are start, enter, exit, use, collect and finish. The last two follow a Collect action and the last pickup in the scene respectively. Proximity follows the object's current origin. For a reusable trigger set Action to None. Message, Collect and Switch are consumed once per run. Use a dynamic body for impulse. Each script is limited to 4096 characters. There are no loops, arbitrary JavaScript, external resources or file access.

Counters are shared for the current play session, start at zero and range from -1000000 to 1000000. Use set or add, and optionally if with ==, !=, >=, <=, > or < against a number. Say displays up to 160 characters with counter substitution. Note accepts 50–4000 Hz. View accepts first or third. Launch sets upward player speed from 1 to 18. Impulse takes three world-axis components from -100 to 100 on the scripted dynamic body. All keywords are lowercase. A line starting with # is a comment.
