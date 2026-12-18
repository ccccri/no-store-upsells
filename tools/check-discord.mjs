// Downloads the scripts and stylesheets of the current Discord web app and checks that this plugin still fits:
//   - every webpack patch of the plugin file(s) finds its module, applies, and the patched module still parses;
//   - every entry of tools/needs.json (a regex that must match some script or stylesheet) is still true.
// usage: node tools/check-discord.mjs <plugin file>... [--needs tools/needs.json]
// env:   DISCORD_DIR=<dir> reuse a folder of already downloaded files instead of downloading
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const args = process.argv.slice(2);
const needsAt = args.includes("--needs") ? args.splice(args.indexOf("--needs"), 2)[1] : null;
const pluginFiles = args;
if (!pluginFiles.length && !needsAt) { console.error("usage: check-discord.mjs <plugin file>... [--needs needs.json]"); process.exit(2); }

const ORIGIN = "https://discord.com";
const UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";

async function get(url, tries = 3) {
    for (let i = 1; ; i++) {
        try {
            const res = await fetch(url, { headers: { "user-agent": UA } });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            return await res.text();
        } catch (e) {
            if (i >= tries) throw new Error(`${url}: ${e.message}`);
            await new Promise(r => setTimeout(r, 1000 * i));
        }
    }
}

async function download() {
    const html = await get(`${ORIGIN}/app`);
    const build = html.match(/"BUILD_NUMBER":"(\d+)"/)?.[1] ?? "?";
    const urls = [...new Set([...html.matchAll(/(?:src|href)="(\/assets\/[^"]+\.(?:js|css))"/g)].map(m => m[1]))];
    if (urls.length < 20) throw new Error(`Discord's page lists only ${urls.length} files: the page layout changed`);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "discord-"));
    let next = 0;
    await Promise.all(Array.from({ length: 12 }, async () => {
        while (next < urls.length) {
            const url = urls[next++];
            fs.writeFileSync(path.join(dir, path.basename(url)), await get(ORIGIN + url));
        }
    }));
    return { dir, build, count: urls.length };
}

const regex = text => new RegExp(text.slice(1, text.lastIndexOf("/")).replaceAll("\\i", "(?:[A-Za-z_$][\\w$]*)"));
const patches = pluginFiles.flatMap(file => {
    const src = fs.readFileSync(file, "utf8");
    return [...src.matchAll(/find: (.+),\n(?:\s+all: true,\n)?\s+replacement: \{\n\s+match: (.+),\n\s+replace: "(.*)"\n/g)]
        .map(([, find, match, replace]) => ({
            file: path.basename(path.dirname(file)),
            find: find.startsWith("/") ? regex(find) : find.slice(1, -1),
            match: regex(match),
            replace
        }));
});
const needs = needsAt ? JSON.parse(fs.readFileSync(needsAt, "utf8")) : [];

const { dir, build, count } = process.env.DISCORD_DIR
    ? { dir: process.env.DISCORD_DIR, build: "local", count: fs.readdirSync(process.env.DISCORD_DIR).length }
    : await download();
console.log(`Discord build ${build}: ${count} files`);

const files = fs.readdirSync(dir).filter(f => /\.(js|css)$/.test(f));
const read = f => fs.readFileSync(path.join(dir, f), "utf8");
const failures = [];

// webpack modules start like `123456(e,t,n){` inside the chunk's module table
const start = /(?<=[{,])\d{3,7}(?=\([\w$,]*\)\{)/g;
for (const [i, { file, find, match, replace }] of patches.entries()) {
    const label = `patch ${i + 1} (${file}) ${typeof find === "string" ? find : find.source}`.slice(0, 110);
    let found = 0, applied = 0, bad = 0;
    for (const f of files.filter(f => f.endsWith(".js"))) {
        const code = read(f);
        const starts = [...code.matchAll(start)].map(m => m.index);
        starts.forEach((from, k) => {
            const mod = code.slice(from, starts[k + 1] ?? code.length);
            if (!(typeof find === "string" ? mod.includes(find) : find.test(mod))) return;
            found++;
            const patched = mod.replace(match, replace.replaceAll("$self", "self"));
            if (patched === mod) return;
            applied++;
            const factory = patched.slice(patched.indexOf("("), patched.lastIndexOf("}") + 1);
            try { new Function(`(function${factory})`); } catch { if (starts[k + 1] !== undefined) bad++; }
        });
    }
    const ok = found > 0 && applied > 0 && bad === 0;
    console.log(`${ok ? "ok  " : "FAIL"} ${label}: found in ${found} module(s), applied to ${applied}${bad ? `, ${bad} no longer parse` : ""}`);
    if (!ok) failures.push(found === 0 ? `${label}: no module contains the text to patch any more` : applied === 0 ? `${label}: the module is still there but the replacement no longer matches` : `${label}: the patched module is not valid JavaScript`);
}

for (const need of needs) {
    const re = new RegExp(need.pattern);
    const hit = files.filter(f => f.endsWith(need.kind === "css" ? ".css" : ".js")).find(f => re.test(read(f)));
    console.log(`${hit ? "ok  " : "FAIL"} ${need.name}${hit ? ` (${hit})` : ""}`);
    if (!hit) failures.push(`${need.name}: ${need.pattern} matches no ${need.kind} file`);
}

if (failures.length) {
    console.log(`\n${failures.length} problem(s) with Discord build ${build}:\n- ${failures.join("\n- ")}`);
    fs.writeFileSync("discord-check-report.txt", `Discord build ${build}\n\n${failures.map(f => `- ${f}`).join("\n")}\n`);
    process.exit(1);
}
console.log("\nEverything still fits.");
