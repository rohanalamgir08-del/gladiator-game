# Bronze & Banner
An original fictional gladiator school management game. The exhibitions are non-lethal, abstract sporting contests. This is an early career prototype. Its look is called Living Ludus: dark menus around a Roman school that goes from morning to night as the week is played, with pixel art drawn by code as a placeholder for final art.

## Play
Open https://rohanalamgir08-del.github.io/gladiator-game/ on a phone or computer.
0. The game opens on a menu: Continue career, New career, Load career, Settings and How to play (the Guide). Reloading the page goes straight back to the career. School, then Careers, has the way back to the menu.
1. A new career plays thirty years of history while you watch, then asks you to choose your school: one screen shows the emblem and stars of all twenty schools of that world, with what each leaves you to spend, its wages, places, ages, ending contracts and champions, and a new school of your own. School, then Careers, can put a career aside and start another.
   You start at your school. Tap a building to look inside: upgrade the training yard, infirmary or home arena, see which free agents want to join you at the scouts’ tower, meet free agents at the main gate, or see your fighters in the barracks. This week lists the next match and what needs you.
   The bar at the bottom has six parts: School, Fighters, Matches, Recruit, Rankings and World. Select any fighter to open their page, with Profile and Upgrades. Profile shows their Elo over time, rivals, fight history and how their matches end; rivals and free agents have the same page. The arrows step through your roster and Back returns to where you came from.
2. Matches opens on Fights: pick a week, see what is booked and who is free, and press Fight now for a fair match straight away, or Choose to pick an opponent yourself (Find a match in later weeks). Fight now is on a fighter's Profile too. It is a career match like any other, and turning back before it begins leaves nothing booked. A short search shows rivals going by before it says who was found. A fighter with a title match ahead, next in line for one, or with a tournament round or Cup tie too close to rest for is asked about first. Each opponent shows how likely a win is, the prize and the level. Big events lists what is ahead, with a line on what it means, and leads to the titles, the tournaments and the Schools Cup. Map shows every event by region, who can go and why others cannot. You can cancel pending bookings.
3. Watch a current-week match: choose a fight plan, follow the live commentary and change the plan between rounds. Pause, 4× speed and Finish now are available, or select Simulate for an immediate result.
4. Complete or cancel all current-week bookings, then press Next week. The school then shows what happened. Unbooked fighters can rest; booking is optional. An earlier match that extends recovery past a future booking makes that booking missed when its week arrives (no loss, no training reward).
5. Rankings lists every fighter by Elo (everyone, one class or one region), every school, and where your own fighters stand. World has News, Schools (all twenty, five in each region), Fighters (filter and sort everyone active) and History (ages, legends, every year, and what is told of the time before the records). Names open full profiles: season by season results, rivalries and latest matches.
6. Each win earns 20 XP, a draw or loss 10. A fighter's Upgrades page has a picture for the body and for each skill they train. Tap one to see its tree, and tap anything in it to see what it does, what it needs and its price. A green edge means there is enough XP for it. The faces at the top switch between fighters. Fighters, then Training, lists the whole school with goals. Fighters also grow a little by themselves while young and fade from about 31. Potential rises and falls with their results; their Profile says why.
   To save taps, set a technique as a goal and press Train, or Train all goals for the whole school. Auto-train is an optional switch per fighter, off at first: it spends XP after each match on the goal, then on what suits the fighter.
7. Fighters age and retire, always as a year ends. Renewal talks open for the last 12 weeks of a contract. After the last week of a year comes a short ceremony: your year, the laurels, farewells, contracts, three rounds of free agency and the year ahead. It can be skipped, and warns you once before anyone leaves.
8. Recruit is the scouting page: free agents stand in a line at your gate. Tap one for a card with their best strengths, how good they could become, what they cost and what you would keep. Affordable shows who would sign today for the length you pick, within your budget, wage limit and places; the other tabs are Want to join, Young and Everyone. Scout one to learn their exact potential, how they grow and any hidden trait, or sign them for one, two or three years on the spot. Details opens their page, with what they think of your school and why; if they are not convinced, you can promise a match or pay extra there, at a price. Releasing a fighter costs four weeks of wages and puts them on the market.
9. School, then Money, shows your yearly budget, three facilities to upgrade, contracts, accounts and which schools are after number 1. In a year when a star's contract ends, it is also where a rich school pays a bonus to keep them.
10. School, then Careers, saves a backup file of a career, puts one aside, starts another and restores one from a file or an automatic copy. A restored career never replaces the one being played, which is put aside. On a device without a career, the start screen has Restore a career.

### Less on screen at once

Each screen shows what the next choice needs, and the rest opens with a tap.

- A fighter in the list shows name, class, record, circuit, overall and at most two lines, only when something needs attention (`notes` in game.js).
- What can be done at the school hangs on the signs of its buildings (`news` in home-view.js): a number with a word, or an arrow when it can be upgraded. The word needs a wide screen. Under the drawing a phone shows one line about this week and one large button; the rest is one tap away. Only one button is gold at a time: Next week turns gold once the week's matches are done (`to-do` on the body).
- A match report starts with the result, what it earned and why it went that way (`told`). Key moments, rounds and all the numbers are folded.
- `data-fold` marks a folded part. Whether it is open is remembered for the visit, not saved (`wireFolds`). `data-wide` ones start open on a wide screen, and a heading says how much is inside.
- World news shows the player's school, titles and trophies first. New viewers get Highlights in a match; whoever chose another setting keeps it.
- In the game's own text, free agents are "for hire" and Auto and Custom orders are "Fighter decides" and "You decide".

## Run / test / deploy
No server or account is needed. Download ZIP from GitHub, extract, open index.html. For reliable browser storage use the live site or a local static HTTP server. With Node.js 18+:
```
node --test tests/*.test.js
```
Optional browser smoke test: if Playwright and its Chromium browser are installed, run `node tests/browser-start.cjs`, `node tests/browser-menu.cjs`, `node tests/browser-smoke.cjs`, `node tests/browser-trees.cjs`, `node tests/browser-economy.cjs`, `node tests/browser-treasury.cjs`, `node tests/browser-tower.cjs`, `node tests/browser-world.cjs`, `node tests/browser-plan.cjs`, `node tests/browser-morale.cjs`, `node tests/browser-map.cjs`, `node tests/browser-titles.cjs`, `node tests/browser-tournaments.cjs` `node tests/browser-cup.cjs` and `node tests/browser-backup.cjs` (set CHROMIUM_PATH for an alternate Chromium binary). The standard unit tests have no dependencies.
GitHub Pages serves main, root; commit and push to main, wait for the Pages workflow in Actions, then open the URL. All asset paths are relative.

## Code
- engine.js: starting fighters (used only to begin a career or upgrade an old save), loadouts, disciplines, technique mastery, traits, event simulation and report factors.
- potential.js: what moves a fighter's potential, and the four ways to grow.
- people.js: rules for one fighter, the same for the player and rivals: record format, growth, aging, retirement odds, results.
- world-data.js: regions, towns, the established schools and their stories, legends, backgrounds, fighter names.
- world.js: world generation, the weekly step (rival matches, training, birthdays, newcomers, year end), news.
- morale.js: what moves the morale of the player's fighters and what it changes.
- circuits.js: the four levels, who qualifies, where events are held and what they pay. Change `LEVELS` to retune the climb.
- titles.js: the seven championships: challengers, dates, offers, defenses, vacancies and history. title-view.js: the Titles page, offers and titles on profiles.
- tournaments.js: places, draw, rounds and rewards of the yearly tournaments. tournament-view.js: the Tournaments page (where you stand, the next step, the season, your fighters and the brackets) and wins on profiles.
- cup.js: the Schools Cup: who gets in, ties, naming teams, how rivals choose, rewards. cup-view.js: its page, the team screen, the note at the school and cups on school pages.
- emblem-art.js: the emblem of every school, drawn by code: the outline shows the region, the sign comes from its story. Eight more are there for a school of your own.
- search-view.js: the short search Fight now shows before a match. The opponent is already chosen when it starts, and Skip or reduced motion shortens it.
- menu-view.js: the main menu and the settings. `screen` in game.js switches between the menu, the start of a career, the career, the search and the arena.
- `atStake` in career.js: what an ordinary match could cost a fighter with something important ahead. `risk` in fights-view.js asks about it.
- `fairest` in career.js: Fight now inside a career. It takes one of this week's events, if somebody there is close to even, and otherwise brings a free rival to an open one (`QUICK`). Somebody met in the last four weeks counts a little against, except bitter rivals. Turning back returns the event to whoever it had asked.
- reasons.js: the short reasons to pick an opponent (old meetings, former teammates, winning runs, what a win would bring) and how close a fighter is to a tournament place. The estimates of wins and places are for the reader and change nothing.
- fights-view.js: the week by week match page and the list of opponents. events-view.js: what is ahead, on the school page and under Big events.
- map-view.js: the map page. map-art.js: the map drawing, from the first look demo.
- dilemmas.js: the occasional choices, one entry per kind.
- economy.js: budget and treasury, facilities, what a mismatch pays, rankings, reputation, contract terms and what the player can see of potential.
- scout-view.js: the Recruit page: what a free agent would cost, who is affordable, the card and the line at the gate.
- school-view.js: School screen, contract panel and star display.
- rankings-view.js: Rankings screen.
- world-view.js: World screen.
- fighter-view.js: a fighter’s Profile: Elo over time, honours, rivals, fight history, how matches end, abilities, seasons and background.
- history.js: what the records say about schools, legends and years, and what kind of school each one is today. history-view.js: the History pages, school stories and where a fighter comes from.
- schools.js: the character of a school: taste, purse, supporters, ambition and grudges, and how they decide whom it signs, keeps and meets.
- laurels.js: what counts towards the awards of a year and who wins them. feast-view.js: the steps that close a year.
- interest.js: why a fighter would join or stay, what extra pay it takes, and the offers of rival schools.
- starts.js: what each way to begin hands the player, and the first aim. start-view.js: the select screen.
- shelf.js: careers put aside, in IndexedDB.
- backup.js: backup files, automatic copies, and room for a career too large for localStorage. careers-view.js: the Careers page and the restore box of the start screen.
- career.js: beginning a career, versioned saves and upgrades, joining, leaving and retiring, schedule, eligibility, the player's matches and training.
- techniques.js: discipline trees as data (names, effects, conditions, paths).
- development.js: what each training step needs and costs, natural strengths, goals.
- commentary.js: turns the engine's event beats into varied text; its randomness is separate from the match.
- plan-view.js: fight plan panel, before a match and between rounds.
- training-view.js: Training list and the Upgrades page with its trees. icon-art.js: its small pixel pictures.
- game.js: browser interface and live playback.
- arena-view.js: moves the two fighters in the arena to act out what the commentary has just said.
- terms.js: what the words and numbers of the game mean, for the box and the Guide. The ways a number helps are written by hand, so change them with the formulas in engine.js.
- lesson-view.js: the tutorial of a new career and the tips after it. It reads the career and the screen to see where the player is and changes nothing but `save.lesson`. Buttons it points at are found by selector, so check tests/browser-lesson.cjs after moving one.
- guide-view.js: the Guide, over any screen. A button with `data-guide="page"` opens it, and a running match waits meanwhile. The rules of titles, tournaments, the Cup, circuits and Elo are `rules` in their own views.
- info-view.js: what each class, build and trait does, and the box that shows it on hover or tap. Class and build lines come from the numbers in engine.js; trait lines are written by hand, so change them with the engine.
- art.js: pixel art drawn by code: a portrait for every fighter, made from their id, and the school, which grows with its facilities. Portraits show the bare face (`features`), with the helmet under the arm; in the arena (`look`) helmets are on. Relatives share hair, eyes and the shape of the face.
- temper.js: the eight tempers. A temper follows from the id, name and traits, so nothing is saved. It sets the brows and mouth in the portrait, chooses what a fighter says (`Morale.says` picks the event) and scales some changes of morale. It never touches a fight.
- vow.js: the one thing each fighter swears to do (`vow` on a fighter), after 6 to 18 matches, chosen from their own career without randomness. `World.vow` looks at everybody once a week, and at both fighters after a match of the player's. `World.hurtVow` is what getting in the way costs, `Career.duel` and `callOut` arrange the match somebody has sworn to win, and `contract.vow` marks a vow written into a contract. It never touches a fight.
- marks.js: what a career leaves on somebody (`marks` on a fighter: scars, trophies, paint) and their nickname (`nick`). `World.mark` looks at everybody once a week, and at both fighters after a match of the player's. The names are a decision in dilemmas.js for the player's own, and follow without randomness for everybody else. art.js draws them under "What a career has left on them". They never touch a fight.
- wall.js / wall-view.js: the street wall outside the school (School, then Wall). Everything on it is read off the career, so nothing is saved: bills for matches between rivals and for titles, scratched lines in the temper of the rival, runs and wins near a record, champions, vows and farewells. wall-view.js draws the street, and the list of every meeting of two fighters.
- supper.js / supper-view.js: the school's table (School, then Table). Every sixth week the player's fighters eat together, and may become friends or fall out, for a reason found in their careers and without randomness. `save.table` keeps the ties, the empty seats and the last cup the player shared; `Supper.settle` gives older careers theirs. `World.leave` and `World.retire` call `Supper.parted`, so a goodbye costs the friends morale. It moves morale and the wage at renewal, never a fight. supper-view.js draws the table.
- fame.js / fame-view.js / stone-art.js: how the great are remembered, all in `save.fame` and never touching a fight. The courtyard (School, then Courtyard) holds statues of fighters who ended their career in the player's school with 60 wins, a title or a tournament (`Fame.earned`); each is paid from the treasury and there is no limit to them, gold being for Grand Champions. The same fighters may have one last match in the ceremony, an exhibition that changes no record. The Hall of Fame (World, then History) grows by a vote as a year ends: `Fame.nominate` names up to three retired fighters, `Fame.vote` counts one stone per school, without randomness, and `Fame.close` counts what the player skipped. `Fame.settle` gives older careers and new worlds the names their past deserves. stone-art.js draws the courtyard and turns fighters to stone.
- life.js: the moments of a career worth remembering (`life` on a fighter) and every meeting of two who keep meeting (`feuds` on the save, from their third match on). The simulated past writes them too. Nothing in a fight reads them.
- home-view.js: the school grounds, its buildings and the This week panel.
- index.html / style.css: page layout and the Living Ludus look. Colours are variables at the top of style.css.
- fonts/: Tiny5 (titles), Jersey 25 (digits in titles) and VT323 (reading), all under the SIL Open Font License (fonts/OFL.txt).
- tests/: deterministic engine and career tests and optional browser smoke.

## Keeping careers safe
- **The career being played** is in localStorage. Safari allows a page 5 MB there, about 2.5 million characters, and a save reaches about 2.3 million after 40 years. A career that no longer fits moves to IndexedDB (`store` in game.js) and leaves localStorage, so a save found in localStorage is always the current one.
- **Automatic copies** are made at the start of a career, after every Next week, and before a new version of the game opens a career. For each career the game keeps two weeks, the first week of two years, and one from before an update (`KEEP` in backup.js). A new version is noticed by the number after `?v=` in index.html, so raise it with every release.
- **Backup files** hold one career as text, with a small header. Careers of any older version open too. A file is checked before anything is changed.
- After a year without a backup file, This week suggests one.
- A restored career gets its own `uid`, so its automatic copies stay apart from those of the career it came from.
- The page only runs scripts of its own (the Content-Security-Policy line in index.html), so a backup file cannot bring any along. Attach handlers in code, not with on... attributes.

## Provisional rules and scope
Seven attributes (power, speed, endurance, resilience, strength, dexterity, Combat IQ), 0–99 training cap. **Overall** (`RATING` in engine.js) is half body and half craft. The body is the average of the attributes, where the two the class lives on count double. Craft is 40% the skills of the class, 40% the general skills it trains and 20% the others, plus points for every stage of a technique: 3 for an attacking class move, 1 for a defensive one and 0.4 for a skill technique, minus 13 to keep both on one scale. The shares follow what each was worth in simulated matches between fighters of generated worlds. The display-only star bands (`STARS` in engine.js, one table to change) are: below 60 = 1, 60–64 = 1.5, 65–69 = 2, 70–73 = 2.5, 74–77 = 3, 78–81 = 3.5, 82–85 = 4, 86–89 = 4.5, and 90+ = 5. Neither rating is used as a match input. Popularity grows on completed matches (win +3, draw/loss +1, Showman additional +2, capped at 100) and loses a fifth each year; it raises crowd takings and wage demands.

Skills (called disciplines in code) are numbers. Each class trains its own weapons and three of the five general skills (`FOCUS` in engine.js); the other general skills stay at their natural level and still count in a match. Under each skill hang two techniques, open at 70, and an expert technique, open at 80 once one of the two is learned, plus any class move that uses it. A class has three class moves, the actions it chooses between in a match. Every technique has three stages. Each skill also carries a free foundation that grows at 65, 75 and 85. Techniques change accuracy, guard, stamina, momentum or action choice, some only in certain situations (tired, behind, moving first; Deep Reserves works from 70 stamina down and is worth about 3 points of win chance when mastered), and some trigger counters, follow-ups or net tangles. Expert techniques change what happens after a miss, a block, a knockdown or a break, or apply in one clear situation, such as the last round. Counters and follow-ups add pressure but do not count as clean hits for the editor. All names and numbers are provisional.

Prices (development.js) are the same for rivals. A point of a skill costs 10 XP at 70 and an attribute 12, doubling every 14 points. Skill techniques cost 40/60/90 XP, expert ones 60/90/130 and class moves 25/40/60. Natural strengths lower prices, by at most half: a class's best general skill and favored attributes, traits, one natural talent for a skill and one for an attribute per fighter, and a bold or careful nature. Both techniques of a skill can be learned; set `RULES.exclusivePaths` in development.js to true to make them either/or.

Disciplines influence the game engine separately from attributes. Specialist adds an effective bonus to the first class discipline. Multiple traits influence simulated choices, stamina, accuracy, development or popularity. Legacy Bulwark and Vanguard are now Murmillo and Retiarius; the stable IDs and technique IDs preserve development. Other classes: Thraex, Secutor, Dimachaerus, Hoplomachus. All six have their own equipment modifiers and techniques.
What a fighter is made of counts, not only how high the overall is (`BEATS`, `MATCHUP` and `FIT` in engine.js):
- **Class matchups.** Each class beats two, struggles with two and is even with one: Murmillo beats Dimachaerus and Hoplomachus, Retiarius beats Murmillo and Thraex, Thraex beats Murmillo and Secutor, Secutor beats Retiarius and Dimachaerus, Dimachaerus beats Retiarius and Hoplomachus, Hoplomachus beats Thraex and Secutor. Between equals the favoured one wins about 60%. Skill with the main weapon sharpens the edge, and the opponent's Combat awareness dulls it. The class box explains each one.
- **The estimate before a match** (`chance` in cup.js) reads overall, the matchup, tiredness and morale. A point of overall moves it by about 5 points of win chance between equals. Rivals pick their Cup teams by the same estimate.
- **Attributes.** Ten points of any attribute are worth about 3 to 5 points of win chance. A fighter whose best attributes are the two the class lives on (`lean` in `CLASSES`) is also more accurate than another of the same overall.
- **Traits.** Driven, Patient, Adaptive, Veteran Instinct and Impulsive each help in one situation (`when` in `TRAITS`). Patient fighters bide their time: the first attack after guarding or resting is more accurate and hits harder, and the commentary and report say so (`told`). In simulated matches between generated fighters Patient was worth 4 to 5 points of win chance, about 1 for a Retiarius, and the other fighting traits about 2 or less. Prodigy, Quick Learner and Showman only matter outside matches.

Each match starts with fresh meters and lasts up to three rounds of three minutes, ten exchanges each. In the break, stamina partly returns (more with endurance and conditioning) and momentum settles; condition does not return. In the last round, a fighter who is behind with the editor takes more risks and one in front protects the lead. The engine chooses abstract actions based on mastery, skills, attributes, traits and fatigue; equipment changes scoring/guard/stamina outcomes. Momentum affects initiative and accuracy. Live playback shows one line at a time and holds it longer the more it matters (HOLD in game.js); a full match takes about 40 seconds at 1×, with 2× and 4× available. The feed can show highlights, play by play or all actions. Report condition and applied pressure comparisons are independent.

How a match is won (first guesses, all in RULES, TASTES and finish() in engine.js):
- **The editor's verdict.** Whoever hosts the games gives a palm branch to the winner of a match that lasts the distance, and says why. There are thirteen editors: one for the local rings of each region and one for each great arena (`editors` in world-data.js, `editor` in circuits.js). Each rewards one thing (`TASTES` in engine.js): force is damage and knockdowns, skill is clean hits and blocks, courage is moving first and attacking often. The booking, the map and the corner name the editor and the taste beforehand. Rival matches use the same editors.
- **Scores stay hidden.** Under the surface the editor scores each full round 10–9, 10–8 if one-sided, or 10–10 if level, and the crowd is the other two tastes. An editor who has it level follows the crowd if it agrees, otherwise it is a draw. No score is ever shown: between rounds the commentary and the corner only hint at whom the editor and the crowd favour (`leaning`, `favour`). Fighters react to who is really ahead.
- **Knockout.** Any clean hit can floor an opponent, more easily a worn or tired one. The fall costs condition, and the fighter may not get up in time.
- **Stopped by the umpire.** At 15 condition or less, three scores without reply end it.
- **Could not continue.** Condition reaches zero.
- **Yield.** At a break, a fighter with 25 condition or less may give up. Resilience, Driven, Steady and being ahead make that less likely.

Fight plans (engine.js: PACES, SITUATIONS; plan-view.js: the corner panel). Before a match you watch, and in each break, choose a pace: Own judgement (default), Guarded, Pressing or All-out. Advanced sets exact shares of quick attacks, heavy attacks, defending and regrouping for four situations. Fighters keep to a plan 50–97% of the time, by Combat IQ; Impulsive ones stray more. The last plan is remembered per fighter and also used by Simulate. Rivals have no plan. Two rules make the choice a trade: repeating one move makes it easier to read, and guarding makes a knockdown less likely while a heavy attack leaves a fighter open to one. In simulation no pace beats a fighter's own judgement overall; Guarded does best protecting a lead, and the best pace depends on the fighter.

A clean hit is significant when it costs 8 condition or 12% of what was left, or floors the opponent (SIGNIFICANT in engine.js, a first guess). It is outlined in the feed, counted in the report and listed under key moments; it does not change the result by itself.

Tuned by simulation: close matches between the starting fighters go to a verdict about three times in four, and between developed rivals about two in five; around 1–3% are draws.
Recovery is an abstract readiness cooldown, not a persistent injury system: 1–3 weeks based on final condition, stamina and endurance. Each fighter may compete once per week. Both opponents receive records, readiness and popularity changes. Opportunities rotate among the active opponents and are stored in the save; if an opponent leaves the pool, only their own open offers get a replacement. Each week offers one opponent well below one of your fighters, one a little below and one about level. A signature defence steadies stamina and momentum as well as raising guard.

## The living world
A new career generates four regions, twenty schools and their fighters from one stored seed, then plays 30 years of matches with the same weekly rules used afterwards, so every record in the past was really fought. Everybody in the first generation starts young, so nobody has unexplained results.

Each week rivals who are ready may fight someone near their level, usually from their own region and sometimes an old foe. Fighters on your calendar for coming weeks rest, so they stay available. Rivals earn XP as you do, plus a little coaching from better schools, and spend them by the same rules on attributes, skills and techniques; aggressive and careful traits steer which technique they learn first. Schools gain or lose level at the end of a year depending on results.

All of these numbers are first guesses, tuned by simulation:
- A year is 24 weeks. Careers come out at about 60 to 90 matches.
- World: 4 regions, 4 rival schools each, 7 to 9 fighters per school, about 120 in all.
- Newcomers are 18 to 27, by background. Attributes grow by about 3 a year at 20, near zero by 30, and more slowly close to potential. Decline starts at 31, and attributes lose 7 or more a year from 35. Overall moves by about half as much. Speed goes first; Combat IQ does not fade.
- Potential is about the best overall a fighter can expect, as things stand. Attributes stop growing 3 short of it, skills 7 above it, and techniques never stop, so craft makes up the difference.
- **Potential moves** (potential.js), by the same rules for everybody, up to 8 points either way (`RULES.most`). Each result counts by how far it was from what the two overalls promised, so easy wins prove nothing. Runs of three or more, over eight weeks without a match and, for your own fighters, high or low morale count too. Youth makes everything count more, and from 31 it is settled. It never falls below the overall already reached. In simulated worlds it moves about ten times in a career.
- A fighter whose potential has risen also grows faster, and one whose potential has fallen grows slower (`lift`), from 0.75 to 1.5 times the usual pace. Four ways to grow (`STYLES`) follow from the id: steady growth, early risers, slow starters, and those who grow in leaps. A scout sees which.
- In ten simulated worlds, 43% of fighters with 20 or more matches had their best overall within 2 points of the potential they began with (53% while potential was fixed). One in ten did better by about 7 points or more, one in ten worse by 5 or more.
- Nothing sets how many fighters reach 90. In ten simulated worlds there were three or four at a time, but single years had from none to eight, so there are weak eras and golden ones.
- From 31 each birthday carries a rising chance of a last season (4% at 31, 24% at 34, 65% at 37, certain at 40), higher after a steep decline, lower in good form. They fight until the year ends (`lastDay` in people.js); with less than six weeks to go, until the end of the next. Fighters who lose heavily may stop from 25.

Region names follow the design outline; Vespera and Nerath from earlier versions became Thessara and Vardania.

### Schools, history and ways to begin (provisional)
- **Schools.** 24 established schools have a fixed name, town, founding story, favoured class and old grudge (`SCHOOLS` in world-data.js). A world opens five of the six in every region, so two of the three pairs of old enemies are always there. Who is rich, ruined or champion, and every fighter, comes from the simulated years.
- **History.** Everything after year 270 is taken from results. An age is the school with the most leading years, championships and tournaments in ten years; a legend needs 45 points for wins, titles, defenses, tournaments and streaks. Only the stories in `LEGENDS` and `SCHOOLS`, which are set before the records begin, are written by hand.
- **Fighters.** Each class has three builds (`BUILDS` in engine.js) that raise and lower attributes and shift how a fighter chooses between attacking, demanding actions and guarding. Nine backgrounds set the starting age, first skills and likely traits. At equal overall, builds won about 38 to 60% of simulated matches. The starting eight have neither.
- **Legacy fighters.** About one newcomer in thirty is a child, grandchild or younger sibling of a former fighter of the same region who won a title or 40 matches (`legacy` in world.js), at most two for each. They bring a family name, a story and a little early popularity. Potential is drawn as for everybody else.
- **Ways to begin** (`TWISTS` and `terms` in starts.js). What a school hands over follows from what it is. Its purse sets the first budget (a year of wages plus 250, 500, 900, 1,200 or 1,500 dn) and the treasury, its supporters keep their mood, and the facilities come from its trainers and its best days. A school of your own has reputation 12, five beginners and up to two experienced free agents. The School of the Ember, where careers once began, is no longer offered. Careers there go on as before.
- **Kinds of start.** Rich and disliked, One brilliant prospect, Loved and broke, A crown it cannot afford, The last of the old guard, A house full of beginners, In the shadow of an enemy, One class above all, and Everything but a name. A school takes the strongest that fits, and each sets its own first aim.
- **Stars of a school** (`ratings` in history.js). They show a school's place among the others, so every world has one 5-star school and a ladder down to 1 (`LADDER`). A new school starts at half a star. The place comes from eight parts: its five best fighters 27% (an empty place counts as 50 overall), its best fighter 17%, honours of the last five years 13%, its two most promising fighters of 25 or younger 12%, fame 12%, trainers 8%, purse 6% and supporters 5%. The stars decide nothing. This scale is separate from the one for fighters. The select screen says what kind of career a school offers (Stay on top, Chase the top, Break out of the middle, Rebuild or Start from the bottom), shows every part as a number from 0 to 99, and names up to three notable fighters with a reason (`notables`).
- **First aims.** Each start sets one, shown on the school page. Nothing ends if it is missed, but supporters of a powerhouse lose patience after every year outside the three leading schools until it has kept its place for five.
- **Reputation** is a place among the schools. Beating a much weaker fighter adds little, titles and tournaments are balanced by a yearly correction towards an average of 45, and a tenth of the distance from it fades each year. Above 55 it fades faster with every point (`crown` in world.js), for every school, so the top is hard to keep.

### The end of a year (laurels.js, feast-view.js)
- `closeYear` in career.js ends the last week and leaves `feast` in the save, `advance` then opens the new year. Calling `advance` alone does both. In between, matches are over and wages paid, but contracts can be renewed.
- **Laurels.** Gladiator of the Year has the most season points: every win counts more the stronger the opponent, defeats count against, and title matches and tournaments add most (`RULES`). Breakthrough is the largest rise in overall, Newcomer the best first season, the People’s Champion the most popular (ties go to the better season), Upset the win against the largest gap in overall, and School of the Year has the most wins less losses. They are kept in `years`, in the simulated past too, and decide nothing.
- **Free agency.** `openYear` opens the new year and stops at the first of three rounds (`fair` in the save); `nextRound` ends one. In each round every rival school with a place and the wages may make one offer (`fairOffers` in world.js, chance `RULES.fair.joins`), the lowest in reputation first. The player can sign anybody before the round ends; then the offers are settled. `advance` plays all rounds at once. Simulated past years have the same rounds, except the year a career starts in, so a new school finds everybody still for hire. In 8 worlds of 50 years the four best schools held 37% of all fighters of 80 or more, against 41% without the rounds.
- **Last matches, statues and the vote** (`RULES` in fame.js, first guesses). In 24-year runs with a plain manager most of the player's fighters ended with 50 to 60 wins, so 60 earns a statue for fewer than half of them. A statue costs 400, 900 or 2,500 dn. The Hall of Fame grew by about one name every two years. Points come from `History.legends`; the mildest school asks 56, the strictest 118, and 15 less of somebody who fought for it.
- `term` holds the year so far. A career from before the laurels estimates it from its season records, and last seasons under way move to the end of the year.

## Money, contracts and rankings
All amounts, in denarii (dn), are first guesses, checked in simulated careers of up to 40 years with several kinds of manager.

- **Budget and treasury.** Crowds and patrons fill the school treasury. Each year the school hands you 85% of it as a budget, never less than 1,400 or more than 1,700 + 10 × reputation; the first is 1,900. Prize money goes straight into the budget. You keep a quarter of what is unspent and the rest returns to the treasury. So money still matters late in a career, and a famous school has only a little more to spend than the others. "Free to spend" leaves out wages due to the end of the year, and signings, renewals and upgrades cannot go past it.
- **Wages.** One going rate for everybody: it rises steeply with overall, and winners ask for more: up to half as much again for fame, and again for a high Elo (`asks`). No school may pay more than 120 a week in total, and nothing the treasury buys raises that. Poorer rivals pay a little less: 110, 114 or 117.
- **Signing fee.** Six weeks' wages for one year (three to renew), × 1.6 for two years and × 2.1 for three, plus a little for a young fighter who looks promising. The wage stays fixed for the whole deal. A school with fewer than six fighters signs beginners without a fee.
- **Free agents choose** (`interest.js`). Interest runs from 0 to 100. Everybody starts at 50 and signs at 60. Money, reputation, playing time and rivals move it, and each fighter has one reason that counts double. From 70 overall fighters hope for a school with some reputation: 30 at 80 overall, 60 at 90. Beginners of 21 or younger do not mind waiting for their turn. Promising a match within four weeks adds to playing time.
- **Overpaying.** Extra pay, up to twice the usual wage, can win over anybody whose interest is at least 30 without it. The wage counts against the limit for the whole contract; teammates about as good who earn less lose morale and ask 15% more to renew; somebody who came only for the money starts unhappy and renews only at 65 morale; and letting them go costs half of the wages left.
- **Rival offers.** Free agents of 70 or more get an open offer from a rival school, which leaves the player a week to beat it. During renewal talks a rival may also make an offer to one of the player's own, unless they are Loyal. Without a new contract, they go there when the year ends.
- **Hidden traits** (Loyal, Ambitious, Restless, Late Bloomer, Hardy) shape renewals, growth and recovery.
- **Free agents** are fighters whose contracts ended, released fighters and new prospects. Rival schools renew, let go and sign under the same wage limit; their other money is not simulated. Anyone unsigned for a year may retire.
- **Scouting.** Without a report, potential is a 12-point range that always holds the truth. Three reports can be saved up; a new one arrives every two weeks.
- **Matches** pay a prize set by the opponent's Elo (half for a draw, a quarter for a loss), and crowd takings set by both fighters' popularity, your supporters' mood and the arena.
- **Facilities** have five levels (200, 500, 900 and 1,400 dn). Level 4 needs a reputation of 45 and level 5 one of 55 (`NEEDS`). Training gives extra XP, the infirmary shortens some recoveries and the arena raises crowd takings. Each level adds less than the one before (`GAINS`). There is no upkeep.
- **Easy wins.** Beating somebody more than 6 overall below the fighter pays less, down to half at 18 below (`EASY`), prize and crowd alike. Titles, tournaments and Cup ties always pay in full. Local events find tougher opponents once a school's best fighters are above 60 overall or so (`LOCAL` in career.js).
- **Workload.** After three matches in six weeks a fighter starts the next one a little worn, and after four a little more (`WORK` in people.js). Against an equal the first step costs about 5 points of win chance. Rivals follow the same rule.
- **Never stuck.** Debt past 150 is cleared by a patron, but the best-paid fighter leaves and supporters are unhappy. Trainees join a school that falls below four fighters.
- **Elo.** Everybody starts at 1,500. Good contenders have about 1,900, champions about 2,200 and the best of an age about 2,600. Titles, defenses and tournament wins add points, fewer the higher somebody stands (`ELO` in economy.js). Prizes and wages read Elo through `merit`, which brings it back to the narrower scale they were set for. `elos` holds the Elo after each match and `peakElo` the highest. Careers from before this scale are converted when they load, in the same order, and past seasons get an estimated line from their results.
- **Rankings.** One Elo score (`rating`) from results, shown to the player and filtered into world, class and region lists. Upsets count most, scores drift a little towards 1,500 each year, and fighters idle for over eight weeks slip. Title shots and tournament places follow the place in the ranking. A school's Elo is the average of its five best fighters and decides nothing; each of the latest matches keeps how much Elo it moved. It is separate from overall, stars, potential and popularity. School reputation (0 to 100) moves in a similar way when schools meet.

### Rivals and the treasury (schools.js, interest.js)
- **After number 1** (`chase`). Whoever leads when a year begins, the player or not, is chased by the next three rivals. For that year they may pay the full wage limit of 120, look for new people more often and train a little harder (`drive`). Once a year each of them signs or buys the best fighter it can get from a school outside the chase, never one of the player's and never the best fighter a school has (`strengthen` in world.js). They come first when a star of the leader is tempted and seek the leader's matches. A leader who loses a match to one of them loses twice the reputation (`toppled`).
- **Hope at the bottom** (`hope` in world.js). When a year begins, each of the five rivals with the least reputation has a 30% chance of a gifted newcomer with a potential of 84 to 95, if it has a place free. The player's school is not part of this.
- **Bonuses for stars** (interest.js: `star`, `bonus`). A star has 78 overall or more, or a title. When the contract is ending, a rival often offers 20 to 60% above the going rate. The player can match that wage, or pay once from the treasury (500 to 6,000 dn, more for longer contracts) and keep the usual wage. The wage still has to fit the limit, so a school cannot keep everybody.

In four simulated careers of 50 years, with three matches a week and every star kept that the wage limit allowed, the school was number 1 in 35% to 51% of weeks (78% and 88% in two careers before the new budget rules). The treasury held 0 to 10,800 dn after 15 years and at most 22,000 to 46,800 dn in 50 (it passed 200,000 before). Those savings cannot buy more than the yearly budget and the wage limit allow.

## Morale, dilemmas and grudges
All numbers are first guesses, checked in simulated careers. They sit at the top of morale.js and dilemmas.js, in FORM (engine.js), GRUDGE_CROWD (economy.js) and REMATCH (career.js).

- **Morale** runs from 0 to 100 and starts at 60: Inspired from 80, Happy from 65, Content from 45, Unhappy from 25, then Bitter. Only your fighters have it. A win adds 5 and a loss takes 5, a little more in a grudge match. A fighter who has been ready for more than 5 weeks without a booking loses 2 a week (3 weeks if Driven or Ambitious, 8 if Patient), but never below 25 from waiting alone. A broken promise costs 18. Each week 6% of the distance back to 60 is made up.
- **What it does.** Accuracy changes by at most 2 points either way: against an equal, about 53% wins at the top and 46% at the bottom. Inspired fighters renew for 10% less, unhappy ones ask 15% more, and bitter ones will not renew. Leaving the school resets it.
- **Dilemmas** come at most every 4 weeks, in practice about four a year, one at a time. Each answer states its effects. Moving on without an answer takes the last one, which never costs money. A fighter sent out before recovering starts at 80 condition and 85 stamina.
- **Grudges** grow from repeat meetings: Rivals after two, Bitter rivals after three and Sworn enemies after five, the last two only if each has won. Crowd takings rise by 25% per level, and both fighters gain a little extra popularity. The calendar brings back old opponents of a similar standard more often; about one match in five is a grudge match. A grudge does not change how the two fight.

## Circuits and events (provisional)
World places stretch with the world (`top` in circuits.js, `size` in economy.js). The table is for twenty schools; careers with 16 keep the top 80, 40 and 24 they began with.

| Circuit | To qualify | Opponents around | Prize | Crowd | XP | Winner's extra popularity |
|---|---|---|---|---|---|---|
| Local | Open to everybody | 60 overall | ×0.7 | ×0.5 | ×1 | 0 |
| Provincial | 5 career wins, top 100 in the world, 62 overall | 69 | ×1 | ×0.7 | ×1.3 | +1 |
| Grand | 13 career wins, top 50, 70 overall | 76 | ×1.4 | ×1 | ×1.7 | +2 |
| Imperial | 23 career wins, top 30, 76 overall | 83 | ×2.2 | ×1.6 | ×2.2 | +3 |

- Each fighter climbs alone, and keeps a level for good (`circuit` on the fighter). Rivals climb by the same rules, checked every week, in the simulated past too. Lower events stay open. There are no travel costs and every region is open from the start.
- Each week has eight events: a local one in every region, two provincial and one grand, which take turns between regions, and an imperial one in Aurelia. Local rings stand in the towns of the save's own schools; the great arenas in towns without one.
- Opponents have qualified for the event and come from its region where possible. They are chosen around the overall in the table, moved about a third of the way towards your own fighters at that level. They stay the same until the week comes. Those in the next two weeks do not fight elsewhere, so they are fit.
- Nobody fights twice in a week. Matches within two weeks of each other can be booked, with a warning, because recovery takes one to three weeks.
- Simplified for now: rival matches are not shown as events. For XP they count as the highest level both fighters have reached. Booking every event earns far more than about three matches a week does, for which prizes were tuned.

## Championships (provisional)
Seven titles: one for each class and the open Imperial Grand Championship. The rules are in titles.js, and `RULES` there holds the numbers.

- Challengers: the highest ranked fighter who is fit gets the match. A class title takes a place in the top five of the class and the Grand circuit. The grand title takes a class title, or the top five in the world and the Imperial circuit.
- Dates: class champions defend twice a year, from week 4 and week 16, one class a week. The grand title is fought in week 24. Opponents are named three weeks before, and a match waits up to four weeks for somebody who is recovering.
- A draw keeps the champion. Without a champion, the top two challengers fight for the title. After losing a title match, a fighter needs two wins before another.
- A champion may put a defense off once, by up to four weeks. Refusing again, or still being unfit after the wait, gives up the title. Retiring vacates it. Changing schools does not.
- Your fighters get an offer, shown at the school, on the map and on the schedule. No answer by the next week means yes. A title match replaces an ordinary booking in the same week. Two fighters of your school can meet for a title.
- A class title that becomes vacant is filled as soon as two challengers are fit, three weeks later. The grand title waits for week 24.
- Class title matches pay ×3 prize and ×2.2 crowd, the grand title ×5 and ×3.5 (`TITLES` in circuits.js). In simulated careers of eight years they brought in about a tenth of all match income.
- Rivals follow the same rules, in the simulated past too, so a new career starts with champions and past champions.

## Tournaments (provisional)
Four tournaments a year with eight fighters each: Provincial, Grand, Imperial, and one for a class that changes every year. The rules are in tournaments.js (`RULES`, `KINDS`).

- Places are given out in week 8 by world ranking. Each circuit has its own tournament, so prospects have something to win. The class tournament takes the best of its class who are not in the Imperial one. A fighter can be in one tournament, a school can have several fighters in each, and a circuit with too few fighters fills up from the level below.
- Rounds are in weeks 11, 13 and 15. Teammates are kept in opposite halves where possible, and fight normally if they meet. A draw sends the higher seed through.
- Your fighters who qualify are entered automatically and their matches are booked. You can withdraw them: before the first round the next in line takes the place, after that the opponent goes through.
- A fighter who has not recovered starts a round tired, with 80 condition and 85 stamina. Title matches wait for tournament rounds.
- The winner gets a purse (60, 120, 250 dn, or 150 dn for the class). Winning the class or Imperial tournament also earns the next match for that title, whatever the fighter's ranking. Wins are kept apart from titles, and matches count towards career records.
- Rivals follow the same rules, in the simulated past too.

## The Schools Cup (provisional)
A yearly knockout between schools. The rules are in cup.js (`RULES`, `REWARDS`).

- **Getting in.** The two schools with the highest reputation in each region are named in week 2. Regional finals are in week 5, semifinals in week 18 and the final in week 21, clear of tournament rounds and the grand title. You may give the place up before week 5, and the next school takes it.
- **A tie** is five matches in order, and the first school with three wins goes through. If the wins are level, the favourite does. Fighters who are not needed stay fresh.
- **Naming a team.** The favourite, with the higher reputation, names its five in order. The underdog sees them and answers. The team screen starts from your five strongest, and says how each pairing looks (`ODDS`, measured in simulated matches).
- **Rivals.** A favourite sends its best five in any order. An underdog looks at every order of its best six, with a doubt about each pairing (`DOUBT`). In simulated worlds the favourite won a little over half of the ties.
- **Who can be picked.** A fighter with another match that week cannot. A tired one can, and starts with 80 condition and 85 stamina. An empty place is a lost match. Rivals likely to be picked take no other match close to a tie.
- **Rewards.** In all, 80 dn for a regional title, 150 dn for a lost final and 400 dn for the Cup, with 1, 2 and 5 reputation. Matches also pay prize ×1.5 and crowd ×1.6. A lost final starts a grudge.
- The simulated past has a Cup every year. An older career joins at its next week 2. A tie still open when `advance` is called is fought by the five strongest.

## Schools with character
schools.js holds the rules, and a school's page under World shows them in words.
- **Taste** never changes, and follows from the story of the school. There are eight: raises its own, buys proven names, keeps to one class, signs its neighbours, loves a show, gives second chances, wants them strong, wants them clever. It adds 9 to 18 points when a school compares free agents by overall, and decides how often it trains a beginner instead (from 80% down to 10%).
- **Ambition** is what a rival wants from the coming years: championships, a full chest, the next generation or revenge. It changes who is worth keeping and signing. After four years without success a new head arrives with another ambition, and a full chest is spent.
- **Purse** (Poor to Rich) limits wages and moves slowly with ranking, supporters and thrift. **Public** is the mood of the supporters, from Hated to Loved. Both are separate from reputation, so a leading school can be poor or disliked.
- **Grudges between schools** have four steps. They come from before the records, from a championship lost, or from a good fighter signed away within 16 weeks of leaving a school that wanted to keep them. Schools with a grudge meet more often. From the third step, matches between them and yours draw crowds one grudge level higher. They cool by a step in about two years.
- **Your school** keeps its tradition when you take it over: its supporters come to see a certain kind of fighter, and a win by one lifts their mood 1.5 more. If the name is not well liked, wins bring back fewer people.

## Saving and migration
The current career is in localStorage. Up to five others can be put aside in IndexedDB (`bronze-banner-shelf`). A career is stored there before another takes its place.

Builds, backgrounds, legacy fighters, school stories and aims were added within version 5. Older careers keep their schools and fighters as they are; the new kinds of fighters arrive with the next newcomers, and there is no first aim. History shows the years they have.

The character of schools was added within version 5 too. In an older career every rival is given one that fits its place, established schools get their own tradition, and nothing the player has changes. The first aim stays as it was.

Worlds had 16 schools before they had twenty, and a school had 15 places before it had 10. An older career keeps its 16 schools and everybody in its roster; nobody new can join while 10 or more are there.

Version 4 careers upgrade to `bronze-banner-career-v5` and the old save is kept. Fighters, records, bookings and history are unchanged. Everyone gets a contract, ranking points are estimated from known results, and a roster too strong for the wage limit gets cheaper first contracts so nobody is lost.

Circuits were added within version 5. Fighters in older careers are placed by the record and ranking they have, with no invented event history. Matches already on the calendar, booked or not, stay as exhibitions with their old opponents and prizes until their week passes.

Championships were added within version 5 too. In an older career all seven titles start vacant with no past champions, because none were fought. The first champions are decided on the next title dates.

Tournaments were added within version 5 as well. In an older career the first draw is the next week 8, with no past winners. Fighters keep the circuit they have reached, even if they would not meet the new minimum overall.

Life stories (`life`, `feuds`) were added within version 5: older careers start with none and write them from then on, while titles, tournaments and schools are told from the records they already had.

The Hall of Fame (`fame`) was added within version 5: an older career gets the names its past deserves when it is opened, and an empty courtyard in which everybody who earned a statue can still have one.

Morale and dilemmas were added within version 5: careers without them start neutral, and nothing else changes.

The chase was added within version 5 (`chase`). An older career keeps its treasury, buildings and contracts. For a day there were also challenges between schools for money (`contest`); a career that has one booked gets the stake back when it is opened; the new budget rules start with the next year.

Career data uses `bronze-banner-career-v5` localStorage. `fighters` holds one complete record per person, keyed by a permanent id: identity, class, current attributes, disciplines, techniques, traits, age, birthday, region, potential, popularity, match record, XP, training goal, `auto`, recovery, `schoolId` (null when unattached), `status` (active or retired), `moves` (joined, left, retired), `seasons` (one line per year; they always add up to the record), `recent`, `met` (results per opponent), streaks and peak overall. `contract` (weekly wage and last year), `hiddenTraits`, `scouted`, `freeSince` and `rating` serve contracts, scouting and rankings. Records are never deleted, so match history always resolves. The save also holds the school and its record, rival `schools`, `regions`, `years`, `news`, the random `seed`, week, offers, bookings and match history. Detailed statistics are kept for the 60 newest matches. Match rows and `recent` also keep how and in which round a match ended; results from before rounds existed lack this and show their old wording. A 40-year career takes about 0.7 MB. Missing fields are filled with defaults on load. In code, use `Career.sign`, `addFighter`, `join`, `release` and `retire` instead of editing the save directly.

Reloading a pending live match leaves it booked; restarting may produce a new result. A completed booking cannot be replayed. Use one open game tab at a time (no cross-tab coordination). No cloud/device sync: clearing browser/site data removes saves. If a save cannot be read, a session-only game avoids overwriting it.
Version 3 careers keep their week, fighters, training, bookings, offers and history. A world and its past are generated around them, the 20 known opponents join rival schools, and a fighter already above potential has potential raised to match.

Older saves (`bronze-banner-career-v4`, `bronze-banner-career-v3`, `bronze-banner-career-v2` and `bronze-banner-phase1-v1`) upgrade automatically and are retained as backups. The upgrade adds stored progress to the starting fighters in engine.js, so keep their ids and values stable. From the phase 1 prototype, the existing four fighter records, training points, techniques and previous attribute purchases migrate. Power/endurance remain; agility maps to speed, guard to resilience, technique to dexterity. Other new attributes/skills use provisional base values. Available older exhibition history is imported without dates, and opponent records reconstructed from those entries only (the previous game kept only 40 recent results and did not store opponent totals). Week 1 begins the career; old matches count in lifetime school records but do not occupy the calendar.

Techniques bought in earlier versions, including in general skills a class no longer trains, are kept: they still work in matches and that skill stays on the fighter's map. Training points become XP at ten to one when a save loads.
