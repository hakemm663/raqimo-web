// Checks plugins/raqimo and writes one ZIP for the Claude directory and one for ChatGPT.
// One folder serves both apps: Claude reads .claude-plugin/plugin.json and .mcp.json, ChatGPT reads plugin.json and mcp.json.
// Raise the version in both for every release. The README is the text of the listing in Claude's directory.
// Limits: https://developers.openai.com/plugins/deploy/submission and https://claude.com/docs/plugins/pre-submission-checklist
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { resolve } from "node:path";

const dir = "plugins/raqimo";
const json = (f) => JSON.parse(readFileSync(`${dir}/${f}`, "utf8"));
const claude = json(".claude-plugin/plugin.json"), gpt = json("plugin.json");
const openai = gpt.extensions["com.openai"], face = openai.interface, cases = openai.review.test_cases;
const skills = readdirSync(`${dir}/skills`);
const url = json(".mcp.json").mcpServers.raqimo.url;
const must = [
  ["the two versions are the same", claude.version === gpt.version],
  ["the two server addresses are the same", url === json("mcp.json").mcpServers.raqimo.url],
  ["displayName has at most 30 characters", face.displayName.length <= 30],
  ["shortDescription has at most 30 characters", face.shortDescription.length <= 30],
  ["longDescription has at most 4000 characters", face.longDescription.length <= 4000],
  ["at most 3 prompts of 128 characters", face.defaultPrompt.length <= 3 && face.defaultPrompt.every((p) => p.length <= 128)],
  ["every link is https", [face.websiteURL, face.supportURL, face.privacyPolicyURL, face.termsOfServiceURL].every((u) => u.startsWith("https://"))],
  ["5 positive and 3 negative test cases", cases.positive.length === 5 && cases.negative.length === 3],
  ["the icon exists", existsSync(resolve(dir, face.logo))],
  ["every skill has its folder's name", skills.every((s) => readFileSync(`${dir}/skills/${s}/SKILL.md`, "utf8").startsWith(`---\nname: ${s}\ndescription: `))],
];
const bad = must.filter(([, ok]) => !ok).map(([what]) => what);
if (bad.length) { console.error(`Not built. These are not true: ${bad.join("; ")}`); process.exit(1); }

const out = resolve("build/plugins");
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const zip = (name, files) => execFileSync("zip", ["-rqX", `${out}/${name}`, ...files, "-x", "*.DS_Store"], { cwd: dir });
zip(`raqimo-claude-${claude.version}.zip`, [".claude-plugin", ".mcp.json", "skills", "assets", "README.md", "LICENSE"]);
zip(`raqimo-chatgpt-${gpt.version}.zip`, ["plugin.json", "mcp.json", "skills", "assets", "LICENSE"]);
console.log(`Checked ${must.length} rules. Written: ${readdirSync(out).map((f) => `build/plugins/${f}`).join(", ")}`);
