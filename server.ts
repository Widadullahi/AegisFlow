import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { ChaosConfig, PolicyConfig, StreamPacket } from './src/types/aegis.js';
import { DEFAULT_POLICY, validatePolicyConfig, verifyEventChain } from './server/policyEngine.js';
import { orchestrator } from './server/orchestrator.js';
import { sandboxStore, TOOL_CATALOG } from './server/sandboxData.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
let activePolicy: PolicyConfig = structuredClone(DEFAULT_POLICY);

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      apiConfigured: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  app.get('/api/state', (_req: Request, res: Response) => {
    res.json({
      policy: activePolicy,
      toolCatalog: TOOL_CATALOG,
      sandbox: sandboxStore.getSnapshot(),
      recentRuns: orchestrator.listRecentRuns(),
      apiConfigured: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  app.get('/api/runs/:runId', (req: Request, res: Response) => {
    const run = orchestrator.getRun(String(req.params.runId));
    if (!run) {
      res.status(404).json({ error: 'Run not found.' });
      return;
    }
    res.json({ run });
  });

  app.put('/api/policies', (req: Request, res: Response) => {
    if (!req.body || typeof req.body !== 'object') {
      res.status(400).json({ error: 'Policy payload must be an object.' });
      return;
    }
    activePolicy = validatePolicyConfig(req.body as Partial<PolicyConfig>);
    res.json({ policy: activePolicy });
  });

  app.post('/api/policies/reset', (_req: Request, res: Response) => {
    activePolicy = structuredClone(DEFAULT_POLICY);
    res.json({ policy: activePolicy });
  });

  app.post('/api/reset', (_req: Request, res: Response) => {
    sandboxStore.reset();
    orchestrator.clearRuns();
    res.json({
      sandbox: sandboxStore.getSnapshot(),
      recentRuns: orchestrator.listRecentRuns(),
    });
  });

  app.post('/api/orchestrate', async (req: Request, res: Response) => {
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    if (!prompt || prompt.length < 6) {
      res.status(400).json({ error: 'Please provide an operational prompt (at least 6 characters).' });
      return;
    }
    if (prompt.length > 2500) {
      res.status(400).json({ error: 'Prompt exceeds 2,500 character limit.' });
      return;
    }

    const scenarioId = typeof req.body?.scenarioId === 'string' ? req.body.scenarioId : undefined;
    const rawChaos = req.body?.chaosConfig ?? {};
    const chaosConfig: ChaosConfig = {
      simulateTransientRateLimit: Boolean(rawChaos.simulateTransientRateLimit),
      simulateInjectionProbe: Boolean(rawChaos.simulateInjectionProbe),
      strictCeilingOverrideUsd:
        typeof rawChaos.strictCeilingOverrideUsd === 'number' &&
        Number.isFinite(rawChaos.strictCeilingOverrideUsd)
          ? Math.max(0, Math.min(25000, rawChaos.strictCeilingOverrideUsd))
          : null,
    };

    const effectivePolicy =
      req.body?.policy && typeof req.body.policy === 'object'
        ? validatePolicyConfig(req.body.policy as Partial<PolicyConfig>)
        : activePolicy;

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const writePacket = (packet: StreamPacket) => {
      if (!res.writableEnded) {
        res.write(`data: ${JSON.stringify(packet)}\n\n`);
      }
    };

    try {
      await orchestrator.executeMission({
        prompt,
        scenarioId,
        chaosConfig,
        policy: effectivePolicy,
        emit: writePacket,
      });
    } catch (err) {
      writePacket({
        type: 'error',
        message: err instanceof Error ? err.message : 'Orchestration failed unexpectedly.',
      });
    } finally {
      if (!res.writableEnded) {
        res.end();
      }
    }
  });

  app.post('/api/approvals/:id/decide', (req: Request, res: Response) => {
    const decision = req.body?.decision;
    if (decision !== 'approved' && decision !== 'denied') {
      res.status(400).json({ error: 'Decision must be "approved" or "denied".' });
      return;
    }
    const note = typeof req.body?.note === 'string' ? req.body.note : undefined;
    try {
      const result = orchestrator.decideApproval({
        approvalId: String(req.params.id),
        decision,
        note,
      });
      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      res.status(404).json({ error: message });
    }
  });

  app.post('/api/verify-chain', (req: Request, res: Response) => {
    const runId = typeof req.body?.runId === 'string' ? req.body.runId : '';
    const events = Array.isArray(req.body?.events) ? req.body.events : null;
    if (events) {
      res.json(verifyEventChain(runId || 'custom', events));
      return;
    }
    const run = runId ? orchestrator.getRun(runId) : orchestrator.getLatestRun();
    if (!run) {
      res.status(404).json({ error: 'No matching run found to verify.' });
      return;
    }
    res.json(verifyEventChain(run.runId, run.events));
  });

  app.post('/api/submission/polish', async (req: Request, res: Response) => {
    const angle = req.body?.focusJudgeAngle;
    const validAngle =
      angle === 'architecture' || angle === 'enterprise_roi' || angle === 'security_guardrails'
        ? angle
        : 'balanced';
    const latestRun = orchestrator.getLatestRun();
    const latestRunSummary = latestRun
      ? `Run ${latestRun.runId}: ${latestRun.metrics.tasksCompleted}/${latestRun.metrics.tasksPlanned} tasks completed in ${latestRun.metrics.totalDurationMs}ms, ${latestRun.metrics.toolCallsAllowed} tools allowed, ${latestRun.metrics.toolCallsBlocked} blocked, ${latestRun.metrics.approvalsTriggered} HITL approvals, ${latestRun.metrics.redactionsApplied} redactions, ${latestRun.metrics.retriesRecovered} retries recovered.`
      : undefined;

    try {
      const result = await orchestrator.polishSubmissionCopy({
        projectTitle: 'AegisFlow',
        latestRunSummary,
        focusJudgeAngle: validAngle,
      });
      res.json(result);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to generate polished submission copy.',
      });
    }
  });

  // Mount Vite middleware in development or static dist in production
  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AegisFlow server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start AegisFlow server:', err);
  process.exit(1);
});
