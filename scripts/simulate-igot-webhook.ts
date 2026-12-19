/**
 * Dev CLI harness for testing authenticated iGOT/Sunbird webhook endpoints locally.
 * Usage:
 *   npx tsx scripts/simulate-igot-webhook.ts catalog
 *   npx tsx scripts/simulate-igot-webhook.ts complete MOSPI-OFF-001 IGOT-DGOV-101
 */
const BASE_URL = process.env.SANKHYA_BASE_URL ?? "http://localhost:3000";
const WEBHOOK_SECRET = process.env.IGOT_WEBHOOK_SECRET ?? "dev-igot-webhook-secret";

async function main() {
  const mode = process.argv[2] ?? "catalog";
  const key = `sim-${mode}-${Date.now()}`;

  const payload =
    mode === "complete"
      ? {
          idempotencyKey: key,
          eventType: "COURSE_COMPLETED",
          source: "IGOT_KARMAYOGI",
          completions: [
            {
              employeeCode: process.argv[3] ?? "MOSPI-OFF-001",
              externalId: process.argv[4] ?? "IGOT-DGOV-101",
              completedAt: new Date().toISOString(),
            },
          ],
        }
      : {
          idempotencyKey: key,
          eventType: "COURSE_UPSERT",
          source: "IGOT_KARMAYOGI",
          items: [
            {
              externalId: "IGOT-SIM-101",
              titleEn: "Simulated iGOT Micro-Module: Statistical Metadata Quality",
              provider: "Karmayogi Bharat (Harness)",
              description: "Test course ingested via scripts/simulate-igot-webhook.ts",
              durationHours: 2,
              difficultyLevel: 2,
              prerequisiteCodes: [],
              deliveryFormat: "SELF_PACED",
              competencyMappings: [
                {
                  competencyCode: "DGOV-201",
                  grantsLevel: 2,
                  taxonomyTag: "SUNBIRD:METADATA-SIM",
                },
              ],
            },
          ],
        };

  const res = await fetch(`${BASE_URL}/api/integrations/igot/webhook`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-igot-webhook-secret": WEBHOOK_SECRET,
    },
    body: JSON.stringify(payload),
  });

  const text = await res.text();
  console.log(`HTTP ${res.status}: ${text}`);
  if (!res.ok) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
