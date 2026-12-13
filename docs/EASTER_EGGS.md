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
| 12 | Open every jar | Kinoko-dō, the jar wall behind the counter | Click each of the nine labelled jars on the shelves (the panel's cards don't count) | Each jar slides out with a clink, shows its Japanese name and opens its card in the panel. The egg comes with the ninth. | `jars` |
| 13 | Brew a tonic | Kinoko-dō, the tonic brewer by the door | Press a goal button on the 3D machine (the panel's buttons don't count) | The screen shows the goal (集中, 免疫, 活力, 安眠, 心臓), the globe glows its colour and bubbles, and a card prints listing the matching mushrooms with their evidence ratings. | `tonic` |
| 14 | Poke the puffball | Kinoko-dō, the giant puffball on the jar wall's ledge | Click the puffball | It squashes and springs back, and a cloud of spores puffs out: 「ぽふっ」. | `puffball` |
| 15 | Not yet… | Kinoko-dō, the mushroom-covered portal on the left wall | Click the portal | Its swirl speeds up and brightens with a whoosh, then 「まだ… not yet」. (It opens in phase 2.) | `portal` |
| 16 | First flush | Grow farm, station 04: the fruiting tent | Click all six blocks in the tent | Each one grows a golden oyster cluster out of its cut (「ぽこっ」); the sixth brings 「初収穫！ First flush!」. Clicking a grown cluster harvests it (+ grams). | `flush` |
| 17 | The golden mushroom | Grow farm, the floor in the front right corner past the racks | Click the tiny glowing gold mushroom | It spins with a run of bells: 「金のきのこ！」. | `golden` |
| 18 | Thirsty? | Street, any vending machine (main street fillers, the night market) | Click a vending machine | Button chime, a can drops, 「ガコン！」. | `vending` |
| 19 | Honk! | Street, a moving car on the cross street | Click a car | It toots its horn: 「プップー」 (a scooter goes 「ピッ」). | `honk` |

Hotspots inside the Japanese building and Kinoko-dō only respond while you're on their pages, so they can't be clicked through the walls from the street.

## Not counted (ambient touches)

These need no click, so they aren't in the counter:

- **Thunder** after each lightning flash in the sky (cinematic pass only).
- **A distant ambulance** ("pii-poo") every minute or two, drifting past.
- **A level crossing** far off, then a train rumbling through, every few minutes.
- **Cars swishing past** on the wet road at street level. The cross-street traffic also has engine hum and tyre hiss at each car.
- **The loft fridge** hums if you stand close (clicking it is egg 11).
- **The radio downstairs** and **the record upstairs** are muffled when you're on the other floor.
- **Kinoko-dō:** the tonic globe bubbles, the portal hums, and the farm has a humidifier's hiss, an extractor fan and the odd drip.
- **The species on the farm racks** flush with a puff of coloured spores and open their card when clicked. There is no egg for these.

## Adding an egg

1. Add it to `EGGS` in [src/lib/eggs.ts](../src/lib/eggs.ts) (id, name, where).
2. Call `discover('<id>')` where it's triggered (the toys are in [src/components/city/japaneseToys.tsx](../src/components/city/japaneseToys.tsx), [src/components/city/KinokoBuilding.tsx](../src/components/city/KinokoBuilding.tsx) and [src/components/city/street.tsx](../src/components/city/street.tsx)).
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
| Kinoko-dō eggs (jars, tonic, puffball, portal, flush, golden mushroom) | `src/components/city/KinokoBuilding.tsx` |
| Sound effects, music, ambience | `src/lib/sound/` |
