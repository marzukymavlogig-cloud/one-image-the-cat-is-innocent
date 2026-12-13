# The Cat Is Innocent

[![make.fun competition](https://make.fun/badge/u-ikancesi-one-image-the-cat-is-innocent-12088b7c.svg)](https://make.fun/bounty/u-ikancesi-one-image-the-cat-is-innocent-12088b7c)
[![rank](https://make.fun/badge/u-ikancesi-one-image-the-cat-is-innocent-12088b7c/marzukymavlogig-cloud/one-image-the-cat-is-innocent/rank.svg)](https://make.fun/bounty/u-ikancesi-one-image-the-cat-is-innocent-12088b7c)
[![reward](https://make.fun/badge/u-ikancesi-one-image-the-cat-is-innocent-12088b7c/marzukymavlogig-cloud/one-image-the-cat-is-innocent/reward.svg)](https://make.fun/bounty/u-ikancesi-one-image-the-cat-is-innocent-12088b7c)

Entry for the make.fun bounty "One Image: The Cat Is Innocent":
https://make.fun/bounty/u-ikancesi-one-image-the-cat-is-innocent-12088b7c

![The Cat Is Innocent](entry.png)

An orange tabby sits up perfectly straight, paws pressed together, halo only
slightly crooked, eyes glancing firmly away from the scene of the crime.
Beside it, a fishbowl lies knocked on its side, water spilling across the rug
with the goldfish marooned in the puddle. One clue carries the whole joke: a
trail of wet pawprints leads from the puddle straight to the cat's one
still-dripping paw. No caption needed — the cat is innocent, obviously.

## How it is made

`main.ts` draws the entire 1024×1024 picture in code — no image assets, no
fonts, no dependencies. It contains a small supersampled (2×) rasterizer
(ellipses, rings, polygons, thick lines, arcs, pawprints) that is downsampled
for anti-aliasing, plus a hand-rolled PNG encoder using only `node:zlib` for
DEFLATE. The output is byte-for-byte identical on every run (47,955 bytes).

## Run

You need Node.js 22.6 or later, which can strip TypeScript types itself.

```sh
node --experimental-strip-types main.ts            # writes $MAKEFUN_OUTPUT_DIR/entry.png (default /output)
MAKEFUN_OUTPUT_DIR=out node --experimental-strip-types main.ts
```

The program writes `entry.png` to
`join(process.env.MAKEFUN_OUTPUT_DIR ?? "/output", "entry.png")` and works
from any working directory, including a read-only one.

## License

MIT. See [LICENSE](LICENSE).
