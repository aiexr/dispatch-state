# Retry after a reload

From this directory, run `npm ci --ignore-scripts` and `npm run build`. Open **dist/reload.html** in a browser that permits local storage. The file runs offline. If your browser blocks storage on file URLs, serve the dist folder on localhost instead.

1. Queue a pickup. Reload the page. The tablet should still show one waiting request.
2. Send it and drop the reply. The office adds Market and switches the remaining stops to Van 2. Reload again.
3. Retry req-17. The office returns receipt #1, not a third edit. The tablet applies both edits. Another reload leaves the queue empty.

Reset removes only this example’s record. The original **dist/index.html** still resets on reload.

One tab simulates both sides. The example stores one request, at most two events, a receipt number and a cursor together in local storage. A successful retry clears the request in the same write that records the cursor. Clearing site data loses this history. This is not coordination between tabs, devices or independent writers. The library handles route edits; the example handles storage and retries.
