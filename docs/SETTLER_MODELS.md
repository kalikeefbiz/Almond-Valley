# Settler models

Ten Meshy characters (image-to-3D, smart topology, 2k texture, A-pose), rigged in Meshy, which bundles a walk cycle.
For the game each is welded, simplified (about 1,500–3,250 triangles), given a 512 px WebP texture and Meshopt-compressed:
`public/models/settlers/s01.glb` … `s10.glb` (1.5 MB in total).

At load, `src/settlerModels.js` samples each walk cycle into 16 poses stored in a float texture and draws the crowd as one
instanced mesh per character (10 draw calls for up to 84 settlers). Standing settlers use the pose with the feet together.
The original rigged files with skeletons are kept outside the repo for future custom animations.
The block figures remain as the fallback and under Menu > Buildings > Old.
