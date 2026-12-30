// papit's static maps assets for scripts, not for css: `/fonts/x` has to become `/<base>/public/fonts/x` there
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const docs = join(dirname(fileURLToPath(import.meta.url)), "../docs"), base = process.argv[2] ?? "/";
for (const name of readdirSync(docs, { recursive: true }).map(String))
{
    if (!name.endsWith(".css")) continue;
    const file = join(docs, name), css = readFileSync(file, "utf-8"), fixed = css.replace(/url\((["']?)\/fonts\//g, `url($1${base}public/fonts/`);
    if (fixed !== css) writeFileSync(file, fixed);
}
