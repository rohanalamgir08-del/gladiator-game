# Making an armor set that fits every fighter

**One body, one drawing.** All five builds are the same Athletic painting,
stretched by the numbers in `armor-fit.js`. Armor painted over that painting
goes through the same stretch, so a set is drawn once and fits all five.
Armor never brings a body of its own.

## Drawing a set
1. Start from `art/body/athletic-template.png` (the game's body at four times
   its size, on flat green). `athletic-joints.png` is the same with the joints marked.
2. Ask the image generator to *edit that picture*: add the armor, and change
   nothing about the pose, hands, skin, proportions, size or position.
3. Reject the result if the body moved. Lay it over the template: shoulders,
   elbows, wrists, waist, knees and ankles must match.
4. Cut out the armor only, with no skin, into 384 x 648 transparent layers.

An outfit on a finished character with its own anatomy works only when a flat
color mask comes with it (metal red, accent green, leather blue, cloth yellow,
body magenta). The four sets here were cut from such sheets. Without the mask,
skin and armor cannot be told apart cleanly.

A closed helmet must reach just below the chin. The page hides the head and
lets the neck run up inside the helmet.

## Layers
Each layer hangs on one region: `torso` (harness, belt, drape, helmet),
`arm` (shoulder plates, arm guards, bracers) or `leg` (greaves, wraps).
Joined pieces may stay together inside a region. Split them where they cross
from one region to another, such as a sleeve attached to a chest plate.
Metal layers have a `-mask.png`, red for primary metal, green for accent and
blue for a crest dyed in the school's color.

    ArmorFit.fit(layerPixels, 'massive', 'arm')

`murmillo-lab.html` is the working example. The layers are in
`art/armor/<set>`. A new set needs its layers
there and an entry in `SETS` on that page. Helmets are 384 x 680, with 32 extra
rows on top for the crest, and move with the head without being stretched.

## Joints on the 384 x 648 canvas
Left and right of the picture, as x,y.

| Build | Shoulder | Elbow | Wrist | Waist | Hip | Knee | Ankle |
|---|---|---|---|---|---|---|---|
| Athletic | 107,165 / 276,165 | 92,240 / 291,240 | 92,318 / 291,318 | 139,264 / 244,264 | 127,330 / 256,330 | 147,440 / 236,440 | 133,560 / 250,560 |
| Lean | 115,165 / 268,165 | 103,241 / 280,241 | 102,319 / 281,319 | 146,265 / 237,265 | 133,331 / 249,331 | 149,442 / 233,442 | 136,563 / 247,563 |
| Muscular | 92,164 / 291,164 | 71,238 / 312,238 | 69,314 / 314,314 | 137,261 / 246,261 | 121,326 / 262,326 | 143,434 / 240,434 | 128,552 / 255,552 |
| Stocky | 90,198 / 293,198 | 68,264 / 315,264 | 68,333 / 315,333 | 125,285 / 258,285 | 115,344 / 268,344 | 140,441 / 243,441 | 123,546 / 260,546 |
| Massive | 65,156 / 317,156 | 41,228 / 341,228 | 40,303 / 342,303 | 120,251 / 262,251 | 105,314 / 278,314 | 132,420 / 251,420 | 113,535 / 270,535 |
