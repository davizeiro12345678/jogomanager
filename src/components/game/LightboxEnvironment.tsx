import { createPortal, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { HalfFloatType, Scene, WebGLCubeRenderTarget, type CubeCamera } from "three";

/**
 * Reflections from lightboxes, captured once whenever they change. It does what
 * `<Environment frames={1}>` of drei does with children, and nothing else: that
 * component also brings the EXR, HDR and gain map readers, 52 KB that the match,
 * the scenes and the studio downloaded without ever opening an image with them.
 */
export function LightboxEnvironment({
  children,
  resolution = 256,
  environmentIntensity = 1,
}: {
  children: ReactNode;
  resolution?: number;
  environmentIntensity?: number;
}) {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const camera = useRef<CubeCamera>(null);
  const [lightboxes] = useState(() => new Scene());
  const target = useMemo(
    () => new WebGLCubeRenderTarget(resolution, { type: HalfFloatType }),
    [resolution],
  );
  useEffect(() => () => target.dispose(), [target]);
  useLayoutEffect(() => {
    const { autoClear } = gl;
    gl.autoClear = true;
    camera.current?.update(gl, lightboxes);
    gl.autoClear = autoClear;
    const before = { map: scene.environment, intensity: scene.environmentIntensity };
    scene.environment = target.texture;
    scene.environmentIntensity = environmentIntensity;
    return () => {
      scene.environment = before.map;
      scene.environmentIntensity = before.intensity;
    };
  }, [children, environmentIntensity, gl, lightboxes, scene, target]);
  return createPortal(
    <>
      {children}
      <cubeCamera ref={camera} args={[0.1, 1000, target]} />
    </>,
    lightboxes,
  );
}
