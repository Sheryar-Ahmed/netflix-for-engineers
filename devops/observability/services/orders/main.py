# ORDERS (Python / FastAPI) — the middle service, and the proof that a trace crosses
# languages: the Node gateway calls THIS, and this calls the Node payments service, all
# under one trace ID.
#
# Unlike the Node services (which use zero-code auto-instrumentation), here we wire
# OpenTelemetry BY HAND. It's a few more lines, but on camera it's gold: viewers get to
# SEE the three moving parts of the SDK — a Resource (who am I), a TracerProvider
# (traces), and a MeterProvider with a View (metrics, with sane latency buckets).

import json
import logging
import os
import random
import time

import requests
from fastapi import FastAPI, HTTPException
from fastapi.responses import JSONResponse

from opentelemetry import metrics, trace
from opentelemetry.exporter.otlp.proto.http.metric_exporter import OTLPMetricExporter
from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter
from opentelemetry.instrumentation.fastapi import FastAPIInstrumentor
from opentelemetry.instrumentation.requests import RequestsInstrumentor
from opentelemetry.sdk.metrics import MeterProvider
from opentelemetry.sdk.metrics.export import PeriodicExportingMetricReader
from opentelemetry.sdk.metrics.view import ExplicitBucketHistogramAggregation, View
from opentelemetry.sdk.resources import Resource
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor

SERVICE = os.getenv("OTEL_SERVICE_NAME", "orders")
PAYMENTS_URL = os.getenv("PAYMENTS_URL", "http://payments:8082")

# --- 1. Who am I? (this becomes service.name everywhere) ----------------------------
resource = Resource.create({"service.name": SERVICE})

# --- 2. Traces -> OTLP -> collector -------------------------------------------------
tracer_provider = TracerProvider(resource=resource)
tracer_provider.add_span_processor(BatchSpanProcessor(OTLPSpanExporter()))
trace.set_tracer_provider(tracer_provider)

# --- 3. Metrics -> OTLP -> collector, with a View so latency buckets are in SECONDS --
LATENCY_BUCKETS = [0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10]
latency_view = View(
    instrument_name="http_request_duration_seconds",
    aggregation=ExplicitBucketHistogramAggregation(LATENCY_BUCKETS),
)
reader = PeriodicExportingMetricReader(OTLPMetricExporter(), export_interval_millis=5000)
meter_provider = MeterProvider(resource=resource, metric_readers=[reader], views=[latency_view])
metrics.set_meter_provider(meter_provider)


# --- JSON logging that stitches in the current trace_id (log/trace correlation) ------
class TraceJsonFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        span = trace.get_current_span()
        ctx = span.get_span_context() if span else None
        trace_id = format(ctx.trace_id, "032x") if ctx and ctx.trace_id else ""
        span_id = format(ctx.span_id, "016x") if ctx and ctx.span_id else ""
        return json.dumps(
            {
                "level": record.levelname.lower(),
                "service": SERVICE,
                "message": record.getMessage(),
                "trace_id": trace_id,
                "span_id": span_id,
            }
        )


handler = logging.StreamHandler()
handler.setFormatter(TraceJsonFormatter())
log = logging.getLogger(SERVICE)
log.setLevel(logging.INFO)
log.handlers = [handler]
log.propagate = False


# --- The three metric instrument types (matching the Node services exactly) ---------
meter = metrics.get_meter(SERVICE)
http_requests = meter.create_counter(
    "http_requests_total", description="Total HTTP requests handled"
)
http_duration = meter.create_histogram(
    "http_request_duration_seconds", unit="s", description="HTTP request duration in seconds"
)
http_inflight = meter.create_up_down_counter(
    "http_inflight_requests", description="Requests currently being processed"
)

app = FastAPI(title="orders")

# Auto-instrument FastAPI (incoming spans) and requests (outgoing spans + propagation).
FastAPIInstrumentor.instrument_app(app)
RequestsInstrumentor().instrument()


@app.middleware("http")
async def record_metrics(request, call_next):
    start = time.perf_counter()
    http_inflight.add(1, {"service": SERVICE})
    response = await call_next(request)
    elapsed = time.perf_counter() - start
    route = request.url.path
    attrs = {
        "service": SERVICE,
        "route": route,
        "method": request.method,
        "status": str(response.status_code),
    }
    http_requests.add(1, attrs)
    http_duration.record(elapsed, {"service": SERVICE, "route": route})
    http_inflight.add(-1, {"service": SERVICE})
    return response


def price_for(item: str) -> int:
    return 5 + (sum(ord(c) for c in item) % 45)  # deterministic-ish 5..49


@app.get("/healthz")
def healthz():
    return {"status": "ok", "service": SERVICE}


@app.get("/orders")
def create_order(item: str = "widget"):
    price = price_for(item)
    log.info(f"order received for '{item}' at ${price}")

    # A little local work, so the orders span has visible duration in the trace.
    time.sleep(random.uniform(0.01, 0.06))

    # Downstream call — auto-traced, so the trace continues into the payments service.
    r = requests.get(f"{PAYMENTS_URL}/charge", params={"amount": price}, timeout=5)
    if r.status_code >= 500:
        log.error(f"payment failed for '{item}' (status {r.status_code})")
        raise HTTPException(status_code=502, detail="payment failed")

    order_id = "ord_" + str(random.randint(100000, 999999))
    log.info(f"order {order_id} placed for '{item}'")
    return {"orderId": order_id, "item": item, "price": price, "payment": r.json()}


@app.exception_handler(HTTPException)
async def http_exc_handler(_request, exc: HTTPException):
    return JSONResponse(status_code=exc.status_code, content={"ok": False, "error": exc.detail})
