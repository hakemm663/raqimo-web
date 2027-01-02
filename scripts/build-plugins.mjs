// Checks the two plugins and writes one ZIP for the Claude directory and one for ChatGPT.
// plugins/raqimo is the Claude plugin. Claude's directory refuses other apps' files in it, so ChatGPT's own files are in
// plugins/raqimo-chatgpt. The skills and the licence are shared: they are kept in plugins/raqimo and copied into both.
// Raise the version in both for every release. The README is the text of the listing in Claude's directory.
// Limits: https://developers.openai.com/plugins/deploy/submission and https://claude.com/docs/plugins/pre-submission-checklist
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { resolve } from "node:path";

const dir = "plugins/raqimo", gptDir = "plugins/raqimo-chatgpt";
const json = (f) => JSON.parse(readFileSync(f, "utf8"));
const claude = json(`${dir}/.claude-plugin/plugin.json`), gpt = json(`${gptDir}/plugin.json`);
const openai = gpt.extensions["com.openai"], face = openai.interface, cases = openai.review.test_cases;
const skills = readdirSync(`${dir}/skills`);
const url = json(`${dir}/.mcp.json`).mcpServers.raqimo.url;
const must = [
  ["the two versions are the same", claude.version === gpt.version],
  ["the two server addresses are the same", url === json(`${gptDir}/mcp.json`).mcpServers.raqimo.url],
  ["displayName has at most 30 characters", face.displayName.length <= 30],
  ["shortDescription has at most 30 characters", face.shortDescription.length <= 30],
  ["longDescription has at most 4000 characters", face.longDescription.length <= 4000],
  ["at most 3 prompts of 128 characters", face.defaultPrompt.length <= 3 && face.defaultPrompt.every((p) => p.length <= 128)],
  ["every link is https", [face.websiteURL, face.supportURL, face.privacyPolicyURL, face.termsOfServiceURL].every((u) => u.startsWith("https://"))],
  ["5 positive and 3 negative test cases", cases.positive.length === 5 && cases.negative.length === 3],
  ["both icons exist", existsSync(resolve(gptDir, face.logo)) && existsSync(resolve(dir, claude.icon))],
  ["the Claude folder holds only Claude's files", readdirSync(dir).every((f) => [".DS_Store", ".claude-plugin", ".mcp.json", "LICENSE", "README.md", "skills"].includes(f))],
  ["every skill has its folder's name", skills.every((s) => readFileSync(`${dir}/skills/${s}/SKILL.md`, "utf8").startsWith(`---\nname: ${s}\ndescription: `))],
];
const bad = must.filter(([, ok]) => !ok).map(([what]) => what);
if (bad.length) { console.error(`Not built. These are not true: ${bad.join("; ")}`); process.exit(1); }

const out = resolve("build/plugins");
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const zip = (name, from, files) => execFileSync("zip", ["-rqX", `${out}/${name}`, ...files, "-x", "*.DS_Store"], { cwd: from });
zip(`raqimo-claude-${claude.version}.zip`, dir, [".claude-plugin", ".mcp.json", "skills", "README.md", "LICENSE"]);
const both = `${out}/chatgpt`;
cpSync(gptDir, both, { recursive: true });
for (const f of ["skills", "LICENSE"]) cpSync(`${dir}/${f}`, `${both}/${f}`, { recursive: true });
zip(`raqimo-chatgpt-${gpt.version}.zip`, both, ["plugin.json", "mcp.json", "skills", "assets", "LICENSE"]);
rmSync(both, { recursive: true });
console.log(`Checked ${must.length} rules. Written: ${readdirSync(out).map((f) => `build/plugins/${f}`).join(", ")}`);
