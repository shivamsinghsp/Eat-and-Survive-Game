# Performance Optimization

## 1. Draw-call optimization
* **Scenery** is fully instanced: one `InstancedMesh` per prop part per world, with per-instance colour variation. About 60–80 draw calls render the whole environment, including the border ring.
* **Particles:** one `Points` draw call for every burst, ring and trail (custom shader, additive blending).
* **Food:** two instanced meshes for all berries and leaves.
* **Creatures** are the main variable cost, at 8–25 meshes each. They are frustum-culled automatically. Measured totals in gameplay were 120–190 draw calls.
* **Possible next step:** merge static creature parts per species (`BufferGeometryUtils.mergeGeometries`) and animate only the limbs.

## 2. Geometry optimization
* Low-poly primitives: spheres with 10–20 segments, dodecahedra and icosahedra for rocks and golems.
* Geometries are cached by parameters (`Materials.geo`) and shared by all instances and views.
* The ground is a single 90×90-segment plane with vertex colours instead of textures.

## 3. Texture compression
No image textures are used: materials are toon shading with vertex and instance colours, plus a 4×1 gradient `DataTexture`. There is nothing to compress. Fonts are Latin-only WOFF2 subsets (about 19 KB each).

## 4. Model compression
Models are procedural, so there are no downloads. If GLB art is added, use Draco or Meshopt plus KTX2 textures. `AssetManager` is the single place to plug the decoders in.

## 5. Memory management
* Per-world resources (the ground, instanced meshes, wind materials and ambient particles) are disposed on world change.
* Creature view pools are drained, and their cloned flash materials disposed, on world change.
* There is a fixed-capacity particle buffer (300 / 900 / 2,000 by quality) and pooled DOM floating text (at most 40 active).
* Simulation arrays are compacted in place, with no per-frame allocation in the AI, steering, grid or particles.
* `renderer.info.memory.geometries` stayed around 128–136 across four world loads in the smoke run, with no growth.

## 6. Physics optimization
* Rapier is used only for the player's character controller against about 100–140 static cylinders and 4 walls.
* Creatures use a grid-accelerated circle solver.
* Decorative props have no colliders.
* The collider is rebuilt only when the radius changes by more than 0.02.

## 7. AI optimization
* Think runs at about 5 Hz per creature, staggered, and at about 1.7 Hz beyond 70 units.
* Per-step state updates are cheap vector maths.
* `SpatialGrid` queries reuse their output arrays.
* Animation is skipped beyond 70 units.

## 8. Object pooling
* `utils/ObjectPool.js` provides generic `ObjectPool` and `KeyedPool` classes.
* Pooled things:
  * creature views (per species, at most 12);
  * shockwave rings and light pillars;
  * projectile meshes;
  * floating-text DOM nodes;
  * particle slots (a ring buffer).

## 9. Loading optimization
* **Chunks:** `three` (650 KB, 163 KB gzip), `rapier` (4.3 MB, 1.67 MB gzip; WASM embedded in the compat build) and app code (236 KB, 75 KB gzip).
* Rapier is imported dynamically (`PhysicsWorld.init`) and initialised in parallel with the SDK.
* The critical loading screen is inline CSS in `index.html`, so it shows before any JS arrives.
* **Total build:** 5.16 MB in 14 files; 1.96 MB as a ZIP.

## 10. Mobile quality settings & measurements
| Preset | Pixel ratio cap | Shadows | Shadow map | Particles | Fog / draw distance | Decor density | Ambient particles | Antialias |
|---|---|---|---|---|---|---|---|---|
| LOW | 0.75 | off | — | 300 | 0.75× | 35% | 0 | off |
| MEDIUM | 1.0 | on | 1024 | 900 | 0.9× | 70% | 120 | on |
| HIGH | 2.0 | on | 2048 | 2000 | 1.0× | 100% | 260 | on |

**Auto** picks LOW or MEDIUM on mobile (by core count) and HIGH on desktops with 4 or more cores. The setting can be changed at runtime from Settings; the world is rebuilt to apply it.

**Measured (this environment):**
| Metric | Value |
|---|---|
| Simulation step (Node 22) | 0.066–0.086 ms (38–53 creatures) |
| Draw calls (gameplay) | 120–190 |
| Triangles | 58k–70k |
| Geometries in memory | ~130 (stable across world changes) |
| FPS | 12–14 on **SwiftShader CPU rendering**, which is not meaningful for real GPUs |

Real GPU and phone FPS are still to be measured (KI-002). Expectation: about 60 FPS on integrated desktop GPUs at HIGH, given fewer than 200 draw calls and under 100k triangles.
