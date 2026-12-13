<img src="tools/icon.svg" align="right" width="88" alt="">

# Crystal Cavern

A first-person mining game set in ten glowing caves. Shatter towering crystals, chase hundreds of loose gems with a vacuum, and trade your haul for gear. Each cave has a relic to crack, from a locked cache to a clockwork safe.

**[Play online](https://crystal-cavern-mines.qdqd.chatgpt.site/)** · [Download for Windows x64](Crystal%20Cavern.exe?raw=true) · [Download offline HTML](Crystal%20Cavern.html?raw=true)

![A pickaxe and a glowing aquamarine vein beside the mine tracks in Glimmer Grotto](docs/gameplay.png)

[First seal](#your-first-seal) · [Controls](#controls) · [Equipment](#equipment) · [Cave guide](#cave-guide) · [Saves](#saves) · [Development](#development) · [License](#license)

## Start playing

- **Online** — Open the [game](https://crystal-cavern-mines.qdqd.chatgpt.site/) and choose **New game**. No sign-in required.
- **Windows** — Run `Crystal Cavern.exe` on 64-bit Windows with Microsoft Edge WebView2 Runtime installed.
- **Offline browser** — Save `Crystal Cavern.html` and open it in Chrome or Edge. The whole game fits in that file.

All three editions need WebGL 2. Each keeps its own local saves.

## Your first seal

The door to Ember Depths needs **Glimmer Grotto’s seal and 2,400 coins**. The seal has three goals. Break one locked cache, mine one Rose quartz deposit, and pack 900 gems.

1. **Break the blue crystal.** Click inside the cave to look around. Hold left mouse to swing. Hit the bright glint for double damage, then follow it to its new position.
2. **Sweep up the gems.** Aim down and hold right mouse. Gems must enter the visible cone first. Once caught, they can drift 14° beyond either edge while you turn. Release the vacuum to use your pick again.
3. **Sell your first load.** Press **H** and follow the lights to the stall. Press **E** nearby to sell. Aim at the shopkeeper first to open upgrades in the same visit.
4. **Crack the cache.** Press **1** and follow the gold marker. Face the lock, dash into it with **Shift**, then smash the wood.
5. **Find Rose quartz.** Press **2** to track the pink rosette. Keep mining and selling until **J** shows all three goals complete. Open **M** to pay the entry fee and travel.

> **Why does the first seal need 900 gems if my pack holds 500?** The journal counts every gem you pack in that cave. Selling makes room and keeps your progress. You can earn the seal with the starter pack.

| [Sweep the pile](docs/vacuum.png) | [Trade at the stall](docs/shopkeeper.png) |
| --- | --- |
| ![Loose gems streaming into the vacuum](docs/vacuum.png) | ![The shopkeeper offering to sell gems and open upgrades](docs/shopkeeper.png) |

## Controls

| Action | Default input |
| --- | --- |
| Move and look | **WASD** to move, mouse or arrow keys to look |
| Mine | Hold **Left mouse** or **F** |
| Vacuum | Hold **Right mouse** and aim |
| Jump, wall jump, bunnyhop | Tap **Space** for each jump |
| Slide | **C** or **Mouse Forward** |
| Dash | **Shift** or **Middle mouse** |
| Sell or upgrade | **E** near the stall |
| Show the shop trail | **H** |
| Track the next unfinished goal | **Q** |
| Track relics, rare ore, or gems | **1**, **2**, or **3** respectively |
| Journal and time trials | **J** |
| Cave map and travel | **M** |
| Pause or close the current window | **Esc** or **P** |
| Mute or toggle fullscreen | **B** to mute, **F11** for fullscreen |

Mouse look uses raw movement when available. If turning feels faster or slower than you're used to, adjust **Sensitivity** in Settings or the pause menu.

Choose **Key bindings** in Settings or the pause menu to set two inputs per action. **Backspace** clears a binding and **Esc** cancels an edit. [See the controls screen](docs/controls.png).

<details>
<summary><strong>Movement, navigation, and mineshafts</strong></summary>

- **Build speed.** Slide downhill, jump out of the slide, then tap jump again on each landing. Tap slide in midair to skid on landing. The meter below the minimap shows speed and hop count.
- **Cross a shaft.** Jump from the rim and dash in midair. If you slip, tap jump beside the wall to kick back out. Falling five meters triggers a three-second return to the entrance. You keep your haul, but the trial clock keeps running.
- **Read the map.** Diamonds mark deposits, hexagons mark relics, pale dots mark loose gems, and orange rings mark shafts. Look for the striped roof to sell.
- **Follow a trail.** The automatic tracker prioritizes relics, then rare ore, then gems. Press a numbered goal again to stop tracking. When your pack fills, the gold marker points to the shop.

[Quest marker](docs/tracking.png) · [Open mineshaft](docs/shaft.png)

</details>

<details>
<summary><strong>Touch controls, camera, and audio</strong></summary>

Drag the left stick to move. Swipe the cave to look around, or drag a held tool button to aim. Tap the double arrow to dash. Tap a quest to track it or **Shop** to find the stall. At the counter, face the shopkeeper and tap **Upgrades**.

In Settings or the pause menu, adjust sensitivity and field of view, invert vertical look, hide the minimap, or select **Steady view** to reduce camera motion.

**Volume** has a master slider and separate controls for vacuum, mining, gem pickups, movement, music, cave ambience, rewards, and menus. The vacuum starts at 60%. Muting preserves the mix.

</details>

## Equipment

Spend coins on **59 permanent upgrades** across six equipment tracks.

| Equipment | Upgrades | What changes |
| --- | ---: | --- |
| Pickaxe | 13 | More damage and 10 cm more reach per upgrade, from 4.9 to 6.2 m |
| Backpack | 10 | Capacity grows from 500 to 4,450 gems |
| Vacuum | 11 | Cone widens from 44° to 88° and reaches from 7 to 18 m |
| Trail boots | 8 | Faster movement and shorter dash cooldowns |
| Grip gloves | 8 | Up to 64% faster swings |
| Jeweler’s lens | 9 | Up to 50% more coins per sale |

**Prism Surge** triggers every fifth smash. A nearby mineral deposit shatters if one is in range. For six seconds, the vacuum gains 16° of width and 28% more reach. Loose gems last 105 seconds, so you have time to sell and come back.

Gems keep the value of the cave where you mined them. Selling in a deeper cave pays the same amount. The jeweler’s lens bonus applies when you sell.

## Cave guide

Each cave contains 20 mineral deposits, including five rare veins, plus four relics. Earn its seal to unlock the next cave. Entry fees are one-time purchases. You can keep exploring after the tenth seal.

[Browse all 30 ore appearances](docs/ores.png). Look for the copper Sunstone wheel in Clockwork Mine and three forms of Rose quartz across the expedition.

<details>
<summary><strong>All ten caves, entry fees, rare minerals, and relic solutions</strong></summary>

| Cave | Coins to enter | Rare mineral | How to break the relic |
| --- | ---: | --- | --- |
| Glimmer Grotto | Free | Rose quartz | Dash into the cache lock, then smash the wood. |
| Ember Depths | 2,400 | Amethyst | Vacuum heat from the forge vent. Strike before it reheats. |
| Jade Hollow | 11,500 | Sunstone | Circle the briar pod and hit each layer from the marked side. |
| Astral Vault | 48,000 | Star prism | Strike the star dial during its green pulse. Early hits reset the pulse. |
| Frostfall Rift | 155,000 | Aurorite | Dash through the ice, then hit the fossil. Repeat for each layer. |
| Sunken Reef | 405,000 | Sea pearl | Vacuum the clam fully open. Release and strike while it stays above half. |
| Clockwork Mine | 1,000,000 | Golden topaz | Follow the rotating arc and strike each bolt from inside it. |
| Thunder Peaks | 2,450,000 | Stormglass | Dash into the coil on green, then smash it while grounded. |
| Echo Ruins | 5,300,000 | Runestone | Follow the underlined move on each mask, then smash the unsealed totem. |
| Heart of Night | 11,500,000 | Novalite | Dash through the chains, vacuum the veil, then strike from the glowing side. Repeat three times. |

</details>

**Time trials** unlock when you earn a seal. Press **J** to see the gold and silver times and start a fresh run. Starting restores deposits and clears loose gems, so vacuum any leftovers first. Only elapsed time determines your medal. Silver allows 40% longer than gold, and every other finish earns bronze. Check **M** for personal bests.

## Saves

**Continue** opens your most recent expedition. **Save slots** lets you switch between three independent games. Each saves your coins, packed gems, upgrades, cave progress, settings, and best times automatically.

Open **All-Time Stats** from the main menu or pause menu to see [your lifetime totals and cave records](docs/stats.png). It combines all three slots in the current browser or Windows profile. Each seal counts once, and each cave shows your fastest trial and its medal. Resetting or deleting a slot keeps its contribution to these records.

Existing saves contribute their recorded progress. Play time and best sale start with the stats update. Menus and hidden tabs pause the play clock.

- Traveling or leaving for the main menu resets loose gems, damaged deposits, and unfinished trials. You return at the cave entrance.
- Windows stores saves under `%LOCALAPPDATA%\Crystal Cavern\UserData`. Browser saves belong to the current browser profile and site or file location.
- Older single saves appear in Slot 1. If an old backpack holds more than its current limit, sell the full haul to make room.

## Development

The game uses JavaScript, Three.js, WebGL 2, and the Web Audio API. Python and esbuild bundle the game into one HTML file. A C# launcher embeds that file and runs it in WebView2 on Windows.

### Build from source

From the repository root on Windows x64, use Python 3.12 and the .NET Framework 4.x C# compiler.

```powershell
python -m pip install fonttools brotli
python tools/deps.py
python tools/build.py
python tools/windows.py
```

The first setup downloads esbuild and refreshes the vendored Three.js and font files. The Windows packager downloads and verifies the WebView2 SDK on first use. For a browser-only build, stop after `tools/build.py`.

After editing [the game source](src/), rerun the last two commands. The root HTML and EXE are tracked downloads. Temporary bundles, test captures, and SDK files stay in `build/`.

### Run the tests

Install Google Chrome and use the following commands after building. The browser tests use isolated profiles.

```powershell
python -m pip install playwright
python tests/mechanics.py
python tests/mouse.py
python tests/stats.py
python tests/playtest.py
python tests/windows_smoke.py
```

[More tests](tests/) cover movement, falls, weak spots, relics, trials, saves, audio, key bindings, and touch controls. Run `python tests/economy.py` to simulate 256 expeditions and compare medal times across three gear levels.

## License

Crystal Cavern is released under the [MIT License](LICENSE). Copyright © 2026 Joseph.

[Three.js](vendor/three.LICENSE) ships under its own MIT license. [Lilita One](vendor/lilita.OFL) and [Nunito](vendor/nunito.OFL) use the SIL Open Font License 1.1. The offline builds include these notices. The Windows executable also includes Microsoft’s WebView2 SDK license and notices.
