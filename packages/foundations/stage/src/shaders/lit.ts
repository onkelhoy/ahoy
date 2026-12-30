import { COMMON, SEEN } from "./common";

const VERTEX = /* wgsl */ `
struct In {
    @location(0) at: vec3f, @location(1) normal: vec3f, @location(2) colour: vec4f, @location(3) uv: vec2f,
    @location(6) x: vec4f, @location(7) y: vec4f, @location(8) z: vec4f, @location(9) tint: vec4f, @location(10) deform: vec4f,
};

// 1 tentacle: curls along y · 2 fish: swings from side to side · 3 whale: up and down · 4 cloth: flutters along z
fn bend(v: In, at: ptr<function, vec3f>, normal: ptr<function, vec3f>) {
    let amount = v.deform.y; let phase = v.deform.z;
    let mode = i32(v.deform.x);
    var p = v.at; var n = v.normal;
    if (mode == 1) {
        let steps = 8;
        let length = p.y / f32(steps);
        var spine = vec2f(0.0);
        var a = 0.0;
        for (var i = 0; i < steps; i++) {
            let t = f32(i) * length;
            a = amount * t * t + sin(phase - t * 4.0) * .45 * t;
            spine += vec2f(sin(a), cos(a)) * length;
        }
        let c = cos(a); let s = sin(a);
        let side = sin(phase * .7 + p.y * 1.4) * .12 * p.y;
        p = vec3f(spine.x + p.x * c, spine.y - p.x * s, p.z + side);
        n = vec3f(n.x * c + n.y * s, n.y * c - n.x * s, n.z);
    } else if (mode == 2) {
        p.x += sin(phase + p.z * v.deform.w) * amount * smoothstep(2.0, -5.0, p.z / max(abs(v.deform.w), .001) * .35);
    } else if (mode == 3) {
        p.y += sin(phase + p.z * v.deform.w) * amount * smoothstep(2.0, -5.0, p.z / max(abs(v.deform.w), .001) * .35);
    } else if (mode == 4) {
        p.x += sin(phase - p.z * 9.0) * amount * abs(p.z);
    }
    *at = p; *normal = n;
}
fn place(v: In, p: vec3f) -> vec3f { let q = vec4f(p, 1.0); return vec3f(dot(v.x, q), dot(v.y, q), dot(v.z, q)); }
`;

export const LIT = COMMON + SEEN + VERTEX + /* wgsl */ `
struct Out { @builtin(position) clip: vec4f, @location(0) at: vec3f, @location(1) normal: vec3f, @location(2) colour: vec4f, @location(3) tint: vec4f };
@vertex fn vertex(v: In) -> Out {
    var p: vec3f; var n: vec3f;
    bend(v, &p, &n);
    var out: Out;
    out.at = place(v, p);
    out.normal = vec3f(dot(v.x.xyz, n), dot(v.y.xyz, n), dot(v.z.xyz, n));
    out.colour = v.colour;
    out.tint = v.tint;
    out.clip = frame.seen * vec4f(out.at, 1.0);
    return out;
}
@fragment fn fragment(v: Out, @builtin(front_facing) front: bool) -> @location(0) vec4f {
    var n = normalize(v.normal);
    if (dot(n, frame.eye.xyz - v.at) < 0.0) { n = -n; }
    let base = linear(v.colour.rgb * v.tint.rgb);
    var colour = shine(base, v.at, n);
    // wet and dark where the sea reaches
    colour *= mix(.55, 1.0, smoothstep(-.02, .1, v.at.y));
    // windows and lamps: less alpha is more light of its own
    colour = mix(base * (1.0 + 2.6 * frame.mood.y), colour, smoothstep(.0, 1.0, v.colour.a));
    let rim = pow(1.0 - max(dot(n, normalize(frame.eye.xyz - v.at)), 0.0), 3.0);
    colour += frame.haze.rgb * rim * .12 + base * v.tint.a;
    return vec4f(hazed(colour, v.at), blur(v.at));
}`;

export const SHADOW = COMMON + VERTEX + /* wgsl */ `
@vertex fn vertex(v: In) -> @builtin(position) vec4f {
    var p: vec3f; var n: vec3f;
    bend(v, &p, &n);
    return frame.shade * vec4f(place(v, p), 1.0);
}`;
