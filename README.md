# Crystal Cavern

Double-click **Crystal Cavern.exe** on 64-bit Windows to play offline. It uses the installed Microsoft Edge WebView2 Runtime. You can copy the executable to another folder on its own. **Crystal Cavern.html** also runs offline in Edge or Chrome. Both editions need WebGL 2 and keep separate local saves.

![A miner in Glimmer Grotto with a locked cache and a trader](docs/gameplay.png)

## Getting started

Click the blue crystal beside the miner. Once it shatters, **hold the right mouse button and sweep the glowing cone over the loose gems**. Watch the counter on the backpack. Press **E** to return to the trader and sell. Open **U** to buy equipment.

Click the treasure cache to walk over to it. Stand still and press **Space** to dash through its lock, then hold **F** to smash the wood. Press **J** to see your remaining goals and **Q** to track a target.

Returning from the original version? Keep playing in the same edition. Previous purchases, coins, packed gems, statistics and unlocked caves carry over. Clearing the original ending awards the Astral Vault seal. Open **M** to find Frostfall Rift.

## Controls

| Action | Input |
| --- | --- |
| Move | WASD or arrow keys |
| Walk up and mine | Click a crystal or relic |
| Swing repeatedly | Hold left mouse or F |
| Aim the vacuum | Hold right mouse and move the pointer |
| Aim without a mouse | Hold Shift and use the arrow keys. WASD still moves the miner. |
| Dash | Space, with a movement direction or toward a nearby relic while stationary |
| Sell your pack | E or the Sell sign |
| Equipment and cave map | U and M |
| Guide, goals and time trials | J or the goal under the cave name |
| Toggle target tracker | Q |
| Zoom | Mouse wheel |
| Pause and choose dynamic or steady camera | Esc or P |
| Toggle sound | B |
| Fullscreen | F11 |

## Equipment

The six equipment tracks offer 59 purchases. The pickaxe increases damage, the backpack carries more gems, and the vacuum widens from 56° to 144° while its reach grows from 7 to 18 metres. Trail boots increase walking speed and shorten dash recovery. Grip gloves speed up swings. The jeweler’s lens increases every sale.

Every fifth smash triggers **Prism Surge**. An extra ordinary crystal breaks if one is available. For six seconds the vacuum gains another 26° of width and 28% more reach. Keep aiming to collect the extra gems. Loose gems last 105 seconds. If your pack fills, sell, then return to collect the rest.

![Aimed suction drawing loose aquamarine into the nozzle](docs/vacuum.png)

## Earning seals

Each cave has three cumulative goals. Break its special relics, mine the rare mineral, and vacuum the required number of gems. Your field guide tracks all three across sales and visits. Earn the seal and pay the next cave’s entry fee once. After that, travel there is free.

| Cave | Cost | Rare mineral | Relic challenge |
| --- | ---: | --- | --- |
| Glimmer Grotto | Free | Rose quartz | Dash into the cache, then smash the wood. |
| Ember Depths | 2,400 | Amethyst | Vacuum heat out of a forge vent and strike before it reheats. |
| Jade Hollow | 11,500 | Sunstone | Circle a briar pod and strike from alternating sides. |
| Astral Vault | 48,000 | Star prism | Time your blows to the green pulse of a star dial. |
| Frostfall Rift | 155,000 | Aurorite | Dash into the ice and hit the exposed fossil. Repeat for each layer. |
| Sunken Reef | 405,000 | Sea pearl | Keep suction on the clam while you press F to mine its pearl. |
| Clockwork Mine | 1,000,000 | Golden topaz | Chase the clockwork safe’s rotating weak spot around the rim. |
| Thunder Peaks | 2,450,000 | Stormglass | Dash into the coil on green and break it while grounded. |
| Echo Ruins | 5,300,000 | Runestone | Repeat each mask’s pick, dash and suction sequence in order. |
| Heart of Night | 11,500,000 | Novalite | Dash through the chains, vacuum away the veil and strike from the marked side. |

Earn the tenth seal to finish the expedition. You can keep exploring after the ending.

## Time trials

Press **J** in a cleared cave to start an optional race with its own three targets. Starting a trial refreshes the cave, removing loose gems and restoring breakable objects. Your packed gems, coins and equipment stay with you. Each cave has its own gold target. Finish within 150% of that time for silver, or finish at any pace for bronze. The cave map shows your best times. Open **J** to end a run early. Travelling or closing the game ends an unfinished trial.

## Saves

The game saves progress automatically, including cave objectives, equipment, settings and best times. Loose gems and partly broken objects reset on travel or exit. The Windows edition uses the WebView2 profile under `%LOCALAPPDATA%\Crystal Cavern\UserData`. Browser saves depend on the profile and the HTML file location. Press Esc and choose **Reset progress** to erase the current save after confirmation.

## Building and testing

To rebuild from a fresh checkout on Windows x64, use Python 3.12 with FontTools and Brotli installed. Run the following from the project directory.

```powershell
python tools/deps.py
python tools/build.py
python tools/windows.py
```

The dependency script downloads Three.js, esbuild and the fonts. The HTML builder uses the vendored graphics library and fonts. The desktop builder uses the .NET Framework C# compiler and downloads a checksum-verified WebView2 SDK if needed. Only the build process needs network access. The icon can be rebuilt from the SVG with `python tools/icon.py`.

Tests use Python Playwright and Chrome in isolated profiles.

- `python tests/mechanics.py` checks puzzle rules, cone geometry, pickups, upgrades, saves and progression gates.
- `python tests/playtest.py` plays the packaged browser build, including a first run and seeded late-game scenarios.
- `python tests/trial.py` checks the first time trial and personal best after a reload.
- `python tests/windows_smoke.py` confirms that the EXE contains the current HTML, then checks startup, fonts and graphics in an isolated WebView2 test build.

## Credits

The game uses Three.js under the MIT license, plus Lilita One and Nunito under the SIL Open Font License. License texts are in `vendor/` and embedded in the game. The Windows build includes the WebView2 SDK license and notices with its runtime components.
