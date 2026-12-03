# after-hours-video
A haunted video rental store. Rent a tape, make choices, return it by 12pm, or else.

## How to judge this in 2 minutes

The store runs on real time, so the demo clock lets you skip to the good parts. It only moves the store's clock; every rule still applies.

1. **Join.** Type a name at the counter, press **Make my card**, then **Step inside**. Turn on **Sound** in the header if you want the bell and the room tone.
2. **Rent.** Pick any box on the shelf and press **Rent this tape**. It's due back at 12:00 tomorrow.
3. **Play.** Open **Player** and press **Play** (Space also works; F is fullscreen).
4. **Open the demo clock.** Press **For judges: demo clock** at the bottom left of any page (or Shift+Alt+D, or add `?demo=1` to the URL).
5. **Jump to the 20:00 premiere**, then open **Channel 13**: tonight's film is on air, live. Before that, it shows static and a countdown.
6. **Jump past due time.** Your tape is now late. It has turned into the cursed tape, your card gets a LATE stamp, and the shelves are locked until you finish it.
7. **Watch the cursed tape** in the Player. It's 40 seconds, captioned, and has no fast-forward. Don't switch tabs (it pauses and notices), and don't leave the page (it rewinds).
8. **Return it** with **Return tape**. The shelves open again; the LATE stamp stays on your card.

**Back to real time** in the demo panel resets the clock. **Tear up card** on the shelves starts over.

## Credits

Every film streams from the [Internet Archive](https://archive.org). None are stored in this repository. Licences are as listed on each Archive.org item.

| Film | Year | Archive.org | Licence |
|---|---|---|---|
| Night of the Living Dead | 1968 | [Walkingshadows-NightOfTheLivingDeadSmallerFileSize234](https://archive.org/details/Walkingshadows-NightOfTheLivingDeadSmallerFileSize234) | Public Domain |
| Carnival of Souls | 1962 | [CarnivalOfSouls1962](https://archive.org/details/CarnivalOfSouls1962) | CC BY 3.0 (as listed on Archive.org) |
| House on Haunted Hill | 1959 | [HouseOnHauntedHill1959](https://archive.org/details/HouseOnHauntedHill1959) | CC BY 3.0 (as listed on Archive.org) |
| White Zombie | 1932 | [white_zombie](https://archive.org/details/white_zombie) | Public Domain |
| The Last Man on Earth | 1964 | [TheLastManOnEarth1964_201808](https://archive.org/details/TheLastManOnEarth1964_201808) | Public Domain Mark 1.0 |
| The Bat | 1959 | [The_Bat_Vincent_Price](https://archive.org/details/The_Bat_Vincent_Price) | Public Domain |
| The Brain That Wouldn't Die | 1962 | [brain_that_wouldnt_die](https://archive.org/details/brain_that_wouldnt_die) | Public Domain |
| Attack of the Giant Leeches | 1959 | [AttackOfTheGiantLeeches](https://archive.org/details/AttackOfTheGiantLeeches) | Public Domain |

The cursed tape is original work made for After Hours Video.

### Audio

All sounds are from [Pixabay](https://pixabay.com), used under the [Pixabay Content License](https://pixabay.com/service/license-summary/). Sound is off until you turn it on.

| File | Used for | Credit |
|---|---|---|
| `public/media/audio/ambience.mp3` | Store ambience loop | Music by kaveesha Senanayake (lofidreams), Pixabay |
| `public/media/audio/tape-in.mp3` | Tape going into the deck | Sound effect by EdR, Pixabay |
| `public/media/audio/tape-out.mp3` | Tape coming out of the deck | Sound effect by EdR, Pixabay |
| `public/media/audio/door-bell.mp3` | Door bell when you step inside | Seiban Cuadrado, Pixabay |
| `public/media/audio/tv-static.mp3` | Channel 13 static while off air | Monume, Pixabay |
| `public/media/audio/music-box.mp3` | Music box under the cursed tape | Nikita Kondrashev (leberch), Pixabay |

The app plays silently if any of these files is missing.

Fonts: [Anton](https://fonts.google.com/specimen/Anton), [VT323](https://fonts.google.com/specimen/VT323) and [Caveat](https://fonts.google.com/specimen/Caveat) and [Courier Prime](https://fonts.google.com/specimen/Courier+Prime), under the SIL Open Font License, self-hosted via Fontsource.

The same list is shown in the app at `/credits`, generated from `data/catalogue.json`.
