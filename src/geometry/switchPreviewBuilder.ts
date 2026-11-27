import * as THREE from 'three';

/**
 * Builds a visual-only Cherry MX style mechanical switch assembly (not exported to STL).
 * Origin (0, 0, 0) sits right on top of the 1.5mm switch plate.
 * Returning { root, stemGroup } allows smooth key-press animation!
 */
export function buildSwitchPreviewGroup(stemColor = '#e05a47'): {
  root: THREE.Group;
  stemGroup: THREE.Group;
} {
  const root = new THREE.Group();

  // Bottom housing (extends -5.0mm into base cavity)
  const botMat = new THREE.MeshStandardMaterial({
    color: '#16181e',
    roughness: 0.55,
    metalness: 0.1,
  });
  const botHousing = new THREE.Mesh(new THREE.BoxGeometry(13.8, 5.0, 13.8), botMat);
  botHousing.position.y = -2.5;
  root.add(botHousing);

  // Center PCB pole + gold pins
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.8, 3.2, 16), botMat);
  pole.position.y = -6.6;
  root.add(pole);

  const goldMat = new THREE.MeshStandardMaterial({
    color: '#eab308',
    roughness: 0.25,
    metalness: 0.85,
  });
  const pin1 = new THREE.Mesh(new THREE.BoxGeometry(0.9, 3.0, 0.35), goldMat);
  pin1.position.set(-2.5, -6.5, -3.5);
  const pin2 = new THREE.Mesh(new THREE.BoxGeometry(0.9, 3.0, 0.35), goldMat);
  pin2.position.set(3.8, -6.5, -2.5);
  root.add(pin1, pin2);

  // Plate lip flange (sits on top of plate)
  const topMat = new THREE.MeshPhysicalMaterial({
    color: '#d8e2ec',
    roughness: 0.2,
    transmission: 0.45,
    transparent: true,
    opacity: 0.85,
  });
  const flange = new THREE.Mesh(new THREE.BoxGeometry(15.6, 1.0, 15.6), topMat);
  flange.position.y = 0.5;
  root.add(flange);

  // Top housing pyramid
  const topHousing = new THREE.Mesh(new THREE.BoxGeometry(12.2, 4.5, 12.2), topMat);
  topHousing.position.y = 3.25;
  root.add(topHousing);

  // Moving MX Cross Stem
  const stemGroup = new THREE.Group();
  const stemMat = new THREE.MeshStandardMaterial({
    color: stemColor,
    roughness: 0.35,
    metalness: 0.05,
  });

  const stemNeck = new THREE.Mesh(new THREE.BoxGeometry(7.0, 3.0, 5.5), stemMat);
  stemNeck.position.y = 6.5;
  stemGroup.add(stemNeck);

  const crossH = new THREE.Mesh(new THREE.BoxGeometry(4.0, 3.8, 1.17), stemMat);
  crossH.position.y = 9.7;
  const crossV = new THREE.Mesh(new THREE.BoxGeometry(1.17, 3.8, 4.0), stemMat);
  crossV.position.y = 9.7;
  stemGroup.add(crossH, crossV);

  root.add(stemGroup);
  return { root, stemGroup };
}
