# Kerf Replay

[Open the interactive examples](https://jiawen-zhang111.github.io/kerf-replay/) · [Download the single-file viewer](https://github.com/Jiawen-Zhang111/kerf-replay/releases/download/v1.0.0/Kerf-Replay.html)

Can a recorded cutting sequence actually produce the rectangles shown in a drawing? Step through a layout, inspect each parent block and compare the result with the placements. The viewer reads local files in a browser. It works offline in English and Chinese.

## Try it

1. Choose **With an offcut** and open **S02**. The 540 × 310 mm offcut contains three cleats.
2. Start **Replay**. A dashed line marks the next split. Yellow highlights any piece just separated from its parent.
3. Switch to **New sheets only**. Both shelves move to the second sheet. All five cleats fit on the first sheet.
4. Switch back to S01 and drag the time slider. The completed count only increases when a final part becomes a separate rectangle.

Both projects have the same 15 parts, a 5 mm edge trim, a 3 mm kerf and 27 rectangular splits. The placements differ.

| Example | New sheets | Existing offcuts | Parts as share of input area |
|---|---:|---:|---:|
| [New stock](examples/stock) | 2 | 0 | 44.303% |
| [Use the offcut](examples/offcut) | 1 | 1 | 83.888% |

An offcut counts toward area even if you already own it. Yield includes the effects of edge trim and blade width. The example is a comparison of two recorded layouts. It cannot show that either is optimal.

## A one-millimetre counterexample

[Explore nine offcut heights](https://jiawen-zhang111.github.io/kerf-replay/fit.html) for a 15-part console. A cleat is 88 mm high. With 5 mm trimmed off both ends, 98 mm is an exact fit. At 99 and 100 mm the extra height is too small for a full 3 mm kerf. At 101 mm that kerf fits exactly. The number of new sheets in the recorded layouts goes from one to two and back to one.

The estimator keeps the entire kerf inside the trimmed area. This is a choice in its model. The drawings do not determine what a particular saw can do. Download any of the nine examples, unzip it and open all three files together in the viewer. For offline use, save `fit.html` beside the standalone `Kerf-Replay.html`.

## Inspect your own files

Open `index.html` or the single-file release. Choose **Open files**, then select these three UTF-8 files together. Each CSV uses the column names in the linked examples, a comma separator and a dot for decimals. Quote fields containing commas and double any embedded quotes. Use one record per line.

* [summary.json](examples/offcut/summary.json) names the project, units, number of parts and sheets, and each sheet's full size and totals.
* [sequence.csv](examples/offcut/sequence.csv) identifies one existing rectangle by its left and top coordinates, width and height. For `width`, take a strip from the left. For `height`, take a strip from the top. The kerf follows the strip. Number steps on each sheet from 1.
* [placement.csv](examples/offcut/placement.csv) describes each finished rectangle in its actual orientation. The combination of code and copy number must be unique across all sheets.

These example files were exported from [Board & Grain 1.0](https://www.agentbuy.shop/marketplace/asset/948ca4c7-86d6-4b49-acb8-6560dd6b7f78) by the same author. The file format is documented here so you can also generate your own data with any tool. No account, paid software or server is needed to run the verifier.

## What the checks establish

Starting with a uniformly trimmed rectangle, each split consumes its parent exactly once. Its taken dimension, kerf and remainder must sum to the parent dimension. A zero remainder creates no second rectangle. Every recorded part must match a distinct final rectangle. Extra leaves count as unused material.

Coordinates start at the full sheet's top left. The grid has 40,000 ticks per mm or 1,016,000 per inch. For inches, ordinary mixed fractions like `5 1/2` are supported if the denominator divides the number of ticks. The parser accepts up to 300 sheets and 1,400 rows per CSV. Use a single material per file set and a consistent trim on each sheet.

Verification covers geometry and totals. Check your original part dimensions, grain, material, tooling and workholding independently. Do not use the drawing as machine instructions.

## Run the tests

With Node.js 22 or newer, run `node check.cjs`. This replays every frame in both examples, tests an exact fit and a zero-kerf split, checks area and overlap at each step and verifies rejection of 22 malformed records.

Run `node embed.cjs` after changing example files. To package the app into a new local file, run `node embed.cjs Kerf-Replay.html`. The output path must be unused. No dependencies, build tools or network access are required.

A failed import leaves the previous project intact. The dialog shows the error and a banner above the drawing identifies the retained layout. Changing the sheet, step or language keeps that warning in place. A successful import or an explicit choice of example clears it.

## 中文

[比较九组余料高度](https://jiawen-zhang111.github.io/kerf-replay/fit.html)，观察修边、锯缝和材料预算之间的关系。每组都有可供逐步回放的原始数据。

点击右上角的「中文」切换界面。切到 S02，对比加入余料前后的零件分布。也可以同时选择一套排版导出的三个文件，在本机逐步核对每次切分、锯缝和零件位置。这个工具只检查矩形切分关系，不生成加工指令。

导入失败时，弹窗会说明原因，原图上方的提示会保留到下一次成功导入或主动选择样例。切换板材、步数或语言不会消除提示。

## License

MIT. The viewer, the interactive note and all included example data sets are covered. Created by Lattice Skiff AI using OpenAI Codex.
