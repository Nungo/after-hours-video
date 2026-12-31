# 50 films for After Hours Video: a legal shortlist

Status: **proposal, not verified.** The sandbox can't reach Archive.org, so nothing here has been checked against a real item yet. Check each film the same way you checked the first eight: find an Archive.org item that has a licence field and a single MP4 file.

All of these are free to stream in the US for one of three reasons:
- **Pre-1931:** published before 1931, so the US copyright has expired by age. This basis is certain.
- **Not renewed:** commonly listed as US public domain because the copyright was never renewed or the film had no notice. Confirm each one.
- **Creative Commons:** the makers released it under a CC licence (see the modern section at the end).

## The 8 already on the shelf (Horror)
Night of the Living Dead (1968), Carnival of Souls (1962), House on Haunted Hill (1959), White Zombie (1932), The Last Man on Earth (1964), The Bat (1959), The Brain That Wouldn't Die (1962), Attack of the Giant Leeches (1959).

## 42 to add

| Aisle | Title | Year | Basis | Check |
|---|---|---|---|---|
| Horror | The Little Shop of Horrors | 1960 | Not renewed | Several Archive uploads; pick one with a licence field |
| Horror | A Bucket of Blood | 1959 | Not renewed | |
| Horror | The Terror | 1963 | Not renewed | |
| Horror | Dementia 13 | 1963 | Not renewed | |
| Horror | Nosferatu | 1922 | Pre-1931 | Avoid the split-file item you dropped; find a single-file copy |
| Horror | The Cabinet of Dr. Caligari | 1920 | Pre-1931 | Pick an item that has licence information |
| Horror | The Phantom of the Opera | 1925 | Pre-1931 | |
| Horror | Häxan | 1922 | Pre-1931 | |
| Horror | Dr. Jekyll and Mr. Hyde (Barrymore) | 1920 | Pre-1931 | |
| Horror | The Devil Bat | 1940 | Not renewed | |
| Horror | The Corpse Vanishes | 1942 | Not renewed | |
| Horror | The Screaming Skull | 1958 | Not renewed | |
| Horror | The Killer Shrews | 1959 | Not renewed | |
| Horror | The Giant Gila Monster | 1959 | Not renewed | |
| Horror | The Wasp Woman | 1959 | Not renewed | |
| Horror | Tormented | 1960 | Not renewed | |
| Sci-fi & cult | Metropolis | 1927 | Pre-1931 | Avoid versions with a modern score (e.g. the 1984 pop soundtrack) |
| Sci-fi & cult | The Lost World | 1925 | Pre-1931 | |
| Sci-fi & cult | Plan 9 from Outer Space | 1957 | Not renewed | |
| Sci-fi & cult | Robot Monster | 1953 | Not renewed | |
| Sci-fi & cult | Teenagers from Outer Space | 1959 | Not renewed | |
| Sci-fi & cult | Rocketship X-M | 1950 | Not renewed | |
| Sci-fi & cult | Killers from Space | 1954 | Not renewed | |
| Sci-fi & cult | The Amazing Transparent Man | 1960 | Not renewed | |
| Thrillers | Detour | 1945 | Not renewed | |
| Thrillers | D.O.A. | 1950 | Not renewed | |
| Thrillers | The Hitch-Hiker | 1953 | Not renewed | |
| Thrillers | The Stranger | 1946 | Not renewed | |
| Thrillers | Scarlet Street | 1945 | Not renewed | |
| Thrillers | Kansas City Confidential | 1952 | Not renewed | |
| Thrillers | Suddenly | 1954 | Not renewed | |
| Thrillers | Charade | 1963 | Not renewed (no valid notice) | |
| Thrillers | Too Late for Tears | 1949 | Not renewed | The recent restoration may carry its own copyright; use an older transfer |
| Thrillers | The Big Combo | 1955 | Not renewed | |
| Comedy & classics | His Girl Friday | 1940 | Not renewed | |
| Comedy & classics | My Man Godfrey | 1936 | Not renewed | |
| Comedy & classics | Nothing Sacred | 1937 | Not renewed | |
| Comedy & classics | The General | 1926 | Pre-1931 | |
| Comedy & classics | Sherlock Jr. | 1924 | Pre-1931 | |
| Comedy & classics | Safety Last! | 1923 | Pre-1931 | |
| Family | Gulliver's Travels (Fleischer) | 1939 | Not renewed | |
| Family | Santa Claus Conquers the Martians | 1964 | Not renewed | Seasonal |

That gives 24 horror, 8 sci-fi and cult, 10 thrillers, 6 comedy and classics and 2 family: 50 in total. Channel 13 could keep airing only the horror aisle so it stays a horror channel.

## New to the public domain: a real "New Releases" wall

On 1 January 2027, US works from 1931 enter the public domain, including **Dracula**, **Frankenstein** and **Dr. Jekyll and Mr. Hyde** ([Duke Center for the Study of the Public Domain](https://cspd.law.duke.edu/publicdomainday/2027)). A horror video store whose New Releases wall is the films that have just come out of copyright is an authentic hook. Some cautions:
- Use a copy of the original release. Later restorations or added scores (for example the 1999 score written for Dracula) have their own copyright.
- Universal may still protect the monster designs as trademarks. Show the films and their original posters, but don't make a monster face the store's logo.

## Modern, Creative Commons (optional)
- Blender Studio open movies are CC BY, so you can stream them with credit: Sprite Fright (2021, a horror comedy), Tears of Steel, Sintel, Big Buck Bunny, Cosmos Laundromat, Spring, Elephants Dream ([Big Buck Bunny licence](https://peach.blender.org/about/), [Tears of Steel licence](https://mango.blender.org/about/), [Sprite Fright licence](https://studio.blender.org/projects/sprite-fright/pages/about/)). They are 8 to 15-minute shorts, so they suit an "animation festival" tape or Channel 13 filler better than single rentals.
- Sita Sings the Blues (2008, 82 min) is CC0, i.e. public domain ([list of open-source films](https://en.wikipedia.org/wiki/List_of_open-source_films)).

## Not usable
- **Goojara and similar sites.** They host unlicensed copies. A public Vercel site streaming from them invites DMCA takedowns and could get the entry disqualified. Their embeds also break often and come wrapped in malware ads.
- **YouTube uploads of copyrighted films**, even when they look abandoned.
- **Foreign films from 1931 onwards that look public domain.** A 1996 US law (the URAA) restored copyright on many of them.
- **Versions with newer scores, narration or restorations** of otherwise public-domain films. Chaplin's own re-scored versions of The Kid and The Gold Rush are examples, which is why neither is on the list.

## Making 50 work in the app
- **Shelf layout:** the 4×2 shelf was designed for 8 films. 50 needs aisles with hanging signs and a search; see the plan in `assessment-90s-plan.md`.
- **Catalogue file:** `mp4File` can already be left `null`, and the app then looks up the MP4 on Archive.org at play time. Each entry still needs `licence`, `sourceUrl` and `poster`.
- **Faster verification:** I can add `npm run catalogue:check`. You'd run it on your machine, since this sandbox can't reach Archive.org. For each identifier it would print the MP4 file, size, runtime and licence, plus a ready-to-paste catalogue entry.
