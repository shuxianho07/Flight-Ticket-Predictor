# FlightJournal

Search by city name or airport code to compare a fare with actual published
U.S. averages. Use two names or codes (e.g. **Boston Seattle** or **JFK LAX**)
to narrow your results. Results distinguish specific airport pairs from metro
areas, which can include multiple airports.

| Mode | What it does |
| --- | --- |
| Published U.S. benchmark | Compares your observed one-way USD fare with a quarterly average and shows its history. |
| Toronto Pearson (YYZ) → Cancún (CUN) demo | Runs the original experimental Buy/Wait ONNX model for that route only. |
| My own quotes | Compares your current quote with the median of 3–100 previous comparable quotes for any route, including Canadian and international routes. Nothing is sent or stored. |

None of the modes fetches live quotes. The historical comparisons do not
predict Buy/Wait. The Toronto–Cancún model uses historical reference prices,
synthetic scenarios and manually labeled examples; its score is not a
calibrated probability, and the reference chart is illustrative.

## Run

With the .NET 10 LTS SDK installed:

```sh
dotnet run --project FlightApi --no-launch-profile --urls http://127.0.0.1:5005
```

Open http://127.0.0.1:5005. The model and the historical snapshots are bundled.
No data provider token or model training is required.

- `GET /api/routes` returns IDs, route scope, modes and available quarters.
- `GET /api/benchmark?route=JFK-LAX&price=450&period=2026-Q1` compares
  $450 with the $508.31 published average. If `period` is omitted, it uses
  the latest available quarter for that route.
- `GET /predict?route=YYZ-CUN&days=78&month=4&price=350` runs the demo.
  Requests with any other route are rejected.

## Data

The bundled 2025–2026 snapshots use public [U.S. DOT Table 1a
(airport pairs)](https://catalog.data.gov/dataset/consumer-airfare-report-table-1a-all-u-s-airport-pair-markets)
and [Table 6 (contiguous U.S. city pairs)](https://data.transportation.gov/d/yj5y-b2ir).
These are published markets, not every route. Each historical fare pools
both directions, includes ticket taxes and mandatory fees, and excludes
optional fees. The source prorates round-trip ticket fares. Metro averages
do not necessarily represent any particular airport. Available quarters
vary by route and the Department's publication schedule.

The bundled benchmarks do not cover Toronto or international markets. Compare
your own quotes for those routes, using the same itinerary conditions and
currency. Route-specific predictions would require time-stamped comparable
quotes repeatedly observed before departure and chronological out-of-sample
validation; this project does not claim those predictions.

Refresh both snapshots with Python 3:

```sh
python scripts/update_dot_fares.py --from-year 2025 --through-year 2026
```

With the app running, verify the served UI assets, both scopes of historical
comparisons, and legacy ONNX inference with `python scripts/smoke_routes.py`.

## Trip tracker

Create a trip for any two airport codes, choose exact travel dates, cabin and
currency, then log the total fare per traveler as you shop. The tracker shows
the latest quote, your lowest logged quote, change from the previous quote,
and whether your latest fare meets an optional target. It never mixes
different itinerary dates, cabins or currencies, and it never sends a quote
to a server. Use the same baggage terms for each quote.

Trips are saved in the current browser for this site. They do not sync and
can be lost if you clear site data or use private browsing. Use **Back up or
transfer trips** to export/import JSON, or **Export trip CSV** for a spreadsheet.
Import does not replace already-saved itineraries. A target is checked when
you log or view your own quotes; it does not send notifications or watch fares.

To smoke-test the served tracker, install `jsdom@26` in a temporary Node
environment, expose it through `NODE_PATH`, then run
`node scripts/smoke_journal.cjs [base-url]` (Node 22+).

## Buy/Wait guidance on any route

The tracker lists upcoming trips that still need a fare check today. Open the
fare search for the selected itinerary and record the total for one traveler
with the same flight and fare terms. This is a manual daily check.

Under **Did waiting pay off?**, the tracker pairs the last quote entered on its
observation day with the first on-time quote the following calendar day, for
the same saved trip. It saves the reference used at entry, so later target
edits leave previous calls intact. The WAIT count includes paired calls only.
An equal fare counts as no saving. The history shows pending and missed
follow-ups separately. Backfilled and legacy quotes can supply earlier prices
for the median. Only checks recorded on their observation day can be scored.
All calls and outcomes stay in the browser and travel with JSON backups.

Run the date-pairing checks with `node --test scripts/test-daily-outcomes.cjs`.

Use **Buy/Wait with my own quotes** to compare a current quote to the median of
at least three earlier comparable quotes. For a saved trip, an optional target
takes priority; otherwise the median uses the most recently added quote from
each of at least three dates before the current quote. Buy means at or below
the reference; Wait means above it, not that prices are expected to fall.
No data goes to a server for these decisions. Only the separate Toronto–Cancún
demo runs a trained model.

## Deploy on Vercel

Import this repository as **Other** with its root directory left at the
repository root. The included Vercel configuration copies the existing web UI
to `dist` and runs the benchmark and legacy ONNX endpoints on Node.js 22.
No API keys, database, or paid data feed are required. Use a preview before
promoting to production. In the preview, verify a JFK–LAX fare check, the
Toronto–Cancún demo, and that a sample trip stays in the same browser after
refresh. This does not replace the original .NET local server.

```sh
npm ci
npm run build
npm run test:vercel
```

## Reproduce the project methods

- **Model and serving:** The original Toronto–Cancún classifier is trained in
  Python/scikit-learn, exported as ONNX, and served by the C#/.NET 10 REST API.
  Vercel uses the same ONNX artifact with Node.js. The checked-in classifier
  uses illustrative and hand-labeled scenarios, not 200,000 real ticket records.
- **Evaluation:** `research/evaluate_quarterly_fares.py` is a separate seeded
  Random Forest regression experiment on observed U.S. airport-pair quarterly
  means. It uses the preceding two quarters as features and holds out the latest
  quarter, comparing MAE and RMSE against the previous-quarter fare. The
  browser shows the measured result and does not serve this regressor as a
  ticket forecast. All quotes entered in the tracker remain local.

```sh
python -m pip install -r research/requirements.txt
python research/evaluate_quarterly_fares.py
docker build -t flightjournal .
docker run --rm -p 8080:8080 flightjournal
```

To check the .NET 10 production image, run `bash scripts/smoke_container.sh`
with Docker, Python 3 and curl installed. It builds the image, binds a temporary
loopback port, checks the site, bundled fares and YYZ–CUN inference, and
removes the test container on exit. The container smoke workflow uses the
same command. It does not upload an image or deploy the app.

To refresh the research after new DOT data is released, run the documented
snapshot refresh and rerun the evaluation. No automatic retraining or
sub-100 ms latency guarantee is implied by this workflow.

## Booking window planner

Choose **Add a destination** to compare up to three alternatives from the
same origin on the same dates. Each card shows its booking window and
evidence, plus the latest quote you logged for that exact itinerary, if
available. The date beside the fare is the observation date you entered. Select **View
details** to inspect a route, check current fares, or open it in the tracker.

The homepage compares historical booking lead times from trips saved in the
same browser. It pairs each completed comparable trip's median price in a
future lead-time band with that same trip's median at today's lead-time band.
Each comparison requires at least three distinct departure dates; the tool
only highlights a later band if the median paired price is at least 5% lower
and at least two thirds of those trips were cheaper in that band. Matching
requires the same airport direction, cabin, currency and trip type, season
within 60 calendar days, and round-trip length within two days. The result
is not a forecast. Sample prices are fictional, marked, and never saved.

For searches without personal fare history, the planner can show published
Expedia aggregate economy booking windows for known Canadian/U.S. departure
markets. The displayed date range is the portion of the published window
still ahead. These reports pool routes and do not predict any specific fare.
The Toronto Pearson–Shanghai Pudong CAD one-way business case instead shows
Expedia Canada's published nonstop indicative fare range (checked November 29,
2026), not a timing recommendation. The app never scrapes a provider or
quotes real-time inventory; the current-fares link hands off to a web search.
