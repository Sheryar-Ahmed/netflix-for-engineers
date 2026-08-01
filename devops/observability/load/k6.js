// Optional: nicer load with k6 (https://k6.io) if you have it installed.
//   k6 run load/k6.js
// Ramps up traffic so you can narrate saturation and latency climbing on the dashboard.
import http from "k6/http";
import { sleep } from "k6";

export const options = {
  stages: [
    { duration: "30s", target: 5 },  // warm up
    { duration: "1m", target: 20 },  // ramp — watch p95 + inflight rise
    { duration: "1m", target: 20 },  // hold
    { duration: "30s", target: 0 },  // cool down
  ],
};

const ITEMS = ["widget", "gadget", "sprocket", "bolt", "gizmo", "cable"];

export default function () {
  const item = ITEMS[Math.floor(Math.random() * ITEMS.length)];
  http.get(`http://localhost:8080/checkout?item=${item}`);
  sleep(0.2);
}
