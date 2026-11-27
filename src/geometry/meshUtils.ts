import * as THREE from 'three';
import { STLExporter } from 'three/examples/jsm/exporters/STLExporter.js';
import { ValidationReport } from '../types/fidget';

/**
 * Strips extra attributes down to position + normal so CSG operations
 * never fail due to mismatched UV/tangent attributes.
 */
export function prepareForCSG(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const geo = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  for (const key of Object.keys(geo.attributes)) {
    if (key !== 'position' && key !== 'normal') {
      geo.deleteAttribute(key);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

function quantizeCoord(v: number): number {
  return Math.round(v * 1e4);
}

function vertexKey(x: number, y: number, z: number): string {
  return `${quantizeCoord(x)},${quantizeCoord(y)},${quantizeCoord(z)}`;
}

/**
 * Trims CSG output geometry to its exact drawRange and repairs T-junctions
 * left by triangle-splitting boolean operations so the resulting mesh is a
 * strict, watertight 2-manifold (0 boundary edges) ready for 3D printing.
 * Preserves material groups for multi-material WYSIWYG viewport shading.
 */
export function finalizeCSGGeometry(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const nonIndexed = geometry.index ? geometry.toNonIndexed() : geometry;
  const posAttr = nonIndexed.getAttribute('position');
  if (!posAttr || posAttr.count === 0) return nonIndexed;

  const validVertCount =
    nonIndexed.drawRange.count !== Infinity
      ? Math.min(nonIndexed.drawRange.count, posAttr.count)
      : posAttr.count;
  const triCount = Math.floor(validVertCount / 3);

  // Map each triangle to its materialIndex from geometry.groups
  const triMat = new Int32Array(triCount);
  if (nonIndexed.groups.length > 0) {
    for (const g of nonIndexed.groups) {
      const startTri = Math.floor(g.start / 3);
      const endTri = Math.min(triCount, Math.floor((g.start + g.count) / 3));
      for (let t = startTri; t < endTri; t++) {
        triMat[t] = g.materialIndex ?? 0;
      }
    }
  }

  // Deduplicate vertices at 0.0001mm precision
  const vertCoords: THREE.Vector3[] = [];
  const keyToId = new Map<string, number>();
  const getVid = (x: number, y: number, z: number): number => {
    const k = vertexKey(x, y, z);
    let id = keyToId.get(k);
    if (id === undefined) {
      id = vertCoords.length;
      keyToId.set(k, id);
      vertCoords.push(new THREE.Vector3(x, y, z));
    }
    return id;
  };

  interface Tri {
    v: [number, number, number];
    mat: number;
  }

  let tris: Tri[] = [];
  for (let t = 0; t < triCount; t++) {
    const i0 = t * 3;
    const v0 = getVid(posAttr.getX(i0), posAttr.getY(i0), posAttr.getZ(i0));
    const v1 = getVid(posAttr.getX(i0 + 1), posAttr.getY(i0 + 1), posAttr.getZ(i0 + 1));
    const v2 = getVid(posAttr.getX(i0 + 2), posAttr.getY(i0 + 2), posAttr.getZ(i0 + 2));
    if (v0 === v1 || v1 === v2 || v2 === v0) continue;
    tris.push({ v: [v0, v1, v2], mat: triMat[t] });
  }

  // Iteratively split any triangle edge that passes through an unmatched boundary vertex
  for (let pass = 0; pass < 3; pass++) {
    const directedCounts = new Map<string, number>();
    for (const tri of tris) {
      for (let e = 0; e < 3; e++) {
        const a = tri.v[e];
        const b = tri.v[(e + 1) % 3];
        const dk = `${a}->${b}`;
        directedCounts.set(dk, (directedCounts.get(dk) ?? 0) + 1);
      }
    }

    const unmatchedVertsSet = new Set<number>();
    const hasUnmatchedEdge = (a: number, b: number) =>
      (directedCounts.get(`${b}->${a}`) ?? 0) < (directedCounts.get(`${a}->${b}`) ?? 0);

    for (const tri of tris) {
      for (let e = 0; e < 3; e++) {
        const a = tri.v[e];
        const b = tri.v[(e + 1) % 3];
        if (hasUnmatchedEdge(a, b)) {
          unmatchedVertsSet.add(a);
          unmatchedVertsSet.add(b);
        }
      }
    }

    if (unmatchedVertsSet.size === 0) break;
    const unmatchedVerts = Array.from(unmatchedVertsSet);

    let splitAny = false;
    const nextTris: Tri[] = [];
    const ab = new THREE.Vector3();
    const ap = new THREE.Vector3();
    const cross = new THREE.Vector3();

    for (const tri of tris) {
      let splitDone = false;
      for (let e = 0; e < 3; e++) {
        const ia = tri.v[e];
        const ib = tri.v[(e + 1) % 3];
        const ic = tri.v[(e + 2) % 3];
        if (!hasUnmatchedEdge(ia, ib)) continue;

        const A = vertCoords[ia];
        const B = vertCoords[ib];
        ab.subVectors(B, A);
        const lenSq = ab.lengthSq();
        if (lenSq < 1e-10) continue;

        const splits: Array<{ vid: number; t: number }> = [];
        for (const pv of unmatchedVerts) {
          if (pv === ia || pv === ib || pv === ic) continue;
          const P = vertCoords[pv];
          ap.subVectors(P, A);
          const t = ap.dot(ab) / lenSq;
          if (t <= 1e-4 || t >= 1 - 1e-4) continue;
          cross.crossVectors(ap, ab);
          const distSq = cross.lengthSq() / lenSq;
          if (distSq < 1e-6) {
            splits.push({ vid: pv, t });
          }
        }

        if (splits.length > 0) {
          splits.sort((p, q) => p.t - q.t);
          let prev = ia;
          for (const sp of splits) {
            nextTris.push({ v: [prev, sp.vid, ic], mat: tri.mat });
            prev = sp.vid;
          }
          nextTris.push({ v: [prev, ib, ic], mat: tri.mat });
          splitDone = true;
          splitAny = true;
          break;
        }
      }
      if (!splitDone) nextTris.push(tri);
    }

    tris = nextTris;
    if (!splitAny) break;
  }

  // Group triangles by materialIndex so groups stay clean and contiguous
  const byMat = new Map<number, Tri[]>();
  for (const tri of tris) {
    const list = byMat.get(tri.mat);
    if (list) list.push(tri);
    else byMat.set(tri.mat, [tri]);
  }

  const totalVerts = tris.length * 3;
  const outPos = new Float32Array(totalVerts * 3);
  const out = new THREE.BufferGeometry();

  let cursor = 0;
  const matKeys = Array.from(byMat.keys()).sort((a, b) => a - b);
  for (const mIdx of matKeys) {
    const list = byMat.get(mIdx)!;
    const startVert = cursor;
    for (const tri of list) {
      for (let k = 0; k < 3; k++) {
        const p = vertCoords[tri.v[k]];
        outPos[cursor * 3] = p.x;
        outPos[cursor * 3 + 1] = p.y;
        outPos[cursor * 3 + 2] = p.z;
        cursor++;
      }
    }
    if (matKeys.length > 1) {
      out.addGroup(startVert, list.length * 3, mIdx);
    }
  }

  out.setAttribute('position', new THREE.BufferAttribute(outPos, 3));
  out.computeVertexNormals();
  out.computeBoundingBox();
  return out;
}

/**
 * Checks whether a BufferGeometry represents a closed, watertight 2-manifold mesh.
 */
export function validateManifold(geometry: THREE.BufferGeometry): ValidationReport {
  const nonIndexed = geometry.index ? geometry.toNonIndexed() : geometry;
  const pos = nonIndexed.getAttribute('position');
  if (!pos || pos.count === 0) {
    return {
      isManifold: false,
      triangleCount: 0,
      boundaryEdges: 0,
      nonManifoldEdges: 0,
      boundingBoxMm: { x: 0, y: 0, z: 0 },
    };
  }

  const edgeCounts = new Map<string, number>();
  const validVerts =
    nonIndexed.drawRange.count !== Infinity
      ? Math.min(nonIndexed.drawRange.count, pos.count)
      : pos.count;
  const triCount = Math.floor(validVerts / 3);

  for (let t = 0; t < triCount; t++) {
    const i0 = t * 3;
    const i1 = t * 3 + 1;
    const i2 = t * 3 + 2;

    const k0 = vertexKey(pos.getX(i0), pos.getY(i0), pos.getZ(i0));
    const k1 = vertexKey(pos.getX(i1), pos.getY(i1), pos.getZ(i1));
    const k2 = vertexKey(pos.getX(i2), pos.getY(i2), pos.getZ(i2));

    const edges: [string, string][] = [
      [k0, k1],
      [k1, k2],
      [k2, k0],
    ];
    for (const [a, b] of edges) {
      if (a === b) continue;
      const key = a < b ? `${a}|${b}` : `${b}|${a}`;
      edgeCounts.set(key, (edgeCounts.get(key) ?? 0) + 1);
    }
  }

  let boundaryEdges = 0;
  let nonManifoldEdges = 0;
  for (const count of edgeCounts.values()) {
    if (count === 1) boundaryEdges++;
    else if (count > 2) nonManifoldEdges++;
  }

  nonIndexed.computeBoundingBox();
  const box = nonIndexed.boundingBox ?? new THREE.Box3();
  const size = new THREE.Vector3();
  box.getSize(size);

  return {
    isManifold: boundaryEdges === 0 && nonManifoldEdges === 0 && triCount > 0,
    triangleCount: triCount,
    boundaryEdges,
    nonManifoldEdges,
    boundingBoxMm: {
      x: Number(size.x.toFixed(2)),
      y: Number(size.y.toFixed(2)),
      z: Number(size.z.toFixed(2)),
    },
  };
}

/**
 * Converts a Three.js Y-up geometry (in mm) to a binary STL ArrayBuffer
 * oriented Z-up on the print bed (minZ = 0).
 */
export function geometryToSTLBuffer(
  geometry: THREE.BufferGeometry,
  orientation: 'upright' | 'flipped-for-bed' = 'upright'
): ArrayBuffer {
  const clone = geometry.clone();

  if (orientation === 'flipped-for-bed') {
    clone.rotateX(-Math.PI / 2);
  } else {
    clone.rotateX(Math.PI / 2);
  }

  clone.computeBoundingBox();
  if (clone.boundingBox) {
    const center = new THREE.Vector3();
    clone.boundingBox.getCenter(center);
    clone.translate(-center.x, -center.y, -clone.boundingBox.min.z);
  }
  clone.computeVertexNormals();

  const mesh = new THREE.Mesh(clone);
  const exporter = new STLExporter();
  const result = exporter.parse(mesh, { binary: true }) as DataView;
  const copy = new Uint8Array(result.byteLength);
  copy.set(new Uint8Array(result.buffer, result.byteOffset, result.byteLength));
  clone.dispose();
  return copy.buffer;
}
