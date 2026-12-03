import type { Metadata } from "next";
import { films } from "@/lib/catalogue";

export const metadata: Metadata = { title: "Credits · After Hours Video" };

/** End credits: every film, where it comes from, and the licence it is shared under. */
export default function Credits() {
  return (
    <div className="mx-auto w-full max-w-2xl px-4 pt-6 pb-24 text-center sm:px-8">
      <h1 className="font-sign text-4xl tracking-[0.12em] uppercase">Credits</h1>
      <p className="mt-3 text-tube-dim">
        Every film on the shelf streams from the Internet Archive. None of them are stored here.
      </p>

      <ol className="mt-12 flex flex-col gap-10">
        {films().map((film) => (
          <li key={film.id}>
            <h2 className="osd-bleed text-2xl tracking-[0.2em] uppercase">
              {film.title} <span className="text-tube-dim">({film.year})</span>
            </h2>
            <p className="mt-1 text-lg text-tube-dim">Licence: {film.licence}</p>
            <p className="mt-1 text-lg break-all">
              <a
                href={film.sourceUrl}
                rel="noopener noreferrer"
                target="_blank"
                className="text-crt-amber underline underline-offset-4 hover:text-tube"
              >
                {film.sourceUrl.replace("https://", "")}
                <span className="sr-only"> ({film.title} on the Internet Archive, opens in a new tab)</span>
              </a>
            </p>
          </li>
        ))}
      </ol>

      <div className="mx-auto mt-16 h-px w-24 bg-panel-edge" aria-hidden="true" />

      <section className="mt-12 flex flex-col gap-3 text-lg text-tube-dim" aria-label="Other credits">
        <p>The cursed tape is original work made for After Hours Video.</p>
        <p>Type: Anton, VT323, Caveat and Courier Prime, under the SIL Open Font License.</p>
        <p className="mt-6 tracking-[0.3em] text-tube uppercase">Be kind. Rewind.</p>
      </section>
    </div>
  );
}
