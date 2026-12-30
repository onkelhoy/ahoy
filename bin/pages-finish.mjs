// what papit's static leaves: asset paths in css, and a version, so nobody plays with old files from their cache
import { execSync } from "node:child_process";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), ".."), docs = join(root, "docs"), base = process.argv[2] ?? "/";
const commit = execSync("git rev-parse --short HEAD", { cwd: root }).toString().trim(), stamp = Date.now().toString(36), version = `${new Date().toISOString().slice(0, 16).replace("T", " ")} ${commit}`, tag = `?v=${stamp}`;
const change = (file, edit) => { const old = readFileSync(file, "utf-8"), text = edit(old); if (text !== old) writeFileSync(file, text); };

for (const name of readdirSync(docs, { recursive: true }).map(String)) if (name.endsWith(".css")) change(join(docs, name), css => css
    .replace(/url\((["']?)\/fonts\//g, `url($1${base}public/fonts/`)
    .replace(/(@import\s+(?:url\()?["'][^"']+\.css)(["'])/g, `$1${tag}$2`));
change(join(docs, "index.html"), html => html
    .replace(/<script type="importmap">.*?<\/script>/s, map => map.replace(/\.js"/g, `.js${tag}"`))
    .replace(/((?:src|href)="[^"?]*\.(?:js|css))"/g, `$1${tag}"`)
    .replace("</title>", `</title><meta name="version" content="${version}">`));
console.log("version", version);
