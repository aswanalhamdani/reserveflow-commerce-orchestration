# Architecture and invariants

## Separation of concerns
- `engine.js`: deterministic state machine, receipt registry, financial calculations, virtual clock, resource allocation, simulated connector operation.
- `app.js`: action dispatch, UI rendering, form validation, evidence exports.
- `index.html` / `style.css`: responsive, local workbench; no external scripts or services.

## Lifecycle
```
draft -> awaiting_deposit -> awaiting_calendar -> confirmed
           |                     |               |
         expired            retry sync      invoice balance
           |                 on failure       -> fully paid*
           +-- late capture -> refund review
           |
           +-- deposit capture & overlap -> conflict -> refund review

awaiting_calendar -- scheduled start without confirmation --> expired
  -> release allocation / invalidate pending calendar operation / refund review

draft / awaiting_deposit / awaiting_calendar / confirmed
  -> cancelled -> release allocation / calendar removal if synced
               -> review captured funds -> simulated full refund

*Fully paid is a financial condition, not a separate reservation state.
```

Issuing an invoice does not reserve capacity. Deposit capture records a simulated financial event and checks exclusive resource allocation in one state transition. The pending-calendar and confirmed states both hold capacity; adjacent half-open intervals are allowed. Conflicts and late deposits retain a ledger entry for the money received, never grant capacity, and create a refund-review obligation. The original order ID remains stable for deposit and balance. At calendar failure, the pending operation stays available for retry only before scheduled start. At scheduled start an unconfirmed paid reservation expires, releases its capacity, invalidates its pending calendar operation, and flags the net deposit for simulated refund review. A later callback cannot confirm it. Already-confirmed bookings remain unchanged. Cancellation releases the local slot, and a synced calendar record is removed on successful simulated connector operation.

## Financial and operational controls
- Integer cents and basis points; deposit rounded to nearest cent. Matching invoice amount required when supplied.
- A 48-hour unpaid invoice deadline, capped at the booking start; advancing the virtual clock expires eligible offers.
- Event receipts deduplicate exact replays; changed payload under an existing ID is rejected.
- Rejected commands do not modify input state. State, ledger and audit event are emitted together.
- Refund review covers net simulated funds on a closed booking; only full outstanding simulated refunds are supported.
- The overview's net cash captured is money captured minus refunds, not revenue or profit. Open balances include held and confirmed reservations only.
- CSV ledger represents cents as signed numbers; user strings rendered as text. No external network.

## Production design (not implemented)
A production adaptation should put the reducer behind an authenticated API with a durable event receipt table, resource interval locking or equivalent transactional overlap protection, a payment ledger and a transactionally written outbox. The connector worker would retry using provider idempotency keys; webhook handlers would verify signatures, amounts, order mapping and provider status before state transitions. A real reconciliation job would compare payment processor, commerce order and booking/calendar records and alert on exception age and mismatches. Provider-side calendar reconciliation and compensating actions, role-based access, auditing, retention, tax/refund policies and concurrency tests would need explicit requirements. The browser-only implementation demonstrates those control concepts, not their distributed guarantees.
