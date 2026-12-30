import type { Camera, CameraController } from "@papit/game-engine";

export type ViewEvents = {
    /** a click or tap that wasn't a drag, on the ground */
    ontap?: (x: number, z: number, touch: boolean) => void;
    onhover?: (x: number, z: number) => void;
};

const TAP = 8;
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/**
 * Looks at the board like you lean over a table. Drag to move, wheel or pinch to come closer, right drag or two
 * fingers to walk round it. `look` goes somewhere by itself, unless someone is holding the board.
 */
export class BoardView implements CameraController {
    min = 5;
    max = 48;
    /** how far you can wander from the middle */
    reach = 24;
    /** since someone moved the view themselves, seconds */
    idle = 100;

    private readonly goal = { x: 0, z: 0, far: 30, yaw: 0, tilt: 0 };
    private readonly now = { x: 0, z: 0, far: 44, yaw: -.35, tilt: 0 };
    private readonly fingers = new Map<number, { x: number; y: number }>();
    private travelled = 0;
    private readonly stop = new AbortController();
    private camera: Camera | null = null;
    private pace = 3.2;

    constructor(private readonly canvas: HTMLCanvasElement, private readonly events: ViewEvents = {}) { }

    set cursor(value: string) { this.canvas.style.cursor = value; }
    /** What it looks at now, and from how far. */
    get focus() { return this.now; }
    get holding() { return this.fingers.size > 0; }

    look({ x, z, far, yaw, pace = 3.2 }: { x?: number; z?: number; far?: number; yaw?: number; pace?: number }) {
        const { goal } = this;
        this.pace = pace;
        goal.x = x ?? goal.x;
        goal.z = z ?? goal.z;
        goal.far = far ?? goal.far;
        goal.yaw = yaw ?? goal.yaw;
    }

    start(camera: Camera) {
        this.camera = camera;
        const { canvas } = this, { signal } = this.stop, on = <K extends keyof HTMLElementEventMap>(type: K, handler: (event: HTMLElementEventMap[K]) => void) => canvas.addEventListener(type, handler, { signal, passive: false });
        canvas.style.touchAction = "none";
        on("contextmenu", event => event.preventDefault());
        on("wheel", event => {
            event.preventDefault();
            this.touched();
            this.goal.far = clamp(this.goal.far * Math.exp(event.deltaY * (event.ctrlKey ? .01 : .0014)), this.min, this.max);
        });
        on("pointerdown", event => {
            canvas.setPointerCapture(event.pointerId);
            if (!this.fingers.size) this.travelled = 0;
            else this.travelled = TAP * 2;
            this.fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
        });
        on("pointermove", event => this.move(event));
        const up = (event: PointerEvent) => {
            if (!this.fingers.delete(event.pointerId) || event.type === "pointercancel" || this.fingers.size || this.travelled > TAP || event.button === 2) return;
            const hit = this.ground(event.clientX, event.clientY);
            if (hit) this.events.ontap?.(hit[0], hit[1], event.pointerType !== "mouse");
        };
        on("pointerup", up);
        on("pointercancel", up);
    }

    destroy() { this.stop.abort(); }

    private touched() { this.idle = 0; this.pace = 9; }

    private move(event: PointerEvent) {
        const { fingers, goal } = this, last = fingers.get(event.pointerId);
        if (!last)
        {
            const hit = event.pointerType === "mouse" ? this.ground(event.clientX, event.clientY) : null;
            if (hit) this.events.onhover?.(...hit);
            return;
        }
        const dx = event.clientX - last.x, dy = event.clientY - last.y, others = [...fingers].filter(([id]) => id !== event.pointerId).map(([, at]) => at);
        this.travelled += Math.hypot(dx, dy);
        if (this.travelled <= TAP) return;
        this.touched();
        if (others.length)
        {
            const [other] = others, was = [last.x - other.x, last.y - other.y], is = [event.clientX - other.x, event.clientY - other.y];
            goal.far = clamp(goal.far * Math.hypot(was[0], was[1]) / Math.max(1, Math.hypot(is[0], is[1])), this.min, this.max);
            goal.yaw += Math.atan2(was[0] * is[1] - was[1] * is[0], was[0] * is[0] + was[1] * is[1]);
            this.slide(dx / 2, dy / 2);
        }
        else if (event.buttons & 2 || event.shiftKey)
        {
            goal.yaw -= dx * .006;
            goal.tilt = clamp(goal.tilt + dy * .004, -.35, .4);
        }
        else this.slide(dx, dy);
        last.x = event.clientX; last.y = event.clientY;
    }

    private slide(dx: number, dy: number) {
        const { goal, now } = this, unit = 2 * now.far * Math.tan((this.camera?.fov ?? .5) / 2) / this.canvas.clientHeight;
        const c = Math.cos(now.yaw), s = Math.sin(now.yaw), side = -dx * unit, away = -dy * unit / Math.max(.4, Math.sin(this.pitch));
        goal.x += side * c + away * s;
        goal.z += -side * s + away * c;
        const far = Math.hypot(goal.x, goal.z);
        if (far > this.reach) { goal.x *= this.reach / far; goal.z *= this.reach / far; }
    }

    /** Low over the water up close, more from above further off. */
    private get pitch() { return clamp(.56 + clamp((this.now.far - 6) / 34, 0, 1) * .42 + this.now.tilt, .2, 1.45); }

    update(camera: Camera, dt: number) {
        const { goal, now } = this, ease = 1 - Math.exp(-dt * this.pace);
        this.idle += dt;
        for (const key of ["x", "z", "far", "yaw", "tilt"] as const) now[key] += (goal[key] - now[key]) * ease;
        const { pitch } = this, flat = Math.cos(pitch) * now.far;
        // a tall screen sees less to the sides
        camera.position.x = now.x + Math.sin(now.yaw) * flat;
        camera.position.y = Math.sin(pitch) * now.far;
        camera.position.z = now.z + Math.cos(now.yaw) * flat;
        camera.rotation.x = -pitch;
        camera.rotation.y = now.yaw;
        camera.rotation.z = 0;
    }

    /** Where on the water that is, from pixels on the page. */
    ground(clientX: number, clientY: number): [number, number] | null {
        const { camera, canvas } = this;
        if (!camera) return null;
        const box = canvas.getBoundingClientRect(), m = camera.worldMatrix, tan = Math.tan(camera.fov / 2);
        const x = ((clientX - box.left) / box.width * 2 - 1) * tan * box.width / box.height, y = (1 - (clientY - box.top) / box.height * 2) * tan;
        const d = [0, 1, 2].map(k => m[k] * x + m[4 + k] * y - m[8 + k]);
        if (d[1] > -.01) return null;
        const t = -camera.position.y / d[1];
        return [camera.position.x + d[0] * t, camera.position.z + d[2] * t];
    }

    /** Pixels on the canvas of a point in the world, `null` behind you. */
    screen(x: number, y: number, z: number): [number, number] | null {
        const { camera, canvas } = this;
        if (!camera) return null;
        const m = camera.worldMatrix, d = [x - camera.position.x, y - camera.position.y, z - camera.position.z], along = (c: number) => m[c] * d[0] + m[c + 1] * d[1] + m[c + 2] * d[2];
        const deep = -along(8), tan = Math.tan(camera.fov / 2), { clientWidth: w, clientHeight: h } = canvas;
        if (deep < .1) return null;
        return [(along(0) / deep / tan * h / w * .5 + .5) * w, (.5 - along(4) / deep / tan * .5) * h];
    }
}
