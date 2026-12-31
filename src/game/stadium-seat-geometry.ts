import * as THREE from "three";

/**
 * One moulded stadium chair, 34 triangles. Origin on the tread at the middle of
 * its row, local +Z towards the pitch, seat pan at thigh height of a supporter.
 * The far version keeps the outline of shell and pan in 10 triangles and gives
 * the shell a second face, because its material draws one side only.
 */
export function stadiumChairGeometry(detail: "near" | "far" = "near"): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const index: number[] = [];
  const vertex = (x: number, y: number, z: number, light: number) => {
    positions.push(x, y, z);
    colors.push(light, light, light);
    return positions.length / 3 - 1;
  };
  const quad = (a: number, b: number, c: number, d: number) => index.push(a, b, c, a, c, d);
  const finish = () => {
    const geometry = new THREE.BufferGeometry();
    geometry.name = `stadium-chair-${detail}`;
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    return geometry;
  };
  if (detail === "far") {
    const row = (y: number, z: number, light: number, width = 0.225) => [
      vertex(-width, y, z, light),
      vertex(width, y, z, light),
    ];
    const rows = [
      row(0.36, 0.075, 0.7),
      row(0.432, 0.075, 1.1),
      row(0.41, -0.265, 0.72),
      row(0.7, -0.325, 0.98),
      row(0.79, -0.34, 1.08, 0.18),
    ];
    for (let i = 1; i < rows.length; i++)
      quad(rows[i - 1]![0]!, rows[i - 1]![1]!, rows[i]![1]!, rows[i]![0]!);
    // Own vertices: shared ones would average two opposite normals to nothing.
    const behind = [row(0.41, -0.265, 0.62), row(0.7, -0.325, 0.9), row(0.79, -0.34, 1, 0.18)];
    for (let i = 1; i < 3; i++)
      quad(behind[i]![0]!, behind[i]![1]!, behind[i - 1]![1]!, behind[i - 1]![0]!);
    // One dark post under the pan keeps the chair off the concrete.
    const post = [vertex(-0.05, 0.4, -0.12, 0.3), vertex(0.05, 0.4, -0.12, 0.3)];
    quad(vertex(-0.05, 0.02, -0.12, 0.22), vertex(0.05, 0.02, -0.12, 0.22), post[1]!, post[0]!);
    return finish();
  }
  // Shell: hip, shoulder and crown rows. Its wings wrap forward, its crown is round.
  const columns = [-0.225, -0.09, 0.09, 0.225];
  const wing = (x: number) => (x / 0.225) ** 2;
  const shell = (y: number, z: number, light: number) =>
    columns.map((x) => {
      const crown = y > 0.7 ? 0.055 * wing(x) : 0;
      return vertex(x * (y > 0.7 ? 0.94 : 1), y - crown, z + 0.05 * wing(x), light);
    });
  const hip = shell(0.41, -0.265, 0.62);
  const back = shell(0.6, -0.315, 0.92);
  const crown = shell(0.79, -0.345, 1.08);
  const rim = columns.map((x) =>
    vertex(x * 0.94, 0.785 - 0.055 * wing(x), -0.372 + 0.05 * wing(x), 0.82),
  );
  const pan = columns.map((x) => vertex(x, 0.425 - 0.028 * (1 - wing(x)), -0.05, 1));
  const lip = columns.map((x) => vertex(x * 0.97, 0.432 - 0.03 * (1 - wing(x)), 0.075, 1.1));
  const under = columns.map((x) => vertex(x * 0.95, 0.385, 0.07, 0.55));
  for (let i = 0; i < 3; i++) {
    quad(hip[i]!, hip[i + 1]!, back[i + 1]!, back[i]!);
    quad(back[i]!, back[i + 1]!, crown[i + 1]!, crown[i]!);
    quad(crown[i]!, crown[i + 1]!, rim[i + 1]!, rim[i]!);
    quad(pan[i]!, pan[i + 1]!, hip[i + 1]!, hip[i]!);
    quad(lip[i]!, lip[i + 1]!, pan[i + 1]!, pan[i]!);
  }
  quad(under[0]!, under[3]!, lip[3]!, lip[0]!);
  // Shared steel bracket that carries the pan off the riser.
  for (const x of [-0.2, 0.2]) {
    const a = vertex(x, 0.4, 0.02, 0.3);
    const b = vertex(x, 0.4, -0.3, 0.3);
    const c = vertex(x, 0.12, -0.36, 0.22);
    if (x > 0) index.push(a, c, b);
    else index.push(a, b, c);
  }
  return finish();
}
