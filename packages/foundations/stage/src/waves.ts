/** Direction x / z, waves per hexagon (radians), height, speed. The shader gets the same numbers. */
const WAVES = [
    [.86, .51, .55, .05, .8],
    [.42, -.91, 1.05, .026, 1.25],
    [-.62, .78, 1.9, .012, 1.9],
] as const;

/** Height of the water, the same as what's drawn. `rough` is 1 when calm, 2.4 in a storm. */
export function waterHeight(x: number, z: number, time: number, rough: number) {
    let y = 0;
    for (const [dx, dz, k, height, speed] of WAVES) y += Math.sin((x * dx + z * dz) * k + time * speed) * height;
    return y * rough;
}

/** How something floating leans: roll and pitch, to put on a thing. */
export function lean(x: number, z: number, time: number, rough: number, reach = .45): [alongX: number, alongZ: number] {
    const h = (a: number, b: number) => waterHeight(a, b, time, rough);
    return [(h(x + reach, z) - h(x - reach, z)) / (2 * reach), (h(x, z + reach) - h(x, z - reach)) / (2 * reach)];
}

const f = (value: number) => value.toFixed(4);
/** `wave(p)`: height, and the slope along x and z. */
export const WAVES_WGSL = /* wgsl */ `
fn wave(p: vec2f) -> vec3f {
    var out = vec3f(0.0);
    var a = 0.0;
${WAVES.map(([dx, dz, k, height, speed]) => `    a = (p.x * ${f(dx)} + p.y * ${f(dz)}) * ${f(k)} + frame.eye.w * ${f(speed)};
    out += vec3f(sin(a) * ${f(height)}, cos(a) * ${f(height * k * dx)}, cos(a) * ${f(height * k * dz)});`).join("\n")}
    return out * frame.mood.x;
}`;
