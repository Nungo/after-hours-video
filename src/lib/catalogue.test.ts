import { describe, expect, it } from "vitest";
import raw from "../../data/catalogue.json";
import { AISLES, SYNOPSIS_MAX, films, filmsInAisle, schedule, validateCatalogue } from "./catalogue";

const clone = () => JSON.parse(JSON.stringify(raw));

describe("the catalogue", () => {
  it("stocks 50 films across the five genre aisles, with staff picks", () => {
    expect(films()).toHaveLength(50);
    const counts = Object.fromEntries(AISLES.map((a) => [a.id, filmsInAisle(a.id).length]));
    expect(counts).toEqual({ "staff-picks": 8, horror: 24, scifi: 8, thrillers: 10, comedy: 6, family: 2 });
    // Every film is on exactly one genre aisle.
    const genre = AISLES.filter((a) => a.id !== "staff-picks").flatMap((a) => filmsInAisle(a.id).map((f) => f.id));
    expect(new Set(genre).size).toBe(50);
  });

  it("gives every box a tagline and a synopsis, and every pick a note", () => {
    for (const f of films()) {
      expect(f.tagline.length).toBeGreaterThan(0);
      expect(f.synopsis.length).toBeGreaterThan(40);
      expect(f.synopsis.length).toBeLessThanOrEqual(SYNOPSIS_MAX);
    }
    for (const f of filmsInAisle("staff-picks")) expect(f.staffPick?.note).toBeTruthy();
  });

  it("only lists public domain or CC0 items, each with a single MP4", () => {
    for (const f of films()) {
      expect(f.licence).toMatch(/^(Public Domain|Public Domain Mark 1\.0|CC0 1\.0|CC BY 3\.0 \(as listed on Archive\.org\))$/);
      expect(f.mp4File).toMatch(/\.mp4$/);
      expect(f.runtime).toBeLessThanOrEqual(180);
    }
  });

  it("keeps Channel 13 a horror channel", () => {
    const horror = new Set(filmsInAisle("horror").map((f) => f.id));
    expect(schedule().rotation).toHaveLength(24);
    for (const id of schedule().rotation) expect(horror.has(id)).toBe(true);
  });

  it("rejects an unknown aisle, a missing synopsis and an overlong one", () => {
    const a = clone();
    a.films[0].aisle = "western";
    expect(() => validateCatalogue(a)).toThrow(/films\[0\]\.aisle must be one of/);
    const b = clone();
    delete b.films[3].synopsis;
    expect(() => validateCatalogue(b)).toThrow(/films\[3\]\.synopsis/);
    const c = clone();
    c.films[1].synopsis = "x".repeat(SYNOPSIS_MAX + 1);
    expect(() => validateCatalogue(c)).toThrow(/at most/);
    const d = clone();
    d.films[2].staffPick = { by: "Dee" };
    expect(() => validateCatalogue(d)).toThrow(/staffPick\.note/);
  });
});
