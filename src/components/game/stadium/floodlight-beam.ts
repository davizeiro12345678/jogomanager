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
  uniform float uRain;

  void main() {
    // Approximate optical depth by the facing term on both cone surfaces.
    // It approaches zero at the silhouette, unlike masking radius on a shell.
    float h = clamp(0.5 - vLocal.y, 0.0, 1.0);
    float facing = abs(dot(normalize(vNormal), normalize(vView)));
    float softness = smoothstep(0.03, 0.86, facing);
    float camFade = smoothstep(8.0, 26.0, length(vView));
    float start = smoothstep(0.012, 0.14, h);
    float end = 1.0 - smoothstep(0.28, 0.80, h);
    float shaft = 0.72 + 0.28 * sin(h * 3.14159265);
    // Dual-scale drifting mist ribbons inside the volumetric beam
    float mistBroad = sin(vPhase + h * 7.5 + uTime * 0.42 + vLocal.x * 2.2);
    float mistFine = sin(vPhase * 2.13 - h * 18.5 + uTime * 0.92 + vLocal.z * 4.4);
    float drift = 0.88 + 0.085 * mistBroad + 0.045 * mistFine;
    // Rain-streak shimmer catching floodlight shafts during active rain
    float rainWave = 0.5 + 0.5 * sin(h * 56.0 - uTime * 19.0 + vLocal.x * 16.0 + vPhase * 1.7);
    float rainShimmer = 1.0 + uRain * 0.24 * rainWave * smoothstep(0.08, 0.65, h);
    float rackHalo = smoothstep(0.0, 0.035, h) * (1.0 - smoothstep(0.05, 0.24, h)) * 0.26;
    float opacity = (0.165 * softness * start * end * shaft * drift * rainShimmer + 0.058 * rackHalo * softness) *
      camFade * uIntensity * uHaze;
    if (opacity < 0.001) discard;
    // Warm-core to cool-outer atmospheric chromatic scatter
    float coreMask = clamp(softness * (1.0 - h * 0.65), 0.0, 1.0);
    vec3 beamColor = uColor * mix(vec3(0.84, 0.93, 1.10), vec3(1.07, 1.01, 0.93), coreMask);
    // AdditiveBlending already multiplies RGB by the output alpha.
    gl_FragColor = vec4(beamColor, opacity);
  }
`;

/** Build one world-space batch for the existing four floodlight racks. */
export function createFloodlightBeams(color: string, haze: number, rain = 0) {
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
      uRain: { value: rain },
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
