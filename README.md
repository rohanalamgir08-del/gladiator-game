# gladiator-game — Bronze & Banner
An original fictional gladiator school management prototype. Phase 1 is a small, non-lethal exhibition simulator, not a complete career game. The longer-term direction is in [docs/project-vision.md](docs/project-vision.md).

## Play
Open https://rohanalamgir08-del.github.io/gladiator-game/ on a phone or computer. Choose one of four school gladiators, choose one of three opponents and enter the arena. Watch live commentary, pause, speed up or finish immediately. Review results and spend earned training points. A win gives two points; a loss or draw gives one. Each point increases one selected attribute by one, capped at 99.

## Run and test locally
No dependencies, account or server are needed. Download the repository (Code > Download ZIP), extract it and open index.html in a browser. For reliable storage behavior use the hosted site. If you have Node.js 18 or later, open a terminal in the extracted folder and run:
```
node --test tests/engine.test.js
```
No npm install is necessary.

## Deploy
GitHub Pages is configured for main, / (root). Commit the project files to main and wait for the Pages build in the Actions tab, then open the play URL. All script and stylesheet paths are relative so the game works under /gladiator-game/.

## Code
- index.html: screens and controls
- style.css: responsive, original retro interface
- engine.js: fighter data, loadouts, attributes and independent event-based simulation
- game.js: interface, match timing, basic training, local saves
- tests/engine.test.js: deterministic simulations and balance checks

## Provisional rules
Four roster fighters, three fixed opponents. Five attributes (power, technique, agility, defense, endurance), each 1–99. Overall is their rounded arithmetic mean and is not used by the match engine.
Each exhibition starts with 100 stamina and condition, ends at zero condition or after 24 exchanges, and involves no permanent injuries. Each exchange chooses actions based on attributes, loadout and current stamina; initiative is weighted by agility; individual challenges may miss, be blocked, or reduce condition, with random variation. At the time limit the score is remaining condition + 0.35 × pressure applied + 0.4 × successful challenges; a difference below 2 is a draw.
Bulwark has higher block chance and armor but greater action stamina cost. Vanguard has better accuracy and lower stamina cost but less protection. Equipment modifiers and rules are in engine.js. Values and labels are placeholders, open to balance changes. Training, roster records, and 40 recent exhibition results are saved in localStorage (key bronze-banner-phase1-v1); a different browser/device has a separate save and clearing site data removes it. Reloading mid-match abandons that match; only completed matches award points. Every match starts fresh. No real-money mechanics, online multiplayer, recruitment, world generation, championships, or permanent careers yet.
