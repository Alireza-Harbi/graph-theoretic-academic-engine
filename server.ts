import express, { Request, Response, NextFunction } from 'express';
import * as path from 'node:path';
import * as fs from 'node:fs/promises';
import { createServer as createViteServer } from 'vite';
import { parseCsv, compileState, applyMutation, simulateCancellationImpact, CsvMutationError, initWasm } from './src/engine';

async function startServer() {
  await initWasm();
  const app = express();
  const PORT = 3000;
  const CSV_PATH = path.resolve(process.env.DATA_CSV_PATH || path.join(process.cwd(), 'data.csv'));

  // Body parsing middleware
  app.use(express.json({ limit: '5mb' }));

  // Helper to extract mutation payload
  function extractPayload(reqBody: any) {
    if (reqBody.payload && typeof reqBody.payload === 'object') {
      return reqBody.payload;
    }
    if (reqBody.data && typeof reqBody.data === 'object') {
      return reqBody.data;
    }
    return reqBody;
  }

  // API Route for the mathematical scheduling engine
  app.post('/api/engine', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const action = req.body?.action;
      if (!action || typeof action !== 'string') {
        res.status(400).json({ error: 'Action parameter is required as a string.' });
        return;
      }

      const normalizedAction = action.trim().toLowerCase();
      const payload = extractPayload(req.body);

      // Verify data.csv exists, create if missing
      try {
        await fs.access(CSV_PATH);
      } catch {
        // Fallback or seed default CSV data if it went missing
        const seedData = `StudentID,Name,CourseCode,Grade,ClassTimeSchedule,PrerequisiteEdges\n1001,Ali Rezaei,CS-101,18.5,Sat 09:00-11:00,\n1001,Ali Rezaei,MATH-101,19.0,Sun 10:00-12:00,\n1001,Ali Rezaei,PHYS-101,17.5,Mon 13:00-15:00,\n1001,Ali Rezaei,ENG-101,16.0,Tue 14:00-16:00,\n1002,Fatemeh Mousavi,MATH-101,17.5,Sun 10:00-12:00,\n1002,Fatemeh Mousavi,PHYS-101,16.0,Mon 13:00-15:00,\n1002,Fatemeh Mousavi,LIT-101,18.0,Wed 10:00-12:00,\n1003,Amir Hosseini,CS-101,19.5,Sat 09:00-11:00,\n1003,Amir Hosseini,ENG-101,20.0,Tue 14:00-16:00,\n1003,Amir Hosseini,HIST-101,15.5,Thu 10:00-12:00,\n1004,Zahra Ahmadi,CS-101,15.5,Sat 09:00-11:00,\n1004,Zahra Ahmadi,PHYS-101,17.0,Mon 13:00-15:00,\n1004,Zahra Ahmadi,ART-101,19.0,Sat 14:00-16:00,\n1005,Mohammad Karimi,MATH-101,18.0,Sun 10:00-12:00,\n1005,Mohammad Karimi,ENG-101,14.5,Tue 14:00-16:00,\n1005,Mohammad Karimi,LIT-101,16.5,Wed 10:00-12:00,\n1006,Neda Mohammadi,PHYS-101,16.5,Mon 13:00-15:00,\n1006,Neda Mohammadi,ENG-101,18.5,Tue 14:00-16:00,\n1006,Neda Mohammadi,HIST-101,17.5,Thu 10:00-12:00,\n1007,Sina Soltani,LIT-101,17.0,Wed 10:00-12:00,\n1007,Sina Soltani,HIST-101,19.0,Thu 10:00-12:00,\n1007,Sina Soltani,ART-101,18.5,Sat 14:00-16:00,\n1008,Sahar Ghasemi,CS-101,18.0,Sat 09:00-11:00,\n1008,Sahar Ghasemi,ART-101,19.5,Sat 14:00-16:00,\n1009,Reza Abbasi,HIST-101,16.0,Thu 10:00-12:00,\n1009,Reza Abbasi,ART-101,17.0,Sat 14:00-16:00,\n1010,Maryam Alipour,MATH-101,19.0,Sun 10:00-12:00,\n1010,Maryam Alipour,LIT-101,18.5,Wed 10:00-12:00,\n1011,Ali Conflict,CS-101,15.0,Sat 09:00-11:00,\n1011,Ali Conflict,CHEM-101,16.0,Sat 09:00-11:00,\n1012,Reza Violator,MATH-102,17.0,Mon 10:00-12:00,MATH-101\n`;
        await fs.writeFile(CSV_PATH, seedData, 'utf8');
      }

      console.log('Reading CSV from: ' + CSV_PATH);
      const rawCsv = await fs.readFile(CSV_PATH, 'utf8');

      if (normalizedAction === 'simulate_cancellation') {
        // Run cancellation simulation
        const rows = parseCsv(rawCsv);
        const result = simulateCancellationImpact(rows, payload);
        res.json(result);
        return;
      }

      // Mutation actions
      const mutationActions = [
        'add_student',
        'add_course',
        'add_enrollment',
        'enroll_student',
        'update_course_time',
        'change_time',
        'drop_enrollment',
        'remove_enrollment',
        'unenroll_student',
        'cancel_course',
        'withdraw_student',
        'update_student_grades',
        'update_student_notes',
        'update_student_name',
        'update_student_id',
        'update_course_code',
      ];

      if (mutationActions.includes(normalizedAction)) {
        // Apply mutation to data.csv
        const updatedRows = await applyMutation(CSV_PATH, normalizedAction, payload);
        // Compile and return the newly recalculated state immediately
        const state = compileState(updatedRows);
        res.json(state);
        return;
      }

      // Query and state action
      const queryActions = [
        'get_state',
        'refresh',
        'query',
        'generate_schedule',
        'generate_optimal_exam_schedule',
      ];

      if (queryActions.includes(normalizedAction)) {
        const rows = parseCsv(rawCsv);
        console.log('ROWS:', rows.slice(0,2));
        const state = compileState(rows);
        res.json(state);
        return;
      }

      res.status(400).json({ error: `Unsupported action: "${action}"` });
    } catch (error: any) {
      if (error instanceof CsvMutationError) {
        res.status(error.statusCode).json({ error: error.message });
        return;
      }
      console.error('Engine error:', error);
      res.status(500).json({ error: error.message || 'The mathematical engine failed.' });
    }
  });

  // Serve static assets or mount Vite dev server
  if (process.env.NODE_ENV !== 'production') {
    console.log('Starting server in development mode with Vite middleware...');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    console.log('Starting server in production mode...');
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  // Global Error Handler
  app.use((err: any, req: Request, res: Response, next: NextFunction) => {
    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({ error: 'Request body must be valid JSON.' });
      return;
    }
    console.error('Server error:', err);
    res.status(500).json({ error: 'Internal server error' });
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Chromatic University bridge listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start full-stack server:', err);
});
