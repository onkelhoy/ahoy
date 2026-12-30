import { uploadGPU, type Mesh, type MeshBuffers } from "@papit/game-mesh";

/** A mesh the stage can draw as often as you like. It goes to the GPU at its first draw. */
export class Model {
    private buffers: MeshBuffers | null = null;
    private device: GPUDevice | null = null;
    /** filled by the stage every frame */
    readonly seen: Thing[] = [];

    constructor(readonly mesh: Mesh, readonly casts = true) { }

    upload(device: GPUDevice) {
        // a lost GPU comes back as another device
        if (this.device !== device) { this.device = device; this.buffers = uploadGPU(device, this.mesh); }
        return this.buffers!;
    }
}

export type Deform = "none" | "tentacle" | "fish" | "whale" | "cloth";
const DEFORMS: Record<Deform, number> = { none: 0, tentacle: 1, fish: 2, whale: 3, cloth: 4 };

/** float32 values per thing on the GPU: three rows of its matrix, tint, deform */
export const THING = 20;

/** One thing in the scene. Turned yaw, then pitch, then roll, like a ship. */
export class Thing {
    x = 0; y = 0; z = 0;
    yaw = 0; pitch = 0; roll = 0;
    sx = 1; sy = 1; sz = 1;
    visible = true;
    /** rgb times the colours, then light of its own */
    readonly tint = new Float32Array([1, 1, 1, 0]);
    private readonly deform = new Float32Array(4);
    /** goes along with it */
    readonly parts: Thing[] = [];
    readonly matrix = new Float32Array(12);

    constructor(public model: Model | null = null) { }

    set scale(value: number) { this.sx = this.sy = this.sz = value; }

    at(x: number, y: number, z: number) { this.x = x; this.y = y; this.z = z; return this; }

    add(...parts: Thing[]) { this.parts.push(...parts); return this; }

    /** `stretch`: radians of a swim per unit of the body. */
    bend(kind: Deform, amount: number, phase: number, stretch = 0) {
        const { deform } = this;
        deform[0] = DEFORMS[kind]; deform[1] = amount; deform[2] = phase; deform[3] = stretch;
    }

    /** Works out where it is, and hands it and its parts to their models. */
    settle(parent: Float32Array | null) {
        if (!this.visible) return;
        const { matrix: m, sx, sy, sz } = this;
        const cy = Math.cos(this.yaw), s1 = Math.sin(this.yaw), cx = Math.cos(this.pitch), s2 = Math.sin(this.pitch), cz = Math.cos(this.roll), s3 = Math.sin(this.roll);
        m[0] = (cy * cz + s1 * s2 * s3) * sx; m[1] = (s1 * s2 * cz - cy * s3) * sy; m[2] = s1 * cx * sz; m[3] = this.x;
        m[4] = cx * s3 * sx; m[5] = cx * cz * sy; m[6] = -s2 * sz; m[7] = this.y;
        m[8] = (cy * s2 * s3 - s1 * cz) * sx; m[9] = (s1 * s3 + cy * s2 * cz) * sy; m[10] = cy * cx * sz; m[11] = this.z;
        if (parent) for (let c = 0; c < 4; c++)
        {
            const a = m[c], b = m[4 + c], d = m[8 + c], w = c === 3 ? 1 : 0;
            for (let r = 0; r < 3; r++) m[r * 4 + c] = parent[r * 4] * a + parent[r * 4 + 1] * b + parent[r * 4 + 2] * d + parent[r * 4 + 3] * w;
        }
        this.model?.seen.push(this);
        for (const part of this.parts) part.settle(m);
    }

    /** A point of its own space in the world, after `settle`. */
    point(x: number, y: number, z: number): [number, number, number] {
        const m = this.matrix;
        return [m[0] * x + m[1] * y + m[2] * z + m[3], m[4] * x + m[5] * y + m[6] * z + m[7], m[8] * x + m[9] * y + m[10] * z + m[11]];
    }

    write(out: Float32Array, offset: number) {
        out.set(this.matrix, offset);
        out.set(this.tint, offset + 12);
        out.set(this.deform, offset + 16);
    }
}
