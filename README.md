# Vishnu's Game Night: PLANKED!, Nothing to Declare, Shotgun, Last Night in the Mansion, BID-COIN! and Land Grab

Party games for the TV and everyone's phones. Open `/tv` on the TV and pick one. Phones join with the code on screen.

## Last Night in the Mansion

A spooky, silly co-op game for 2 to 8 players, about 25 to 30 minutes, drawn in 8-bit. Everyone wins together or loses together. Join at `/mn`. With exactly 2 people, two guests (bots) join.

The group shares one candle. Mortimer, the dead butler, locks you in. Each turn two doors appear and everyone votes on their phone. Every room has two rounds; win one for a key piece. Every phone shows something different, so people have to talk.

- **Hold Still**: tap SNEAK while the doll's back is turned. When she turns, freeze: the phone's motion sensor sees any wobble (phones without one use press-and-hold instead).
- **Hide and Seek**: everyone hides somewhere secret. The ghost searches wherever it hears noise. Stay quiet, sneak, or throw a pebble to send it somewhere else.
- **The Séance**: each phone can only pull the pointer one way. Spell the word together (round two is a riddle).
- **The Ice Hall** (8-bit): slide on the ice, hold every red button at once, then everyone out. Round two has thin ice that only two players can see.
- **Lights Out** (8-bit): the TV goes dark. Only the lantern holder's phone shows the maze and the ghosts; they guide everyone out by voice.
- **The Fuse Box**: only the electrician's phone shows the box (wires, symbols, a lever). Everyone else holds a different page of the manual.
- **The Kitchen**: the ghost cook calls a dish. Everyone holds different ingredients; throw the right ones in the pot.

Each night plays 5 of these 7 rooms. In round two of some rooms one player is secretly **possessed**, with a way to ruin things (make the doll turn early, jolt the pointer, poison the pot, black out the electrician, see every hiding spot). Afterwards everyone votes: catch them for candle, miss and it drips. A single round can never drain more than 14% of the candle, however wildly people tap.
- **Mortimer's Mercy**: when the candle drops below 30%, a third door: everyone holds the flame together to win candle back.

The finale is **The Collapse**: every room again, fast, while the house falls down. Jump scares hit the TV and every phone at once (lights out, a fake "connection lost", a face); people caught in a room get a scare on their own phone. The first player picks Mild, Spooky or Nightmare in the lobby. Mortimer uses the expressive voice model with acting directions, and the TV adds a hall echo. `ELEVENLABS_MN_STABILITY` (0, 0.5 or 1, default 0) sets how theatrical he is; `off` turns it off.

The pixel art, 8-bit music and sounds are from the Ninja Adventure pack by Pixel-boy and AAA (CC0, https://pixel-boy.itch.io/ninja-adventure-asset-pack). The fonts are Jersey 15 for titles and Pixelify Sans for text (both SIL Open Font License). The painted rooms are in `server/mn-rooms2.js`; the older rooms are still in `server/mn-rooms.js` and `server/mn-px.js`.

The old Writers' Room still works at `/tv/writers`, but it is no longer on the game menu.

## Writers' Room

A party game for 2 to 12 people, about 35 minutes. You are writers at a guild, and the Network wants a hit. Your host, Johnny Primetime, makes you write one show, a whole season, in one night.

**Set-up:** the showrunner picks a genre, everyone pitches the show in one sentence and votes, then everyone answers a question about the hero or the rival to build the two characters.

**Three episodes:** the Pilot, Episode Two and the Season Finale. In each one, everyone writes what goes wrong, then how it ends (Episode Two ends on a cliffhanger). The room votes, and the winning idea is acted out on the TV with character voices. Each act comes with a Network note to work in.

**The bar rises:** the Pilot needs 5 out of 10, Episode Two needs 6, the Finale needs 7. The rating builds live on screen from laughs, honoured notes and the Network exec's verdict. Miss twice and the show is cancelled. Hit 7 in the Finale for season two.

Points come from winning votes, likes and laughs. With exactly 2 players it becomes Date Night, and the Network exec judges instead of votes.

## Land Grab

A hidden-role game for 5 to 10 players, about 30 to 45 minutes. A developer called the Godfather wants to turn the village of Greenwater into a mega resort. Most players are villagers. A few secretly work for the Godfather, and one of them is his Puppet.

1. Each round the President (the job rotates) picks a Secretary. Everyone votes yes or no.
2. If the vote passes, the President draws 3 files, bins one in secret and passes 2 to the Secretary, who signs one. Files are Protect or Sell. There are more Sell files than Protect, so honest players sometimes have no choice.
3. Both then say on their phone what they saw. They can lie. The TV shows both stories side by side.
4. Some Sell files unlock a power for the President: look into a player's side, peek at the next files, pick the next President, or run someone out of town.
5. Three failed votes in a row cause a shutdown, and the top file is signed with nobody watching.
6. Villagers win with 5 Protect files, or by running the Puppet out of town. The Godfather wins with 6 Sell files, or if the Puppet becomes Secretary once 3 Sell files have passed.

Extras: anyone can send an anonymous rumour to the TV once per round, and one villager gets a secret tip-off at the start naming another villager.

**Run out of town, but not out of the game:**

- **The Press:** players who have been run out of town write for the Greenwater Gazette. Each round, their phone shows the next file in the tray. They can publish it under their name, publish a lie, or keep quiet. The narrator reads the scoop out and the TV shows it during the nomination and the vote. They might be on either side, so the village decides whether to believe them.
- **The Appeal:** every time a Protect file passes, the village votes on letting the most recent exile come back. A majority yes brings them back with their old role, able to vote and hold office again. Each exile can come back only once.

The narrator uses ElevenLabs' fast voice model at 1.12x speed (change it with `ELEVENLABS_LG_SPEED`, from 0.7 to 1.2), and talks while players act instead of before.

### Testing Land Grab on your own

Open `/tv/landgrab?test` on the TV (or `/tv?test` and pick Land Grab). The lobby then has **Add a bot**, **Fill to 5**, **Remove bots** and **Start** buttons. Bots play every role. Join on your phone as usual and play with them.

To be several players on one laptop, open `/lg?test` in several tabs. Each tab is a separate player.

## BID-COIN!

A storage-locker bidding war for 2 to 8 players (bots can fill seats), about 15 to 20 minutes. Everyone starts with AED 40,000 and bids in steps of 500, 1,000 or 5,000. Eight lockers come up for auction. Richest at the end wins.

1. **Peek:** the door rolls up a little and each phone shows a different thing inside. The player in last place sees two. This is also **deal time** for syndicates (below).
2. **Auction:** tap +500, +1,000 or +5,000. Five seconds with no bids and the hammer falls. The server decides who was first, so bids never clash.
3. **Boom or bust:** everyone else bets on whether the winner makes money, and picks how much (1,000, 2,500, 5,000 or 10,000). Players in the bottom half can bet up to all their cash (**All in**). The top half can bet up to 25% of their cash, never more than 10,000. A winning bet of 2,500 or more also earns a power card.
4. **Reveal:** the locker is opened one thing at a time, with the back of the locker last. Junk, decent, rare, legendary and cursed things. Sealed boxes are opened at the very end. Cursed things cost money at the end unless you pass them on.
5. **Disasters:** about one locker in four hides a disaster behind something innocent in the peek (a "classic car under a dust sheet" that turns out to be stolen). Fixed fines of AED 15,000 to 60,000, or a tax audit (25% of your cash) or a lawsuit (30%). Paid on the spot, never below zero. The vault and garages are riskier.
6. **Power cards:** everyone starts with two and holds up to three. Win a locker or a bet to get another. X-Ray Specs, Insider Tip, The Plant (fakes one thing in everyone else's peek of the next locker), Freeze, Phantom Bidder, Steal (price plus 50%), Tax Man (15%), Swap Meet (takes the second-best find), Appraiser (best find x1.5), Pass the Curse, and Lock.
7. **Locks:** everyone gets one free Lock. When someone plays Steal, Tax Man, Swap Meet, Pass the Curse or Freeze on you, your phone gives you five seconds to block it. Lock cards give you more.

**Comebacks for the bottom half** (the poorer half of the table by cash; climb into the top half and these stop):

- **Syndicates:** during the peek, a bottom-half player can invite another bottom-half player to team up for that locker (up to 3 people in a 7 or 8 player game). Their cash is pooled into one paddle and either partner can bid. What's inside is cashed out on the spot, sealed boxes and curses included, and the cost and the money are split by how much each put in. Steal and Swap Meet can't be used on a team's locker. The team ends after that locker.
- **Shifty Sid's back room:** after lockers 3 and 6, a shady man in a trench coat invites only the bottom half to a sealed-bid sale of one grubby locker. Each invitee gets one look inside and one secret bid (500 to 12,000). Highest bid wins and pays what they bid. It's mostly junk with a real chance of a hidden gem. Everyone else can bet Boom or Bust on it. Sid has his own voice (`ELEVENLABS_BC_SID_VOICE_ID`), and an optional picture `bc-sid` and backdrop `bc-alley` in `public/assets/img`.

**Sid's credit** (every player, every game):

- **Bid past your cash:** any player can bid more than they have. Shifty Sid lends the difference automatically, up to AED 150,000 per player for the whole game. Their phone's bid buttons turn red and say "Sid lends X", and Sid says a line on the TV the first time each player borrows.
- **The CAUTION card:** after the intro, before the first locker, the TV and every phone show a yellow-and-black CAUTION card while Sid explains the rule out loud. Each player taps "I understand" (the game moves on after 25 seconds either way).
- **Paying Sid back:** at the very end, before the winner is announced, Sid collects everything each player borrowed plus 50%. Anyone who can't pay finishes below zero, shown in red with an "IN DEBT TO SID" stamp. Rankings, results bars and the comeback help all count money after Sid is paid, so borrowing never makes you look richer than you are. Debts show in red under each player's paddle on the TV.

**Sid's Crew** (for anyone under AED 5,000, whatever their place): the first time players drop under AED 5,000, Shifty Sid says so on the TV and their phones quietly recruit them. In every auction they can place up to two fake "mystery" bids of +3,000 with money they don't have. On the TV a fake bid looks exactly like the Phantom Bidder card, so nobody can tell which it is. If a real bidder goes over it, Sid pays the shill AED 1,000. If the hammer falls on it, the shill is caught: fined AED 2,000 (never below zero), named on the TV, and nobody gets the locker. The end awards include "Sid's best shill". Pictures `bc-shill`, `bc-caught`, `bc-loan` and `bc-repo`; sounds `bc-shill-bid`, `bc-commission`, `bc-caught`, `bc-loan` and `bc-repo`.

**Jackpots:** about one locker in four holds a legendary find (roughly two a game), with at most one per locker, and the priciest cars only turn up in the vault, so one lucky locker can't decide the game.

**Lockers match their story:** each locker's owner (a school's lost and found, a boxing gym, a ship captain...) has a set of places, and every item is tagged with the places it would turn up (see `server/bc-places.js`). About 85% of a locker comes from its places; the rest is the odd surprise.

One locker in the middle of the game is a mystery locker (no peeking). Most games have a garage locker with a car at the back, from a rusty Corolla to a classic worth around AED 100,000. The last locker is a billionaire's vault with more and better things. The AI invents one or two one-of-a-kind finds each game.

**Items:** about 520 real things and 30 cars (a Rolex Submariner 126610LN, a 1965 Ford Mustang, a Singer 201, a box of Uni-ball Signo pens...) in `server/bc-items.js` and `server/bc-items-more.js` (with the disasters), each with a rarity, a realistic resale value in AED, a funny line and a photo search.

**Item photos:** the game server looks each item up on Wikimedia Commons by itself (freely licensed photos), and the TV and phones load them straight from Wikimedia. The photographer is credited under each photo on the TV. Check progress at `/bidcoin/photos-status`, and see every item with its photo at `/bidcoin/gallery`. To change a photo, add a line to `server/bc-photo-overrides.json`, either an exact Commons file name like `"File:Something.jpg"` or better search words. A file saved as `public/assets/bc/items/<id>.webp` always wins.

**Testing on your own:** open `/tv/bidcoin?test`. The lobby has **Add a bot**, **Fill to 3**, **Remove bots** and **Start**. To be several players on one laptop, open `/bc?test` in several tabs. In a normal game, the first player's phone also has **Add a bot**, so two people can play against bots.

## PLANKED!

A pirate hot seat game for 2 to 8 players, about 20 minutes. TV: `/tv/planked` (`?test` for bots). Phones: `/pk`.

## RIGGED! (off the menu since Dec 2026, still playable at `/tv/rigged`)

A trivia game show for 2 to 8 players (bots can fill seats), about 20 minutes. Everyone starts with $1,000 in Bucks. Bucks buy a head start in the final race, and whoever wins the race wins the show. Join at `/rg` (or type the code on the front page).

1. **The Dossier:** three odd questions about yourself, answered in secret in 60 seconds. Vince reads them out all game.
2. **Round One:** five multiple-choice questions (only the first is easy) and one "who wrote this?" question from the Dossier.
3. **Lie Detector:** a weird true fact with a blank. Write a fake answer, then find the truth among everyone's lies and Vince's.
4. **Round Three:** five harder questions and another Dossier question.
5. **The Bomb:** true or false, passed from phone to phone with a shrinking fuse.
6. **Grudge Match:** last place picks anyone to duel. The winner gets a head start.
7. **The Rigged Race:** one shared question at a time, six options, tap every one that fits. Right taps step you forward, wrong taps step you back. Last place starts furthest ahead. One question is about the room's Dossier answers.

**Showdowns:** every round ends with the leader against last place: one question, fastest right answer takes a pot from the loser. Everyone else bets on who wins. One Showdown is a Dossier Duel (who wrote this, you or them?) and one brings back the Lie Detector's best lie.

**Rule cards:** after rounds 1 to 3, last place picks one of three rule cards. Only one rule is live at a time: Double or Nothing, Speed Tax, Robin Hood, Bounty, Last Laugh, Blind Buttons, Hot Hands, Copycat.

**One sabotage each:** once per game, tap the red button and a face. Something random hits their phone: Fog, Shuffle, Mirror, Tiny Text, Earthquake or Freeze.

**Two players:** Vince joins as **The House**, a third contestant that cheats. If the House wins, nobody wins.

**Questions:** `server/rg-trivia.js` and `server/rg-trivia-more.js` (about 390 multiple-choice questions in 12 categories, mostly medium and hard), `server/rg-race.js` (the finale's tap-every-one questions) and `server/rg-content.js` (true or false statements, Lie Detector facts, Dossier questions, rule cards). The game remembers what it has asked, so repeats are rare. Vince's lines are in `server/rg-lines.js`.

**Pause and quit:** every phone (in every game except Writers' Room) has a round menu button in the corner. Anyone can pause; the TV stops the clock, music and narrator. Anyone can resume, after a 3-second countdown. Quitting to the game menu needs most of the room to agree.

**Testing on your own:** open `/tv/rigged?test`. The lobby has **Add a bot**, **Fill to 4**, **Remove bots** and **Start**. In a normal game, the first player's phone has **Add a bot** too.

## Nothing to Declare

A push-your-luck smuggling game for 2 to 8 players, about 20 to 30 minutes. It's airport customs. Supervisor Brenda runs the hall over the tannoy, and Biscuit the beagle helps at the desk.

1. Each round, one player is the customs officer. Everyone else is a traveller. The officer job moves round, so everyone gets a turn.
2. **Pack.** Every traveller gets a suitcase with two legal things in it for cover, and a dodgy offer of three pieces of contraband (a gold bar, a live macaw, Cuban cigars, a haggis, chewing gum for Singapore...). Pick none, one, two or all three. Each one adds money if it gets through, and makes the bag heavier on the scale. You can also leave a bribe for the officer, up to AED 10,000.
3. **The desk.** One bag at a time goes on the scale, and the TV shows its weight. A clean bag weighs 11 to 18 kg and each piece of contraband adds about 4, give or take, so the weight is a hint, not proof. The officer has 20 seconds to ask questions, then searches the bag or waves it through. Once per round, the officer can send Biscuit, who usually barks at contraband (but not always). The traveller can raise their bribe while they're at the desk.
4. **Only a few searches.** The officer gets 1 search with 2 or 3 travellers, 2 with 4 to 6, and 3 with 7. Once they're used up, everyone else walks through.
5. **The reveal.** At the end of the round every bag is opened, searched or not:
   - **Waved through with contraband:** you keep its full value. Your bribe goes to the officer.
   - **Waved through, clean:** nothing happens, except your bribe goes to the officer.
   - **Searched with contraband:** it's seized, and you pay the officer half its value.
   - **Searched, clean:** wrongly accused. The officer pays you AED 4,000. Your bribe comes back.
6. Everyone starts with AED 10,000. You can go into debt. Whoever has the least cash gets a **lucky offer** each round: their contraband pays half as much again, but the fine stays the same, so there's always a way back.
7. Richest at the end wins. Fun awards: Smuggler of the year, Eagle eye, Most corrupt officer, Worst poker face, Wrongly accused and Biggest bribe.

**Rounds:** one round per player, so everyone is the officer once (twice each with 2 or 3 players).

The item photos come from Wikimedia Commons, the same way as BID-COIN!'s. To check them, open `/bidcoin/gallery`. The items are at the bottom, under "Nothing to Declare". If a photo is wrong, put a better search in `server/bc-photo-overrides.json` (the item's name in the game starts with `ntd-`).

### Testing Nothing to Declare on your own

Open `/tv/nothing-to-declare?test` on the TV. The lobby then has **Add bot**, **Fill to 4**, **No bots** and **Start** buttons. Join on your phone and play with the bots.

## Shotgun

A team driving game for 2 to 8 players, about 15 minutes. Everyone is in one car, delivering a five-tier wedding cake, and each phone has one job.

1. **Driving is easy to pick up.** The car has cruise control, so it drives forward by itself. The Driver has two big buttons, Left and Right: a tap nudges the car, holding builds the turn up over about half a second, and letting go straightens the wheels. Steering is softer at speed. With hands off, the car drifts back into its lane, and a soft kerb just past the road's edge bounces it back instead of letting it hit a building.
2. **The cake never ends the game early.** You always play all five stages. Every crash, bump and kerb costs a little cake, half what it used to, and after a real crash there is a second and a half of grace, so one crash never becomes five. At worst you arrive with a sad little cupcake. The ending depends on what is left: perfect (70% or more), damaged (30% or more), or a cupcake.
3. Stage 1 is always Rush Hour. After each stage, everyone votes on which way to go next, from two choices. Three more stages are picked this way, then the Grand Entrance.
4. **The jobs** (they move one seat after every stage, so everyone gets a turn at everything, driving included):
   - **Driver:** Left and Right. With 2 players the Driver also has Brake and Reverse.
   - **Pedals:** Brake, Reverse (D / R) and Nitro.
   - **Cake Hugger:** holds the cake in the back seat. Turns and bumps slide it, and the phone shows which way. Tilt the phone against the slide (or use two buttons on phones without a motion sensor). Good hugging softens every crash; letting it slide too long costs cake. Also has the Horn. iPhones ask once for permission to use motion: tap **Turn on tilt**, then Allow.
   - **Wipers** (4+ players): mud, bird droppings, bugs and sand land on the windscreen on the TV. Rub the phone back and forth to clean it.
   - **Navigator** (5+): the TV's view gets shorter and its warnings move to the Navigator's phone, with a map of the road ahead. They shout out bends, camels and roadblocks.
   - **Ring Bearer** (6+): the wedding rings sit in a little box on the phone. Bumps knock them out and turns slide them towards the open windows. Drag them back. A lost ring costs 2% cake; Dolly sends a spare, two a stage at most.
   - **Photographer** (7+): a photo frame appears on the TV. Six shots a stage. A shot with something in the frame (an animal, the police, a car, a crash, the car in the air) adds 1% cake, up to 3% a stage. Every photo goes into the wedding album, which plays as a slideshow on the TV at the end.
   - **Lookout** (8): a gadget for each road, three uses a stage: wave the cars ahead over (Rush Hour), throw a snack to lure animals off the road (Night Road), a confetti cannon that blinds the police (Police Chase), a pillow under the cake (The Jump, Desert Dunes). In The Parallel Park and the Pit Stop, their phone is a parking sensor.
   - With 2 players: Driver and Co-pilot (Cake Hugger, Horn, Nitro). With 3: Driver, Pedals, Cake Hugger.
5. **Bee in the Car:** once a game, in a car of four or more, something gets in: a bee (the Driver's Left and Right swap until it is gone), a pigeon or a goat (both block part of the TV). Everyone except the Driver gets a swipe screen on their phone; eight swipes between them get it out.
6. The stages: **Rush Hour** (traffic and roadworks), **The Parallel Park** (reverse into a space between two supercars), **Night Road** (camels and goats; honk, and brake if one freezes), **The Jump** (nitro on the ramp, lean in the air), **Police Chase** (busy traffic, road blocks, and police who pull you over if they stay beside you), **Pit Stop** (stop in the box, then everyone does a ten-second job), **Desert Dunes** (the steering is slow in the sand).
7. **The Grand Entrance:** the finale. The car is parked and the team carries the cake into the hotel on a tray. Everyone holds their phone flat, like the tray, and the cake leans with the average tilt of all the phones. Dropping it costs most of what is left.

The TV draws the game in 3D, so use a laptop or computer that's not too old for the TV. If it struggles, it lowers its own quality after a few seconds. You can also set it yourself by adding `?q=0` (fastest) up to `?q=3` (best) to the TV address.

### Testing Shotgun on your own

Open `/tv/shotgun?test` on the TV. The lobby then has **Add bot**, **Fill to 4**, **No bots** and **Start** buttons. Bots do their jobs well, so join on your phone and see how you compare. For testing only: `/tv/shotgun?test&fakehuman` replaces every human Driver with a clumsy, person-like button presser, and starting the server with `SG_BEE=1` puts a bee in the car early in every stage.

## Fonts

Each game has its own look. All are free fonts (SIL Open Font License), installed with `npm install` and served from `/fonts/pkg/<name>` and `/fonts/vpkg/<name>` (variable fonts), so nothing loads from Google.

- Writers' Room: Young Serif for titles, Schibsted Grotesk for text, Courier Prime for script pages.
- Land Grab: Besley for titles and the narrator, Public Sans for text, Courier Prime for the files.
- BID-COIN!: Ultra (old wood type, in capitals) for signs and prices, Barlow Semi Condensed for text.
- Last Night in the Mansion: Jersey 15 for titles, Pixelify Sans for text.
- RIGGED!: Shrikhand and Baloo 2.
- Nothing to Declare: Chakra Petch for titles, Hanken Grotesk for text, Courier Prime for forms and money.
- Shotgun: Tektur in capitals for signs, buttons and the dashboard (its % sign comes from Overpass), Overpass for Dolly's lines and other text.

## Put it online (Render, free)

1. Make a new GitHub repository called `writers-room`.
2. Upload everything in this folder: the `public`, `server`, `scripts` and `test` folders, plus `package.json`, `package-lock.json`, `render.yaml`, `README.md` and `.gitignore`.
3. On Render: New, then Blueprint. Pick the `writers-room` repository.
4. Render asks for two values. Paste your keys there:
   - `ANTHROPIC_API_KEY`: the AI writer (show titles, scenes, the exec's verdict)
   - `ELEVENLABS_API_KEY`: the voices
5. Click Apply. When it says Live, open `https://<your-app>.onrender.com/tv` on the TV.

The game still works without either key. It uses backup scripts and the browser's voice instead.

## Playing

Every game keeps its room code in the bottom-left corner of the TV. If someone's phone drops out, they open the site again, type the code and use the same name, and they're back where they were. While a game's rules are being explained, the first player's phone has a **Skip the explanation** button.

- TV: open `/tv` and click the button (browsers need one click before they play sound).
- Phones: scan the QR code, or open the site and type the room code. Type your name and pick your portrait.
- The first person to join starts the game.
- On the TV, the faint buttons in the bottom right corner turn music, sounds and the narrator on or off, skip a step, or go full screen.

## Art, music and sounds

Everything lives in `public/assets`: pictures in `img` (title, rooms, `genre-<name>`, `bust-01` onward, small `t-` copies for phones, Land Grab's `lg-` pictures, BID-COIN!'s `bc-` pictures, RIGGED!'s `rg-` pictures, Shotgun's `sg-` pictures and Nothing to Declare's `ntd-` pictures), Shotgun's 3D models in `sg/models`, music in `music` (one track per game stage and per genre) and sound effects in `sfx`. Anything missing is drawn or played by the game itself, so a file can be removed or swapped at any time with the same name.

## Optional settings (Render, Environment tab)

| Setting | What it does |
| --- | --- |
| `ELEVENLABS_VOICE_ID` | Johnny's voice (default is Chris) |
| `ELEVENLABS_EXEC_VOICE_ID` | The Network exec's voice (default is Daniel) |
| `ELEVENLABS_LG_VOICE_ID` | Land Grab's tea shop gossip. If not set, an English voice with an Indian accent is picked from the ElevenLabs voice library |
| `ELEVENLABS_BC_VOICE_ID` | BID-COIN!'s auctioneer (default is Charlie) |
| `ELEVENLABS_RG_VOICE_ID` | RIGGED!'s host, Vince Velvet (default is Brian) |
| `ELEVENLABS_NTD_VOICE_ID` | Nothing to Declare's Supervisor Brenda (default is Alice) |
| `ELEVENLABS_SG_VOICE_ID` | Shotgun's wedding planner, Dolly (default is Domi) |
| `ELEVENLABS_MN_VOICE_ID` | The Mansion's butler, Mortimer (default is George, an older British voice) |
| `BC_LOCKERS` | How many lockers in a BID-COIN! game (default 8) |
| `ELEVENLABS_FAST_MODEL` | The quick voice model for Writers' Room characters (default `eleven_flash_v2_5`) |
| `ELEVENLABS_MODEL` | Defaults to `eleven_v3`, which does the whispers and laughs |
| `ANTHROPIC_MODEL` | Defaults to `claude-sonnet-5-5` |
| `PUBLIC_URL` | Only if the QR code shows the wrong address |

## Running it on a laptop

```
npm install
npm start
```

Then open http://localhost:3000/tv. To watch bots play a whole game: `URL=http://localhost:3000 N=6 npm run bots`. For Land Grab: `URL=http://localhost:3000 N=7 GAMES=5 node test/lg-bots.js`. For BID-COIN!: `URL=http://localhost:3000 N=5 GAMES=3 node test/bc-bots.js`. For RIGGED!: `URL=http://localhost:3000 N=3 GAMES=3 node test/rg-bots.js` (start the server with `WR_SPEED=0.1` to make it quick). For the Mansion: `URL=http://localhost:3000 N=4 HUMANS=0 GAMES=1 node test/mn-bots.js`, every 8-bit room on its own: `node test/mn-px-rooms.js`, and a whole night without sockets: `node test/mn-px-sim.js`. Pause and quit in every game: `node test/pause-test.js`. The iPhone check (every phone screen at four iPhone sizes): `python3 test/phone-fit.py` with the server on `WR_SPEED=0.25`.
