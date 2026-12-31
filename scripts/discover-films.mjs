// Finds Archive.org items for candidate films: licence field, a single MP4 that
// covers the whole film, its size and length. Runs in GitHub Actions because the
// development sandbox can't reach Archive.org. Run locally with: node scripts/discover-films.mjs
import { mkdir, writeFile } from "node:fs/promises";

const UA = "after-hours-video-catalogue-check (+https://github.com/Nungo/after-hours-video)";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(url, tries = 4) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json" } });
      if (r.ok) return await r.json();
      if (r.status === 404) return null;
    } catch {}
    await sleep(1200 * (i + 1));
  }
  return null;
}

const C = (aisle, title, year, minutes, opts = {}) => ({ aisle, title, year, minutes, ...opts });
const EXISTING = [
  "Walkingshadows-NightOfTheLivingDeadSmallerFileSize234", "CarnivalOfSouls1962", "HouseOnHauntedHill1959",
  "white_zombie", "TheLastManOnEarth1964_201808", "The_Bat_Vincent_Price", "brain_that_wouldnt_die", "AttackOfTheGiantLeeches",
];

const CANDIDATES = [
  C("horror", "The Little Shop of Horrors", 1960, 72, { must: /1960|corman|nicholson/i }),
  C("horror", "A Bucket of Blood", 1959, 66),
  C("horror", "The Terror", 1963, 81, { must: /1963|karloff|corman|nicholson/i }),
  C("horror", "Dementia 13", 1963, 75),
  C("horror", "Nosferatu", 1922, 94, { not: /herzog|1979|kinski|shadow of the vampire|2024/i }),
  C("horror", "The Cabinet of Dr. Caligari", 1920, 76, { qs: ["Cabinet of Dr. Caligari", "Cabinet of Doctor Caligari", "Das Cabinet des Dr. Caligari"], match: "caligari", not: /2005|remake/i }),
  C("horror", "The Phantom of the Opera", 1925, 93, { qs: ["Phantom of the Opera"], must: /1925|1929|chaney/i }),
  C("horror", "Häxan", 1922, 105, { qs: ["Haxan", "Häxan"], match: "haxan", not: /through the ages|burroughs/i }),
  C("horror", "Dr. Jekyll and Mr. Hyde", 1920, 79, { qs: ["Dr. Jekyll and Mr. Hyde", "Jekyll and Hyde 1920"], match: "jekyll", must: /1920|barrymore/i }),
  C("horror", "The Devil Bat", 1940, 68),
  C("horror", "The Corpse Vanishes", 1942, 64),
  C("horror", "The Screaming Skull", 1958, 68),
  C("horror", "The Killer Shrews", 1959, 69),
  C("horror", "The Giant Gila Monster", 1959, 74),
  C("horror", "The Wasp Woman", 1959, 73, { not: /1995/ }),
  C("horror", "Tormented", 1960, 75, { must: /1960|carlson/i }),
  C("scifi", "Metropolis", 1927, 120, { must: /1927|lang/i, not: /moroder|1984|anime|2001/i }),
  C("scifi", "The Lost World", 1925, 90, { must: /1925/i }),
  C("scifi", "Plan 9 from Outer Space", 1957, 79),
  C("scifi", "Robot Monster", 1953, 66),
  C("scifi", "Teenagers from Outer Space", 1959, 86),
  C("scifi", "Rocketship X-M", 1950, 77, { qs: ["Rocketship X-M", "Rocketship XM"], match: "rocketship" }),
  C("scifi", "Killers from Space", 1954, 71),
  C("scifi", "The Amazing Transparent Man", 1960, 58),
  C("thrillers", "Detour", 1945, 68, { must: /1945|ulmer|neal/i }),
  C("thrillers", "D.O.A.", 1950, 83, { qs: ["D.O.A.", "DOA 1950", "D.O.A"], match: "d o a", must: /1950|o.?brien/i }),
  C("thrillers", "The Hitch-Hiker", 1953, 71, { qs: ["The Hitch-Hiker", "Hitch Hiker 1953", "Hitch-Hiker"], match: "hitch", must: /1953|lupino/i }),
  C("thrillers", "The Stranger", 1946, 95, { must: /1946|welles/i }),
  C("thrillers", "Scarlet Street", 1945, 102),
  C("thrillers", "Kansas City Confidential", 1952, 99),
  C("thrillers", "Suddenly", 1954, 75, { must: /1954|sinatra/i }),
  C("thrillers", "Charade", 1963, 113, { must: /1963|grant|hepburn/i }),
  C("thrillers", "Too Late for Tears", 1949, 99),
  C("thrillers", "The Big Combo", 1955, 89),
  C("comedy", "His Girl Friday", 1940, 92),
  C("comedy", "My Man Godfrey", 1936, 94, { not: /1957/ }),
  C("comedy", "Nothing Sacred", 1937, 77),
  C("comedy", "The General", 1926, 78, { must: /1926|keaton/i }),
  C("comedy", "Sherlock Jr.", 1924, 45, { qs: ["Sherlock Jr", "Sherlock Junior"], match: "sherlock j" }),
  C("comedy", "Safety Last!", 1923, 73, { qs: ["Safety Last"], match: "safety last" }),
  C("family", "Gulliver's Travels", 1939, 76, { qs: ["Gulliver's Travels", "Gullivers Travels"], match: "gulliver", must: /1939|fleischer/i }),
  C("family", "Santa Claus Conquers the Martians", 1964, 81),
  // Backups, used if a first choice has no usable item.
  C("horror", "The Ape", 1940, 62, { must: /1940|karloff/i }),
  C("horror", "Bowery at Midnight", 1942, 61),
  C("horror", "Scared to Death", 1947, 65, { must: /1947|lugosi/i }),
  C("horror", "The Vampire Bat", 1933, 63),
  C("horror", "The Hideous Sun Demon", 1958, 74),
  C("horror", "Beast from Haunted Cave", 1959, 75),
  C("horror", "Creature from the Haunted Sea", 1961, 63),
  C("horror", "Voodoo Man", 1944, 62),
  C("horror", "Bride of the Gorilla", 1951, 70),
  C("horror", "The Man Who Laughs", 1928, 110),
  C("horror", "The Hunchback of Notre Dame", 1923, 110, { must: /1923|chaney/i }),
  C("scifi", "Flight to Mars", 1951, 72),
  C("scifi", "Cat-Women of the Moon", 1953, 64, { qs: ["Cat-Women of the Moon", "Cat Women of the Moon"], match: "women of the moon" }),
  C("scifi", "Phantom from Space", 1953, 73),
  C("scifi", "Destination Moon", 1950, 92),
  C("scifi", "Lost Continent", 1951, 83, { must: /1951|romero/i }),
  C("thrillers", "Quicksand", 1950, 79, { must: /1950|rooney/i }),
  C("thrillers", "Fear in the Night", 1947, 72),
  C("thrillers", "Strange Illusion", 1945, 84),
  C("thrillers", "Bluebeard", 1944, 72, { must: /1944|carradine/i }),
  C("thrillers", "Beat the Devil", 1953, 89),
  C("thrillers", "The Man with the Golden Arm", 1955, 119),
  C("comedy", "Africa Screams", 1949, 79),
  C("comedy", "Road to Bali", 1952, 91),
  C("comedy", "Steamboat Bill, Jr.", 1928, 70, { qs: ["Steamboat Bill Jr", "Steamboat Bill"], match: "steamboat bill" }),
  C("comedy", "Meet John Doe", 1941, 122),
  C("family", "Mr. Bug Goes to Town", 1941, 78, { qs: ["Mr. Bug Goes to Town", "Hoppity Goes to Town"], match: "goes to town" }),
  C("family", "Jack and the Beanstalk", 1952, 78, { must: /1952|abbott|costello/i }),
];

const norm = (s) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const first = (v) => (Array.isArray(v) ? v[0] : v);
const yearOf = (v) => { const y = parseInt(String(first(v) ?? "").slice(0, 4), 10); return Number.isFinite(y) ? y : null; };
function seconds(v) {
  if (v === undefined || v === null || v === "") return null;
  const s = String(first(v)).trim();
  if (/^\d+(\.\d+)?$/.test(s)) return parseFloat(s);
  const m = s.match(/^(\d+):(\d+)(?::(\d+(?:\.\d+)?))?$/);
  if (m) return m[3] !== undefined ? +m[1] * 3600 + +m[2] * 60 + +m[3] : +m[1] * 60 + +m[2];
  const mins = s.match(/(\d+)\s*min/i);
  return mins ? +mins[1] * 60 : null;
}
const LICENCE = /creativecommons\.org\/(publicdomain|licenses)\//i;
const VIDEO = /\.(mp4|avi|mkv|mpe?g|ogv|mov|m4v|wmv|flv|webm|divx)$/i;

async function search(phrase) {
  const q = `title:("${phrase.replace(/"/g, "")}") AND mediatype:(movies)`;
  const url = `https://archive.org/advancedsearch.php?q=${encodeURIComponent(q)}&fl[]=identifier&fl[]=title&fl[]=year&fl[]=date&fl[]=licenseurl&fl[]=downloads&rows=40&sort[]=downloads+desc&output=json`;
  const j = await getJson(url);
  return j?.response?.docs ?? [];
}

async function inspect(id, minutes) {
  const m = await getJson(`https://archive.org/metadata/${encodeURIComponent(id)}`);
  if (!m || !Array.isArray(m.files) || m.is_dark) return null;
  const md = m.metadata ?? {};
  const itemLen = seconds(md.runtime);
  const mp4s = m.files
    .filter((f) => /\.mp4$/i.test(f.name))
    .map((f) => ({ name: f.name, size: Number(f.size || 0), length: seconds(f.length) ?? null, format: f.format ?? "", source: f.source ?? "" }));
  const originals = m.files.filter((f) => f.source === "original" && VIDEO.test(f.name)).length;
  const lo = minutes * 60 * 0.6, hi = minutes * 60 * 1.6;
  const fits = mp4s.filter((f) => (f.length ?? itemLen ?? 0) >= lo && (f.length ?? itemLen ?? 0) <= hi).sort((a, b) => a.size - b.size);
  const pick = fits[0] ?? null;
  return {
    id,
    title: first(md.title) ?? null,
    year: first(md.year) ?? first(md.date) ?? null,
    licenseurl: first(md.licenseurl) ?? null,
    collection: [].concat(md.collection ?? []),
    downloads: Number(m.item?.downloads ?? 0),
    videoOriginals: originals,
    mp4Count: mp4s.length,
    mp4File: pick?.name ?? null,
    mp4SizeMB: pick ? Math.round(pick.size / 1e6) : null,
    mp4LengthMin: pick ? Math.round((pick.length ?? itemLen ?? 0) / 60) : null,
    lengthFromItem: pick ? pick.length === null : null,
  };
}

function scoreOf(c, it) {
  const lic = LICENCE.test(it.licenseurl ?? "");
  const y = yearOf(it.year);
  return (lic ? 1000 : 0) + (it.mp4File ? 400 : 0) + (y && Math.abs(y - c.year) <= 1 ? 100 : 0) + Math.log10(it.downloads + 1) * 20 - (it.videoOriginals > 2 ? 600 : 0);
}

async function discover(c) {
  const docs = new Map();
  for (const phrase of c.qs ?? [c.title]) {
    for (const d of await search(phrase)) if (!docs.has(d.identifier)) docs.set(d.identifier, d);
    await sleep(250);
  }
  const want = norm(c.match ?? c.title).replace(/^the /, "");
  const matched = [...docs.values()].filter((d) => {
    const hay = `${first(d.title)} ${d.identifier} ${first(d.year) ?? ""} ${first(d.date) ?? ""}`;
    if (!norm(first(d.title)).includes(want)) return false;
    if (c.must && !c.must.test(hay)) return false;
    if (c.not && c.not.test(hay)) return false;
    return true;
  });
  matched.sort((a, b) => (LICENCE.test(b.licenseurl ?? "") - LICENCE.test(a.licenseurl ?? "")) || (b.downloads ?? 0) - (a.downloads ?? 0));
  const inspected = [];
  for (const d of matched.slice(0, 8)) {
    const it = await inspect(d.identifier, c.minutes);
    if (it) inspected.push({ ...it, score: Math.round(scoreOf(c, it)) });
    await sleep(200);
  }
  inspected.sort((a, b) => b.score - a.score);
  const usable = inspected.filter((it) => LICENCE.test(it.licenseurl ?? "") && it.mp4File && it.videoOriginals <= 2);
  return { ...c, must: undefined, not: undefined, qs: undefined, found: docs.size, matched: matched.length, chosen: usable[0] ?? null, alternatives: inspected.filter((it) => it !== usable[0]).slice(0, 4) };
}

const results = { generatedAt: new Date().toISOString(), existing: [], candidates: [] };
for (const id of EXISTING) {
  results.existing.push(await inspect(id, 60));
  await sleep(200);
}
for (const c of CANDIDATES) {
  const r = await discover(c);
  results.candidates.push(r);
  const ch = r.chosen;
  console.log(
    ch
      ? `OK   ${c.aisle.padEnd(9)} ${c.title} (${c.year}) -> ${ch.id} | ${ch.licenseurl} | ${ch.mp4File} | ${ch.mp4SizeMB} MB | ${ch.mp4LengthMin} min | ${ch.downloads} dl`
      : `MISS ${c.aisle.padEnd(9)} ${c.title} (${c.year}) | matched ${r.matched} | ${r.alternatives.map((a) => `${a.id}[lic=${a.licenseurl ? "y" : "n"} mp4=${a.mp4File ? "y" : "n"} orig=${a.videoOriginals}]`).join(" ")}`,
  );
}
await mkdir("discovery", { recursive: true });
await writeFile("discovery/films.json", JSON.stringify(results, null, 1));
console.log(`done: ${results.candidates.filter((r) => r.chosen).length}/${results.candidates.length} usable`);
