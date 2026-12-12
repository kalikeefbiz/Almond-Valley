import * as T from "three";

// Directional soft boxes in linear HDR space. Narrow cold strips catch cylinder flanks.
// Baking the light tent once keeps it independent of the number of lanterns in the kit.
export function lighting(renderer) {
  const w = 512,
    h = 256,
    data = new Uint16Array(w * h * 4);
  let lights = [
    [-0.67, 0.62, 0.41, 0.46, 0.28, 3.2, 3.72, 4.46],
    [0.67, 0.29, 0.66, 0.19, 0.42, 4.9, 3.41, 2.26],
    [0.08, 0.927, 0.18, 0.32, 0.15, 2.53, 2.36, 2.282],
    [-0.48, 0.21, -0.9, 0.082, 0.43, 9.5, 7.37, 5.2],
    [0.46, 0.74, -0.48, 0.36, 0.16, 5.9, 6.16, 7.3],
    [-1, 0.036, 0.072, 0.035, 0.39, 6.14, 5.3, 5.2],
    [-0.216, 0.13, 0.975, 0.04, 0.17, 3.4, 2.54, 1.9],
    [0.97, 0.03, -0.17, 0.04, 0.29, 8.41, 5.3, 2.63],
  ].map(([x, y, z, r, s, ...rgb]) => [Math.atan2(z, x), Math.atan2(y, Math.hypot(x, z)), r, s, rgb]);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      let p = (i / w) * 2 * Math.PI - Math.PI,
        t = (j / h - 0.5) * Math.PI;
      let a = 0.042 + 0.057 * Math.max(0, Math.sin(t));
      let rgb = [a * 1.03, a * 0.93, a * 1.04];
      for (let [x, y, r, s, c] of lights) {
        let angle = Math.abs(x - p);
        let u = Math.min(angle, 2 * Math.PI - angle) / r,
          v = (t - y) / s;
        let falloff = Math.max(0, Math.min(1, (1 - Math.max(Math.abs(u), Math.abs(v))) * 8));
        for (let k = 0; k < 3; k++) rgb[k] += c[k] * falloff;
      }
      let index = (i + j * w) * 4;
      for (let k = 0; k < 3; k++) data[index + k] = T.DataUtils.toHalfFloat(rgb[k]);
      data[index + 3] = T.DataUtils.toHalfFloat(1);
    }
  let map = new T.DataTexture(data, w, h, T.RGBAFormat, T.HalfFloatType);
  map.mapping = T.EquirectangularReflectionMapping;
  map.needsUpdate = true;
  let pmrem = new T.PMREMGenerator(renderer);
  let env = pmrem.fromEquirectangular(map);
  map.dispose();
  pmrem.dispose();
  return env;
}
