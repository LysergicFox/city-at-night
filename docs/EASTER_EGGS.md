# Easter eggs

**Spoilers.** Every easter egg in the city: where it is, how to trigger it and what happens.

The counter in the bottom-left corner (top-right on phones, beside the speaker button) counts the ones a visitor has found. Click it to see the list: found eggs show their name, the rest show `???`. Progress is kept in the browser's `localStorage` (`city-eggs`), so it survives between visits. The list has a two-click **Reset**.

The counter only shows with the 3D city (high and medium quality tiers), since every egg lives there.

## Counted eggs

Every egg works with the sound off: each one also changes something on screen, usually a small floating Japanese word.

| # | Name (in the list) | Where | How | What happens | Id |
|---|---|---|---|---|---|
| 1 | Tune the radio | Izakaya, red radio on the pass ledge behind the counter | Click the radio | Cycles 夜行FM 88.4 (lo-fi) → ネオンFM 76.1 (city pop) → 静FM 81.3 (ambient) → off. The dot-matrix screen shows the station and a moving level meter, or a clock when off. The music plays from the radio and is muffled from upstairs. | `radio` |
| 2 | Channel surfing | Izakaya, either TV hanging over the counter | Click a TV | A burst of static, then the next channel: rain forecast (今夜の天気) → cat cam → colour bars (信号なし) → back to its own picture. | `tv` |
| 3 | Cat cam | Izakaya TVs | Flick a TV to its second channel | "ねこカメラ": a live feed of the loft cat on its cushion (breathing, blinking, tail swishing). | `catcam` |
| 4 | Make a call | Izakaya, mustard phone on the counter | Click the phone | Pick-up click, dial tone, a number dialled, ringing (「プルルル…」), then someone answers: 「もしもし？」. Click again mid-call to hang up (「ガチャ」). | `phone` |
| 5 | Buy a meal ticket | Izakaya, ticket machine by the door | Click a tile on the machine's 3D screen (the panel's buttons don't count) | A ticket prints from the slot, with a beep and printer whirr. | `ticket` |
| 6 | Say hi to the cat | Study loft, the cat on its cushion | Click the cat | It meows (にゃ〜, にゃっ, ニャー, みゃ〜, にゃ？) and head-butts. | `cat` |
| 7 | Make the cat purr | Study loft | Click the cat six times | Every sixth click it purrs instead: 「ゴロゴロ…」. | `purr` |
| 8 | Lights out | Study loft, desk lamp | Click the lamp | Switches it off or on: its glow, light, beam and the pool of light on the desk. | `lamp` |
| 9 | Paper lantern | Study loft, paper lantern hanging over the cat | Click the lantern | Switches it off or on, and the room's light dims with it. | `lantern` |
| 10 | Drop the needle | Study loft, record cabinet under the stats board on the back wall | Click the cabinet | Plays (or stops) a jazz trio record with vinyl crackle. The disc spins up and slows down. A 「♪」 pops up. | `record` |
| 11 | Midnight snack | Study loft, mini fridge left of the stats board | Click the fridge | The door seal lets go, then a can opens: 「プシュッ！」 (or 「ラムネ！」, 「お茶〜」). | `fridge` |
| 12 | Thirsty? | Street, any vending machine (main street fillers, the night market) | Click a vending machine | Button chime, a can drops, 「ガコン！」. | `vending` |
| 13 | Honk! | Street, a moving car on the cross street | Click a car | It toots its horn: 「プップー」 (a scooter goes 「ピッ」). | `honk` |

Hotspots inside the Japanese building only respond while you're on its page, so they can't be clicked through the walls from the street.

## Not counted (ambient touches)

These need no click, so they aren't in the counter:

- **Thunder** after each lightning flash in the sky (cinematic pass only).
- **A distant ambulance** ("pii-poo") every minute or two, drifting past.
- **A level crossing** far off, then a train rumbling through, every few minutes.
- **Cars swishing past** on the wet road at street level. The cross-street traffic also has engine hum and tyre hiss at each car.
- **The loft fridge** hums if you stand close (clicking it is egg 11).
- **The radio downstairs** and **the record upstairs** are muffled when you're on the other floor.

## Adding an egg

1. Add it to `EGGS` in [src/lib/eggs.ts](../src/lib/eggs.ts) (id, name, where).
2. Call `discover('<id>')` where it's triggered (the toys are in [src/components/city/japaneseToys.tsx](../src/components/city/japaneseToys.tsx) and [src/components/city/street.tsx](../src/components/city/street.tsx)).
3. Add a row to the table above.

The counter's total comes from `EGGS`, so it updates by itself.

## Where the code lives

| What | File |
|---|---|
| Egg list, found state, `discover()` | `src/lib/eggs.ts` |
| Counter, found list, toast | `src/components/Hud.astro` |
| Toy state, hotspots, popups, positional sound | `src/components/city/toys.tsx` |
| Izakaya and loft toys | `src/components/city/japaneseToys.tsx` |
| Vending machines, car horns, engine sounds | `src/components/city/street.tsx` |
| Ticket machine | `src/components/city/JapaneseBuilding.tsx` |
| Sound effects, music, ambience | `src/lib/sound/` |
