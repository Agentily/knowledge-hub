---
title: Retry rules explained
type: note
date: 2026-12-05
topic: integrations
tags: [retries, orders]
related: [2026-12-03-order-sync-design-review]
summary: When to retry a failed call, when to stop, and how to avoid sending the same order twice.
sample: true
---

## Retry only what can succeed

| Response | Retry? | Why |
|---|---|---|
| 429 | Yes, after a wait | The other system is busy |
| 500 or 503 | Yes | Often clears within a minute |
| 400 | No | The data is wrong and will fail again |

## Avoid sending an order twice

Send the same key with every attempt, so the other system can recognise a repeat:

```http
POST /orders
Idempotency-Key: order-10482
```

Waits between attempts: 10 seconds, 1 minute, then 5 minutes.
