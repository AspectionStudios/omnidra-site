# Rendering experiments

The reference is commit `0feedb7`. Run `python src/calendar/compare-render.py` from the repository root with Playwright and Chromium. The test supplies both renderers with the same decoded images and checks every channel before Canvas scaling. It also compares the keyboard list against a fresh stable sort after source and date edits.

Run `python src/calendar/egraphs.py` with egglog 14.0.0 to inspect the small offline rewrite models. The site ships plain JavaScript. The graph encodes proposed alternatives, and browser measurements determine which hand-written implementations ship. Equal costs in the graph do not imply equal performance. No general-purpose optimizer or MLIR runtime is embedded.

## Guard conditions

- For fixed-latitude rotation, each sample writes one unique pixel. The vertical texture coordinate is independent of longitude. Counting sort uses the stored row offset divided by 4096. The extra temporary Float64 buffer is needed during projection construction only.
- At either sunlight clamp endpoint the cubic weight is exactly 0 or 1. Texture samples are finite unsigned bytes. Skipping the zero-weight contribution preserves the clamped store. Twilight retains the same double-precision operations and evaluation order.
- The timeline receives a fresh filtered array. Reuse requires the same sequence of object identities and the same year, month and day keys. The cluster centroid still updates once per event. Only integer counts are aggregated by year. The track creates ordinary nodes, with no synchronous child reads between appends.
- The DOM comparison covers rendered content and interaction state. MutationObserver records can differ for a batched replacement. The calendar has no dependency on the previous per-child notification sequence for this track.

## Findings in local Chromium

In rotating-order batches the old home globe took 7.79 ms per frame, endpoint specialization 6.44 ms, and specialization with individual texture-row buckets 5.46 ms. Eight-row buckets measured 5.31 ms in that run. Individual rows gave the simplest direct mapping and the final comparison independently measured 6.86 to 4.76 ms. Timing varies by machine. The first construction cost is excluded from those steady-state measurements.

A Float32 projection failed byte comparison. Packed 32-bit reads, a separate WebAssembly memory and a CSS merge did not justify their tradeoffs. The adjacent CSS rule merge saved one byte at gzip level 6. Zoom redraw medians including layout were 13.94 ms before, 13.66 ms with density fusion alone and 12.88 ms with fusion, order reuse and fragment batching across nine rotating batches. No claim about page download speed follows from these results.

## Research

- [Tamagoyaki and persistent IR](https://arxiv.org/abs/2602.16707), [egg](https://arxiv.org/abs/2004.03082), [egglog](https://arxiv.org/abs/2304.04332)
- [CSS minification with ordering constraints](https://arxiv.org/abs/1812.02989)
- [Incremental view maintenance](https://arxiv.org/abs/2203.16684)
- [Data locality and traversal order](https://arxiv.org/abs/2307.07828)
