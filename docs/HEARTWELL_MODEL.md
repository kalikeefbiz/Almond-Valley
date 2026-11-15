# Heartwell model (Meshy parts)

The Heartwell is seven separate Meshy models (smart-topology, 15 credits each), cropped from one reference sheet:
core tower, crown, turbine housing, turbine wheel, silos, pump house, base ring. The turbine housing and wheel are used twice.

Pipeline:
1. Meshy image-to-3D, smart topology, 2k textures.
2. Blender 5.3 in background mode (scripts from EL4CTEO/blender-skills at commit b1b21dfb, v1.3.1): each part scaled and
   grounded, trimmed with Decimate (44,500 triangles in total with both turbines), textures reduced to 1024 px, exported per part.
3. gltf-transform: roughness texture dropped (the game uses colour + normal only), Meshopt + WebP. 2.3 MB for all seven files.

Files: `public/models/heartwell/hw_*.glb`. Placement, turn and scale per piece: `HW_PLACE` in `src/heartwellModel.js`.
The built-in Heartwell remains as the fallback and under Menu > Buildings > Old.
