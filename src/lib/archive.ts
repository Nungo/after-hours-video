/** Where a film streams from on the Internet Archive. Films are never stored in this repo. */
import type { Film } from "./catalogue";

const enc = encodeURIComponent;

/** Direct MP4 download URL. Each path segment is encoded (some file names have spaces and brackets). */
export function mp4Url(archiveId: string, file: string): string {
  return `https://archive.org/download/${enc(archiveId)}/${file.split("/").map(enc).join("/")}`;
}

export function embedUrl(archiveId: string): string {
  return `https://archive.org/embed/${enc(archiveId)}`;
}

interface ArchiveFile {
  name?: string;
  format?: string;
  size?: string;
}

/**
 * The film's MP4: the catalogue's `mp4File` if set, otherwise the smallest
 * MP4 listed in the item's metadata. Null if none can be found, in which case
 * callers fall back to the Archive.org embed.
 */
export async function resolveMp4(film: Film, signal?: AbortSignal): Promise<string | null> {
  if (film.mp4File) return mp4Url(film.archiveId, film.mp4File);
  try {
    const res = await fetch(`https://archive.org/metadata/${enc(film.archiveId)}`, { signal });
    if (!res.ok) return null;
    const data = (await res.json()) as { files?: ArchiveFile[] };
    const mp4s = (data.files ?? []).filter((f) => f.name?.toLowerCase().endsWith(".mp4"));
    if (mp4s.length === 0) return null;
    mp4s.sort((a, b) => Number(a.size ?? Infinity) - Number(b.size ?? Infinity));
    return mp4Url(film.archiveId, mp4s[0].name!);
  } catch {
    return null;
  }
}
