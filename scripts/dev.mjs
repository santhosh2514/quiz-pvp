// Runs the game server (Wrangler, port 8787) and the pages (Vite, port 5173) together.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
mkdirSync("dist", { recursive: true }); // Wrangler insists that the built pages' folder exists
// Windows can't open the local database in very deep folders. STATE_DIR moves it somewhere shorter.
const state = process.env.STATE_DIR ? ["--persist-to", process.env.STATE_DIR] : [];
const run = (file, ...args) => spawn(process.execPath, [file, ...args], { stdio: ["ignore", "inherit", "inherit"] });
// Without --host, Wrangler acts as the live address in wrangler.jsonc, which turns the test sign-in off.
const children = [
  run("node_modules/wrangler/bin/wrangler.js", "dev", "--port", "8787", "--host", "localhost:5173", "--show-interactive-dev-session=false", ...state),
  run("node_modules/vite/bin/vite.js"),
];
const stop = () => { for (const child of children) child.kill(); };
for (const child of children) child.on("exit", (code) => { stop(); process.exitCode ||= code ?? 0; });
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
