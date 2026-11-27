import * as THREE from 'three';
import Module from 'manifold-3d';
import type { ManifoldToplevel, Manifold } from 'manifold-3d';
import manifoldWasmUrl from 'manifold-3d/manifold.wasm?url';

let instancePromise: Promise<ManifoldToplevel> | null = null;
let cachedManifold: ManifoldToplevel | null = null;

/**
 * Initializes the Manifold WASM CAD kernel once and caches it for synchronous geometry builds.
 */
export async function initManifold(): Promise<ManifoldToplevel> {
  if (cachedManifold) return cachedManifold;
  if (!instancePromise) {
    instancePromise = (async () => {
      const isNode = typeof window === 'undefined';

      const mod = isNode
        ? await Module()
        : await Module({ locateFile: () => manifoldWasmUrl });
      mod.setup();
      cachedManifold = mod;
      return mod;
    })();
  }
  return instancePromise;
}

export function getManifold(): ManifoldToplevel {
  if (!cachedManifold) {
    throw new Error('Manifold WASM has not been initialized. Call initManifold() first.');
  }
  return cachedManifold;
}

/**
 * Converts a closed Three.js BufferGeometry into a Manifold solid.
 * Note: Manifold uses Z-up internally, whereas Three.js uses Y-up,
 * so we pass coordinates directly (since all operations stay in the same space).
 */
export function geometryToManifold(geo: THREE.BufferGeometry): Manifold {
  const { Manifold, Mesh } = getManifold();
  const nonIdx = geo.index ? geo.toNonIndexed() : geo;
  const pos = nonIdx.getAttribute('position');
  const vertCount = pos.count;

  const vertProperties = new Float32Array(vertCount * 3);
  const triVerts = new Uint32Array(vertCount);
  for (let i = 0; i < vertCount; i++) {
    vertProperties[i * 3] = pos.getX(i);
    vertProperties[i * 3 + 1] = pos.getY(i);
    vertProperties[i * 3 + 2] = pos.getZ(i);
    triVerts[i] = i;
  }

  const mesh = new Mesh({ numProp: 3, vertProperties, triVerts });
  mesh.merge();
  return new Manifold(mesh);
}

/**
 * Converts a Manifold solid back to a Three.js BufferGeometry.
 * Optionally maps Manifold originalIDs to Three.js material groups.
 */
export function manifoldToGeometry(
  manifold: Manifold,
  originalIdToMaterial?: Map<number, number>
): THREE.BufferGeometry {
  const mesh = manifold.getMesh();
  const triCount = mesh.numTri;

  // Expand triangles grouped by materialIndex so each material gets one contiguous group
  const triBuckets = new Map<number, number[]>();
  const numRuns = mesh.numRun;

  if (originalIdToMaterial && numRuns > 0 && mesh.runIndex && mesh.runOriginalID) {
    for (let r = 0; r < numRuns; r++) {
      const startTri = mesh.runIndex[r] / 3;
      const endTri = mesh.runIndex[r + 1] / 3;
      const origId = mesh.runOriginalID[r];
      const matIdx = originalIdToMaterial.get(origId) ?? 0;
      let bucket = triBuckets.get(matIdx);
      if (!bucket) {
        bucket = [];
        triBuckets.set(matIdx, bucket);
      }
      for (let t = startTri; t < endTri; t++) {
        bucket.push(t);
      }
    }
  } else {
    const all: number[] = [];
    for (let t = 0; t < triCount; t++) all.push(t);
    triBuckets.set(0, all);
  }

  const outPositions = new Float32Array(triCount * 9);
  const geo = new THREE.BufferGeometry();
  let vertCursor = 0;

  const sortedMats = Array.from(triBuckets.keys()).sort((a, b) => a - b);
  for (const matIdx of sortedMats) {
    const tris = triBuckets.get(matIdx)!;
    const groupStart = vertCursor;
    for (const t of tris) {
      const i0 = mesh.triVerts[t * 3];
      const i1 = mesh.triVerts[t * 3 + 1];
      const i2 = mesh.triVerts[t * 3 + 2];

      outPositions[vertCursor * 3] = mesh.vertProperties[i0 * mesh.numProp];
      outPositions[vertCursor * 3 + 1] = mesh.vertProperties[i0 * mesh.numProp + 1];
      outPositions[vertCursor * 3 + 2] = mesh.vertProperties[i0 * mesh.numProp + 2];
      vertCursor++;

      outPositions[vertCursor * 3] = mesh.vertProperties[i1 * mesh.numProp];
      outPositions[vertCursor * 3 + 1] = mesh.vertProperties[i1 * mesh.numProp + 1];
      outPositions[vertCursor * 3 + 2] = mesh.vertProperties[i1 * mesh.numProp + 2];
      vertCursor++;

      outPositions[vertCursor * 3] = mesh.vertProperties[i2 * mesh.numProp];
      outPositions[vertCursor * 3 + 1] = mesh.vertProperties[i2 * mesh.numProp + 1];
      outPositions[vertCursor * 3 + 2] = mesh.vertProperties[i2 * mesh.numProp + 2];
      vertCursor++;
    }
    if (sortedMats.length > 1) {
      geo.addGroup(groupStart, tris.length * 3, matIdx);
    }
  }

  geo.setAttribute('position', new THREE.BufferAttribute(outPositions, 3));
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  return geo;
}
