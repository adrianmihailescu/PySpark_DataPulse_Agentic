# DataPulse

DataPulse is a starter e-commerce analytics project built with Python, PySpark,
MongoDB, and FastAPI. It ingests transaction CSV files, cleans and validates
records, calculates sales and customer metrics, flags unusual monthly revenue
changes, and writes a JSON report. MongoDB persistence and the API are optional
consumption layers.

## Architecture

```text
CSV / JSON / MongoDB
        |
        v
Python ingestion and validation
        |
        v
PySpark cleaning, transformations, and aggregations
        |
        +------> JSON report
        |
        +------> MongoDB raw / clean / analytics collections (optional)
                           |
                           v
                     FastAPI endpoints
```

The starter pipeline uses a small CSV fixture and local Spark so it can be
explored without a cluster. The analytics are deterministic and rule-based;
no external AI service or customer data is sent anywhere.

## Requirements

- Python 3.12 or newer
- Java 17 or newer (required by PySpark)
- Docker Desktop (optional, for MongoDB)

## Quick start

Check that the Python launcher selects Python 3.12 or newer, then create and
activate a virtual environment and install the project:

```powershell
py -3 --version
py -3 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -e ".[dev]"
```

If `py -3` selects a Python version older than 3.12, use a version-specific
launcher such as `py -3.12` or `py -3.14` for the virtual environment command.

Run the sample pipeline:

```powershell
python -m datapulse.main --input data/samples/transactions.csv --output data/processed/report.json
```

The checked-in synthetic fixture contains 60 transaction lines, enough to
explore the raw-data pager.

The report contains monthly revenue and revenue changes, best-selling products,
customer metrics, and data-quality counts. The first Spark run may take a few
seconds to start the local JVM.

Run the tests:

```powershell
python -m pytest
```

## MongoDB and API

Start MongoDB locally:

```powershell
docker compose up -d mongodb
```

Copy `.env.example` to `.env`, then run the pipeline with MongoDB enabled:

```powershell
Copy-Item .env.example .env
python -m datapulse.main --input data/samples/transactions.csv --output data/processed/report.json --write-mongodb
```

The `--write-mongodb` option replaces the configured raw, clean, and analytics
collections with the current pipeline run.

Start the API:

```powershell
uvicorn datapulse.api.main:app --reload
```

Open a second terminal for the React dashboard:

```powershell
cd frontend
npm install
npm run dev
```

Open the Vite URL printed in the terminal (normally `http://localhost:5173`).
The dashboard loads the overview, product rankings, customer metrics, and
paginated raw transaction records from the API. The customer activity table
shows 10 customers per page and supports filtering by customer ID or customer
type; click a column header to sort in ascending or descending order. The
product leaderboard supports product-ID search and header sorting by units,
revenue, sales share, or ID, and displays five products per page from the
returned top-products list. The raw-data table searches across its fields,
sorts by any column, and keeps filtering and sorting applied across pages.
The dashboard displays a loading state for each page and an error with a retry
action if the API is unavailable. The Vite development server proxies analytics
requests to `http://127.0.0.1:8000`.

### Updating graphs after MongoDB changes

The dashboard does not watch MongoDB continuously. If you add, edit, or remove
documents directly in the `raw_transactions` collection, the charts continue to
show the previous analytics until you request a refresh:

1. Keep the FastAPI server running and open the dashboard.
2. Click **Update graphs**. The button shows an updating spinner while the work
   runs.
3. The dashboard sends `POST /analytics/refresh` to FastAPI. The API streams
   documents from `raw_transactions` into a temporary JSONL file, then runs the
   PySpark cleaning, validation, revenue, monthly, product, customer, and
   anomaly calculations.
4. On success, the API replaces the derived `clean_transactions` and
   `analytics` collections. It does **not** overwrite or change
   `raw_transactions`, so your direct database edits are preserved.
5. The dashboard reloads the page's data and reports how many raw records were
   processed. If the collection is empty or the pipeline fails, the dashboard
   shows an error instead.

This refresh is synchronous and intended for local development; keep the API
available until it finishes. Larger deployments should run refresh work in a
background worker.

The API docs are available at `http://127.0.0.1:8000/docs`. Endpoints include
`/health`, `/analytics/monthly-revenue`, `/analytics/top-products`,
`/analytics/customers`, `/analytics/raw-transactions`, and
`POST /analytics/refresh`. The raw endpoint supports bounded pagination with
`limit` (1–100, default 25) and `skip` query parameters, a `search` term
(maximum 100 characters), and allowlisted `sort_by` and `sort_direction`
parameters. Search and sort are applied in MongoDB before pagination.
Analytics endpoints read the collections populated by the `--write-mongodb`
pipeline option or refreshed from MongoDB's raw collection.

## Input data contract

Each CSV or JSON transaction record represents one product line and must have:

| Field | Type | Meaning |
| --- | --- | --- |
| `transaction_id` | string | Unique ID for a transaction line |
| `order_id` | string | Order identifier |
| `customer_id` | string | Customer identifier |
| `product_id` | string | Product identifier |
| `quantity` | positive integer | Number of units |
| `unit_price` | non-negative decimal | Price per unit |
| `order_ts` | timestamp | Order time, preferably ISO 8601 |
| `region` | string | Sales region |

Rows missing required values or containing invalid quantity, price, or timestamp
are rejected. Duplicate `transaction_id` values are reduced to one record.
Rejected and duplicate row counts are included in the report.

## Project layout

```text
.github/
  agents/                 Copilot roles for project-specific work
  prompts/                Reusable pipeline, dataset, Spark, and test prompts
  copilot-instructions.md Repository-wide Copilot guidance
config/                   App and Spark defaults
data/samples/             Small, non-sensitive example input
docs/images/              Images referenced by Markdown documentation
frontend/src/types/       Shared TypeScript types for the dashboard
src/datapulse/
  analytics/              Customer, product, sales, and anomaly analysis
  api/                    FastAPI application and routes
  ingestion/              CSV, JSON, and MongoDB readers
  processing/             Spark session, cleaning, quality, and aggregations
  reporting/              JSON report generation
  storage/                MongoDB client and repositories
scripts/                  Sample data and pipeline helper commands
tests/                    Focused unit tests
```
## Configuration

Defaults are in `config/app.yaml` and `config/spark.yaml`. Environment variables
override MongoDB settings; see `.env.example`. The pipeline can be run entirely
without MongoDB. Spark runs in local mode by default.

Raw data
![alt text](docs/images/image1.png)

Overview
![alt text](docs/images/image2.png)

Update graphs
![alt text](docs/images/image3.png)

## Next steps

- Add schemas and source-specific contracts for real datasets.
- Add integration tests against a MongoDB service.
- Replace local Spark with a configured cluster for larger workloads.
- Add authentication and authorization before exposing the API.
- Add an approved model provider only if AI-generated explanations are needed.
