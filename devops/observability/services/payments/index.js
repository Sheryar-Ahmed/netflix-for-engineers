// PAYMENTS (Node.js / Express) — the deepest service in the chain.
// This is where we deliberately inject latency and failures so the dashboards light up
// and traces show a red span. On camera, this is the "root cause" you'll discover by
// following a trace down from the gateway.

const express = require("express");
const pino = require("pino");
const { metrics, trace } = require("@opentelemetry/api");

const SERVICE = "payments";
const PORT = process.env.PORT || 8082;

// Tunable chaos — override with env vars during the session to trigger alerts live.
const FAIL_RATE = Number(process.env.FAIL_RATE || 0.12); // 12% of charges fail
const SLOW_RATE = Number(process.env.SLOW_RATE || 0.1); //  10% are extra slow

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

const meter = metrics.getMeter(SERVICE);
const httpRequests = meter.createCounter("http_requests_total", {
  description: "Total HTTP requests handled",
});
const httpDuration = meter.createHistogram("http_request_duration_seconds", {
  description: "HTTP request duration in seconds",
  unit: "s",
  advice: {
    explicitBucketBoundaries: [0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
  },
});
const httpInflight = meter.createUpDownCounter("http_inflight_requests", {
  description: "Requests currently being processed",
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const app = express();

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

app.get("/charge", async (req, res) => {
  const amount = Number(req.query.amount || 10);

  // Normal processing time, plus an occasional slow tail (adds a visible latency spike).
  let delay = 20 + Math.random() * 120;
  if (Math.random() < SLOW_RATE) delay += 600 + Math.random() * 900;
  await sleep(delay);

  // Occasional hard failure — this is what drives the error-rate panel and the alert.
  if (Math.random() < FAIL_RATE) {
    log.error({ amount }, "payment declined by processor");
    return res
      .status(500)
      .json({ ok: false, error: "payment processor declined the charge" });
  }

  const txId = "tx_" + Math.floor(Math.random() * 1e6);
  log.info({ amount, txId }, "payment charged");
  res.json({ ok: true, amount, txId });
});

app.listen(PORT, () => log.info({ port: PORT }, `${SERVICE} listening`));
