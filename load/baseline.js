// k6 load for the demo API: normal mixed traffic on every channel.
// Run through load/run.sh (it starts k6 in Docker), or directly:
//   docker run --rm -i -e BASE_URL=http://host.docker.internal:3000 grafana/k6:2.4.0 run - < load/baseline.js
import http from "k6/http";
import { check } from "k6";

const BASE_URL = __ENV.BASE_URL || "http://host.docker.internal:3000";
const RATE = Number(__ENV.RATE || 10); // iterations per second
const DURATION = __ENV.DURATION || "1m";

export const options = {
  scenarios: {
    traffic: {
      executor: "constant-arrival-rate",
      rate: RATE,
      timeUnit: "1s",
      duration: DURATION,
      preAllocatedVUs: 20,
      maxVUs: 200,
    },
  },
  // No failing thresholds: the same traffic is used while incidents are running.
  summaryTrendStats: ["avg", "p(95)", "max"],
};

const headers = { "Content-Type": "application/json" };

const sends = {
  email: () => ({ channel: "email", recipient: "user@example.com", subject: "Welcome", message: "Hello!" }),
  sms: () => ({ channel: "sms", recipient: "+5511999999999", message: "Your code is 1234" }),
  push: () => ({ channel: "push", recipient: "device-token-abc", message: "You have a new message" }),
};

// Weights: 3 email, 3 sms, 3 push, 1 get, 1 list.
const actions = ["email", "email", "email", "sms", "sms", "sms", "push", "push", "push", "get", "list"];

let lastId = null; // per VU: id of the last notification this VU created

function send(channel) {
  const res = http.post(`${BASE_URL}/notifications`, JSON.stringify(sends[channel]()), {
    headers,
    tags: { name: `POST /notifications (${channel})` },
  });
  check(res, { "send accepted (201 or 502)": (r) => r.status === 201 || r.status === 502 });
  if (res.status === 201 || res.status === 502) {
    lastId = res.json("id");
  }
}

export default function () {
  const action = actions[Math.floor(Math.random() * actions.length)];

  if (action === "get") {
    if (lastId === null) return send("email");
    const res = http.get(`${BASE_URL}/notifications/${lastId}`, { tags: { name: "GET /notifications/:id" } });
    check(res, { "get 200": (r) => r.status === 200 });
    return;
  }

  if (action === "list") {
    // Filtered on purpose: the list has no pagination, and listing everything gets slow as data grows
    // (that is a separate, future scenario). Push never fails in our scenarios, so this stays small.
    const res = http.get(`${BASE_URL}/notifications?channel=push&status=failed`, {
      tags: { name: "GET /notifications" },
    });
    check(res, { "list 200": (r) => r.status === 200 });
    return;
  }

  send(action);
}
