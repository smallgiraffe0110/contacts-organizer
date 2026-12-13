// Turns the Contacts snapshot into data/review.json: one row per contact card plus the
// proposals the review page asks you to approve. Reads only; nothing here touches Contacts.
//
// Optional: data/kept.json (a snapshot from the Kept CRM) adds circles and blank-field fills.
// Without it the page is just the list picker, notes-based lists and duplicates.
import fs from "node:fs";
import path from "node:path";
import { loadConfig, root } from "./config.mjs";

const config = loadConfig();
const dataFile = (name) => path.join(root, "data", name);
const read = (name) => JSON.parse(fs.readFileSync(dataFile(name), "utf8"));
const prop = (name) => read(`contacts/${name}.json`);

const AREA_CODES = {
  512: "Austin", 737: "Austin", 502: "Louisville", 859: "Kentucky", 270: "Kentucky",
  214: "Dallas", 469: "Dallas", 972: "Dallas", 713: "Houston", 832: "Houston", 281: "Houston",
  210: "San Antonio", 617: "Boston", 978: "Massachusetts", 203: "Connecticut", 443: "Maryland",
  801: "Utah", 212: "New York", 646: "New York", 917: "New York", 415: "San Francisco",
  650: "Bay Area", 408: "Bay Area", 310: "Los Angeles", 305: "Miami", 904: "Jacksonville", 615: "Nashville",
};

const home = config.homeCity || null;
const homeCodes = new Set(home?.areaCodes || []);
const homeWords = home?.words?.length ? new RegExp(`\\b(${home.words.join("|")})\\b`, "i") : null;
const mentionsHome = (text) => Boolean(homeWords && text && homeWords.test(text));
/** Notes you already use for "where I know them from" → list name. Matched per note line, case-insensitive. */
const noteLists = config.noteLists.map(({ list, startsWith }) => [list, new RegExp(`^${startsWith}\\b`, "i")]);

const norm = (s) => (s || "").toLowerCase().normalize("NFKD").replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, " ").trim();
const digits = (s) => {
  const d = (s || "").replace(/\D/g, "");
  return d.length >= 10 ? d.slice(-10) : d;
};
const areaCode = (phone) => {
  const d = digits(phone);
  return d.length === 10 ? d.slice(0, 3) : null;
};

const ids = prop("id");
const cols = {
  name: prop("name"), first: prop("firstName"), last: prop("lastName"), org: prop("organization"),
  job: prop("jobTitle"), note: prop("note"), birthday: prop("birthDate"), created: prop("creationDate"),
  emails: prop("emails.value"), phones: prop("phones.value"), cities: prop("addresses.city"),
};

const kept = fs.existsSync(dataFile("kept.json")) ? read("kept.json") : { people: [], ids: [], groups: [] };
const keptById = new Map(kept.people.map((p) => [p.id, p]));
const keptByPhone = new Map();
const keptByEmail = new Map();
const keptByName = new Map();
for (const i of kept.ids) {
  if (i.kind === "phone") keptByPhone.set(digits(i.value), i.person_id);
  if (i.kind === "email") keptByEmail.set(i.value.toLowerCase(), i.person_id);
}
for (const p of kept.people) {
  const key = norm(p.name);
  keptByName.set(key, [...(keptByName.get(key) || []), p.id]);
}
const keptGroups = new Map();
for (const g of kept.groups) keptGroups.set(g.person_id, [...(keptGroups.get(g.person_id) || []), g.group]);

const findKept = (c) => {
  for (const p of c.phones) if (keptByPhone.has(digits(p))) return keptById.get(keptByPhone.get(digits(p)));
  for (const e of c.emails) if (keptByEmail.has(e.toLowerCase())) return keptById.get(keptByEmail.get(e.toLowerCase()));
  const byName = keptByName.get(norm(c.name));
  return byName?.length === 1 ? keptById.get(byName[0]) : null;
};

const rows = ids.map((id, i) => {
  const c = {
    id,
    name: cols.name[i] || "(no name)",
    first: cols.first[i], last: cols.last[i], org: cols.org[i], job: cols.job[i],
    note: (cols.note[i] || "").trim(),
    birthday: cols.birthday[i], created: cols.created[i],
    emails: cols.emails[i] || [], phones: cols.phones[i] || [],
    city: (cols.cities[i] || []).find(Boolean) || null,
  };
  const k = findKept(c);
  const keptText = k ? [k.bio, k.notes, k.current_context, k.city].filter(Boolean).join(" ") : "";

  const signs = [];
  const codes = [...new Set(c.phones.map(areaCode).filter(Boolean))];
  if (home) {
    if (codes.some((a) => homeCodes.has(a))) signs.push(`${home.name} number`);
    if (mentionsHome(c.note)) signs.push(`note says ${home.name}`);
    if (mentionsHome(c.city) || mentionsHome(k?.city)) signs.push(`city ${home.name}`);
    if (!signs.length && mentionsHome(keptText)) signs.push(`Kept mentions ${home.name}`);
  }

  const met = [];
  for (const line of c.note.split("\n").map((l) => l.trim())) {
    for (const [list, rx] of noteLists) if (rx.test(line) && !met.includes(list)) met.push(list);
  }

  // Blanks only: a field already on the card is never proposed.
  const fills = [];
  if (k) {
    if (!c.org && k.company) fills.push({ field: "company", value: k.company });
    if (!c.job && k.job_title) fills.push({ field: "job title", value: k.job_title });
    if (!c.birthday && k.birthday_month && k.birthday_day) {
      fills.push({ field: "birthday", value: [k.birthday_year || "", k.birthday_month, k.birthday_day].join("-").replace(/^-/, "--") });
    }
    if (!c.city && k.city) fills.push({ field: "city", value: k.city });
    if (k.bio && !c.note.includes(k.bio)) fills.push({ field: "bio (added under your note)", value: k.bio, defaultOff: true });
  }

  return {
    id: c.id, name: c.name, firstOnly: Boolean(c.first && !c.last),
    phone: c.phones[0] || null,
    area: codes.map((a) => (AREA_CODES[a] ? `${AREA_CODES[a]} ${a}` : a)).join(", "),
    email: c.emails[0] || null,
    note: c.note, org: c.org || null, created: (c.created || "").slice(0, 10),
    signs, met,
    circles: k ? (keptGroups.get(k.id) || []).map((g) => g[0].toUpperCase() + g.slice(1)).sort() : [],
    kept: k ? { status: k.status, priority: k.priority } : null,
    fills,
    phoneKeys: c.phones.map(digits).filter((d) => d.length >= 7),
  };
});

// Possible duplicates: same name, or one number on two cards.
const dupGroups = [];
const seen = new Set();
const addGroup = (reason, key, members) => {
  const idsKey = members.map((m) => m.id).sort().join("|");
  if (members.length < 2 || seen.has(idsKey)) return;
  seen.add(idsKey);
  dupGroups.push({ reason, key, ids: members.map((m) => m.id) });
};
const byName = new Map();
for (const r of rows) if (norm(r.name)) byName.set(norm(r.name), [...(byName.get(norm(r.name)) || []), r]);
for (const members of byName.values()) addGroup("same name", members[0].name, members);
const byPhone = new Map();
for (const r of rows) for (const p of r.phoneKeys) byPhone.set(p, [...(byPhone.get(p) || []), r]);
for (const [key, members] of byPhone) addGroup("same number", key, [...new Set(members)]);

const out = {
  builtAt: new Date().toISOString(),
  title: config.title || "Events",
  intro: config.intro || "Pick who goes on each list.",
  tiers: config.tiers,
  homeCity: home?.name || null,
  hasKept: kept.people.length > 0,
  rows: rows.map(({ phoneKeys, ...r }) => r),
  dupGroups,
  metLists: noteLists.map(([list]) => ({ list, count: rows.filter((r) => r.met.includes(list)).length })).filter((m) => m.count >= 2),
  circleLists: ["Family", "Friends", "Professional"].map((list) => ({ list, count: rows.filter((r) => r.circles.includes(list)).length })).filter((m) => m.count),
};
fs.writeFileSync(dataFile("review.json"), JSON.stringify(out), { mode: 0o600 });
console.log(`rows ${out.rows.length} | ${home ? `${home.name} signs ${rows.filter((r) => r.signs.length).length} | ` : ""}fills ${rows.reduce((n, r) => n + r.fills.length, 0)} | possible duplicates ${dupGroups.length}`);
if (out.metLists.length) console.log("from notes:", out.metLists.map((m) => `${m.list} ${m.count}`).join(", "));
if (out.circleLists.length) console.log("circles:", out.circleLists.map((m) => `${m.list} ${m.count}`).join(", "));
