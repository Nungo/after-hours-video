import raw from "../../data/catalogue.json";
import type { Schedule } from "./time";

export interface Film {
  id: string;
  title: string;
  year: number;
  archiveId: string;
  mp4File: string | null;
  poster: string;
  /** Minutes. 1..180 so a premiere (20:00) never overlaps its repeat (23:00). */
  runtime: number;
  /** Licence as listed on the Archive.org item, shown on the Credits screen. */
  licence: string;
  /** The Archive.org item page: https://archive.org/details/{archiveId}. */
  sourceUrl: string;
}

export interface CursedTape {
  id: string;
  title: string;
  cursed: true;
  src: string | null;
  captions: string;
  /** Seconds. Must be under 45. */
  durationSec: number;
}

export type { Schedule };

export interface Catalogue {
  version: 1;
  films: Film[];
  cursedTape: CursedTape;
  channel13: Schedule;
}

export const MAX_RUNTIME_MIN = 180;
export const MAX_CURSED_SEC = 44;

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

class CatalogueError extends Error {
  constructor(path: string, problem: string) {
    super(`Invalid catalogue: ${path} ${problem}`);
    this.name = "CatalogueError";
  }
}

type Obj = Record<string, unknown>;

function isObj(v: unknown): v is Obj {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function str(o: Obj, key: string, path: string): string {
  const v = o[key];
  if (typeof v !== "string" || v.trim() === "") {
    throw new CatalogueError(`${path}.${key}`, "must be a non-empty string");
  }
  return v;
}

function int(o: Obj, key: string, path: string, min: number, max: number): number {
  const v = o[key];
  if (typeof v !== "number" || !Number.isInteger(v) || v < min || v > max) {
    throw new CatalogueError(`${path}.${key}`, `must be an integer between ${min} and ${max}`);
  }
  return v;
}

function nullableStr(o: Obj, key: string, path: string): string | null {
  const v = o[key];
  if (v === null || v === undefined) return null;
  if (typeof v !== "string" || v.trim() === "") {
    throw new CatalogueError(`${path}.${key}`, "must be a non-empty string or null");
  }
  return v;
}

export function archiveDetailsUrl(archiveId: string): string {
  return `https://archive.org/details/${encodeURIComponent(archiveId)}`;
}

function isValidDateKey(key: string): boolean {
  if (!DATE_KEY.test(key)) return false;
  const [y, m, d] = key.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
}

/** Validates unknown JSON and returns a typed catalogue, or throws with the failing path. */
export function validateCatalogue(input: unknown): Catalogue {
  if (!isObj(input)) throw new CatalogueError("(root)", "must be an object");
  if (input.version !== 1) throw new CatalogueError("version", "must be 1");

  if (!Array.isArray(input.films) || input.films.length === 0) {
    throw new CatalogueError("films", "must be a non-empty array");
  }
  const ids = new Set<string>();
  const films: Film[] = input.films.map((f, i) => {
    const path = `films[${i}]`;
    if (!isObj(f)) throw new CatalogueError(path, "must be an object");
    const id = str(f, "id", path);
    if (ids.has(id)) throw new CatalogueError(`${path}.id`, `"${id}" is used more than once`);
    ids.add(id);
    if (f.cursed !== undefined) {
      throw new CatalogueError(`${path}.cursed`, "is not allowed on films; use cursedTape");
    }
    const archiveId = str(f, "archiveId", path);
    const sourceUrl = str(f, "sourceUrl", path);
    if (sourceUrl !== archiveDetailsUrl(archiveId)) {
      throw new CatalogueError(`${path}.sourceUrl`, `must be ${archiveDetailsUrl(archiveId)}`);
    }
    return {
      id,
      title: str(f, "title", path),
      year: int(f, "year", path, 1888, 2100),
      archiveId,
      mp4File: nullableStr(f, "mp4File", path),
      poster: str(f, "poster", path),
      runtime: int(f, "runtime", path, 1, MAX_RUNTIME_MIN),
      licence: str(f, "licence", path),
      sourceUrl,
    };
  });

  const c = input.cursedTape;
  if (!isObj(c)) throw new CatalogueError("cursedTape", "must be an object");
  if (c.cursed !== true) throw new CatalogueError("cursedTape.cursed", "must be true");
  const cursedId = str(c, "id", "cursedTape");
  if (ids.has(cursedId)) {
    throw new CatalogueError("cursedTape.id", `"${cursedId}" must not also be a film id`);
  }
  const cursedTape: CursedTape = {
    id: cursedId,
    title: str(c, "title", "cursedTape"),
    cursed: true,
    src: nullableStr(c, "src", "cursedTape"),
    captions: str(c, "captions", "cursedTape"),
    durationSec: int(c, "durationSec", "cursedTape", 1, MAX_CURSED_SEC),
  };

  const s = input.channel13;
  if (!isObj(s)) throw new CatalogueError("channel13", "must be an object");
  const epoch = str(s, "epoch", "channel13");
  if (!isValidDateKey(epoch)) {
    throw new CatalogueError("channel13.epoch", "must be a real date in YYYY-MM-DD format");
  }
  if (!Array.isArray(s.rotation) || s.rotation.length === 0) {
    throw new CatalogueError("channel13.rotation", "must be a non-empty array");
  }
  const rotation = s.rotation.map((id, i) => {
    const path = `channel13.rotation[${i}]`;
    if (typeof id !== "string") throw new CatalogueError(path, "must be a string");
    if (id === cursedId) throw new CatalogueError(path, "must not be the cursed tape");
    if (!ids.has(id)) throw new CatalogueError(path, `"${id}" is not a film id`);
    return id;
  });

  return { version: 1, films, cursedTape, channel13: { epoch, rotation } };
}

// Validated once at module load, so a bad catalogue fails `next build` and `next dev`.
const catalogue = validateCatalogue(raw);

export function films(): readonly Film[] {
  return catalogue.films;
}

export function filmById(id: string): Film | undefined {
  return catalogue.films.find((f) => f.id === id);
}

export function cursedTape(): CursedTape {
  return catalogue.cursedTape;
}

export function schedule(): Schedule {
  return catalogue.channel13;
}

/** Runtime in minutes for a rotation id. Throws for unknown ids, which validation rules out. */
export function runtimeOf(id: string): number {
  const film = filmById(id);
  if (!film) throw new Error(`Unknown film id: ${id}`);
  return film.runtime;
}
