# Verification log

Record each manual check of generated `.xs` files in xTool Studio. Automated
tests only confirm the file structure; they cannot confirm xTool Studio accepts
the file or reads the settings as intended.

| Date | Version | Machine / laser | Process | Opens in Studio | Settings read correctly | Notes |
| ---- | ------- | --------------- | ------- | --------------- | ----------------------- | ----- |
|      |         |                 |         | _not yet run_   |                         |       |

Unverified items to confirm on the first run (see `docs/writer-notes.md`):

- `processingType` for score (`VECTOR_ENGRAVING`)
- `values` keys for pass (`repeat`), frequency, lines per cm (`density`)
- Laser selection for machines other than the X1 Fiber, UV and MOPA modules
