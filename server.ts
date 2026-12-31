import express from 'express';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { commitEdit, CsvMutationError, parseCsv, readState, simulateCancellationImpact } from './src/engine';

const app = express();
const csv = path.resolve(process.env.DATA_CSV_PATH || 'data.csv');
const port = Number(process.env.PORT || 3000);
const queries = new Set(['get_state', 'refresh', 'query', 'generate_schedule', 'generate_optimal_exam_schedule']);
app.use(express.json({ limit: '5mb' }));

// Serialize read/modify/write operations in this local, single-process server.
let pending = Promise.resolve();
app.post('/api/engine', (req, res) => {
  const processRequest = async () => {
    const body = req.body;
    if (typeof body?.action !== 'string') throw new CsvMutationError('Missing action.');
    const action = body.action.toLowerCase().trim();
    const payload = body.payload ?? body.data ?? body;
    if (queries.has(action)) {
      res.json(await readState(csv));
    } else if (action === 'simulate_cancellation') {
      res.json(await simulateCancellationImpact(parseCsv(await readFile(csv, 'utf8')), payload));
    } else {
      res.json((await commitEdit(csv, action, payload)).state);
    }
  };
  pending = pending.then(processRequest).catch(error => {
    if (error instanceof CsvMutationError) {
      res.status(error.statusCode).json({ error: error.message });
    } else {
      console.error(error.message);
      res.status(500).json({ error: 'Check the CSV path and native build in the server terminal.' });
    }
  });
});

async function start() {
  if (process.argv.includes('--production') || process.env.NODE_ENV === 'production') {
    app.use(express.static('dist'));
    app.get('*', (_req, res) => res.sendFile(path.resolve('dist/index.html')));
  } else {
    const { createServer } = await import('vite');
    const vite = await createServer({ server: { middlewareMode: true }, appType: 'spa' });
    app.use(vite.middlewares);
  }
  app.listen(port, '127.0.0.1', () => console.log('Academic Engine listening on http://127.0.0.1:' + port));
}
start().catch(error => { console.error(error); process.exitCode = 1; });
