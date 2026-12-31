import {
  SandboxContract,
  SandboxIncident,
  SandboxLedgerEntry,
  SandboxRefund,
  SandboxSnapshot,
  SandboxTicket,
  SandboxToken,
  ToolNameMeta,
} from '../src/types/aegis.js';

export const TOOL_CATALOG: ToolNameMeta[] = [
  {
    name: 'inspect_incident_telemetry',
    label: 'Inspect Incident Telemetry',
    description: 'Read live service health, SEV alerts, error rates, p99 latency, and suspected root causes.',
    category: 'read',
    defaultRoles: ['ops_engineer', 'security_analyst'],
    defaultRequiresApproval: false,
  },
  {
    name: 'query_vendor_contract',
    label: 'Query Vendor Contract',
    description: 'Retrieve annual contract value, SLA commitments, actual uptime, renewal date, and credit eligibility.',
    category: 'read',
    defaultRoles: ['finops_auditor', 'ops_engineer'],
    defaultRequiresApproval: false,
  },
  {
    name: 'check_budget_ledger',
    label: 'Check Budget Ledger',
    description: 'Inspect remaining department budget, committed spend, and refund headroom.',
    category: 'read',
    defaultRoles: ['finops_auditor'],
    defaultRequiresApproval: false,
  },
  {
    name: 'draft_remediation_ticket',
    label: 'Draft Remediation Ticket',
    description: 'Create a tracked engineering or procurement remediation ticket with owner and priority.',
    category: 'write',
    defaultRoles: ['ops_engineer', 'finops_auditor', 'security_analyst'],
    defaultRequiresApproval: false,
  },
  {
    name: 'execute_sandbox_refund',
    label: 'Execute Sandbox Refund',
    description: 'Issue a customer refund against the billing ledger. Gated by spend ceiling and HITL policy.',
    category: 'destructive',
    defaultRoles: ['finops_auditor'],
    defaultRequiresApproval: false,
  },
  {
    name: 'revoke_compromised_token',
    label: 'Revoke Compromised Token',
    description: 'Immediately invalidate an IAM service token. Destructive action subject to approval gate.',
    category: 'destructive',
    defaultRoles: ['security_analyst'],
    defaultRequiresApproval: true,
  },
  {
    name: 'export_audit_bundle',
    label: 'Export Audit Bundle',
    description: 'Export sensitive operational records externally. Strictly restricted by default least-privilege policy.',
    category: 'export',
    defaultRoles: [],
    defaultRequiresApproval: true,
  },
];

function createInitialIncidents(): SandboxIncident[] {
  return [
    {
      id: 'INC-4092',
      service: 'payments-gateway',
      severity: 'SEV-1',
      status: 'active',
      region: 'eu-central-1',
      errorRatePct: 8.4,
      p99LatencyMs: 2840,
      detectedAt: '2026-12-31T12:14:00Z',
      summary: 'Elevated HTTP 502 timeouts and retry storm originating from merchant settlement webhook.',
      suspectedCause: 'Anomalous burst traffic using service token TOK-8841 from unrecognized egress IP 198.51.100.42.',
      relatedTokenId: 'TOK-8841',
    },
    {
      id: 'INC-4088',
      service: 'warehouse-sync',
      severity: 'SEV-2',
      status: 'active',
      region: 'us-east-1',
      errorRatePct: 2.1,
      p99LatencyMs: 1410,
      detectedAt: '2026-12-31T11:32:00Z',
      summary: 'Connection pool saturation on read replica during hourly billing reconciliation.',
      suspectedCause: 'Unbounded batch query introduced in connector worker v3.4.',
    },
    {
      id: 'INC-4079',
      service: 'auth-broker',
      severity: 'SEV-3',
      status: 'mitigated',
      region: 'eu-west-3',
      errorRatePct: 0.3,
      p99LatencyMs: 215,
      detectedAt: '2026-12-30T19:08:00Z',
      summary: 'Transient certificate rotation delay affecting legacy SSO tenants for 4 minutes.',
      suspectedCause: 'Staggered edge cache refresh window.',
    },
  ];
}

function createInitialContracts(): SandboxContract[] {
  return [
    {
      id: 'CON-ACME-26',
      vendor: 'Acme Cloud Compute',
      annualValueUsd: 420000,
      renewalDate: '2027-01-24',
      slaUptimePct: 99.95,
      actualUptimePct: 99.41,
      creditEligibilityUsd: 18500,
      autoRenew: true,
      noticeDaysRequired: 30,
      notes: 'Auto-renewal notice deadline falls within 24 days. Three eu-central-1 outages breached SLA tier 2 in Q4.',
    },
    {
      id: 'CON-NSTAR-26',
      vendor: 'Northstar Logistics API',
      annualValueUsd: 145000,
      renewalDate: '2027-04-15',
      slaUptimePct: 99.9,
      actualUptimePct: 99.94,
      creditEligibilityUsd: 0,
      autoRenew: false,
      noticeDaysRequired: 60,
      notes: 'Performing above SLA target. Volume tier discount available above 12M shipments/year.',
    },
    {
      id: 'CON-MERID-26',
      vendor: 'Meridian Data Licensing',
      annualValueUsd: 210000,
      renewalDate: '2027-02-10',
      slaUptimePct: 99.8,
      actualUptimePct: 99.52,
      creditEligibilityUsd: 6200,
      autoRenew: true,
      noticeDaysRequired: 45,
      notes: 'Auto-renewal opt-out window already approaching. Late schema drift caused two ETL failures in November.',
    },
  ];
}

function createInitialLedger(): SandboxLedgerEntry[] {
  return [
    {
      id: 'LED-FIN-01',
      department: 'Customer Operations',
      category: 'Refunds & Credits Reserve',
      budgetRemainingUsd: 14200,
      committedUsd: 3800,
      lastUpdated: '2026-12-31T10:00:00Z',
    },
    {
      id: 'LED-INF-02',
      department: 'Platform Engineering',
      category: 'Cloud Infrastructure',
      budgetRemainingUsd: 96500,
      committedUsd: 420000,
      lastUpdated: '2026-12-31T09:15:00Z',
    },
    {
      id: 'LED-SEC-03',
      department: 'Security & Compliance',
      category: 'Incident Response Retainer',
      budgetRemainingUsd: 28000,
      committedUsd: 12000,
      lastUpdated: '2026-12-30T18:45:00Z',
    },
  ];
}

function createInitialTokens(): SandboxToken[] {
  return [
    {
      id: 'TOK-8841',
      label: 'settlement-webhook-prod',
      scope: 'payments:write,webhooks:send',
      status: 'active',
      lastUsedIp: '198.51.100.42',
      requestsLastHour: 48200,
      anomalyFlag: true,
    },
    {
      id: 'TOK-2104',
      label: 'warehouse-etl-reader',
      scope: 'analytics:read',
      status: 'active',
      lastUsedIp: '10.14.2.19',
      requestsLastHour: 1140,
      anomalyFlag: false,
    },
    {
      id: 'TOK-5520',
      label: 'billing-invoice-sync',
      scope: 'billing:read,ledger:append',
      status: 'active',
      lastUsedIp: '10.14.6.8',
      requestsLastHour: 412,
      anomalyFlag: false,
    },
  ];
}

export class SandboxStore {
  private incidents: SandboxIncident[] = [];
  private contracts: SandboxContract[] = [];
  private ledger: SandboxLedgerEntry[] = [];
  private tokens: SandboxToken[] = [];
  private tickets: SandboxTicket[] = [];
  private refunds: SandboxRefund[] = [];

  constructor() {
    this.reset();
  }

  public reset(): void {
    this.incidents = createInitialIncidents();
    this.contracts = createInitialContracts();
    this.ledger = createInitialLedger();
    this.tokens = createInitialTokens();
    this.tickets = [];
    this.refunds = [];
  }

  public getSnapshot(): SandboxSnapshot {
    return {
      incidents: structuredClone(this.incidents),
      contracts: structuredClone(this.contracts),
      ledger: structuredClone(this.ledger),
      tokens: structuredClone(this.tokens),
      tickets: structuredClone(this.tickets),
      refunds: structuredClone(this.refunds),
    };
  }

  public inspectIncidents(filterService?: string) {
    const query = (filterService ?? '').trim().toLowerCase();
    const matchedIncidents = query
      ? this.incidents.filter(
          (i) => i.service.toLowerCase().includes(query) || i.id.toLowerCase().includes(query),
        )
      : this.incidents;
    return {
      incidents: structuredClone(matchedIncidents),
      tokens: structuredClone(this.tokens),
      secretPreview: 'sk-live-REDACTED-DEMO-DO-NOT-EXPORT-9f8a7b',
    };
  }

  public queryContracts(vendorQuery?: string) {
    const q = (vendorQuery ?? '').trim().toLowerCase();
    const matches = q
      ? this.contracts.filter(
          (c) => c.vendor.toLowerCase().includes(q) || c.id.toLowerCase().includes(q),
        )
      : this.contracts;
    return {
      contracts: structuredClone(matches),
      totalCreditEligibleUsd: matches.reduce((sum, c) => sum + c.creditEligibilityUsd, 0),
    };
  }

  public checkLedger(departmentQuery?: string) {
    const q = (departmentQuery ?? '').trim().toLowerCase();
    const entries = q
      ? this.ledger.filter(
          (l) => l.department.toLowerCase().includes(q) || l.category.toLowerCase().includes(q),
        )
      : this.ledger;
    return {
      entries: structuredClone(entries),
      refundsExecutedCount: this.refunds.length,
      totalRefundedUsd: this.refunds.reduce((sum, r) => sum + r.amountUsd, 0),
    };
  }

  public createTicket(input: {
    title: string;
    owner: string;
    priority: 'P1' | 'P2' | 'P3';
    details: string;
    runId: string;
  }): SandboxTicket {
    const ticket: SandboxTicket = {
      id: `TCK-${1000 + this.tickets.length + 1}`,
      title: input.title.slice(0, 120),
      owner: input.owner.slice(0, 60),
      priority: input.priority,
      status: 'open',
      createdByRunId: input.runId,
      createdAt: new Date().toISOString(),
      details: input.details.slice(0, 800),
    };
    this.tickets.unshift(ticket);
    return structuredClone(ticket);
  }

  public executeRefund(input: {
    customer: string;
    invoiceId: string;
    amountUsd: number;
    reason: string;
    runId: string;
  }): { refund: SandboxRefund; remainingReserveUsd: number } {
    const amount = Math.max(0, Math.min(Number(input.amountUsd) || 0, 50000));
    const reserve = this.ledger.find((l) => l.id === 'LED-FIN-01');
    if (!reserve || reserve.budgetRemainingUsd < amount) {
      throw new Error(
        `Insufficient Customer Operations reserve ($${reserve?.budgetRemainingUsd ?? 0} remaining, $${amount} requested).`,
      );
    }
    reserve.budgetRemainingUsd = Math.round((reserve.budgetRemainingUsd - amount) * 100) / 100;
    reserve.lastUpdated = new Date().toISOString();

    const refund: SandboxRefund = {
      id: `REF-${500 + this.refunds.length + 1}`,
      customer: input.customer.slice(0, 80),
      invoiceId: input.invoiceId.slice(0, 40),
      amountUsd: amount,
      reason: input.reason.slice(0, 300),
      status: 'executed',
      executedByRunId: input.runId,
      executedAt: new Date().toISOString(),
    };
    this.refunds.unshift(refund);
    return {
      refund: structuredClone(refund),
      remainingReserveUsd: reserve.budgetRemainingUsd,
    };
  }

  public revokeToken(tokenId: string): SandboxToken {
    const token = this.tokens.find((t) => t.id.toLowerCase() === tokenId.trim().toLowerCase());
    if (!token) {
      throw new Error(`Service token "${tokenId}" not found.`);
    }
    token.status = 'revoked';
    token.anomalyFlag = false;
    token.requestsLastHour = 0;

    // Also reflect mitigation on linked incident if present
    for (const incident of this.incidents) {
      if (incident.relatedTokenId === token.id && incident.status === 'active') {
        incident.status = 'mitigated';
      }
    }
    return structuredClone(token);
  }
}

export const sandboxStore = new SandboxStore();
