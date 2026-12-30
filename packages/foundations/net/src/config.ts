import { INVITE_PARAM } from "@papit/game-network";

/** The one network the signal server sees, games are found through it by their code. */
export const APP = "ahoy";
/** Goes up when an older page can't play with a newer one. */
export const VERSION = 1;
/** The same signal server as the other games. It sleeps when nobody plays, waking takes up to a minute. */
const SIGNAL = "wss://render-webrtc-signal-server.onrender.com";
const LOCAL_SIGNAL_PORT = 3599;
export const TIMING = { hostWait: 60_000, lobbySkip: 12_000, rescan: 10_000, earlyMerge: [400, 1000, 1800, 3000, 5000, 8000, 12_000, 17_000, 23_000], unknownFor: 30_000 };

/** `?signal=`, else a local one while developing, else the hosted one. */
export function signalUrl({ search, hostname }: Location = location) {
    const asked = new URLSearchParams(search).get("signal");
    if (asked) return asked;
    const local = hostname === "localhost" || hostname.endsWith(".local") || /^(127|10|192\.168|172\.(1[6-9]|2\d|3[01]))\.[\d.]+$/.test(hostname);
    return local ? `ws://${hostname}:${LOCAL_SIGNAL_PORT}` : SIGNAL;
}

export const CODE_LENGTH = 4;
/** `@papit/game-network` wants six letters and has no 0 or 1: every digit gets a letter, the end is always the same. */
const LETTERS = "ABCDEFGHJK", TAIL = "22";
export const longCode = (code: string) => [...code].map(digit => LETTERS[Number(digit)]).join("") + TAIL;
export const shortCode = (long: string) => [...long.slice(0, CODE_LENGTH)].map(letter => LETTERS.indexOf(letter)).join("");
export const newCode = () => [...crypto.getRandomValues(new Uint8Array(CODE_LENGTH))].map(byte => byte % 10).join("");

/** The code tidied up, or "" when it isn't one. */
export function cleanCode(text: string | null | undefined) {
    const code = String(text ?? "").replace(/\D/g, "");
    return code.length === CODE_LENGTH ? code : "";
}
/** The code of the link this page was opened with, or "". */
export const invited = (search = location.search) => cleanCode(new URLSearchParams(search).get(INVITE_PARAM));

/** The address with this code in it, or without one. */
export function linkTo(code: string | null, page = location.href) {
    const url = new URL(page);
    url.hash = "";
    if (code) url.searchParams.set(INVITE_PARAM, code);
    else url.searchParams.delete(INVITE_PARAM);
    return url.toString();
}
