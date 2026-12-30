import { AudioMixer, type Voice } from "@papit/audio";

import { EFFECTS } from "./effects";
import { SONGS, type Song } from "./music";
import { RATE } from "./wave";

export type At = { x: number; y: number; z: number };
/** What you hear all the time, how loud each is now. */
export type Ambience = "sea" | "wind" | "gale" | "rain" | "engine" | "crowd" | "work";
const LEVEL: Record<Ambience, number> = { sea: .07, wind: .07, gale: .28, rain: .16, engine: .5, crowd: .16, work: .1 };
const AMBIENCE = Object.keys(LEVEL) as Ambience[];

/**
 * Everything you hear. Sounds are made in code, a few at a time so nothing stutters. `files` replaces a song with a
 * real one: `{ menu: "/music/menu.mp3" }`.
 */
export class Sound {
    readonly mixer = new AudioMixer();
    private readonly beds = new Map<Ambience, Voice>();
    private song: Song | null = null;
    private readonly wanted: string[] = [];
    private working = false;
    /** when the first sound could be heard */
    private since = 0;
    /** times the volume of every effect: 0 while nobody plays */
    effects = 1;

    constructor(private readonly files: Partial<Record<Song, string>> = {}) {
        this.need(...AMBIENCE, ...Object.keys(EFFECTS).filter(name => !AMBIENCE.includes(name as Ambience)));
    }

    /** 0..1 each. */
    volume(music: number, effects: number) {
        this.mixer.bus("music").volume = music * .55;
        this.mixer.bus("sfx").volume = effects;
        this.mixer.bus("ambience").volume = effects;
    }

    private need(...names: string[]) {
        this.wanted.push(...names);
        if (!this.working) { this.working = true; void this.work(); }
    }

    /** One sound, then a breath for the drawing. */
    private async work() {
        for (let name = this.wanted.shift(); name; name = this.wanted.shift())
        {
            await new Promise(resolve => setTimeout(resolve, 12));
            if (!this.mixer.has(name)) this.add(name, EFFECTS[name]());
        }
        this.working = false;
    }

    private add(name: string, data: Float32Array<ArrayBuffer>) {
        const buffer = new AudioBuffer({ length: data.length, sampleRate: RATE });
        buffer.copyToChannel(data, 0);
        this.mixer.add(name, buffer);
    }

    private ready(name: string) {
        if (!this.mixer.has(name) && EFFECTS[name]) this.add(name, EFFECTS[name]());
        return this.mixer.has(name);
    }

    play(name: string, { volume = 1, rate = 1, at }: { volume?: number; rate?: number; at?: At } = {}) {
        volume *= this.effects;
        if (this.mixer.state !== "running" || volume <= .01 || !this.ready(name)) return;
        this.mixer.play(name, { volume, rate, spatial: at ? { position: at, refDistance: 7, rolloff: 1.1 } : undefined });
    }

    /** `amounts` from 0 to 1, what isn't named goes quiet. */
    surround(amounts: Partial<Record<Ambience, number>>) {
        // it comes up slowly, a browser lets everything loose at once at the first click
        if (this.mixer.state !== "running") return;
        this.since ||= performance.now();
        const risen = Math.min(1, (performance.now() - this.since) / 7000) ** 2;
        for (const name of AMBIENCE)
        {
            const to = (amounts[name] ?? 0) * LEVEL[name] * risen;
            let voice = this.beds.get(name);
            if (!voice)
            {
                if (to < .002 || !this.mixer.has(name)) continue;
                voice = this.mixer.play(name, { bus: "ambience", loop: true, volume: 0 });
                this.beds.set(name, voice);
            }
            if (Math.abs(voice.target - to) > .004) voice.fadeTo(to, { seconds: 1.5 });
        }
    }

    listen(at: At, ahead: At) { this.mixer.setListener(at, ahead); }

    /** Over into another song, from the silence too. */
    async music(song: Song | null, seconds = 2.5) {
        if (this.song === song) return;
        this.song = song;
        if (!song) return this.mixer.music.stop({ seconds });
        const name = `song ${song}`, file = this.files[song];
        if (!this.mixer.has(name))
        {
            if (file) await this.mixer.load(name, file, { stream: true }).catch(() => this.add(name, SONGS[song]()));
            else { await new Promise(resolve => setTimeout(resolve, 30)); this.add(name, SONGS[song]()); }
        }
        if (this.song === song) this.mixer.music.play(name, { seconds });
    }
}
