export type ParticleKind = "puff" | "streak" | "glow" | "ring";
const KINDS: Record<ParticleKind, number> = { puff: 0, streak: 1, glow: 2, ring: 3 };

export type Emit = {
    kind?: ParticleKind;
    at: ArrayLike<number>;
    velocity?: ArrayLike<number>;
    /** a streak's whole length */
    axis?: ArrayLike<number>;
    colour: readonly [number, number, number];
    alpha?: number;
    size: number;
    /** how much it grows in a second */
    grow?: number;
    life: number;
    /** down, per second² */
    gravity?: number;
    /** fraction of speed lost per second */
    drag?: number;
    /** seconds to fade in */
    ease?: number;
};

/** float32 values per particle on the GPU */
export const GRAIN = 16;
const LIFE = 10;

/** A fixed pool. Nothing is allocated after the constructor. */
export class Particles {
    readonly data: Float32Array<ArrayBuffer>;
    count = 0;
    private readonly life: Float32Array;

    constructor(readonly size: number) {
        this.data = new Float32Array(size * GRAIN);
        this.life = new Float32Array(size * LIFE);
    }

    emit({ kind = "puff", at, velocity, axis, colour, alpha = 1, size, grow = 0, life, gravity = 0, drag = 0, ease = 0 }: Emit) {
        const index = this.count < this.size ? this.count++ : Math.floor(Math.random() * this.size);
        const { data, life: state } = this, d = index * GRAIN, l = index * LIFE;
        for (let k = 0; k < 3; k++)
        {
            data[d + k] = at[k];
            data[d + 4 + k] = colour[k];
            data[d + 8 + k] = axis?.[k] ?? 0;
            state[l + k] = velocity?.[k] ?? 0;
        }
        data[d + 3] = size;
        data[d + 7] = ease ? 0 : alpha;
        data[d + 11] = KINDS[kind];
        data[d + 12] = Math.random() * Math.PI * 2;
        data[d + 13] = Math.random();
        state[l + 3] = gravity; state[l + 4] = drag; state[l + 5] = grow;
        state[l + 6] = 0; state[l + 7] = life; state[l + 8] = alpha; state[l + 9] = ease;
    }

    update(dt: number) {
        const { data, life } = this;
        for (let i = 0; i < this.count; i++)
        {
            const d = i * GRAIN, l = i * LIFE, age = life[l + 6] += dt;
            if (age >= life[l + 7])
            {
                // the last one takes its place
                const last = --this.count;
                data.copyWithin(d, last * GRAIN, (last + 1) * GRAIN);
                life.copyWithin(l, last * LIFE, (last + 1) * LIFE);
                i--;
                continue;
            }
            const keep = Math.max(0, 1 - life[l + 4] * dt);
            life[l + 1] -= life[l + 3] * dt;
            for (let k = 0; k < 3; k++) data[d + k] += (life[l + k] *= keep) * dt;
            data[d + 3] += life[l + 5] * dt;
            const left = 1 - age / life[l + 7], ease = life[l + 9];
            data[d + 7] = life[l + 8] * Math.min(1, left * 2.5) * (ease ? Math.min(1, age / ease) : 1);
        }
    }
}
