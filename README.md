# Bronze & Banner — Phase 2
An original fictional gladiator school management game. The exhibitions are non-lethal, abstract sporting contests. This is an early career prototype, not the final visual design.

## Play
Open https://rohanalamgir08-del.github.io/gladiator-game/ on a phone or computer.
1. Roster shows your eight fighters, their records, readiness and next booking. Select a fighter to open their profile and development.
2. Calendar offers three match opportunities per week across the current week and the next three. Pick an eligible fighter and book. You can cancel pending bookings.
3. Watch a current-week match with live commentary, pause, 4× speed and Finish now, or select Simulate for an immediate result.
4. Complete or cancel all current-week bookings, then Advance week. Unbooked fighters can rest; booking is optional. An earlier match that extends recovery past a future booking makes that booking missed when its week arrives (no loss, no training reward).
5. Opponents shows the active rivals (20 at the start); open a profile to inspect their records and history.
6. Each win earns 2 training points; draws/losses earn 1. Spend points on attributes (+1), disciplines (+1; Prodigy +2) or techniques (2/3/4 points for learned/practiced/mastered, Quick Learner discount of 1).
7. Release a fighter from their profile to free a place (15 at most, at least one must stay). Their pending bookings are cancelled; records, development and history stay. A released fighter can appear as an opponent and can be invited back from their profile. New recruits and signing rules come with free agency.

## Run / test / deploy
No server or account is needed. Download ZIP from GitHub, extract, open index.html. For reliable browser storage use the live site or a local static HTTP server. With Node.js 18+:
```
node --test tests/*.test.js
```
Optional browser smoke test: if Playwright and its Chromium browser are installed, run `node tests/browser-smoke.cjs` and `node tests/browser-trees.cjs` (set CHROMIUM_PATH for an alternate Chromium binary). The standard unit tests have no dependencies.
GitHub Pages serves main, root; commit and push to main, wait for the Pages workflow in Actions, then open the URL. All asset paths are relative.

## Code
- engine.js: starting fighters (used only to begin a career or upgrade an old save), loadouts, disciplines, technique mastery, traits, event simulation and report factors.
- career.js: versioned saves, fighter records, joining, leaving and retiring, schedule, eligibility, recovery, outcomes, history, training.
- techniques.js: discipline trees as data (names, effects, conditions, paths).
- commentary.js: turns the engine's event beats into varied text; its randomness is separate from the match.
- skill-tree.js: skill tree screen.
- game.js: browser interface and live playback.
- index.html / style.css: temporary responsive interface.
- tests/: deterministic engine and career tests and optional browser smoke.

## Provisional rules and scope
Seven attributes (power, speed, endurance, resilience, strength, dexterity, Combat IQ), 0–99 training cap. Overall is the rounded arithmetic mean; the provisional display-only star bands are: below 50 = 1, 50–54 = 1.5, 55–59 = 2, 60–64 = 2.5, 65–69 = 3, 70–74 = 3.5, 75–79 = 4, 80–89 = 4.5, and 90+ = 5. Neither rating is used as a match input. Potential is an estimate, not a simulated growth ceiling; ages and regions are fixed placeholders. Popularity grows on completed matches (win +3, draw/loss +1, Showman additional +2, capped at 100); no economic effect yet.
Five universal disciplines and class-specific equipment disciplines have numerical proficiency. Each class has three signature techniques, the moves it chooses between in a match. Every discipline also has a tree: a foundation, learned free at 65 proficiency, then a permanent choice of one of two paths, which needs the foundation at Practiced and 70 proficiency. Techniques change accuracy, guard, stamina, momentum or action choice, some only in certain situations (tired, behind, moving first), and some trigger counters, follow-ups or net tangles. Counters and follow-ups add pressure but do not count as successful challenges in the decision score. All names and numbers are provisional. Disciplines influence the game engine separately from attributes. Specialist adds an effective bonus to the first class discipline. Multiple traits influence simulated choices, stamina, accuracy, development or popularity. Legacy Bulwark and Vanguard are now Murmillo and Retiarius; the stable IDs and technique IDs preserve development. Other classes: Thraex, Secutor, Dimachaerus, Hoplomachus. All six have their own equipment modifiers and techniques.
Each match starts with fresh meters and runs up to 30 exchanges. Zero condition ends the contest; time-limit score is remaining condition + 0.35 × pressure applied + 0.4 × successful challenges; difference below 2 is a draw. The engine chooses abstract actions based on mastery, skills, attributes, traits and fatigue; equipment changes scoring/guard/stamina outcomes. Momentum affects initiative and accuracy. Default playback 2.2 seconds/exchange (longer when more happens), 4× speed optional. Report condition and applied pressure comparisons are independent.
Recovery is an abstract readiness cooldown, not a persistent injury system: 1–3 weeks based on final condition, stamina and endurance. Each fighter may compete once per week. Both opponents receive records, readiness and popularity changes. Opportunities rotate among the active opponents and are stored in the save; if an opponent leaves the pool, only their own open offers get a replacement. Rivals do not compete offscreen. No costs, contracts, recruitment, rankings, championships, aging or generated world yet.

## Saving and migration
Career data uses `bronze-banner-career-v3` localStorage. `fighters` holds one complete record per person, keyed by a permanent id: identity, class, current attributes, disciplines, techniques, traits, age, region, potential, popularity, match record, training points, recovery, `schoolId` (null when unattached), `status` (active or retired) and `moves` (joined, left, retired). `contract` and `hiddenTraits` are reserved for later phases and have no effect yet. Records are never deleted, so match history always resolves. The save also holds the school and its lifetime record, week, offers, bookings and match history. Missing fields are filled with defaults on load. In code, use `Career.addFighter`, `join`, `release` and `retire` instead of editing the save directly; retirement has no button yet.

Reloading a pending live match leaves it booked; restarting may produce a new result. A completed booking cannot be replayed. Use one open game tab at a time (no cross-tab coordination). No cloud/device sync: clearing browser/site data removes saves. If a save cannot be read, a session-only game avoids overwriting it.
Older saves (`bronze-banner-career-v2` and `bronze-banner-phase1-v1`) upgrade automatically and are retained as backups. The upgrade adds stored progress to the starting fighters in engine.js, so keep their ids and values stable. From the phase 1 prototype, the existing four fighter records, training points, techniques and previous attribute purchases migrate. Power/endurance remain; agility maps to speed, guard to resilience, technique to dexterity. Other new attributes/skills use provisional base values. Available older exhibition history is imported without dates, and opponent records reconstructed from those entries only (the previous game kept only 40 recent results and did not store opponent totals). New rivals start at zero. Week 1 begins the career; old matches count in lifetime school records but do not occupy the calendar.

The skill tree screen has a Signature tab for the class techniques and one tab per discipline. A ▲ marks a tab with an affordable technique. Choosing a path asks for confirmation. Saves from before discipline trees need no conversion: foundations follow from stored proficiency, and paths start locked. Rivals use foundations but do not choose paths yet.
