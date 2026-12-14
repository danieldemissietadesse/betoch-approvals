# Betoch · AI-native property management

[Try the maintenance inbox](https://danieldemissie.com/showcase/betoch-approvals/) · [Open the owner desk](https://danieldemissie.com/showcase/betoch-approvals/#desk) · [Run the local API](#exercise-the-api)

A resident reports a leaking pump. Betoch classifies the message, surfaces the likely matching ticket and hands an existing Br 4,200 quote to the correct owner for review. Try the two fictional properties to see where automated suggestions end and owner authority begins.

![Betoch classifies a resident’s message and surfaces a property-specific quote.](docs/inbox.png)

## Follow a request

1. Edit **Describe the issue**, select **Analyse request** and inspect the category, matching words, priority and proposed next step. Use fictional examples.
2. Select **Lobby door** and choose **Review matching quote**. The owner desk opens the Linden House ticket. A decision updates the status in both places.
3. Change the request property to **Olive Court** while keeping the door message. Analysis now requires manager review. A mismatched property or unsupported issue cannot open a quote through this handoff.

[The local classifier](src/triage.ts) fits a multinomial Naive Bayes model to twenty fictional English messages covering plumbing, electrical, cleaning, appliances and security. It uses equal class priors, add-one smoothing and in-vocabulary word counts. The model abstains when fewer than two distinct words support the winning category or its likelihood is less than twice the runner-up’s. It runs entirely in the browser. No external LLM receives resident text.

Priority flags and quote matching are deterministic rules. The handoff requires a matching property, issue and category. Urgent flags route to manual review. Changed inputs invalidate the previous suggestion. The classifier never generates a quote, changes permissions, authorizes work or contacts anyone. This small demo can miss negation and unfamiliar phrasing. It has no validated real-world accuracy and cannot monitor emergencies.

![Betoch owner desk with the Olive Court pump repair quote, decision controls and audit trail.](docs/review.png)

## Try both sides of the decision

1. At **Olive Court**, select **Try as the other owner**. The service denies the attempt and leaves the request pending.
2. Choose **Approve repair**. Check the audit trail for the account, decision time and request revision.
3. Switch to **Linden House**. Try **Decline** with an empty note. Add a reason, then decline again.
4. Return to Olive Court. Its original decision still stands. **Reset** restores both pending requests.

All identities, properties and costs are examples. Amounts use Ethiopian birr (ETB). The public demo keeps both accounts in one browser tab so a reviewer can try each role. Refreshing the page clears the records. No real work is authorized.

## What is in this repository

This is a self-contained version of the maintenance-ticket approval path from Betoch’s property management backend. It preserves the owner matching, ticket ownership, decision and audit rules. It adds a revision check, bounded notes, a new frontend and two sample properties. The original application covers more workflows. Cloud credentials, tenant data and the full deployment remain private.

| Component | Responsibility |
| --- | --- |
| [Approval service](src/approvals.ts) | Match a unique active owner, resolve a ticket, validate a decision and record a single audit event |
| [Fixtures](src/sample.ts) | Provide two isolated accounts and quotes in integer minor units |
| [Owner interface](web/app.ts) | Display quotes, preserve independent draft notes and test the same write under a different owner |
| [HTTP adapter](src/http.ts) | Map the decision endpoint to the same service for local integration tests |

### The decision boundary

The service checks access before exposing decision state. It prefers an explicit account link and allows a unique email match only for unlinked profiles. The ticket must be active and tied directly to that owner or to a property they own. Requests targeting unsupported resources fail closed.

Only a pending request can be decided. A rejection needs a reason. The actor and timestamp come from the service context. An approval and its audit entry are written synchronously in one process. Decision notes stay out of the audit event.

The browser switcher and local header are **sample identity selectors**. Each environment starts its own in-memory store. Production use would require verified authentication, server-side access enforcement, an atomic database write for the decision and audit record, and a durable retention policy.

## Run locally

Use Node.js 22.14 or later and npm. No cloud project or account is required.

```sh
npm ci
npm run dev
```

Open the browser URL printed in the terminal. The static build uses relative paths and runs independently of the HTTP adapter.

## Exercise the API

Run `npm run api` to start an isolated sample service on a random loopback port. Copy its URL into `BASE` in another terminal.

```sh
BASE=http://127.0.0.1:PORT
REQUEST="$BASE/api/v1/owner/approval-requests/AR-041"

# The other owner receives 403.
curl -i -H 'X-Demo-Actor: owner-02' -H 'Content-Type: application/json' \
  -d '{"status":"approved"}' "$REQUEST/decision"

# The correct owner receives 200. Repeating this command returns 400.
curl -i -H 'X-Demo-Actor: owner-01' -H 'Content-Type: application/json' \
  -d '{"status":"approved","expectedRevision":1}' "$REQUEST/decision"

# Read the saved decision and its audit entry.
curl -i -H 'X-Demo-Actor: owner-01' "$REQUEST"
```

An unknown actor receives 401. A stale revision on a pending request returns 409. Restart the API to restore both sample records.

## Verification

```sh
npm test
npx playwright install chromium
npm run check
```

The [triage tests](tests/triage.test.ts) cover category predictions, abstention, quote matching and urgent routing. The [rule tests](tests/approvals.test.ts) exercise ownership, archived links, matching ambiguity, note validation, forged actor fields and replay. The [HTTP tests](tests/http.test.ts) start real loopback servers, including a race between two decisions. Only one may commit. The [browser suite](tests/browser.mjs) exercises both owners at 320, 390, 768 and 1440 pixels, including draft isolation, keyboard approval and HTML-like note content.

`npm run check` runs the test suites, strict TypeScript checking and a static build. With Chrome installed, `BROWSER_CHANNEL=chrome npm run check` skips the browser download. The [CI example](docs/ci-example.yml) runs on Linux with Chromium.
