import { PASS_TYPE_ID } from "../_shared/constants.ts";
import { Handler } from "./common.ts";

export const listUpdated: Handler = async (req, ctx, params) => {
  const deviceId = params.device!;
  const passTypeId = params.passTypeId!;

  const previousLastUpdated = new URL(req.url).searchParams.get(
    "passesUpdatedSince",
  );

  if (previousLastUpdated && Number.isNaN(Date.parse(previousLastUpdated))) {
    return Response.json({ error: "Invalid passesUpdatedSince" }, {
      status: 400,
    });
  }

  if (passTypeId !== PASS_TYPE_ID) {
    return Response.json({ error: "Not Authorized" }, { status: 401 });
  }

  let query = ctx.supabaseAdmin
    .from("registrations")
    .select("customer_id, customers!inner(updated_at)")
    .eq("device_id", deviceId);

  if (previousLastUpdated) {
    query = query.gt("customers.updated_at", previousLastUpdated);
  }

  const { data: registrations, error } = await query;

  if (error) {
    console.error("listUpdated: lookup failed", error);
    return Response.json({ error: "Internal Server Error" }, { status: 500 });
  }

  if (registrations.length === 0) {
    return new Response(null, { status: 204 });
  }

  const lastUpdated = registrations
    .map((r) => r.customers.updated_at)
    .sort()
    .at(-1)!
    .replace("+00:00", "Z");

  return Response.json({
    serialNumbers: registrations.map((r) => r.customer_id),
    lastUpdated,
  });
};
