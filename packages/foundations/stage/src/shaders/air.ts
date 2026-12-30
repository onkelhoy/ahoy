import { COMMON } from "./common";

const CORNERS = `let corner = array(vec2f(-1, -1), vec2f(1, -1), vec2f(-1, 1), vec2f(-1, 1), vec2f(1, -1), vec2f(1, 1))[i];`;

/** Smoke, spray, sparks and rings on the water, from `Particles`. */
export const PARTICLES = COMMON + /* wgsl */ `
struct Out { @builtin(position) clip: vec4f, @location(0) uv: vec2f, @location(1) colour: vec4f, @location(2) @interpolate(flat) kind: vec2f, @location(3) at: vec3f };
@vertex fn vertex(@builtin(vertex_index) i: u32, @location(0) at: vec4f, @location(1) colour: vec4f, @location(2) axis: vec4f, @location(3) extra: vec4f) -> Out {
    ${CORNERS}
    let kind = i32(axis.w); let c = cos(extra.x); let s = sin(extra.x);
    let q = vec2f(corner.x * c - corner.y * s, corner.x * s + corner.y * c) * at.w;
    var p = at.xyz;
    if (kind == 1) {
        let side = normalize(cross(axis.xyz, frame.ahead.xyz) + vec3f(1e-5));
        p += axis.xyz * corner.y * .5 + side * corner.x * at.w;
    } else if (kind == 3) { p += vec3f(q.x, 0.0, q.y); }
    else { p += frame.right.xyz * q.x + frame.up.xyz * q.y; }
    return Out(frame.seen * vec4f(p, 1.0), corner, colour, vec2f(axis.w, extra.y), p);
}
@fragment fn fragment(v: Out) -> @location(0) vec4f {
    let r = length(v.uv); let kind = i32(v.kind.x);
    var a = 0.0; var glow = 0.0;
    switch (kind) {
        case 1: { a = (1.0 - abs(v.uv.x)) * (1.0 - v.uv.y * v.uv.y); }
        case 2: { a = pow(max(1.0 - r, 0.0), 2.0); glow = 1.0; }
        case 3: { a = smoothstep(.22, .0, abs(r - .75)) * (.6 + .4 * noise(v.uv * 5.0 + v.kind.y * 9.0)); }
        default: { a = smoothstep(1.0, .15, r + (cloud(v.uv * 1.7 + v.kind.y * 40.0) - .5) * .9); }
    }
    a *= v.colour.a;
    let far = smoothstep(.7, 1.6, length(v.at.xz - frame.focus.xz) / frame.focus.w);
    let light = select(v.colour.rgb * (frame.light.rgb * .45 + frame.zenith.rgb + frame.haze.rgb * .35), v.colour.rgb * 2.4, glow > .5);
    a *= 1.0 - far;
    return vec4f(light * a, a * (1.0 - glow));
}`;

/** Banks of mist lying over the water. No data: each one knows where it is from its number. */
export const MISTS = 90;
export const MIST = COMMON + /* wgsl */ `
struct Out { @builtin(position) clip: vec4f, @location(0) uv: vec2f, @location(1) @interpolate(flat) seed: f32, @location(2) fade: f32 };
@vertex fn vertex(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32) -> Out {
    ${CORNERS}
    let id = f32(n); let room = max(frame.focus.w * 2.6, 24.0);
    let home = vec2f(hash(vec2f(id, 1.7)), hash(vec2f(id, 9.2))) * room + vec2f(.35, .13) * frame.eye.w * (.5 + hash(vec2f(id, 4.4)));
    let p = (fract((home - frame.focus.xz) / room) - .5) * room;
    let size = room * (.07 + .11 * hash(vec2f(id, 3.3)));
    let at = vec3f(frame.focus.x + p.x + corner.x * size * 1.5, .35 + hash(vec2f(id, 6.1)) * 1.5, frame.focus.z + p.y + corner.y * size);
    let edge = 1.0 - smoothstep(.36, .5, max(abs(p.x), abs(p.y)) / room);
    return Out(frame.seen * vec4f(at, 1.0), corner, hash(vec2f(id, 8.8)), edge);
}
@fragment fn fragment(v: Out) -> @location(0) vec4f {
    let r = length(v.uv);
    let a = smoothstep(1.0, .1, r) * smoothstep(.3, .8, cloud(v.uv * 1.6 + v.seed * 60.0 + frame.eye.w * .03)) * v.fade * (.04 + .34 * frame.light.w);
    return vec4f((frame.haze.rgb * 1.08 + frame.sun.w * .35) * a, a);
}`;

export const DROPS = 2600;
export const RAIN = COMMON + /* wgsl */ `
struct Out { @builtin(position) clip: vec4f, @location(0) uv: vec2f };
@vertex fn vertex(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32) -> Out {
    ${CORNERS}
    let id = f32(n); let room = max(frame.focus.w * 1.25, 9.0); let high = room * .7;
    let fall = vec3f(-.16 - .1 * frame.mood.x, -1.0, .06);
    let y = fract(hash(vec2f(id, 2.2)) - frame.eye.w * (1.1 + hash(vec2f(id, 5.5)) * .4) * 9.0 / high) * high;
    let q = vec2f(hash(vec2f(id, 1.1)), hash(vec2f(id, 7.7)));
    let base = (fract(q - frame.focus.xz / room) - .5) * room + frame.focus.xz;
    let p = vec3f(base.x, 0.0, base.y) - fall * y;
    let side = normalize(cross(fall, frame.ahead.xyz));
    let at = p + fall * corner.y * room * .014 + side * corner.x * room * .0007;
    return Out(frame.seen * vec4f(at, 1.0), corner);
}
@fragment fn fragment(v: Out) -> @location(0) vec4f {
    let a = (1.0 - v.uv.y * v.uv.y) * .32 * frame.zenith.w;
    return vec4f(frame.haze.rgb * 1.5 * a, a);
}`;

/** What you see of a lighthouse beam in the mist. */
export const BEAMS = COMMON + /* wgsl */ `
struct Out { @builtin(position) clip: vec4f, @location(0) uv: vec2f, @location(1) colour: vec4f };
@vertex fn vertex(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32) -> Out {
    ${CORNERS}
    let lamp = frame.lamps[n]; let t = corner.y * .5 + .5;
    let dir = vec3f(sin(lamp.at.w), -.1, cos(lamp.at.w));
    let side = normalize(cross(dir, frame.ahead.xyz));
    let p = lamp.at.xyz + dir * t * 8.0 + side * corner.x * (.05 + t * 1.15);
    return Out(frame.seen * vec4f(p, 1.0), vec2f(corner.x, t), lamp.colour);
}
@fragment fn fragment(v: Out) -> @location(0) vec4f {
    let across = pow(clamp(1.0 - abs(v.uv.x), 0.0, 1.0), 1.6);
    let a = across * exp(-v.uv.y * 3.4) * (1.0 - v.uv.y) * v.colour.w * (.45 + .7 * frame.light.w);
    return vec4f(v.colour.rgb * a, 0.0);
}`;
