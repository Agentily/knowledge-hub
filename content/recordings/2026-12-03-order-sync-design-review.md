---
title: Order sync design review
type: recording
date: 2026-12-03
topic: integrations
tags: [orders, retries]
video: https://www.youtube.com/watch?v=aqz-KE-bpKQ
duration: 55 min
related: [2026-12-05-retry-rules-explained]
summary: The team compared a nightly file with sending each order as it happens, and chose to send each order with automatic retries.
sample: true
---

## Key points

- [00:05:20] The nightly file leaves the warehouse up to 20 hours behind.
- [00:16:45] Sending each order costs more calls but stays well under the daily limit.

| Option | Delay | Work to build | Main risk |
|---|---|---|---|
| Nightly file | Up to 20 hours | Small | One bad row stops the file |
| Send each order | Under a minute | Medium | Bursts can be refused |

## Decisions

- [00:33:00] Send each order as it happens. Keep the nightly file as a fallback for one month.
- [00:41:15] Retry a failed order three times, then put it in a queue for a person to check.

## Action items

- [ ] Write the runbook for the failed order queue (owner: Integration lead, due: 2027-01-12)
- [x] Confirm the daily call limit (owner: Architect, due: 2026-12-05)
