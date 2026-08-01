A tiny but **real** distributed system you can run with one command, wired up with the full
modern observability stack. One request to `/checkout` hops through three services in two
languages and shows up as a **metric**, a **log line**, and a **distributed trace** — all
linked by the same `trace_id`.

```
 request ─▶ gateway (Node) ─▶ orders (Python/FastAPI) ─▶ payments (Node)
                │                    │                        │
                └──────── OTLP: traces + metrics ─────────────┘
                                     ▼
                              OTel Collector
                              ├──▶ Tempo        (traces)
                              └──▶ Prometheus   (metrics)

  every container's stdout (JSON logs) ─▶ Alloy ─▶ Loki   (logs)

                              Grafana  ── one pane for all three, cross-linked
```

---

## The one idea of this session

> **Logs, metrics, and traces answer three different questions about the same request.**
> - **Metrics** — *is something wrong, and how bad?* (cheap, aggregate, always-on)
> - **Traces** — *where is it wrong?* (which service/hop in the request)
> - **Logs** — *what exactly happened?* (the detailed story of one event)
>
> The magic is **correlation**: jump metric → trace → log → back, without changing tools.

---

## Prerequisites

- Docker + Docker Compose (v2)
- ~2 GB free RAM
- Ports free: 3000, 3100, 3200, 4317, 4318, 8080-8082, 8889, 9090, 12345

## Quick start

```bash
make up          # build + start everything (first run pulls images, ~1-2 min)
make load        # generate traffic — leave running in a side terminal
```

Then open **http://localhost:3000** (Grafana — no login needed).

| What | URL |
|------|-----|
| Grafana (start here) | http://localhost:3000 |
| Golden Signals dashboard | Dashboards → *Session 16* → *Golden Signals* |
| Prometheus | http://localhost:9090 |
| Gateway (the app) | http://localhost:8080/checkout?item=widget |

Useful commands:

```bash
make one     # fire a single checkout and print the JSON result
make logs    # tail the 3 app services
make ps      # container status
make down    # stop everything
make clean   # stop + wipe stored data (fresh start)
```

---

## The recording walkthrough (suggested flow)

### 1. Pillar one — Metrics (the "is it broken?" view)
Open the **Golden Signals** dashboard. Talk through the four panels:
- **Traffic** — requests/sec. Demand.
- **Errors** — % of 5xx. Turns red past 5%.
- **Latency** — p50 / p95 / p99. *Percentiles, never averages.*
- **Saturation** — in-flight requests. How "full" the service is.

Point out the three **instrument types** behind them:
- `http_requests_total` → a **Counter** (only goes up; you `rate()` it)
- `http_request_duration_seconds` → a **Histogram** (buckets → p95/p99)
- `http_inflight_requests` → a **Gauge** (up and down)

### 2. Pillar two — Logs (the "what happened?" view)
Grafana → **Explore** → **Loki**. Run `{service="gateway"}`. Then:
- Filter by label: `{service="payments", level="error"}` — only the failures.
- Show the logs are **structured JSON**, not text soup.
- Point out every line carries a `trace_id`.

### 3. Pillar three — Traces (the "where is it broken?" view)
Grafana → **Explore** → **Tempo** → **Search**. Open any trace and show the
**waterfall**: `gateway → orders → payments`, across **Node and Python**, in one trace.
Open a **failed** trace and point at the red `payments` span — that's the root cause,
found visually in seconds.

### 4. The payoff — Correlation
- From a **trace span**, click **"Logs for this span"** → the exact log lines for that request.
- From a **log line**, expand it and click the **trace_id** link → jumps straight to the trace.
- That round trip is what "observability" actually buys you.

### 5. Alerting on symptoms, not causes
Show `prometheus/alerts.yml`: we alert on **error rate** and **p95 latency** — things a
*user feels* — not on CPU or memory. Trigger it live by cranking the failure rate:

```bash
FAIL_RATE=0.6 docker compose up -d payments
```

Watch http://localhost:9090/alerts go green → pending → firing, then set it back:

```bash
FAIL_RATE=0.12 docker compose up -d payments
```

---

## How each pillar is wired (the "how", briefly)

- **Traces & metrics** leave each service as **OTLP** and go to the **OpenTelemetry
  Collector**, which fans them out to **Tempo** (traces) and a Prometheus endpoint
  (metrics). One endpoint for the apps; the collector owns routing.
- **Node services** (`gateway`, `payments`) bootstrap OTel in `instrumentation.js`
  (auto-instruments http/express/axios + exports metrics). Zero app code for tracing.
- **Python service** (`orders`) wires the SDK **by hand** in `main.py` — a great teaching
  contrast: you can literally see the `Resource`, `TracerProvider`, and `MeterProvider`.
- **Logs**: apps just print **structured JSON to stdout**. **Alloy** tails the containers,
  parses the JSON, and ships to **Loki** — no logging SDK required (this is how real
  clusters usually do it).
- **Correlation**: each log line includes the active `trace_id`; Grafana's datasources are
  provisioned so traces link to logs and logs link back to traces.

---

## PromQL cheat sheet (the Four Golden Signals)

```promql
# Traffic — requests per second, per service
sum by (service) (rate(http_requests_total[1m]))

# Errors — 5xx ratio (%), per service
100 * sum by (service) (rate(http_requests_total{status=~"5.."}[1m]))
    / sum by (service) (rate(http_requests_total[1m]))

# Latency — p95 (seconds), per service
histogram_quantile(0.95,
  sum by (le, service) (rate(http_request_duration_seconds_bucket[5m])))

# Saturation — in-flight requests, per service
sum by (service) (http_inflight_requests)
```

---

## Troubleshooting

- **Dashboard empty?** Make sure `make load` is running, and give it ~15s. Metrics push
  every 5s.
- **No traces in Tempo?** Traces have a few seconds of flush lag — generate traffic, wait,
  refresh Search.
- **Port already in use?** Stop whatever owns it, or edit the port mappings in
  `docker-compose.yml`.
- **A container is unhealthy?** `docker compose logs <name>` (e.g. `orders`, `alloy`).
- **Alloy can't read logs?** It mounts `/var/run/docker.sock` read-only — needed to tail
  container stdout. On rootless/SELinux setups you may need to adjust permissions.

## Teardown

```bash
make down     # stop
make clean    # stop and delete stored traces/logs
```

## Stack versions (pinned for reproducibility)

OTel Collector 0.111.0 · Tempo 2.6.1 · Prometheus v2.55.1 · Loki 3.2.1 · Alloy v1.4.2 ·
Grafana 11.3.0 · Node 20 (OTel SDK 0.53) · Python 3.12 (OTel SDK 1.28)
