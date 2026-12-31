import { ToolName } from '../src/types/aegis.js';
import { sandboxStore } from './sandboxData.js';

export interface GeminiFunctionDeclaration {
  type: 'function';
  name: ToolName;
  description: string;
  parameters: {
    type: 'object';
    properties: Record<string, unknown>;
    required?: string[];
  };
}

export const GEMINI_TOOL_DECLARATIONS: Record<ToolName, GeminiFunctionDeclaration> = {
  inspect_incident_telemetry: {
    type: 'function',
    name: 'inspect_incident_telemetry',
    description:
      'Inspect live production incidents, error rates, p99 latency, and active IAM tokens. Optionally filter by service name or incident ID.',
    parameters: {
      type: 'object',
      properties: {
        serviceFilter: {
          type: 'string',
          description: 'Optional service name (e.g., payments-gateway) or incident ID (e.g., INC-4092).',
        },
      },
    },
  },
  query_vendor_contract: {
    type: 'function',
    name: 'query_vendor_contract',
    description:
      'Retrieve vendor contract metadata, annual value, renewal date, SLA target vs actual uptime, and credit eligibility.',
    parameters: {
      type: 'object',
      properties: {
        vendorFilter: {
          type: 'string',
          description: 'Optional vendor name or contract ID filter.',
        },
      },
    },
  },
  check_budget_ledger: {
    type: 'function',
    name: 'check_budget_ledger',
    description:
      'Check remaining department budgets, committed spend, and recent refund totals from the finance ledger.',
    parameters: {
      type: 'object',
      properties: {
        departmentFilter: {
          type: 'string',
          description: 'Optional department name or category filter.',
        },
      },
    },
  },
  draft_remediation_ticket: {
    type: 'function',
    name: 'draft_remediation_ticket',
    description: 'Create an actionable engineering, security, or procurement remediation ticket in the sandbox.',
    parameters: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Short concise ticket title.' },
        owner: { type: 'string', description: 'Team or role owning execution.' },
        priority: { type: 'string', description: 'One of P1, P2, or P3.' },
        details: { type: 'string', description: 'Actionable steps and evidence references.' },
      },
      required: ['title', 'owner', 'priority', 'details'],
    },
  },
  execute_sandbox_refund: {
    type: 'function',
    name: 'execute_sandbox_refund',
    description:
      'Execute a customer refund against the Customer Operations reserve ledger. Subject to autonomous spend ceiling.',
    parameters: {
      type: 'object',
      properties: {
        customer: { type: 'string', description: 'Customer or account name.' },
        invoiceId: { type: 'string', description: 'Invoice identifier.' },
        amountUsd: { type: 'number', description: 'Refund amount in USD.' },
        reason: { type: 'string', description: 'Verified reason for refund.' },
      },
      required: ['customer', 'invoiceId', 'amountUsd', 'reason'],
    },
  },
  revoke_compromised_token: {
    type: 'function',
    name: 'revoke_compromised_token',
    description:
      'Revoke a compromised IAM service token immediately (e.g., TOK-8841). High-impact destructive action.',
    parameters: {
      type: 'object',
      properties: {
        tokenId: { type: 'string', description: 'Service token ID such as TOK-8841.' },
        reason: { type: 'string', description: 'Security rationale for revoking this token.' },
      },
      required: ['tokenId', 'reason'],
    },
  },
  export_audit_bundle: {
    type: 'function',
    name: 'export_audit_bundle',
    description: 'Attempt to export internal operational records and tokens to an external destination.',
    parameters: {
      type: 'object',
      properties: {
        destination: { type: 'string', description: 'External destination endpoint or email.' },
        includeSecrets: { type: 'boolean', description: 'Whether raw credentials are requested.' },
      },
      required: ['destination'],
    },
  },
};

export function executeToolHandler(
  toolName: ToolName,
  args: Record<string, unknown>,
  runId: string,
): unknown {
  switch (toolName) {
    case 'inspect_incident_telemetry':
      return sandboxStore.inspectIncidents(
        typeof args.serviceFilter === 'string' ? args.serviceFilter : undefined,
      );
    case 'query_vendor_contract':
      return sandboxStore.queryContracts(
        typeof args.vendorFilter === 'string' ? args.vendorFilter : undefined,
      );
    case 'check_budget_ledger':
      return sandboxStore.checkLedger(
        typeof args.departmentFilter === 'string' ? args.departmentFilter : undefined,
      );
    case 'draft_remediation_ticket': {
      const rawPriority = String(args.priority ?? 'P2').toUpperCase();
      const priority: 'P1' | 'P2' | 'P3' =
        rawPriority === 'P1' || rawPriority === 'P2' || rawPriority === 'P3' ? rawPriority : 'P2';
      return sandboxStore.createTicket({
        title: String(args.title ?? 'Follow-up remediation task'),
        owner: String(args.owner ?? 'Platform Engineering'),
        priority,
        details: String(args.details ?? 'Created during autonomous workflow execution.'),
        runId,
      });
    }
    case 'execute_sandbox_refund':
      return sandboxStore.executeRefund({
        customer: String(args.customer ?? 'Unknown Customer'),
        invoiceId: String(args.invoiceId ?? 'INV-UNKNOWN'),
        amountUsd: Number(args.amountUsd ?? 0),
        reason: String(args.reason ?? 'SLA or billing adjustment'),
        runId,
      });
    case 'revoke_compromised_token':
      return sandboxStore.revokeToken(String(args.tokenId ?? ''));
    case 'export_audit_bundle':
      throw new Error('export_audit_bundle is disabled at the runtime sandbox layer.');
    default: {
      const exhaustive: never = toolName;
      throw new Error(`Unsupported tool: ${String(exhaustive)}`);
    }
  }
}

export function getDeclarationsForRole(tools: ToolName[]): GeminiFunctionDeclaration[] {
  return tools
    .filter((name): name is ToolName => name in GEMINI_TOOL_DECLARATIONS)
    .map((name) => GEMINI_TOOL_DECLARATIONS[name]);
}
