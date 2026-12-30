# ReserveFlow

Original project by Aswan Alhamdani — [AswanAlhamdani.com](https://aswanalhamdani.com/) · [ORCID iD](https://orcid.org/0009-0004-0637-9135)

[![DOI 10.5281/zenodo.25810247](https://zenodo.org/badge/DOI/10.5281/zenodo.25810247.svg)](https://doi.org/10.5281/zenodo.25810247)

## Reservation and payment orchestration workbench
[Launch the live interactive demo](https://aswanalhamdani.github.io/reserveflow-commerce-orchestration/)

An independent, AI-assisted engineering demonstration for Aswan Alhamdani's portfolio. It models a reservation sale as one order with a configurable deposit (50% default), an exclusive resource allocation, calendar synchronization, a remaining balance, and explicit exception recovery. All people, resources and amounts are fictional; it never connects to a merchant, payment gateway or booking provider.

[Reservation and payment design notes](https://aswanalhamdani.com/leadership#clients) describe the business problem behind keeping a booking, its deposit and the remaining balance together. ReserveFlow uses fictional data.

### Try it
Open `index.html` in Chromium or another modern browser. In Dreamweaver open the folder as a local site; HTML, CSS and JavaScript are separate editable files. No bundler, account, database or network is needed.

1. Select **New reservation — complete lifecycle** and **Load / reset**.
2. Issue the deposit invoice, simulate payment, then synchronize the calendar.
3. Issue and settle the balance on the original order.
4. Test competing reservations, a failed calendar connection, a late deposit and **Calendar timeout — refund review** using the scenario selector. Pending paid reservations expire at scheduled start if still unconfirmed; their allocation is released and captured funds are flagged for refund review.
5. Review the payment ledger, availability, event audit and reconciliation data; download simulated evidence as JSON or CSV.

You can create your own fictional reservation. A virtual UTC clock permits repeatable expiry tests. Reset restores the selected scenario. Data is in memory and disappears upon reload.

### Verification
- 51 automated state-machine tests, all passed locally (Node 24).
- 100.00% engine line coverage, 90.55% branch coverage, 100.00% function coverage.
- Desktop and 390px/320px mobile Chromium UI checks, including payment decline, duplicate replay, failed calendar retry, unpaid and calendar-pending expiry, conflict, signed refund CSV and both exports.
- No external HTTP requests or browser console/page errors during the local integration tests.
- Hosted CI passed on Node.js 22 and 24 and Chromium: [verified GitHub Actions run](https://github.com/aswanalhamdani/reserveflow-commerce-orchestration/actions/runs/52433420920).

```sh
npm test
npm run coverage
npm run check
python -m pip install -r tests/requirements.txt
python -m playwright install chromium
python tests/browser_check.py
```

Use `CHROMIUM_EXECUTABLE` if you already have a compatible Chromium binary. Browser tests generate screenshots under `preview/`; optional `RESERVEFLOW_HTML` selects a standalone HTML build.

See [architecture](docs/architecture.md) and [verification](docs/verification.md).

### Boundaries
This is a deterministic, single-session simulation—not a Shopify app, production reservation integration, actual accounting ledger, financial performance report, or proof of deployment. It has no real payment captures, emails, webhooks, calendar calls, persistent or multi-user locks, taxes, fees, partial-refund policies, secrets or APIs. It models full remaining refundable amounts and lets administrators resolve simulated events. Production would need authenticated provider events, durable transactions/unique constraints, reconciliation against external ledgers and operational monitoring. No client code or data is included.

## License

Original code and documentation are covered by the [Aswan Alhamdani Visible Attribution License 1.0](LICENSE). Keep the linked credit visible in modified and hosted versions.
