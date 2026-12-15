# 0.9.0-preview

Open Fern Hollow and press Play. Follow the three rings to the jetty. Drag to look, use WASD to move, V to switch views, P to pause and Escape to stop. The Web ZIP also includes Fern-Hollow.html, a self-contained playable export.

This build includes the hardwood forest, weather, shore shading and timing recorder, plus a third-person walking rig, collision-aware camera, event scripts, animation clip playback and asset filters. See studio/AUTHORING.md for controls and known limits.

Extract Pixel-Windows-x64.zip and run Pixel.exe, or extract Pixel-Web.zip and open index.html. Both run offline with WebGL 2. Windows builds are unsigned.

# 0.8.2-preview

Thinner crowns open sunlit gaps over the trail. Bark, haze, undergrowth and the forest camera are tuned for the new lighting. Pine and grass opacity maps use BC1 compression on S3TC devices. Use Performance → Measure 10 seconds for a local timing report. The regression suite now walks the full path to the pier.

Extract Pixel-Windows-x64.zip and run Pixel.exe, or extract Pixel-Web.zip and open index.html. Both run offline with WebGL 2. Windows builds are unsigned.

# 0.8.1-preview

The startup camera now uses the saved Fern Hollow composition. The trail leads to a walkable pier and two lakeside lodges. Set Weather to Clear, Overcast, Rain or Snow and use the terrain brush to move the shoreline. Balanced refreshes the planar reflection on alternate frames. Water depth comes from the edited terrain.

Extract Pixel-Windows-x64.zip and run Pixel.exe, or extract Pixel-Web.zip and open index.html. Both run offline with WebGL 2. Windows builds are unsigned.

# 0.8.0-preview

Fern Hollow opens on a woodland trail. Walk toward the lake using Play and WASD. Add Beech, Aspen, Bracken and Windfall from Assets. Adjust Light shafts under Colour & light to change shadowed scattering in Balanced and Ultra. Includes the HDR, terrain, physics and pause fixes from 0.7.1.

Extract Pixel-Windows-x64.zip and run Pixel.exe, or extract Pixel-Web.zip and open index.html. Both run offline with WebGL 2. Windows builds are unsigned.

# 0.7.1-preview

Includes the HDR, terrain and profiling changes from the 0.7.0 source checkpoint. Pause with P in the editor and exported game or use Pause beside Stop. Stopping while audio starts now handles pending playback requests.

Extract Pixel-Windows-x64.zip and run Pixel.exe, or extract Pixel-Web.zip and open index.html. Both run offline with WebGL 2. Windows builds are unsigned.

# 0.7.0 source checkpoint (superseded before packaging)

Balanced and Ultra now composite linear HDR, ambient occlusion, bloom and valley mist before the final ACES display pass. Adjust Colour & light in the inspector. Landscape → Texture blends meadow, shore and rock maps on mountain scenes. Sculpted flat stages now collide with the player. Performance shows frame timing and draw totals. Exported games use the same rendering and adaptive resolution as the editor.

Extract Pixel-Windows-x64.zip and run Pixel.exe, or extract Pixel-Web.zip and open index.html. Both run offline with WebGL 2. Windows builds are unsigned.

# 0.6.1-preview

Change time under Environment using the clock slider or Dawn, Noon, Dusk and Night. Manual changes pause the day cycle. Night adds stars, moving moonlight, cooler haze and lake reflections. Lighting now refreshes when the hour changes. Includes the 0.6.0 grass meshes, textured pines, mountain and shoreline materials.

Extract Pixel-Windows-x64.zip and run Pixel.exe, or extract Pixel-Web.zip and open index.html. The app runs offline. Windows builds are unsigned.

# 0.6.0-preview

Silvermere now has instanced grass meshes, photographed pine needles and bark, sharper mountain ridges and altitude-dependent snow. Terrain blends 1K grass, shore and rock maps by slope and height. New wood surfaces appear in architecture and props. The editor and exported games include their material data for offline use. See ATTRIBUTION.md for credits.

Extract Pixel-Windows-x64.zip and run Pixel.exe or extract Pixel-Web.zip and open index.html. Windows builds are unsigned.

# 0.5.1-preview

Checkpoint of the verified material cache before renderer integration. The app retains 0.5.0 functionality.

# 0.5.0-preview

Choose New → Relic Run → Play and collect three relics. WASD moves, drag looks around, Space jumps, E interacts, V changes camera, B shows object colliders and Escape stops the run. Export game saves a single offline HTML player.

This preview adds Cannon ES rigid bodies, terrain collision, character movement, spawn and trigger components, animation, particles and synthesized spatial sound. Use the inspector to configure each object. Collision proxies are boxes or spheres. Generated vegetation is visual scenery. Windows builds are unsigned.

Extract Pixel-Windows-x64.zip and run Pixel.exe, or open index.html from Pixel-Web.zip. Pixel Classic retains the earlier native executable exporter.

# 0.4.0-preview

Open New for Silvermere, Meridian Ave, Courtyard House, Last Light or a blank scene. Place 21 built-in props or import self-contained GLB, glTF and OBJ models. Shift-select objects, group them and edit with the transform gizmo. Use the material inspector to load colour, normal, metallic, roughness or displacement maps.

Save keeps a named local copy. Save as downloads a portable .pixel project. New also lists the recovery snapshot. Classic .pxscene import re-creates placed objects on a flat stage. Keep the Classic ZIP for the original landscape and native game exporter. Fixed the quality and day-cycle controls from 0.3.

Extract the Windows ZIP and run Pixel.exe, or open index.html from the Web ZIP. The Windows package is unsigned.

# 0.3.0-preview

Silvermere is the first Pixel Studio landscape preview. Extract Pixel-Windows-x64.zip and run Pixel.exe, or open index.html from the extracted Web ZIP. WebGL 2 is required. Windows builds are unsigned.

Explore a seeded mountain lake with instanced woodland, wind, planar reflections and adjustable daylight. Use the Landscape brush to sculpt or paint, then save a .pixel file. Eco skips planar reflections and shadows. The separate Classic download preserves the 0.2 editor, relic game and native executable exporter.
