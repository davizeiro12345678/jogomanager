import * as THREE from "three";

/** The WebGL2 path streams fixed spawn data once and animates on the GPU. */
export function createWeatherParticleGeometry(
  drops: readonly { x: number; y: number; z: number; s: number; p: number }[],
  rain: boolean,
): THREE.InstancedBufferGeometry {
  const shape = rain ? new THREE.PlaneGeometry(0.03, 0.85) : new THREE.CircleGeometry(0.05, 5);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = shape.index;
  for (const [name, attribute] of Object.entries(shape.attributes)) {
    geometry.setAttribute(name, attribute);
  }
  const starts = new Float32Array(drops.length * 3);
  const motion = new Float32Array(drops.length * 2);
  drops.forEach((drop, index) => {
    starts.set([drop.x, drop.y, drop.z], index * 3);
    motion.set([drop.s, drop.p], index * 2);
  });
  geometry.setAttribute("weatherStart", new THREE.InstancedBufferAttribute(starts, 3));
  geometry.setAttribute("weatherMotion", new THREE.InstancedBufferAttribute(motion, 2));
  geometry.instanceCount = 0;
  return geometry;
}

/** Every drop shares orientation/scale until weather or wind changes. */
export function initializeWeatherInstanceMatrices(
  target: Float32Array,
  rain: boolean,
  wind: number,
  windZ = 0,
): void {
  const transform = new THREE.Object3D();
  transform.rotation.set(rain && windZ !== 0 ? -windZ * 0.28 : 0, 0, rain ? wind * 0.28 : 0);
  transform.scale.set(1, rain ? 1 : 0.5, 1);
  transform.updateMatrix();
  for (let offset = 0; offset + 16 <= target.length; offset += 16)
    target.set(transform.matrix.elements, offset);
}

/** Translation is the only changing matrix component during a weather frame. */
export function writeWeatherInstancePosition(
  target: Float32Array,
  index: number,
  x: number,
  y: number,
  z: number,
): void {
  const offset = index * 16;
  target[offset + 12] = x;
  target[offset + 13] = y;
  target[offset + 14] = z;
}
