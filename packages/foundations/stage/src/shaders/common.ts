import { WAVES_WGSL } from "../waves";

export const LAMPS = 16;
/** float32 values in the frame */
export const FRAME_LENGTH = 72 + LAMPS * 8;

export const COMMON = /* wgsl */ `
struct Lamp { at: vec4f, colour: vec4f };
struct Frame {
    seen: mat4x4f,
    shade: mat4x4f,
    eye: vec4f,      // and the time
    sun: vec4f,      // where it is, and the lightning
    light: vec4f,    // its colour, and the mist
    zenith: vec4f,   // and the rain
    haze: vec4f,     // colour of the mist, and how many lamps
    focus: vec4f,    // what we look at, and how far that is
    right: vec4f,
    up: vec4f,
    ahead: vec4f,    // and how miniature it looks
    mood: vec4f,     // how rough the sea is, dark 0..1
    lamps: array<Lamp, ${LAMPS}>,
};
@group(0) @binding(0) var<uniform> frame: Frame;

fn hash(p: vec2f) -> f32 {
    var q = fract(vec3f(p.xyx) * .1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
}
fn noise(p: vec2f) -> f32 {
    let i = floor(p); let f = fract(p); let u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2f(1, 0)), u.x), mix(hash(i + vec2f(0, 1)), hash(i + vec2f(1, 1)), u.x), u.y);
}
fn cloud(p: vec2f) -> f32 { return noise(p) * .55 + noise(p * 2.03 + 7.1) * .3 + noise(p * 4.1 + 3.7) * .15; }
fn linear(c: vec3f) -> vec3f { return pow(max(c, vec3f(0)), vec3f(2.2)); }
${WAVES_WGSL}
`;

/** Light and air, for what's drawn on the screen. */
export const SEEN = /* wgsl */ `
@group(1) @binding(0) var shadows: texture_depth_2d;
@group(1) @binding(1) var compare: sampler_comparison;

fn shadow(p: vec3f, n: vec3f) -> f32 {
    let q = frame.shade * vec4f(p + n * .03, 1.0);
    let uv = q.xy * vec2f(.5, -.5) + .5;
    var sum = 0.0;
    for (var i = 0; i < 9; i++) {
        let o = vec2f(f32(i % 3) - 1.0, f32(i / 3) - 1.0) / 2048.0;
        sum += textureSampleCompareLevel(shadows, compare, uv + o * 1.3, q.z - .0012);
    }
    let edge = max(abs(q.x), abs(q.y));
    return mix(sum / 9.0, 1.0, smoothstep(.85, 1.0, edge));
}

// the light of every lighthouse that sweeps past here
fn swept(p: vec3f, n: vec3f) -> vec3f {
    var sum = vec3f(0);
    for (var i = 0u; i < u32(frame.haze.w); i++) {
        let lamp = frame.lamps[i];
        let d = p - lamp.at.xyz;
        let far = length(d.xz) + .001;
        let along = dot(d.xz / far, vec2f(sin(lamp.at.w), cos(lamp.at.w)));
        let beam = smoothstep(.955, .998, along) * exp(-far * .2) * 2.2;
        let near = exp(-far * 1.5) * .5;
        let facing = .55 + .45 * dot(n, normalize(-d));
        sum += lamp.colour.rgb * lamp.colour.w * (beam * 1.8 + near) * max(facing, 0.0);
    }
    return sum;
}

fn shine(base: vec3f, p: vec3f, n: vec3f) -> vec3f {
    let sun = max(dot(n, frame.sun.xyz), 0.0) * shadow(p, n);
    let sky = mix(frame.haze.rgb * .34, frame.zenith.rgb, n.y * .5 + .5);
    let flash = vec3f(.75, .85, 1.0) * frame.sun.w * (.4 + .6 * max(n.y, 0.0));
    return base * (frame.light.rgb * sun + sky + swept(p, n) + flash);
}

// the mist closes in round what you look at, and crawls over the water
fn hazed(colour: vec3f, p: vec3f) -> vec3f {
    let far = length(p.xz - frame.focus.xz) / frame.focus.w;
    let mist = frame.light.w;
    let wall = smoothstep(.62 - mist * .16, 1.75 - mist * .5, far);
    let drift = vec2f(frame.eye.w * .05, frame.eye.w * .02);
    let low = smoothstep(.42, .85, cloud(p.xz * .32 + drift)) * exp(-max(p.y, 0.0) * 1.7) * (.02 + mist * .36);
    let lit = frame.haze.rgb + frame.sun.w * vec3f(.3, .35, .4);
    return mix(colour, lit, clamp(1.0 - (1.0 - wall) * (1.0 - low), 0.0, 1.0));
}

// how much out of focus, in the alpha
fn blur(p: vec3f) -> f32 {
    let depth = dot(p - frame.eye.xyz, frame.ahead.xyz);
    return clamp((depth - frame.focus.w) / frame.focus.w * 2.4 * frame.ahead.w, -1.0, 1.0);
}
`;
