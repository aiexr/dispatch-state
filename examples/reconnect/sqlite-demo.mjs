import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pickup, relief, rows } from '../reconnect.mjs';
import { queue, record, send, snapshot } from './sqlite.mjs';

if (process.argv[2] === '--drop-reply') {
  send(process.argv[3], process.argv[4], { dropReply: true });
} else {
  const folder = mkdtempSync(join(tmpdir(), 'dispatch-reconnect-'));
  const tablet = join(folder, 'tablet.sqlite');
  const office = join(folder, 'office.sqlite');
  try {
    queue(tablet, pickup);
    console.log('Tablet queued Market. Sending in another process…');
    execFileSync(process.execPath, [process.argv[1], '--drop-reply', tablet, office]);
    console.log('Sender exited without the reply. Still queued:', snapshot(tablet).pending.key);
    record(office, relief);
    console.log('The office sent Van 2. Retry returned receipt #' + send(tablet, office));
    console.log('Office edits:', snapshot(office).cursor, '· Tablet edits:', snapshot(tablet).cursor);
    console.table(rows(snapshot(tablet).route));
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}
