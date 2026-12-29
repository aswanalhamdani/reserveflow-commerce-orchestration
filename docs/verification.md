# Local verification evidence

| Check | Observed result |
| --- | --- |
| Unit tests (Node v24.24.0) | 51 passed, 0 failed |
| Engine line coverage | 100.00% |
| Engine branch coverage | 90.55% |
| Engine function coverage | 100.00% |
| Chromium desktop | 1440px, tested full reservation lifecycle |
| Chromium mobile | 390px and 320px, tested navigation and document overflow |
| Network / console | Zero external HTTP requests; zero page or console errors during checks |
| Remote CI | [Hosted GitHub Actions passed](https://github.com/aswanalhamdani/reserveflow-commerce-orchestration/actions/runs/52433420920) on Node.js 22 and 24 and Chromium; commit `45b9e375bc8486afb7b817f4c665abf8eb8ab835`. Nonblocking setup-python Node 20 deprecation warning. |

Calendar-timeout regression: the scheduled-start boundary, successful retry before start, stale callback after the slot ends, unchanged confirmed bookings, and the dedicated timeout scenario all passed. Browser checks verify automatic expiry via the virtual clock, released capacity, cleared pending work, refund review, and simulated refund settlement.

See raw [unit results](../evidence/test-results.txt), [browser results](../evidence/browser-results.txt), and the [test source](../tests/engine.test.cjs). Screenshots were captured from the running local demo. Only Chromium was tested; results do not imply WCAG certification, production integration testing, performance under load, or multi-user transactional guarantees.

The initial overview is a fixed synthetic fixture: $2,200 net captured, 2 confirmed bookings, $900 in open balances (including a calendar-pending allocation), $450 in refund review. These figures explain the control logic and are not client financial results.
