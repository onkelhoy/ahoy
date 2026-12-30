import { createBindGroup, createBuffer, createShader, GameObject, type LayerGPU } from "@papit/game-engine";
import { MESH_LAYOUT } from "@papit/game-mesh";
import { Matrix4 } from "@papit/matrix";

import { GRAIN, Particles } from "./particles";
import { BEAMS, DROPS, MIST, MISTS, PARTICLES, RAIN } from "./shaders/air";
import { FRAME_LENGTH, LAMPS } from "./shaders/common";
import { LIT, SHADOW } from "./shaders/lit";
import { BRIGHT, DEVELOP, soften } from "./shaders/post";
import { SEA, SEA_RINGS, SEA_SLICES, SKY, TILES } from "./shaders/sea";
import { THING, Thing, type Model } from "./thing";
import { TILE, tileMesh, type Tile } from "./tile";
import type { BoardView } from "./view";
import { lean, waterHeight } from "./waves";

const SHADOW_SIZE = 2048, HDR: GPUTextureFormat = "rgba16float", DEPTH: GPUTextureFormat = "depth24plus";

/** A light that sweeps round. */
export type Lamp = { x: number; y: number; z: number; angle: number; colour: [number, number, number]; power: number };
/** Every value from 0 to 1. */
export type Mood = { mist: number; rain: number; storm: number; /** 0 a grey day, 1 dusk */ dusk: number };

type Pipelines = Record<"lit" | "shadow" | "tiles" | "sea" | "sky" | "particles" | "mist" | "rain" | "beams" | "bright" | "wide" | "high" | "develop", GPURenderPipeline>;
type Gpu = {
    device: GPUDevice; frame: GPUBuffer; one: GPUBindGroup; two: GPUBindGroup; shadow: GPUTextureView; tile: GPUBuffer; corners: number;
    tiles: GPUBuffer; things: GPUBuffer; grains: GPUBuffer; look: GPUBuffer; smooth: GPUSampler; pipelines: Pipelines; samples: number;
};
type Screens = {
    size: string; colour: GPUTextureView; many: GPUTextureView | null; depth: GPUTextureView; textures: GPUTexture[];
    small: GPUTextureView[]; groups: Record<"bright" | "wide" | "high" | "develop", GPUBindGroup>;
};

const mix = (a: readonly number[], b: readonly number[], t: number) => a.map((value, i) => value + (b[i] - value) * t);

/**
 * Draws the board on a WebGPU layer of `@papit/game-engine`: tiles, things, sea, mist, rain, lighthouse beams, and a
 * lens that makes it all look small. Add it to the engine, fill `tiles` and `things`, and change `mood` when you like.
 */
export class Stage extends GameObject {
    readonly tiles: Tile[] = [];
    readonly things: Thing[] = [];
    readonly lamps: Lamp[] = [];
    readonly particles = new Particles(2600);
    /** what the weather is becoming */
    readonly mood: Mood = { mist: .45, rain: 0, storm: 0, dusk: .25 };
    /** what it is now */
    readonly now: Mood = { ...this.mood };
    /** 0..1 of the canvas pixels, lower is faster */
    sharpness = 1;
    /** how miniature it looks */
    lens = 1;
    time = 0;
    flash = 0;

    private gpu: Gpu | null = null;
    private screens: Screens | null = null;
    private readonly values = new Float32Array(FRAME_LENGTH);
    private readonly look = new Float32Array(4);
    private readonly seen = new Matrix4();
    private readonly shade = new Matrix4();
    private readonly sunlight = new Matrix4();
    private tileData = new Float32Array(0);
    private thingData = new Float32Array(THING * 512);
    private readonly models = new Set<Model>();

    constructor(private readonly target: LayerGPU, private readonly view: BoardView) {
        super();
        this.name = "stage";
    }

    /** Resolves when everything is on the GPU. */
    prepare() { return this.target.setup(layer => this.create(layer)); }

    get rough() { return 1 + this.now.storm * 1.5 + this.now.rain * .25; }
    water(x: number, z: number) { return waterHeight(x, z, this.time, this.rough); }

    /** Lays a thing on the water, `reach` is half its length. */
    float(thing: Thing, x: number, z: number, reach = .45, sunk = 0) {
        const [ax, az] = lean(x, z, this.time, this.rough, reach), s = Math.sin(thing.yaw), c = Math.cos(thing.yaw);
        thing.at(x, this.water(x, z) - sunk, z);
        thing.pitch = -Math.atan(ax * s + az * c);
        thing.roll = Math.atan(ax * c - az * s);
    }

    override update(dt: number) {
        this.time += dt;
        const ease = 1 - Math.exp(-dt * .5);
        for (const key of ["mist", "rain", "storm", "dusk"] as const) this.now[key] += (this.mood[key] - this.now[key]) * ease;
        this.flash = Math.max(0, this.flash - dt * 3.2);
        this.particles.update(dt);
    }

    override render(layer: LayerGPU) {
        const { gpu } = this;
        if (!gpu) return;
        // the first use of the pass gives the canvas its size
        const { pass, encoder } = layer, screens = this.fit(layer), { device, pipelines, one, two } = gpu;
        this.writeFrame(layer);
        this.writeThings();
        this.writeTiles();
        if (this.particles.count) device.queue.writeBuffer(gpu.grains, 0, this.particles.data, 0, this.particles.count * GRAIN);

        const shadow = encoder.beginRenderPass({ label: "shadow", colorAttachments: [], depthStencilAttachment: { view: gpu.shadow, depthClearValue: 1, depthLoadOp: "clear", depthStoreOp: "store" } });
        shadow.setBindGroup(0, one);
        shadow.setPipeline(pipelines.shadow);
        this.drawThings(shadow, true);
        shadow.end();

        const scene = encoder.beginRenderPass({
            label: "scene",
            colorAttachments: [{ view: screens.many ?? screens.colour, resolveTarget: screens.many ? screens.colour : undefined, clearValue: [0, 0, 0, 1], loadOp: "clear", storeOp: screens.many ? "discard" : "store" }],
            depthStencilAttachment: { view: screens.depth, depthClearValue: 1, depthLoadOp: "clear", depthStoreOp: "discard" },
        });
        scene.setBindGroup(0, one);
        scene.setBindGroup(1, two);
        scene.setPipeline(pipelines.lit);
        this.drawThings(scene, false);
        if (this.tiles.length)
        {
            scene.setPipeline(pipelines.tiles);
            scene.setVertexBuffer(0, gpu.tile);
            scene.setVertexBuffer(1, gpu.tiles);
            scene.draw(gpu.corners, this.tiles.length);
        }
        scene.setPipeline(pipelines.sea);
        scene.draw(SEA_RINGS * SEA_SLICES * 6);
        scene.setPipeline(pipelines.sky);
        scene.draw(3);
        if (this.lamps.length)
        {
            scene.setPipeline(pipelines.beams);
            scene.draw(6, Math.min(LAMPS, this.lamps.length));
        }
        scene.setPipeline(pipelines.mist);
        scene.draw(6, MISTS);
        if (this.particles.count)
        {
            scene.setPipeline(pipelines.particles);
            scene.setVertexBuffer(0, gpu.grains);
            scene.draw(6, this.particles.count);
        }
        if (this.now.rain > .02)
        {
            scene.setPipeline(pipelines.rain);
            scene.draw(6, Math.round(DROPS * Math.min(1, this.now.rain * 1.3)));
        }
        scene.end();

        const screen = (view: GPUTextureView, name: "bright" | "wide" | "high") => {
            const small = encoder.beginRenderPass({ label: name, colorAttachments: [{ view, loadOp: "clear", storeOp: "store" }] });
            small.setPipeline(pipelines[name]);
            small.setBindGroup(0, screens.groups[name]);
            small.draw(3);
            small.end();
        };
        screen(screens.small[0], "bright");
        screen(screens.small[1], "wide");
        screen(screens.small[0], "high");

        this.look.set([this.time % 100, this.flash, this.lens, 0]);
        device.queue.writeBuffer(gpu.look, 0, this.look);
        pass.setPipeline(pipelines.develop);
        pass.setBindGroup(0, screens.groups.develop);
        pass.draw(3);
    }

    // ------------------------------------------------------------------ what goes to the GPU

    private writeFrame({ camera, device }: LayerGPU) {
        if (!camera) return;
        const { values, now, view: { focus } } = this, m = camera.worldMatrix, eye = camera.position;
        this.seen.set(camera.projectionMatrix);
        this.seen.multiply(camera.viewMatrix).toFloat32(values);

        // low in the west, colder when it blows
        const sun = [-.52, .56 - now.dusk * .2, -.46], length = Math.hypot(...sun), to = sun.map(value => value / length);
        const wide = Math.min(30, focus.far * .72 + 3), middle: [number, number, number] = [focus.x, 0, focus.z];
        this.shade.identity();
        this.shade.orthographic(-wide, wide, -wide, wide, 1, 120, "webgpu");
        this.sunlight.identity();
        this.sunlight.lookAt([middle[0] + to[0] * 60, to[1] * 60, middle[2] + to[2] * 60], middle, [0, 1, 0]);
        this.shade.multiply(this.sunlight).toFloat32(values, 16);

        const dark = Math.min(1, now.storm * .55 + now.dusk * .7 + now.rain * .15), put = (at: number, [x, y, z]: readonly number[], w: number) => { values[at] = x; values[at + 1] = y; values[at + 2] = z; values[at + 3] = w; };
        const light = mix(mix([1.5, 1.42, 1.3], [.95, .74, .56], now.dusk), [.42, .48, .55], Math.max(now.storm, now.rain * .6)).map(value => value * (1 - now.mist * .35));
        const zenith = mix([.4, .46, .5], [.13, .17, .22], dark), haze = mix([.44, .485, .505], [.15, .185, .215], dark);
        const lit = Math.min(LAMPS, this.lamps.length);
        put(32, [eye.x, eye.y, eye.z], this.time);
        put(36, to, this.flash);
        put(40, light, now.mist);
        put(44, zenith, now.rain);
        put(48, haze, lit);
        put(52, middle, focus.far);
        put(56, [m[0], m[1], m[2]], 0);
        put(60, [m[4], m[5], m[6]], 0);
        put(64, [-m[8], -m[9], -m[10]], this.lens);
        put(68, [this.rough, dark, 0], 0);
        for (let i = 0; i < lit; i++)
        {
            const { x, y, z, angle, colour, power } = this.lamps[i];
            put(72 + i * 8, [x, y, z], angle);
            put(76 + i * 8, colour, power * (.55 + dark * .9));
        }
        device.queue.writeBuffer(this.gpu!.frame, 0, values);
    }

    private writeThings() {
        const { models, gpu } = this;
        for (const model of models) model.seen.length = 0;
        for (const thing of this.things) thing.settle(null);
        const visit = (thing: Thing) => { if (!thing.visible) return; if (thing.model) models.add(thing.model); thing.parts.forEach(visit); };
        this.things.forEach(visit);
        let count = 0;
        for (const model of models) count += model.seen.length;
        if (count * THING > this.thingData.length) this.thingData = new Float32Array(count * 2 * THING);
        if (gpu!.things.size < this.thingData.byteLength) { gpu!.things.destroy(); gpu!.things = createBuffer(gpu!.device, this.thingData.byteLength, GPUBufferUsage.VERTEX, "things"); }
        let at = 0;
        for (const model of models) for (const thing of model.seen) { thing.write(this.thingData, at); at += THING; }
        if (at) gpu!.device.queue.writeBuffer(gpu!.things, 0, this.thingData, 0, at);
    }

    private writeTiles() {
        const { tiles, gpu } = this, size = tiles.length * TILE;
        if (!size) return;
        if (this.tileData.length !== size) this.tileData = new Float32Array(size);
        if (gpu!.tiles.size < size * 4) { gpu!.tiles.destroy(); gpu!.tiles = createBuffer(gpu!.device, size * 4, GPUBufferUsage.VERTEX, "tiles"); }
        tiles.forEach((tile, i) => tile.write(this.tileData, i * TILE));
        gpu!.device.queue.writeBuffer(gpu!.tiles, 0, this.tileData);
    }

    private drawThings(pass: GPURenderPassEncoder, casting: boolean) {
        const { device, things } = this.gpu!;
        let first = 0;
        for (const model of this.models)
        {
            const { length } = model.seen;
            if (length && (!casting || model.casts))
            {
                pass.setVertexBuffer(MESH_LAYOUT.length, things);
                model.upload(device).draw(pass, length, first);
            }
            first += length;
        }
    }

    // ------------------------------------------------------------------ made once

    private async create(layer: LayerGPU) {
        const { device } = layer, both = GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, samples = 4;
        this.screens = null;
        const frame = createBuffer(device, FRAME_LENGTH * 4, GPUBufferUsage.UNIFORM, "frame");
        const map = device.createTexture({ label: "shadow", size: [SHADOW_SIZE, SHADOW_SIZE], format: "depth32float", usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING }).createView();
        const first = device.createBindGroupLayout({ label: "frame", entries: [{ binding: 0, visibility: both, buffer: {} }] });
        const second = device.createBindGroupLayout({ label: "shadow", entries: [{ binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: "depth" } }, { binding: 1, visibility: GPUShaderStage.FRAGMENT, sampler: { type: "comparison" } }] });

        const vectors = (location: number, count: number): GPUVertexBufferLayout => ({ arrayStride: count * 16, stepMode: "instance", attributes: Array.from({ length: count }, (_, i) => ({ shaderLocation: location + i, offset: i * 16, format: "float32x4" as const })) });
        const meshes = [...MESH_LAYOUT, vectors(6, 5)];
        const tiles: GPUVertexBufferLayout[] = [{ arrayStride: 28, attributes: [{ shaderLocation: 0, offset: 0, format: "float32x3" }, { shaderLocation: 1, offset: 12, format: "float32" }, { shaderLocation: 2, offset: 16, format: "float32x3" }] }, vectors(3, 2)];

        const whole = device.createPipelineLayout({ bindGroupLayouts: [first, second] });
        const over: GPUBlendState = { color: { srcFactor: "one", dstFactor: "one-minus-src-alpha" }, alpha: { srcFactor: "zero", dstFactor: "one" } };
        const scene = async (label: string, code: string, buffers: GPUVertexBufferLayout[] = [], { air = false, compare = "less" as GPUCompareFunction } = {}) => {
            const module = await createShader(device, code, label);
            return device.createRenderPipelineAsync({
                label, layout: whole, vertex: { module, buffers },
                // the alpha says how blurred a place is, what floats in the air leaves that alone
                fragment: { module, targets: [{ format: HDR, blend: air ? over : undefined }] },
                primitive: { topology: "triangle-list", cullMode: "none" },
                depthStencil: { format: DEPTH, depthWriteEnabled: !air && compare === "less", depthCompare: compare },
                multisample: { count: samples },
            });
        };
        const screen = async (label: string, code: string, format: GPUTextureFormat, last = false) => {
            const module = await createShader(device, code, label);
            return device.createRenderPipelineAsync({
                label, layout: "auto", vertex: { module }, fragment: { module, targets: [{ format }] }, primitive: { topology: "triangle-list" },
                depthStencil: last ? { format: DEPTH, depthWriteEnabled: false, depthCompare: "always" } : undefined, multisample: { count: last ? layer.surface.samples : 1 },
            });
        };
        const dark = async () => {
            const module = await createShader(device, SHADOW, "shadow");
            return device.createRenderPipelineAsync({
                label: "shadow", layout: device.createPipelineLayout({ bindGroupLayouts: [first] }), vertex: { module, buffers: meshes }, primitive: { topology: "triangle-list", cullMode: "none" },
                depthStencil: { format: "depth32float", depthWriteEnabled: true, depthCompare: "less", depthBias: 2, depthBiasSlopeScale: 2 },
            });
        };
        const [lit, shadow, board, sea, sky, particles, mist, rain, beams, bright, wide, high, develop] = await Promise.all([
            scene("lit", LIT, meshes), dark(), scene("tiles", TILES, tiles), scene("sea", SEA), scene("sky", SKY, [], { compare: "less-equal" }),
            scene("particles", PARTICLES, [vectors(0, 4)], { air: true }), scene("mist", MIST, [], { air: true }), scene("rain", RAIN, [], { air: true }), scene("beams", BEAMS, [], { air: true }),
            screen("bright", BRIGHT, HDR), screen("wide", soften(1, 0), HDR), screen("high", soften(0, 1), HDR), screen("develop", DEVELOP, layer.surface.format, true),
        ]);
        const mesh = tileMesh(), vertex = GPUBufferUsage.VERTEX;
        this.gpu = {
            device, frame, shadow: map, samples, corners: mesh.length / 7,
            one: createBindGroup(device, first, [frame], "frame"),
            two: createBindGroup(device, second, [map, device.createSampler({ compare: "less", magFilter: "linear", minFilter: "linear" })], "shadow"),
            tile: createBuffer(device, mesh, vertex, "tile"), tiles: createBuffer(device, TILE * 4, vertex, "tiles"),
            things: createBuffer(device, this.thingData.byteLength, vertex, "things"), grains: createBuffer(device, this.particles.size * GRAIN * 4, vertex, "particles"),
            look: createBuffer(device, 16, GPUBufferUsage.UNIFORM, "look"), smooth: device.createSampler({ magFilter: "linear", minFilter: "linear" }),
            pipelines: { lit, shadow, tiles: board, sea, sky, particles, mist, rain, beams, bright, wide, high, develop },
        };
    }

    /** The pictures it's drawn on, made again when the canvas changes size. */
    private fit({ width, height }: LayerGPU): Screens {
        const w = Math.max(8, Math.round(width * this.sharpness)), h = Math.max(8, Math.round(height * this.sharpness)), size = `${w} ${h}`;
        if (this.screens?.size === size) return this.screens;
        for (const texture of this.screens?.textures ?? []) texture.destroy();
        const { device, samples, pipelines, smooth, look } = this.gpu!, textures: GPUTexture[] = [];
        const make = (label: string, format: GPUTextureFormat, sampleCount: number, part = 1, read = true) => {
            const texture = device.createTexture({ label, format, sampleCount, size: [Math.ceil(w / part), Math.ceil(h / part)], usage: GPUTextureUsage.RENDER_ATTACHMENT | (read ? GPUTextureUsage.TEXTURE_BINDING : 0) });
            textures.push(texture);
            return texture.createView();
        };
        const colour = make("colour", HDR, 1), many = samples > 1 ? make("samples", HDR, samples, 1, false) : null, depth = make("depth", DEPTH, samples, 1, false);
        const small = [make("small", HDR, 1, 4), make("small too", HDR, 1, 4)];
        const group = (pipeline: GPURenderPipeline, resources: (GPUTextureView | GPUSampler | GPUBuffer)[]) => createBindGroup(device, pipeline.getBindGroupLayout(0), resources);
        return this.screens = {
            size, colour, many, depth, small, textures,
            groups: { bright: group(pipelines.bright, [colour, smooth]), wide: group(pipelines.wide, [small[0], smooth]), high: group(pipelines.high, [small[1], smooth]), develop: group(pipelines.develop, [colour, smooth, small[0], look]) },
        };
    }
}
