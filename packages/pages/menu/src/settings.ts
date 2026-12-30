import type { Size } from "@ahoy/rules";

export type Settings = { name: string; /** 0..1 */ music: number; sound: number; /** less to draw */ plain: boolean; /** bots take their time, or don't */ quick: boolean; size: Size; bots: number };

const KEY = "ahoy:settings", NAMES = ["Solveig", "Magnus", "Edda", "Anker", "Liv", "Sten", "Tyra", "Viggo"];

/** Kept on this device. */
export function loadSettings(): Settings {
    const fresh: Settings = { name: NAMES[Math.floor(Math.random() * NAMES.length)], music: .6, sound: .8, plain: false, quick: false, size: "short", bots: 2 };
    try { return { ...fresh, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") }; }
    catch { return fresh; }
}

export function saveSettings(settings: Settings) {
    try { localStorage.setItem(KEY, JSON.stringify(settings)); }
    catch { /* private mode: it's only for now then */ }
}
