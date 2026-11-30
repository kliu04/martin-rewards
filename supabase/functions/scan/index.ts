import "@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "@supabase/server";
import type { Database } from "../_shared/database.types.ts";
import { UUID_PATTERN } from "../_shared/constants.ts";
import { createHash } from "node:crypto";

export default {
  fetch: withSupabase<Database>({ auth: "none" }, async (req, ctx) => {
    if (req.method !== "POST") {
      return Response.json({ error: "Method Not Allowed" }, { status: 405 });
    }

    const scannerKey = req.headers.get("x-scanner-key")?.trim();
    if (!scannerKey) {
      return Response.json({ error: "Not Authorized" }, { status: 401 });
    }

    const scannerKeyHash = createHash("sha256")
      .update(scannerKey, "utf8")
      .digest("hex");

    const { data: scanner, error: scannerError } = await ctx.supabaseAdmin
      .from("scanners")
      .select("id, name")
      .eq("key_hash", scannerKeyHash)
      .eq("active", true)
      .maybeSingle();

    if (scannerError) {
      console.error(scannerError);
      return Response.json({ error: "Internal Server Error" }, { status: 500 });
    }

    if (!scanner) {
      return Response.json({ error: "Not Authorized" }, { status: 401 });
    }

    let rawCustomerId: unknown;
    try {
      ({ customerId: rawCustomerId } = await req.json());
    } catch {
      return Response.json({ error: "Body must be JSON" }, { status: 400 });
    }

    const customerId = typeof rawCustomerId === "string"
      ? rawCustomerId.trim()
      : "";

    if (!UUID_PATTERN.test(customerId)) {
      return Response.json({ error: "Customer ID not Found" }, { status: 404 });
    }

    const { data: customer, error: customerError } = await ctx.supabaseAdmin
      .from("customers")
      .select("name")
      .eq("id", customerId)
      .maybeSingle();

    if (customerError) {
      console.error(customerError);
      return Response.json({ error: "Internal Server Error" }, { status: 500 });
    }

    if (customer === null) {
      return Response.json({ error: "Customer ID not Found" }, { status: 404 });
    }

    const { data: result, error: scanError } = await ctx.supabaseAdmin
      .rpc("record_scan", {
        p_customer_id: customerId,
        p_scanner_id: scanner.id,
      })
      .single();

    if (scanError) {
      console.error(scanError);
      return Response.json({ error: "Internal Server Error" }, { status: 500 });
    }

    if (result.cooldown) {
      return Response.json({
        error: `Scanned ${customer.name} too Recently`,
      }, { status: 429 });
    }

    return Response.json({ name: customer.name, ...result }, { status: 200 });
  }),
};
