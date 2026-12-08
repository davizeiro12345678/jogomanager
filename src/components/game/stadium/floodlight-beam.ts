import * as THREE from "three";
import { FLOODLIGHTS } from "./floodlight-layout";

const VERTEX = /* glsl */ `
  attribute float beamPhase;
  varying vec3 vLocal;
  varying vec3 vView;
  varying vec3 vNormal;
  varying float vPhase;

  void main() {
    vLocal = position;
    vPhase = beamPhase;
    // Instance scale is non-uniform: use its inverse transpose for normals.
    vec3 x = instanceMatrix[0].xyz;
    vec3 y = instanceMatrix[1].xyz;
    vec3 z = instanceMatrix[2].xyz;
    vec3 n = normal.x * x / dot(x, x) +
      normal.y * y / dot(y, y) + normal.z * z / dot(z, z);
    vNormal = mat3(modelViewMatrix) * n;
    vec4 view = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    vView = -view.xyz;
    gl_Position = projectionMatrix * view;
  }
`;

const FRAGMENT = /* glsl */ `
  varying vec3 vLocal;
  varying vec3 vView;
  varying vec3 vNormal;
  varying float vPhase;
  uniform vec3 uColor;
  uniform float uIntensity;
  uniform float uHaze;
  uniform float uTime;

  void main() {
    // Approximate optical depth by the facing term on both cone surfaces.
    // It approaches zero at the silhouette, unlike masking radius on a shell.
    float h = clamp(0.5 - vLocal.y, 0.0, 1.0);
    float facing = abs(dot(normalize(vNormal), normalize(vView)));
    float softness = smoothstep(0.03, 0.86, facing);
    float camFade = smoothstep(8.0, 26.0, length(vView));
    float start = smoothstep(0.012, 0.14, h);
    float end = 1.0 - smoothstep(0.28, 0.78, h);
    float shaft = 0.7 + 0.3 * sin(h * 3.14159265);
    float drift = 0.94 + 0.06 * sin(vPhase + h * 11.0 + uTime * 0.65 + vLocal.x * 3.0);
    float rackHalo = smoothstep(0.0, 0.035, h) * (1.0 - smoothstep(0.05, 0.22, h)) * 0.22;
    float opacity = (0.13 * softness * start * end * shaft * drift + 0.045 * rackHalo * softness) *
      camFade * uIntensity * uHaze;
    if (opacity < 0.001) discard;
    // AdditiveBlending already multiplies RGB by the output alpha.
    gl_FragColor = vec4(uColor, opacity);
  }
`;

/** Build one world-space batch for the existing four floodlight racks. */
export function createFloodlightBeams(color: string, haze: number) {
  const geometry = new THREE.ConeGeometry(1, 1, 24, 1, true);
  const phases = Float32Array.from(FLOODLIGHTS, (_, i) => i * 3.77);
  geometry.setAttribute("beamPhase", new THREE.InstancedBufferAttribute(phases, 1));

  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uIntensity: { value: 0 },
      uHaze: { value: haze },
      uTime: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    forceSinglePass: true,
    toneMapped: false,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, FLOODLIGHTS.length);
  const lamp = new THREE.Vector3();
  const turf = new THREE.Vector3();
  const axis = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const transform = new THREE.Object3D();
  FLOODLIGHTS.forEach(({ aperture, target }, i) => {
    lamp.fromArray(aperture);
    turf.fromArray(target);
    axis.subVectors(lamp, turf);
    const height = axis.length();
    const radius = 11.5 + i * 0.35;
    transform.position.addVectors(lamp, turf).multiplyScalar(0.5);
    transform.quaternion.setFromUnitVectors(up, axis.multiplyScalar(1 / height));
    transform.scale.set(radius, height, radius);
    transform.updateMatrix();
    mesh.setMatrixAt(i, transform.matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  mesh.name = "floodlight-beams";
  mesh.renderOrder = 3;
  return { mesh, geometry, material };
}
