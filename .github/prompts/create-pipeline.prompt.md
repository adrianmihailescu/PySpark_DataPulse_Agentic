---
name: Create DataPulse Pipeline
description: Add a source-to-report e-commerce analytics pipeline.
---

Create or extend a DataPulse pipeline for this request: ${input:request}

Follow the documented transaction contract and existing package boundaries.
Inspect current code before editing. Keep Spark transformations distributed,
report invalid-row counts, make MongoDB optional unless requested, and add tests
for the requested behavior. Update README documentation when the data contract
or run command changes.
