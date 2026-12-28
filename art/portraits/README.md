# Portrait pieces

Portraits are put together by `portrait-art.js` from the pictures in this folder. `pieces.json` lists them. After any change here run

```
node tools/build-portraits.js
```

which checks the pieces and writes `portrait-pieces.js`, the only file the game loads. `tests/portraits.test.js` fails when that was forgotten.

## A picture
- PNG, 112 by 130 pixels, RGBA with 8 bits per channel, already in its place. A pixel is either there or empty.
- Colours do not matter, only how light a pixel is, except for the whites of the eyes. The game gives every piece its skin, hair and cloth colour.

## An entry in pieces.json
| Key | What it means |
| --- | --- |
| `id` | A name of its own. Never reuse or rename one: it decides who has the piece, so everybody with it would change. |
| `layer` | `head`, `cloth`, `beard` or `hair`, stacked in that order. `ears` is a feature that goes into a head. |
| `frame` | Whom it fits, `man` or `woman`, or both as a list. Heads and cloth never fit both. |
| `file` | The picture, from this folder. |
| `suits` | Hair: `bun braids crop curls long shaved topknot`. Beard: `full short moustache`. Hair that suits nobody's style is still used when a style has no piece; a beard is not. `shaved` means no hair for a man. |
| `older` | Head only: the id of the same person's face from the age of 33. |
| `faces` | Head only: paintings of the same person with another expression, such as `{"grin": "man21-grin"}`. The names are those of `LOOKS` in expression.js: `soft`, `grin`, `fierce`, `guarded` and `low`. Any of them can be missing. |
| `only` | Keeps a piece from being chosen on its own, as for an older face. |
| `from` | The age from which it is worn, as for a receding hairline. |
| `through` | How much skin shows through, 0 to 1, for stubble and very short hair. |
| `mouth` | Head only: how many rows the mouth sits lower (or, below 0, higher) than on the first man. |
| `brow` | Head only: the same for the brows. |
| `still` | Head only: 1 for a face with so strong an expression of its own that no mood moves it. |
| `dots` | Head only: 1 for a face put together from parts of others. Single dots left on its skin are taken away. |
| `broad` | Head only: how much wider hair and beard have to be, as `[1.07, 1.22]`, for a head far broader than the others. |
| `dark` | Head only: how dark a brow is, from 0 to 255, when the shadows of the face are darker than 75. |
| `grey` | Head only: 1 when the brows were painted grey. |
| `iris` | Head only: where the eyes are, as `[middle of the left iris, middle of the right one, first row, row after the last]`, and how far an iris reaches on either side of its middle where that is more than 1. The irises can then have any colour, and the whites stay clear on every skin. |
| `smoothing` | Passes over nearby skin tones before packing (default 3). Use 1 where shallow shadows disappear. |
| `details` | Optional pixel rows after classification. Each row is `[y,x,"s70 s82"]` with material letters and tones from 0 to 100. A null x centers an odd-length row on each iris. A dot leaves a pixel unchanged. |
| `teeth` | Head only: 1 for a smile that shows them. |
| `often` | How often it is worn next to an ordinary piece: 0.3 is three for every ten. Leave it out for an ordinary piece. For elaborate hair. Faces are all worn equally often; what is rare about somebody is a feature, see below. |
| `neck` | Head only: how many pixels wider the neck is on either side, or below 0 narrower. |
| `zone` | Feature only: boxes that say which part of the picture is the feature. |
| `keep` | Circles `[x, y, radius]` that keep their own colour, such as a brooch. |
| `darker` | Above 1 makes the middle colours darker, for a piece that was painted very light. |
| `wide` | Head only: 1 or 2 for a jaw that is wider than the picture. |
| `thick` | Head only: 1 for heavier brows. |
| `brows`, `eyes`, `lips` | Boxes `[left, top, right, bottom]` on a head. They come from the frame; give them here only when a face differs. |

## Features
Freckles, the colour of the eyes and battered ears can come with any face, so no face should have them painted on. `features/ears.png` is a whole head from which only the `zone` is used. `art.js` says how many have them (`IRISES`, `FRECKLED`); battered ears are earned, see `marks.js`.

## Smiles
An expression is always a whole portrait of the same person, painted that way: cheeks, eyelids and shadows change with it, and a mouth put onto a neutral face looks false. To add one, save it as `heads/<id>-<look>.png`, give it a line of its own with `"only": "face"` and `"still": 1`, and name it in `faces` of the ordinary head (and of its `older` one, if it has a painting too). expression.js says who shows it, and when.

Lips are found by being redder than skin that is just as light, inside the oval in `lips`. Skin inside a patch of light or shade is evened out while packing, so grain in a picture does no harm.

Everybody ranks all pieces by a number of their own and wears the highest, so a new piece changes only those who get it.

## Not drawn yet
Helmets, class gear, scars, what marks leave (patch, laurel, ribbon and so on; two at most are shown) and the bodies in the scenes at the gate are still drawn by code in `art.js`, on top of the pieces where there are any.
