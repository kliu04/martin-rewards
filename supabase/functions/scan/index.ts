import "@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "@supabase/server";
import type { Database } from "../_shared/database.types.ts";
import { createHash } from "node:crypto";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default {
  fetch: withSupabase<Database>({ auth: "none" }, async (req, ctx) => {
    if (req.method !== "POST") {
      return Response.json({ error: "Method Not Allowed" }, { status: 405 });
    }

    const deviceKey = req.headers.get("x-device-key")?.trim();
    if (!deviceKey) {
      return Response.json({ error: "Not Authorized" }, { status: 401 });
    }

    const deviceKeyHash = createHash("sha256")
      .update(deviceKey, "utf8")
      .digest("hex");

    const { data: device, error: deviceError } = await ctx.supabaseAdmin
      .from("devices")
      .select("id, name")
      .eq("key_hash", deviceKeyHash)
      .eq("active", true)
      .maybeSingle();

    if (deviceError) {
      console.error(deviceError);
      return Response.json({ error: "Scan Failed" }, { status: 500 });
    }

    if (!device) {
      return Response.json({ error: "Not Authorized" }, { status: 401 });
    }

    let customerId: unknown;
    try {
      ({ customerId } = await req.json());
    } catch {
      return Response.json({ error: "Body must be JSON" }, { status: 400 });
    }

    if (
      typeof customerId !== "string" || !UUID_PATTERN.test(customerId.trim())
    ) {
      return Response.json({ error: "Customer ID not Found" }, { status: 404 });
    }

    const { data: customer, error: customerError } = await ctx.supabaseAdmin
      .from("customers")
      .select("name")
      .eq("id", customerId)
      .maybeSingle();

    if (customerError) {
      console.error(customerError);
      return Response.json({ error: "Scan Failed" }, { status: 500 });
    }

    if (customer === null) {
      return Response.json({ error: "Customer ID not Found" }, { status: 404 });
    }

    const { data: result, error: scanError } = await ctx.supabaseAdmin
      .rpc("record_scan", { p_customer_id: customerId, p_device_id: device.id })
      .single();

    if (scanError) {
      console.error(scanError);
      return Response.json({ error: "Scan Failed" }, { status: 500 });
    }

    if (result.cooldown) {
      return Response.json({
        error: `Scanned ${customer.name} too Recently`,
      }, { status: 429 });
    }

    return Response.json({ name: customer.name, ...result }, { status: 200 });
  }),
};
