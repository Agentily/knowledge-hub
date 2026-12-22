---
title: Release planning for January
type: recording
date: 2026-12-16
topic: release-management
tags: [release, change freeze, testing]
video: https://www.youtube.com/watch?v=aqz-KE-bpKQ
duration: 42 min
related: [2026-12-03-order-sync-design-review, 2026-12-09-release-checklist]
summary: The January release moves to the 20th so the order sync can have two full weeks of testing. The change freeze stays as planned.
sample: true
---

## Key points

- [00:02:15] Three items are ready to ship: the address check, the new case form and the report clean-up.
- [00:09:40] The order sync passed its first test run, but failed when more than 500 orders arrived together.
- [00:18:05] Support asked for release notes two days earlier than last time.

## Decisions

- [00:21:30] Move the January release from the 13th to the 20th.
- [00:27:10] Ship the order sync switched off, then turn it on for one region first.

## Action items

- [ ] Rerun the order sync test with 2,000 orders (owner: Test lead, due: 2027-01-08)
- [ ] Send release notes to support (owner: Release manager, due: 2027-01-14)
- [x] Move the calendar invites to the new date (owner: Release manager, due: 2026-12-17)

## Open questions

- Which region goes first?
