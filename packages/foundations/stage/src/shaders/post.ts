const SCREEN = /* wgsl */ `
struct Out { @builtin(position) clip: vec4f, @location(0) uv: vec2f };
@vertex fn vertex(@builtin(vertex_index) i: u32) -> Out {
    let p = vec2f(f32(i32(i) / 2) * 4.0 - 1.0, f32(i32(i) % 2) * 4.0 - 1.0);
    return Out(vec4f(p, 0.0, 1.0), p * vec2f(.5, -.5) + .5);
}
@group(0) @binding(0) var picture: texture_2d<f32>;
@group(0) @binding(1) var smooth_: sampler;
`;

/** Only what's bright, small. */
export const BRIGHT = SCREEN + /* wgsl */ `
@fragment fn fragment(v: Out) -> @location(0) vec4f {
    let px = 1.0 / vec2f(textureDimensions(picture));
    var sum = vec3f(0);
    for (var i = 0; i < 4; i++) {
        let c = textureSampleLevel(picture, smooth_, v.uv + (vec2f(f32(i % 2), f32(i / 2)) * 2.0 - 1.0) * px, 0.0).rgb;
        sum += c * smoothstep(.75, 1.6, max(c.r, max(c.g, c.b)));
    }
    return vec4f(min(sum / 4.0, vec3f(6)), 1.0);
}`;

export const soften = (x: number, y: number) => SCREEN + /* wgsl */ `
@fragment fn fragment(v: Out) -> @location(0) vec4f {
    let px = vec2f(${x.toFixed(1)}, ${y.toFixed(1)}) / vec2f(textureDimensions(picture));
    var sum = vec3f(0); var all = 0.0;
    for (var i = -6; i <= 6; i++) {
        let w = exp(-f32(i * i) / 14.0);
        sum += textureSampleLevel(picture, smooth_, v.uv + px * f32(i) * 1.4, 0.0).rgb * w; all += w;
    }
    return vec4f(sum / all, 1.0);
}`;

/** A lens held close to something small, then cold and a little faded. */
export const DEVELOP = SCREEN + /* wgsl */ `
@group(0) @binding(2) var glow: texture_2d<f32>;
@group(0) @binding(3) var<uniform> look: vec4f; // time, flash, blur, darkness

fn lens(uv: vec2f) -> vec3f {
    let size = vec2f(textureDimensions(picture));
    let middle = textureSampleLevel(picture, smooth_, uv, 0.0);
    let most = size.y * .011 * look.z;
    var sum = middle.rgb; var all = 1.0;
    let own = abs(middle.a);
    let turn = fract(sin(dot(uv * size, vec2f(12.9898, 78.233))) * 43758.5453) * 6.2831853;
    for (var i = 1; i < 25; i++) {
        let r = sqrt(f32(i) / 24.0); let a = f32(i) * 2.39996 + turn * .25;
        let other = textureSampleLevel(picture, smooth_, uv + vec2f(cos(a), sin(a)) * r * most / size, 0.0);
        // something sharp in front doesn't run out into the blur behind it
        let reach = select(abs(other.a), min(abs(other.a), own), other.a > middle.a);
        let w = smoothstep(r - .12, r + .12, reach);
        sum += other.rgb * w; all += w;
    }
    return sum / all;
}
fn film(x: vec3f) -> vec3f { return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), vec3f(0), vec3f(1)); }

@fragment fn fragment(v: Out) -> @location(0) vec4f {
    var c = lens(v.uv) + textureSampleLevel(glow, smooth_, v.uv, 0.0).rgb * .55;
    c = film(max(c * 1.16 - .014, vec3f(0)));
    let grey = dot(c, vec3f(.3, .59, .11));
    // reds and ambers stay, the rest goes grey
    let warm = smoothstep(.0, .25, c.r - c.b);
    c = mix(vec3f(grey), c, .76 + warm * .2);
    c = mix(c * vec3f(.93, 1.0, 1.05), c, warm);
    let q = v.uv - .5;
    c *= 1.0 - dot(q, q) * .62;
    c = pow(max(c, vec3f(0)), vec3f(1.0 / 2.2));
    let grain = fract(sin(dot(v.clip.xy + look.x * 61.0, vec2f(12.9898, 78.233))) * 43758.5453) - .5;
    return vec4f(c + grain * .022, 1.0);
}`;
