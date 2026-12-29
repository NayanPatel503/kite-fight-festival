import * as THREE from 'three';

const FAR = 500;
// The part of the 360 photo we keep, in degrees. tools/cut-photo.py uses the same numbers.
const [SIDE, TOP, BOTTOM] = [100, 55, -45];
const rad = THREE.MathUtils.degToRad;

// The player stands inside the photo. Two pictures cover the left and right of straight ahead.
function makePhoto() {
  const group = new THREE.Group();
  const loader = new THREE.TextureLoader();
  for (const [i, side] of ['left', 'right'].entries()) {
    const geometry = new THREE.PlaneGeometry(1, 1, 40, 60);
    const { position, uv } = geometry.attributes;
    for (let v = 0; v < position.count; v++) {
      const turn = rad((uv.getX(v) + i - 1) * SIDE);
      const rise = rad(uv.getY(v) * 180 - 90);
      position.setXYZ(v, Math.sin(turn) * Math.cos(rise) * FAR, Math.sin(rise) * FAR, -Math.cos(turn) * Math.cos(rise) * FAR);
      // Above and below the photo, its last row of colour simply carries on.
      uv.setY(v, (THREE.MathUtils.radToDeg(rise) - BOTTOM) / (TOP - BOTTOM));
    }
    const map = loader.load(`/photos/roof-${side}.webp`);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
    mesh.frustumCulled = false;
    mesh.renderOrder = -1;
    group.add(mesh);
  }
  return group;
}

// Tiny far-off kites that only fill the festival sky.
function makeFarKites() {
  const shape = new THREE.PlaneGeometry(2.2, 2.2);
  shape.rotateZ(Math.PI / 4);
  const count = 34;
  const mesh = new THREE.InstancedMesh(shape, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true, opacity: 0.6, toneMapped: false }), count);
  const colour = new THREE.Color();
  const spots = Array.from({ length: count }, (_, i) => {
    mesh.setColorAt(i, colour.set(['#8c3f45', '#3d4a78', '#a8803f', '#3f6660'][i % 4]));
    return { turn: (Math.random() - 0.5) * Math.PI * 0.95, y: 45 + Math.random() * 140, phase: Math.random() * 9 };
  });
  mesh.frustumCulled = false;
  const dummy = new THREE.Object3D();
  return {
    mesh,
    move(time) {
      spots.forEach((s, i) => {
        const turn = s.turn + Math.sin(time * 0.11 + s.phase) * 0.02;
        dummy.position.set(Math.sin(turn) * 420, s.y + Math.sin(time * 0.3 + s.phase * 2) * 4, -Math.cos(turn) * 420);
        dummy.rotation.set(0, -turn, Math.sin(time * 0.8 + s.phase) * 0.6);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

export function buildPlace(scene) {
  const farKites = makeFarKites();
  const distance = new THREE.Group(); // moves with the eye, so it always looks far away
  distance.add(makePhoto(), farKites.mesh);
  const sun = new THREE.DirectionalLight('#ffc48a', 2.2);
  sun.position.set(-30, 18, -12);
  scene.add(distance, new THREE.HemisphereLight('#cfd8f2', '#8f7f86', 2.4), sun);
  return {
    update(time, camera) {
      distance.position.copy(camera.position);
      farKites.move(time);
    },
  };
}
