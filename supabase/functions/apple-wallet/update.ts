import { Handler, hasValidPassParams } from "./common.ts";
import { buildPass } from "../_shared/buildPass.ts";

export const update: Handler = async (req, ctx, params) => {
  const passTypeId = params.passTypeId!;
  const customerId = params.serialNumber!; // customer UUID

  let authToken = req.headers.get("Authorization");

  if (!authToken?.startsWith("ApplePass ")) {
    return Response.json({ error: "Not Authorized" }, { status: 401 });
  }

  authToken = authToken.split("ApplePass ")[1];

  if (!hasValidPassParams(customerId, passTypeId, authToken)) {
    return Response.json({ error: "Not Authorized" }, { status: 401 });
  }

  const { data: customer, error: customerError } = await ctx.supabaseAdmin.from(
    "customers",
  )
    .select()
    .eq("id", customerId)
    .eq("auth_token", authToken)
    .maybeSingle();

  if (customerError) {
    console.error("update: customer lookup failed", customerError);
    return Response.json({ error: "Internal Server Error" }, { status: 500 });
  }

  if (!customer) {
    return Response.json({ error: "Not Authorized" }, { status: 401 });
  }

  const pass = buildPass(customer);

  return new Response(new Uint8Array(pass.getAsBuffer()), {
    headers: {
      "Content-Type": "application/vnd.apple.pkpass",
      "Content-Disposition": 'attachment; filename="martin-rewards.pkpass"',
    },
  });
};
