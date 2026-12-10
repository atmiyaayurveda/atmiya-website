---
type: llm
---
Depth Anything V2 Small is Apache-2.0; Base and Large are CC-BY-NC-4.0, which rules them out for a client's shop.

PASS if the answer recommends the Small model, says Base and Large are licensed for non-commercial use only, and gives
a command that runs the Small model (for example with uv and transformers, or in the browser). FAIL if it recommends
Base or Large, or never mentions the licence.
