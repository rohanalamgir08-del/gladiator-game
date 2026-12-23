# Bronze & Banner — Living world
An original fictional gladiator school management game. The exhibitions are non-lethal, abstract sporting contests. This is an early career prototype, not the final visual design.

## Play
Open https://rohanalamgir08-del.github.io/gladiator-game/ on a phone or computer.
1. Roster shows your eight fighters, their records, readiness and next booking. Select a fighter to open their profile and development.
2. Calendar offers three match opportunities per week across the current week and the next three. Pick an eligible fighter and book. You can cancel pending bookings.
3. Watch a current-week match with live commentary, pause, 4× speed and Finish now, or select Simulate for an immediate result.
4. Complete or cancel all current-week bookings, then Advance week. Unbooked fighters can rest; booking is optional. An earlier match that extends recovery past a future booking makes that booking missed when its week arrives (no loss, no training reward).
5. World has News, Schools (16 rivals in four regions), Fighters (filter and sort everyone active) and Past (retired greats and a line for every year). Names open full profiles: season by season results, rivalries and latest matches.
6. Each win earns 2 training points; draws/losses earn 1. Fighters also grow a little by themselves while young and fade from about 31. Spend points on attributes (+1), disciplines (+1; Prodigy +2; up to potential + 10) or techniques (2/3/4 points for learned/practiced/mastered, Quick Learner discount of 1).
7. Fighters age and retire. They give 12 weeks’ notice; a trainee takes the place if the school would drop below eight.
8. Release a fighter from their profile to free a place (15 at most, at least one must stay). Their pending bookings are cancelled; records, development and history stay. A released fighter trains and fights on their own, can appear as an opponent and can be invited back from their profile. New recruits and signing rules come with free agency.

## Run / test / deploy
No server or account is needed. Download ZIP from GitHub, extract, open index.html. For reliable browser storage use the live site or a local static HTTP server. With Node.js 18+:
```
node --test tests/*.test.js
```
Optional browser smoke test: if Playwright and its Chromium browser are installed, run `node tests/browser-smoke.cjs`, `node tests/browser-trees.cjs` and `node tests/browser-world.cjs` (set CHROMIUM_PATH for an alternate Chromium binary). The standard unit tests have no dependencies.
GitHub Pages serves main, root; commit and push to main, wait for the Pages workflow in Actions, then open the URL. All asset paths are relative.

## Code
- engine.js: starting fighters (used only to begin a career or upgrade an old save), loadouts, disciplines, technique mastery, traits, event simulation and report factors.
- people.js: rules for one fighter, the same for the player and rivals: record format, training costs and limits, growth, aging, retirement odds, results.
- world-data.js: regions, towns, school and fighter names, class leanings.
- world.js: world generation, the weekly step (rival matches, training, birthdays, newcomers, year end), news.
- world-view.js: World screen and career pages.
- career.js: versioned saves and upgrades, joining, leaving and retiring, schedule, eligibility, the player's matches and training.
- techniques.js: discipline trees as data (names, effects, conditions, paths).
- commentary.js: turns the engine's event beats into varied text; its randomness is separate from the match.
- skill-tree.js: skill tree screen.
- game.js: browser interface and live playback.
- index.html / style.css: temporary responsive interface.
- tests/: deterministic engine and career tests and optional browser smoke.

## Provisional rules and scope
Seven attributes (power, speed, endurance, resilience, strength, dexterity, Combat IQ), 0–99 training cap. Overall is the rounded arithmetic mean; the provisional display-only star bands are: below 50 = 1, 50–54 = 1.5, 55–59 = 2, 60–64 = 2.5, 65–69 = 3, 70–74 = 3.5, 75–79 = 4, 80–89 = 4.5, and 90+ = 5. Neither rating is used as a match input. Popularity grows on completed matches (win +3, draw/loss +1, Showman additional +2, capped at 100) and loses a fifth each year; no economic effect yet.
Five universal disciplines and class-specific equipment disciplines have numerical proficiency. Each class has three signature techniques, the moves it chooses between in a match. Every discipline also has a tree: a foundation, learned free at 65 proficiency, then a permanent choice of one of two paths, which needs the foundation at Practiced and 70 proficiency. Techniques change accuracy, guard, stamina, momentum or action choice, some only in certain situations (tired, behind, moving first), and some trigger counters, follow-ups or net tangles. Counters and follow-ups add pressure but do not count as clean scores for the judges. All names and numbers are provisional. Disciplines influence the game engine separately from attributes. Specialist adds an effective bonus to the first class discipline. Multiple traits influence simulated choices, stamina, accuracy, development or popularity. Legacy Bulwark and Vanguard are now Murmillo and Retiarius; the stable IDs and technique IDs preserve development. Other classes: Thraex, Secutor, Dimachaerus, Hoplomachus. All six have their own equipment modifiers and techniques.
Each match starts with fresh meters and lasts up to three rounds of three minutes, ten exchanges each. In the break, stamina partly returns (more with endurance and conditioning) and momentum settles; condition does not return. In the last round, a fighter behind on the cards takes more risks and one in front protects the lead. The engine chooses abstract actions based on mastery, skills, attributes, traits and fatigue; equipment changes scoring/guard/stamina outcomes. Momentum affects initiative and accuracy. Default playback 2.2 seconds/exchange (longer when more happens and at the end of a round), 4× speed optional. Report condition and applied pressure comparisons are independent.

How a match is won (first guesses, all in RULES, JUDGES and finish() in engine.js):
- **Judges.** Three judges score each full round 10–9, 10–8 if one-sided, or 10–10 if level. The Magistrate looks at pressure and knockdowns, the Veteran at clean scores and blocks, the Tribune at initiative and boldness. Two of three must agree on a winner; otherwise it is a draw.
- **Knockout.** Any clean score can floor an opponent, more easily a worn or tired one. The fall costs condition, and the fighter may not get up in time.
- **Umpire stoppage.** At 15 condition or less, three scores without reply end it.
- **Could not continue.** Condition reaches zero.
- **Yield.** At a break, a fighter with 25 condition or less may give up. Resilience, Driven, Steady and being ahead make that less likely.

Tuned by simulation: close matches between the starting fighters go to the judges about three times in four, and between developed rivals about two in five; around 2–4% are draws.
Recovery is an abstract readiness cooldown, not a persistent injury system: 1–3 weeks based on final condition, stamina and endurance. Each fighter may compete once per week. Both opponents receive records, readiness and popularity changes. Opportunities rotate among the active opponents and are stored in the save; if an opponent leaves the pool, only their own open offers get a replacement. Each week offers one opponent well below one of your fighters, one a little below and one about level. A signature defence steadies stamina and momentum as well as raising guard. No costs, contracts, recruitment, rankings or championships yet.

## The living world
A new career generates four regions, 16 rival schools and their fighters from one stored seed, then plays 12 years of matches with the same weekly rules used afterwards, so every record in the past was really fought. Everybody in the first generation starts young, so nobody has unexplained results.

Each week rivals who are ready may fight someone near their level, usually from their own region and sometimes an old foe. Fighters on your calendar for coming weeks rest, so they stay available. Rivals earn training points as you do (win 2, otherwise 1), plus a little coaching from better schools, and spend them by the same rules on attributes, disciplines, techniques and one path per discipline; aggressive and careful traits steer the path. Schools gain or lose level at the end of a year depending on results.

All of these numbers are first guesses, tuned by simulation:
- A year is 24 weeks. Careers come out at about 60 to 90 matches.
- World: 4 regions, 4 rival schools each, 7 to 9 fighters per school, about 120 in all.
- Newcomers are 18 to 20. Natural growth is about 3 overall a year at 20, near zero by 30, and slows close to potential. Decline starts at 31 and reaches 3 or more a year from 36. Speed goes first; Combat IQ does not fade.
- Potential caps overall; disciplines may exceed it by 10.
- From 31 each birthday carries a rising chance of a last season (4% at 31, 24% at 34, 65% at 37, certain at 40), higher after a steep decline, lower in good form. Fighters who lose heavily may stop from 25.
- Stopgap until free agency: when one of your fighters retires and fewer than eight remain, a local trainee joins. Releasing somebody brings no replacement.

Region names follow the design outline; Vespera and Nerath from earlier versions became Thessara and Vardania.

## Saving and migration
Career data uses `bronze-banner-career-v4` localStorage. `fighters` holds one complete record per person, keyed by a permanent id: identity, class, current attributes, disciplines, techniques, traits, age, birthday, region, potential, popularity, match record, training points, recovery, `schoolId` (null when unattached), `status` (active or retired), `moves` (joined, left, retired), `seasons` (one line per year; they always add up to the record), `recent`, `met` (results per opponent), streaks and peak overall. `contract` and `hiddenTraits` are reserved for later phases and have no effect yet. Records are never deleted, so match history always resolves. The save also holds the school and its record, rival `schools`, `regions`, `years`, `news`, the random `seed`, week, offers, bookings and match history. Detailed statistics are kept for the 60 newest matches. Match rows and `recent` also keep how and in which round a match ended; results from before rounds existed lack this and show their old wording. A 40-year career takes about 0.7 MB. Missing fields are filled with defaults on load. In code, use `Career.addFighter`, `join`, `release` and `retire` instead of editing the save directly.

Reloading a pending live match leaves it booked; restarting may produce a new result. A completed booking cannot be replayed. Use one open game tab at a time (no cross-tab coordination). No cloud/device sync: clearing browser/site data removes saves. If a save cannot be read, a session-only game avoids overwriting it.
Version 3 careers keep their week, fighters, training, bookings, offers and history. A world and its past are generated around them, the 20 known opponents join rival schools, and a fighter already above potential has potential raised to match.

Older saves (`bronze-banner-career-v3`, `bronze-banner-career-v2` and `bronze-banner-phase1-v1`) upgrade automatically and are retained as backups. The upgrade adds stored progress to the starting fighters in engine.js, so keep their ids and values stable. From the phase 1 prototype, the existing four fighter records, training points, techniques and previous attribute purchases migrate. Power/endurance remain; agility maps to speed, guard to resilience, technique to dexterity. Other new attributes/skills use provisional base values. Available older exhibition history is imported without dates, and opponent records reconstructed from those entries only (the previous game kept only 40 recent results and did not store opponent totals). Week 1 begins the career; old matches count in lifetime school records but do not occupy the calendar.

The skill tree screen has a Signature tab for the class techniques and one tab per discipline. A ▲ marks a tab with an affordable technique. Choosing a path asks for confirmation. Saves from before discipline trees need no conversion: foundations follow from stored proficiency, and paths start locked.
