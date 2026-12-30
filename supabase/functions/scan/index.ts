import "@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "@supabase/server";
import type { Database } from "../_shared/database.types.ts";
import { PASS_TYPE_ID, UUID_PATTERN } from "../_shared/constants.ts";
import { createHash } from "node:crypto";
import { requireEnv } from "../_shared/env.ts";

const apns = Deno.createHttpClient({
  cert: atob(requireEnv("SIGNER_CERT")),
  key: atob(requireEnv("SIGNER_KEY")),
  http1: false,
});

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

    const { data: registrations, error: registrationsError } = await ctx
      .supabaseAdmin
      .from("registrations")
      .select("device_id, devices(push_token)")
      .eq("customer_id", customerId);

    if (registrationsError) {
      console.error("scan: registrations lookup failed", registrationsError);
    }

    await Promise.all((registrations ?? []).map(async (r) => {
      try {
        const res = await fetch(
          `https://api.push.apple.com/3/device/${r.devices.push_token}`,
          {
            method: "POST",
            client: apns,
            headers: { "apns-topic": PASS_TYPE_ID },
            body: "{}",
          },
        );

        if (!res.ok) {
          const body = await res.text();
          console.error("scan: apns push failed", res.status, body);

          const isDeadToken = res.status === 410 ||
            (res.status === 400 && body.includes("BadDeviceToken"));

          if (isDeadToken) {
            const { error: deleteError } = await ctx.supabaseAdmin
              .from("devices")
              .delete()
              .eq("id", r.device_id)
              .eq("push_token", r.devices.push_token);

            if (deleteError) {
              console.error("scan: device deletion failed", deleteError);
            }
          }
        }
      } catch (error) {
        console.error("scan: apns push failed", error);
      }
    }));

    return Response.json({ name: customer.name, ...result }, { status: 200 });
  }),
};
