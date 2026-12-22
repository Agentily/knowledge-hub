---
title: Integrations
type: topic
date: 2026-12-17
topic: integrations
summary: How our systems exchange data, starting with orders going to the warehouse.
sample: true
---

## What we know

- Orders are sent one at a time, not in a nightly file. See the [design review](../recordings/2026-12-03-order-sync-design-review.md).
- Failed orders are tried three times. See [retry rules](../notes/2026-12-05-retry-rules-explained.md).

## Still open

- Which region gets the order sync first.
