import { Handler, hasValidPassParams } from "./common.ts";

export const unregister: Handler = async (req, ctx, params) => {
  const deviceId = params.device!;
  const passTypeId = params.passTypeId!;
  const customerId = params.serialNumber!;
  let authToken = req.headers.get("Authorization");

  if (!authToken?.startsWith("ApplePass ")) {
    return Response.json({ error: "Not Authorized" }, { status: 401 });
  }

  authToken = authToken.split("ApplePass ")[1];

  if (!hasValidPassParams(customerId, passTypeId, authToken)) {
    return Response.json({ error: "Not Authorized" }, { status: 401 });
  }

  const { data: existing_customer, error: customerError } = await ctx
    .supabaseAdmin
    .from("customers")
    .select()
    .eq("id", customerId)
    .eq("auth_token", authToken)
    .maybeSingle();

  if (customerError) {
    console.error("unregister: customer lookup failed", customerError);
    return Response.json({ error: "Internal Server Error" }, { status: 500 });
  }

  if (!existing_customer) {
    return Response.json({ error: "Not Authorized" }, { status: 401 });
  }

  const { error: deleteError } = await ctx.supabaseAdmin
    .from("registrations")
    .delete()
    .eq("customer_id", customerId)
    .eq("device_id", deviceId);

  if (deleteError) {
    console.error("unregister: deletion failed", deleteError);
    return Response.json({ error: "Internal Server Error" }, { status: 500 });
  }

  return Response.json({ response: "Deletion Successful" }, { status: 200 });
};
