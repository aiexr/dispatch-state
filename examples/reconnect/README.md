# Retry after a reload

From this directory, run `npm ci --ignore-scripts` and `npm run build`. Open **dist/reload.html** in a browser that permits local storage. The file runs offline. If your browser blocks storage on file URLs, serve the dist folder on localhost instead.

1. Queue a pickup. Reload the page. The tablet should still show one waiting request.
2. Send it and drop the reply. The office adds Market and switches the remaining stops to Van 2. Reload again.
3. Retry req-17. The office returns receipt #1, not a third edit. The tablet applies both edits. Another reload leaves the queue empty.

Reset removes only this example’s record. The original **dist/index.html** still resets on reload.

One tab simulates both sides. The example stores one request, at most two events, a receipt number and a cursor together in local storage. A successful retry clears the request in the same write that records the cursor. Clearing site data loses this history. This is not coordination between tabs, devices or independent writers. The library handles route edits; the example handles storage and retries.

## Try it across processes with SQLite

From the **repository root**, use Node.js 22.13+ (or a current LTS). This example uses Node's built-in SQLite module, which can print an experimental warning.

```sh
npm ci --ignore-scripts
npm run build
node examples/reconnect/sqlite-demo.mjs
```

The tablet saves a pickup. A separate process sends it and exits without saving the reply. After the office switches vans, the tablet retries from disk. Look for receipt #1 and two edits on each side. Market appears once, and the depot keeps Van 1.

The tablet and office use separate temporary database files. The office locks before checking the request key and writing the event. The tablet saves missed edits and clears its queue in one transaction. The demo removes both files on exit. It models one route and one outstanding pickup, not network delivery or a guarantee about external actions like sending notifications.
