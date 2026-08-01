// OpenTelemetry bootstrap for the Node services — loaded via `--require` BEFORE the app,
// so http/express/axios are auto-traced and our custom metrics have a real provider.
//
// Why not the one-line `auto-instrumentations-node/register`? That bundle wires up traces
// only — no metrics exporter — so custom counters/histograms silently go to a no-op.
// Setting up the SDK explicitly (traces + a metric reader) is a few lines and guarantees
// all three pillars actually export. Endpoint + service name come from the OTEL_* env vars.

const { NodeSDK } = require("@opentelemetry/sdk-node");
const { getNodeAutoInstrumentations } = require("@opentelemetry/auto-instrumentations-node");
const { OTLPTraceExporter } = require("@opentelemetry/exporter-trace-otlp-http");
const { OTLPMetricExporter } = require("@opentelemetry/exporter-metrics-otlp-http");
const { PeriodicExportingMetricReader } = require("@opentelemetry/sdk-metrics");

const sdk = new NodeSDK({
  traceExporter: new OTLPTraceExporter(), // -> ${OTEL_EXPORTER_OTLP_ENDPOINT}/v1/traces
  metricReader: new PeriodicExportingMetricReader({
    exporter: new OTLPMetricExporter(), // -> ${OTEL_EXPORTER_OTLP_ENDPOINT}/v1/metrics
    exportIntervalMillis: 5000,
  }),
  instrumentations: [getNodeAutoInstrumentations()],
});

sdk.start();

process.on("SIGTERM", () => sdk.shutdown().finally(() => process.exit(0)));
