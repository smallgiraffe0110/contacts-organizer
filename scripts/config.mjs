// Loads settings: data/config.json (your private copy, git-ignored) if it exists, else config.json.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

export const loadConfig = () => {
  const own = path.join(root, "data", "config.json");
  const file = fs.existsSync(own) ? own : path.join(root, "config.json");
  const config = JSON.parse(fs.readFileSync(file, "utf8"));
  const keys = new Set();
  const lists = new Set();
  if (!Array.isArray(config.tiers) || !config.tiers.length || config.tiers.length > 9) {
    throw new Error(`${file}: "tiers" needs 1 to 9 entries`);
  }
  for (const tier of config.tiers) {
    if (!tier.key || !tier.label || !tier.list) throw new Error(`${file}: every tier needs key, label and list`);
    if (keys.has(tier.key) || lists.has(tier.list)) throw new Error(`${file}: tier keys and list names must be unique`);
    keys.add(tier.key);
    lists.add(tier.list);
  }
  return { noteLists: [], ...config };
};
