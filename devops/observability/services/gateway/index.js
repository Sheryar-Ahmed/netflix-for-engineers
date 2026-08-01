// GATEWAY (Node.js / Express) — the edge service.
// A request to /checkout fans out to the Python orders service, which in turn calls
// the Node payments service. All three share ONE trace, so you can watch the whole
// journey in Tempo.
//
// Telemetry is bootstrapped in ./instrumentation.js (loaded via `--require`, see the
// Dockerfile / start script). That auto-instruments http/express/axios AND wires the OTLP
// trace + metric exporters — so this file only adds the *custom* metrics (a counter, a
// histogram, and a gauge) and structured logs. That's the whole point: the interesting
// business signals are yours to define.

const express = require("express");
const axios = require("axios");
const pino = require("pino");
const { metrics, trace } = require("@opentelemetry/api");

const SERVICE = "gateway";
const PORT = process.env.PORT || 8080;
const ORDERS_URL = process.env.ORDERS_URL || "http://orders:8081";

// --- Structured logs (JSON) with the active trace_id stitched in --------------------
// The `mixin` runs on every log call and grabs the current span's trace_id, so every
// log line can be linked back to its trace in Grafana. This is log/trace correlation.
const log = pino({
  base: { service: SERVICE },
  messageKey: "message",
  formatters: { level: (label) => ({ level: label }) },
  mixin() {
    const span = trace.getActiveSpan();
    if (!span) return {};
    const c = span.spanContext();
    return { trace_id: c.traceId, span_id: c.spanId };
  },
});

// --- The three metric instrument types, by hand so the session can name each one -----
const meter = metrics.getMeter(SERVICE);

// COUNTER: only ever goes up. "How many requests total?" You rate() it in PromQL.
const httpRequests = meter.createCounter("http_requests_total", {
  description: "Total HTTP requests handled",
});

// HISTOGRAM: distribution of values (here, seconds). Powers p50/p95/p99 latency.
const httpDuration = meter.createHistogram("http_request_duration_seconds", {
  description: "HTTP request duration in seconds",
  unit: "s",
  advice: {
    explicitBucketBoundaries: [0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
  },
});

// GAUGE (up/down counter): goes up and down. "How many requests in flight right now?"
const httpInflight = meter.createUpDownCounter("http_inflight_requests", {
  description: "Requests currently being processed",
});

const app = express();

// One middleware records all three metrics for every request.
app.use((req, res, next) => {
  const startNs = process.hrtime.bigint();
  const route = req.path;
  httpInflight.add(1, { service: SERVICE });

  res.on("finish", () => {
    const seconds = Number(process.hrtime.bigint() - startNs) / 1e9;
    httpRequests.add(1, {
      service: SERVICE,
      route,
      method: req.method,
      status: String(res.statusCode),
    });
    httpDuration.record(seconds, { service: SERVICE, route });
    httpInflight.add(-1, { service: SERVICE });
  });

  next();
});

app.get("/healthz", (_req, res) => res.json({ status: "ok", service: SERVICE }));

app.get("/", (_req, res) =>
  res.json({ service: SERVICE, try: "/checkout?item=widget" })
);

// The star of the show: one call that becomes a 3-service distributed trace.
app.get("/checkout", async (req, res) => {
  const item = String(req.query.item || "widget");
  log.info({ item }, "checkout requested");

  try {
    const r = await axios.get(`${ORDERS_URL}/orders`, {
      params: { item },
      timeout: 5000,
    });
    log.info({ item, orderId: r.data.orderId }, "checkout complete");
    res.json({ ok: true, ...r.data });
  } catch (err) {
    const status = err.response?.status || 502;
    // This error log carries the same trace_id — click it in Grafana to see the failing trace.
    log.error({ item, status, err: err.message }, "checkout failed");
    res.status(status).json({ ok: false, error: err.message });
  }
});

app.listen(PORT, () => log.info({ port: PORT }, `${SERVICE} listening`));
