import { fileURLToPath } from 'node:url';
import { createApp } from './server.js';
import { FileStore } from './store.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
const port = Number(process.env['PORT'] ?? 4300);
const store = new FileStore(process.env['KIDSHUFFLER_DATA'] ?? `${root}data/kidshuffler.json`);

// 127.0.0.1 only: there is no login yet, so nothing else on the network may connect.
const server = createApp(store, `${root}web/dist`).listen(port, '127.0.0.1', () => {
  console.log(`[kidshuffler] http://127.0.0.1:${port}`);
});
server.on('error', (error: NodeJS.ErrnoException) => {
  console.error(error.code === 'EADDRINUSE' ? `[kidshuffler] Port ${port} is already in use.` : error.message);
  process.exit(1);
});
