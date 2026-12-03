"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Player (task 11) and Channel 13 (task 12) join this list when they exist.
const LINKS = [
  { href: "/", label: "Shelves" },
  { href: "/credits", label: "Credits" },
];

export function SiteHeader() {
  const pathname = usePathname();
  return (
    <header className="relative px-4 pt-3 pb-4 sm:px-8">
      <div className="tube-light mx-auto mb-5 w-2/3 max-w-xl" aria-hidden="true" />
      <div className="mx-auto flex max-w-6xl flex-wrap items-end justify-between gap-x-8 gap-y-2">
        <Link href="/" className="group no-underline">
          <span className="sign-glow block font-sign text-4xl leading-none tracking-[0.06em] uppercase sm:text-5xl">
            After Hours Video
          </span>
          <span className="mt-1 block text-base tracking-[0.2em] text-tube-dim uppercase sm:tracking-[0.35em]">
            Open late &middot; Rentals &middot; Channel 13
          </span>
        </Link>
        <nav aria-label="Store">
          <ul className="flex gap-5 text-lg tracking-[0.2em] uppercase">
            {LINKS.map(({ href, label }) => {
              const current = pathname === href;
              return (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={current ? "page" : undefined}
                    className={
                      current
                        ? "text-tube underline decoration-2 underline-offset-8"
                        : "text-tube-dim underline-offset-8 hover:text-tube hover:underline"
                    }
                  >
                    {label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </header>
  );
}
