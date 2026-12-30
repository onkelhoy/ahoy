import { COMMON, SEEN } from "./common";

/** Rings and slices of the open sea outside the board. */
export const SEA_RINGS = 56, SEA_SLICES = 96;

const WATER = /* wgsl */ `
fn ripple(p: vec2f) -> vec2f {
    let t = frame.eye.w; let e = .07;
    let a = p * 2.3 + vec2f(t * .22, t * .1); let b = p * 5.1 - vec2f(t * .16, t * .3);
    let h = noise(a) + noise(b) * .45;
    return vec2f(h - noise(a + vec2f(e * 2.3, 0)) - noise(b + vec2f(e * 5.1, 0)) * .45, h - noise(a + vec2f(0, e * 2.3)) - noise(b + vec2f(0, e * 5.1)) * .45) / e;
}
fn water(p: vec3f, slope: vec2f, deep: vec3f, shallow: vec3f, foam: f32) -> vec3f {
    let rip = ripple(p.xz) * (.05 + .035 * frame.mood.x);
    let n = normalize(vec3f(-slope.x + rip.x, 1.0, -slope.y + rip.y));
    let view = normalize(frame.eye.xyz - p);
    let fresnel = .04 + .96 * pow(1.0 - max(dot(n, view), 0.0), 5.0);
    let body = mix(deep, shallow, clamp(.35 + slope.x * 1.6 + rip.x * .9, 0.0, 1.0));
    var colour = shine(body, p, n);
    colour = mix(colour, mix(frame.haze.rgb, frame.zenith.rgb, .35) * 1.05, fresnel * .85);
    let mid = normalize(view + frame.sun.xyz);
    colour += frame.light.rgb * pow(max(dot(n, mid), 0.0), 340.0) * 1.1 * shadow(p, n);
    // whitecaps when it blows
    let crest = smoothstep(.7, .98, noise(p.xz * 3.1 + frame.eye.w * .25) * .6 + noise(p.xz * 9.0 - frame.eye.w * .4) * .4 + (frame.mood.x - 1.0) * .045 + slope.x * .35);
    let white = clamp(max(foam, crest * clamp(frame.mood.x - .85, 0.0, 1.0)), 0.0, 1.0);
    return mix(colour, shine(vec3f(.62, .68, .7), p, n), white * .85);
}`;

/** Every tile: water on one side, the back of a board game tile on the other. */
export const TILES = COMMON + SEEN + WATER + /* wgsl */ `
struct Out {
    @builtin(position) clip: vec4f, @location(0) at: vec3f, @location(1) normal: vec3f, @location(2) local: vec2f, @location(3) face: f32,
    @location(4) slope: vec2f, @location(5) @interpolate(flat) kind: f32, @location(6) @interpolate(flat) glow: vec4f, @location(7) @interpolate(flat) middle: vec2f,
};
const PI = 3.14159265;
const THICK = .15;

@vertex fn vertex(@location(0) at: vec3f, @location(1) face: f32, @location(2) normal: vec3f, @location(3) tile: vec4f, @location(4) glow: vec4f) -> Out {
    let turn = tile.z; let middle = tile.xy;
    let angle = (1.0 - turn) * PI; let c = cos(angle); let s = sin(angle);
    var out: Out;
    let p = vec3f(at.x, at.y * c - at.z * s, at.y * s + at.z * c);
    let n = vec3f(normal.x, normal.y * c - normal.z * s, normal.y * s + normal.z * c);
    let afloat = wave(middle);
    var world = vec3f(p.x + middle.x, p.y - THICK * .5 + sin(turn * PI) * 1.05, p.z + middle.y);
    // lying face down it floats like a plank, turned up it is the sea itself
    let sea = smoothstep(.75, 1.0, turn);
    let own = wave(world.xz);
    let plank = afloat.x + afloat.y * p.x + afloat.z * p.z + .035;
    world.y += mix(plank, own.x, sea);
    out.at = world;
    out.normal = n;
    out.local = at.xz;
    out.face = face;
    out.slope = own.yz * sea;
    out.kind = tile.w;
    out.glow = glow;
    out.middle = middle;
    out.clip = frame.seen * vec4f(world, 1.0);
    return out;
}

// 0 in the middle, 1 on the rim
fn rim(p: vec2f) -> f32 { let q = abs(p); return max(q.x, q.x * .5 + q.y * .8660254) / .8660254; }

fn back(p: vec2f, seed: f32) -> vec3f {
    let edge = rim(p); let r = length(p); let a = atan2(p.y, p.x);
    let grain = noise(vec2f(p.x * 3.0 + seed * 9.0, p.y * 34.0)) * .5 + noise(p * 7.0 + seed * 5.0) * .5;
    var colour = mix(vec3f(.018, .028, .037), vec3f(.042, .058, .07), grain);
    let line = vec3f(.2, .245, .26) * (.55 + grain * .6);
    // border, ring and a compass rose
    var ink = smoothstep(.018, .006, abs(edge - .86)) + smoothstep(.014, .004, abs(edge - .9)) * .6;
    ink += smoothstep(.016, .005, abs(r - .5)) + smoothstep(.012, .004, abs(r - .16)) * .8;
    let s = abs(fract(a / (PI / 3.0)) - .5) * 2.0;
    let point = mix(.17, .62, pow(1.0 - s, 2.6));
    ink += smoothstep(.02, .0, r - point) * step(.16, r) * (.35 + .5 * step(.5, fract(a / (PI / 3.0))));
    let ticks = smoothstep(.75, .95, cos(a * 36.0)) * step(.5, r) * step(r, .54);
    ink += ticks * .6;
    return mix(colour, line, clamp(ink, 0.0, 1.0) * (.6 + grain * .4));
}

@fragment fn fragment(v: Out) -> @location(0) vec4f {
    var n = normalize(v.normal);
    let edge = rim(v.local); let kind = i32(v.kind + .5);
    let seed = hash(v.middle * 3.7);
    var colour: vec3f;
    if (v.face > 1.5) {
        colour = shine(back(v.local, seed) * 1.9, v.at, n);
        colour += frame.haze.rgb * smoothstep(.93, 1.0, edge) * .1;
    } else if (v.face > .5) {
        colour = shine(vec3f(.03, .045, .055), v.at, n);
    } else {
        var deep = vec3f(.012, .034, .046); var shallow = vec3f(.045, .092, .108); var foam = 0.0;
        let r = length(v.local); let t = frame.eye.w;
        let wash = noise(v.at.xz * 4.5 + vec2f(t * .3, -t * .22));
        if (kind == 3) {
            deep = vec3f(.05, .09, .088); shallow = vec3f(.16, .19, .165);
            foam = smoothstep(.12, .0, abs(r - .5 - (wash - .5) * .4 - sin(t * .8 + seed * 6.0) * .06)) * .7 + smoothstep(.6, .9, wash) * .3;
        } else if (kind == 6) {
            deep = vec3f(.03, .062, .068); shallow = vec3f(.09, .13, .13);
            foam = smoothstep(.1, .0, abs(r - .8 - (wash - .5) * .25 - sin(t * .7 + seed * 6.0) * .04)) * .75;
        } else if (kind == 1) {
            // gusts run over it
            let q = v.at.xz * vec2f(1.0, .35); let run = noise(vec2f(q.x * 2.0 - t * 1.6, q.y * 16.0));
            foam = smoothstep(.72, .96, run) * .5 * smoothstep(1.0, .5, edge);
        }
        colour = water(v.at, v.slope, deep, shallow, foam);
        // a hair of light on the rim, so you can count the hexagons
        colour += frame.haze.rgb * smoothstep(.955, .985, edge) * .16;
        colour *= 1.0 - smoothstep(.985, 1.0, edge) * .5;
    }
    let beat = .75 + .25 * sin(frame.eye.w * 3.2 - edge * 2.0);
    colour += v.glow.rgb * v.glow.a * (.1 + .9 * smoothstep(.7, .98, edge)) * beat * step(v.face, 5.0);
    return vec4f(hazed(colour, v.at), blur(v.at));
}`;

/** The sea all round, into the mist. */
export const SEA = COMMON + SEEN + WATER + /* wgsl */ `
struct Out { @builtin(position) clip: vec4f, @location(0) at: vec3f, @location(1) slope: vec2f };
@vertex fn vertex(@builtin(vertex_index) i: u32) -> Out {
    let corner = array(vec2u(0, 0), vec2u(0, 1), vec2u(1, 0), vec2u(1, 0), vec2u(0, 1), vec2u(1, 1))[i % 6];
    let cell = i / 6;
    let ring = f32(cell / ${SEA_SLICES} + corner.x) / ${SEA_RINGS}.0; let a = f32(cell % ${SEA_SLICES} + corner.y) / ${SEA_SLICES}.0 * 6.2831853;
    let r = ring * (.25 + .75 * ring) * 170.0;
    let p = frame.focus.xz + vec2f(cos(a), sin(a)) * r;
    let w = wave(p) * exp(-r * .02);
    var out: Out;
    out.at = vec3f(p.x, w.x - .24, p.y);
    out.slope = w.yz;
    out.clip = frame.seen * vec4f(out.at, 1.0);
    return out;
}
@fragment fn fragment(v: Out) -> @location(0) vec4f {
    return vec4f(hazed(water(v.at, v.slope, vec3f(.009, .024, .033), vec3f(.032, .066, .08), 0.0), v.at), blur(v.at));
}`;

export const SKY = COMMON + /* wgsl */ `
struct Out { @builtin(position) clip: vec4f, @location(0) uv: vec2f };
@vertex fn vertex(@builtin(vertex_index) i: u32) -> Out {
    let p = vec2f(f32(i32(i) / 2) * 4.0 - 1.0, f32(i32(i) % 2) * 4.0 - 1.0);
    return Out(vec4f(p, 1.0, 1.0), p);
}
@fragment fn fragment(v: Out) -> @location(0) vec4f {
    let up = smoothstep(.0, 1.6, v.uv.y + .4);
    return vec4f(mix(frame.haze.rgb, frame.zenith.rgb, up * .5) + frame.sun.w * vec3f(.3, .35, .4), 1.0);
}`;
