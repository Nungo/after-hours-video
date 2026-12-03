/** Minimal WebVTT parsing for the cursed tape's captions: timed text cues, NOTE blocks skipped. */

export interface Cue {
  start: number;
  end: number;
  text: string;
}

const TIMING = /^(\d{2,}:)?(\d{2}):(\d{2})\.(\d{3})\s+-->\s+(\d{2,}:)?(\d{2}):(\d{2})\.(\d{3})/;

function seconds(h: string | undefined, m: string, s: string, ms: string): number {
  return (h ? Number(h.slice(0, -1)) * 3600 : 0) + Number(m) * 60 + Number(s) + Number(ms) / 1000;
}

export function parseVtt(text: string): Cue[] {
  const cues: Cue[] = [];
  for (const block of text.replace(/\r/g, "").split(/\n{2,}/)) {
    const lines = block.split("\n").filter(Boolean);
    const at = lines.findIndex((l) => TIMING.test(l));
    if (at === -1) continue;
    const m = TIMING.exec(lines[at])!;
    cues.push({
      start: seconds(m[1], m[2], m[3], m[4]),
      end: seconds(m[5], m[6], m[7], m[8]),
      text: lines.slice(at + 1).join("\n"),
    });
  }
  return cues;
}

/** Fills {name} and {title} tokens. */
export function fillCues(cues: Cue[], tokens: Record<string, string>): Cue[] {
  return cues.map((c) => ({ ...c, text: c.text.replace(/\{(\w+)\}/g, (all, k: string) => tokens[k] ?? all) }));
}

export function cueAt(cues: Cue[], t: number): Cue | undefined {
  return cues.find((c) => c.start <= t && t < c.end);
}
