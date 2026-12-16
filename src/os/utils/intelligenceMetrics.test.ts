import test from "node:test";
import assert from "node:assert/strict";
import { createInitialWorkspaceData } from "../services/workspaceSeed";
import { validateToolCallAgainstSchema } from "../services/aiProviderContracts";
import { isWhatsAppFreeformWindowOpen } from "../services/metaIntegrationContract";
import { buildAgentProposalsForPrompt, canAgentExecuteTool } from "./intelligenceMetrics";

test("canAgentExecuteTool enforces Level 4 restriction, agent tool policy, and RBAC permission", () => {
  const snapshot = createInitialWorkspaceData();
  const bizAgent = snapshot.aiAgents[0];
  const ownerRole = snapshot.roles.find((r) => r.id === "owner");
  const employeeRole = snapshot.roles.find((r) => r.id === "employee");

  // Level 4 destructive operation must always be blocked even for owner
  const level4 = canAgentExecuteTool(bizAgent, "restricted_delete_records", ownerRole);
  assert.equal(level4.allowed, false);
  assert.match(level4.reason || "", /Level 4/i);

  // Level 3 operation allowed for owner
  const ownerAllowed = canAgentExecuteTool(bizAgent, "social_send_reminder_message", ownerRole);
  assert.equal(ownerAllowed.allowed, true);

  // Level 3 operation denied for basic employee lacking approve permission on social
  const empDenied = canAgentExecuteTool(bizAgent, "social_send_reminder_message", employeeRole);
  assert.equal(empDenied.allowed, false);
});

test("buildAgentProposalsForPrompt creates deterministic actionable proposals from live snapshot", () => {
  const snapshot = createInitialWorkspaceData();
  const res = buildAgentProposalsForPrompt(
    "What is the most urgent unpaid invoice and low stock alert today?",
    snapshot,
    "2026-11-23",
    false
  );

  assert.ok(res.proposals.length >= 2);
  assert.ok(res.proposals.some((p) => p.toolId === "social_send_reminder_message"));
  assert.ok(res.proposals.some((p) => p.toolId === "ops_create_restock_adjustment"));
  assert.ok(res.proposals.every((p) => p.status === "proposed"));
  assert.ok(res.proposals.every((p) => Boolean(p.rationaleEn) && (p.affectedRecords?.length || 0) > 0));
});

test("validateToolCallAgainstSchema & isWhatsAppFreeformWindowOpen enforce AI tool schemas and Meta 24h window", () => {
  const validCall = validateToolCallAgainstSchema("ops_create_restock_adjustment", {
    productId: "prd_pos",
    quantity: 15,
  });
  assert.equal(validCall.valid, true);

  const missingArg = validateToolCallAgainstSchema("ops_create_restock_adjustment", {
    productId: "prd_pos",
  });
  assert.equal(missingArg.valid, false);

  const badAmount = validateToolCallAgainstSchema("social_send_reminder_message", {
    invoiceId: "inv_1",
    customerId: "ct_1",
    amountOwed: 0,
  });
  assert.equal(badAmount.valid, false);

  // Active 24h window vs expired 24h window on DEMO_TODAY 2026-11-23
  assert.equal(isWhatsAppFreeformWindowOpen("2026-11-24T12:00:00Z", "2026-11-23"), true);
  assert.equal(isWhatsAppFreeformWindowOpen("2026-11-22T18:00:00Z", "2026-11-23"), false);
  assert.equal(isWhatsAppFreeformWindowOpen(undefined, "2026-11-23"), false);
});
