# DataPulse repository instructions

- Treat each transaction record as one product line; follow the contract in
  `README.md`.
- Keep transformations distributed in Spark. Collect data only for bounded
  report aggregates, not raw transaction datasets.
- Keep MongoDB optional for local CSV-based development and never commit
  credentials or real customer data.
- Validate inputs explicitly and make invalid-row behavior observable in the
  report.
- Prefer focused tests for changed behavior; run `python -m pytest`.
- Do not add a hosted AI dependency or send project/customer data to an external
  service without explicit approval.
