import "@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "@supabase/server";
import { buildPass } from "../_shared/buildPass.ts";

import type { Database } from "../_shared/database.types.ts";

export default {
  fetch: withSupabase<Database>({ auth: "none" }, async (req, ctx) => {
    if (req.method !== "POST") {
      return Response.json({ error: "Method Not Allowed" }, { status: 405 });
    }

    const form = await req.formData();
    const name = String(form.get("name") ?? "").trim();
    const email = String(form.get("email") ?? "").trim().toLowerCase();

    if (name === "" || email === "") {
      throw new Error("Invalid input: name and email are required");
    }

    const { data: customer, error } = await ctx.supabaseAdmin
      .from("customers")
      .upsert({ name, email }, { onConflict: "email" })
      .select()
      .single();

    if (error) {
      return Response.json({ error: error.message }, { status: 400 });
    }

    const pass = buildPass(customer);

    return new Response(new Uint8Array(pass.getAsBuffer()), {
      headers: {
        "Content-Type": "application/vnd.apple.pkpass",
        "Content-Disposition": 'attachment; filename="martin-rewards.pkpass"',
      },
    });
  }),
};
