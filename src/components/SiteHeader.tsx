"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useNewMessages } from "./AnsweringMachine";
import { SoundToggle } from "./SoundProvider";
import { useStore } from "./StoreProvider";

const LINKS = [
  { href: "/", label: "Shelves" },
  { href: "/tape", label: "Player" },
  { href: "/channel-13", label: "Channel 13" },
  { href: "/credits", label: "Credits" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const { state, now } = useStore();
  // The answering machine is at home, next to the player: a blinking dot says the store has called.
  const calls = useNewMessages(state, now).length;
  return (
    <header className="relative px-4 pt-2 pb-2 sm:px-8 md:pt-3 md:pb-4">
      <div className="tube-light mx-auto mb-3 w-2/3 max-w-xl md:mb-5" aria-hidden="true" />
      <div className="mx-auto flex max-w-6xl flex-wrap items-end justify-between gap-x-8 gap-y-1.5 md:gap-y-2">
        <Link href="/" className="group no-underline">
          <span className="sign-glow block font-sign text-3xl leading-none tracking-[0.06em] uppercase md:text-5xl">
            After Hours Video
          </span>
          <span className="mt-1 hidden text-base tracking-[0.35em] text-tube-dim uppercase md:block">
            Open late &middot; Rentals &middot; Channel 13
          </span>
        </Link>
        <div className="flex w-full flex-wrap items-center justify-between gap-x-6 gap-y-3 md:w-auto md:justify-start">
        <nav aria-label="Store">
          <ul className="flex flex-wrap gap-x-3.5 gap-y-1 text-base tracking-[0.1em] uppercase md:gap-x-5 md:text-lg md:tracking-[0.2em]">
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
                    {href === "/tape" && calls > 0 && (
                      <>
                        <span className="nav-dot" aria-hidden="true" />
                        <span className="sr-only"> ({calls} new message{calls === 1 ? "" : "s"})</span>
                      </>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <span className="absolute top-[20px] right-4 md:static">
          <SoundToggle />
        </span>
        </div>
      </div>
    </header>
  );
}
