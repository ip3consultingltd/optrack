export function validateFollowUp(body) {
  const fields = ["owner", "dueOn", "next", "decision", "note", "status", "saved"];
  const fail = (message) => { throw Object.assign(new Error(message), { status: 400 }); };
  if (!body || typeof body !== "object" || Array.isArray(body)) fail("Expected a JSON object");
  for (const key of Object.keys(body)) if (![...fields, "expectedVersion"].includes(key)) fail(`Unsupported field: ${key}`);
  for (const field of fields.filter((name) => name !== "saved")) if (body[field] != null && (typeof body[field] !== "string" || body[field].length > 2000)) fail(`Invalid ${field}`);
  if (body.saved != null && typeof body.saved !== "boolean") fail("saved must be a boolean");
  if (body.dueOn) {
    const date = body.dueOn;
    const parsed = /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T00:00:00.000Z`) : null;
    if (!parsed || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) fail("dueOn must be a valid YYYY-MM-DD date or empty");
  }
  if (body.expectedVersion != null && (!Number.isInteger(body.expectedVersion) || body.expectedVersion < 1)) fail("Invalid expectedVersion");
}
