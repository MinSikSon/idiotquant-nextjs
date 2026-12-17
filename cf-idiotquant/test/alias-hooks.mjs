
import { existsSync, statSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function pick(base) {
    for (const candidate of [base, `${base}.ts`, path.join(base, "index.ts")]) {
        if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
    }
    return null;
}

export async function resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
        const found = pick(path.join(ROOT, specifier.slice(2)));
        if (found) return { url: pathToFileURL(found).href, shortCircuit: true };
        return nextResolve(specifier, context);
    }

    const parent = context.parentURL;
    if (specifier.startsWith(".") && parent?.startsWith("file:") && !parent.includes("/node_modules/")) {
        const found = pick(path.resolve(path.dirname(fileURLToPath(parent)), specifier));
        if (found) return { url: pathToFileURL(found).href, shortCircuit: true };
    }

    return nextResolve(specifier, context);
}
