import { PASS_TYPE_ID, UUID_PATTERN } from "../_shared/constants.ts";
import type { Handler } from "./types.ts";

export const register: Handler = async (req, ctx, params) => {
  const deviceId = params.device!; // created by apple
  const passTypeId = params.passTypeId!;
  const customerId = params.serialNumber!; // customer UUID
  let authToken = req.headers.get("Authorization");

  if (!authToken?.startsWith("ApplePass ")) {
    return Response.json({ error: "Not Authorized" }, { status: 401 });
  }

  if (!UUID_PATTERN.test(customerId)) {
    return Response.json({ error: "Not Authorized" }, { status: 401 });
  }

  authToken = authToken.split("ApplePass ")[1];

  if (!UUID_PATTERN.test(authToken)) {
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
    console.error("register: customer lookup failed", customerError);
    return Response.json({ error: "Internal Server Error" }, { status: 500 });
  }

  if (!existing_customer) {
    return Response.json({ error: "Not Authorized" }, { status: 401 });
  }

  if (passTypeId !== PASS_TYPE_ID) {
    return Response.json({ error: "Not Authorized" }, { status: 401 });
  }

  let pushToken: unknown;
  try {
    ({ pushToken } = await req.json());
  } catch {
    return Response.json({ error: "Body must be JSON" }, { status: 400 });
  }

  if (typeof pushToken !== "string" || pushToken.trim() === "") {
    return Response.json({ error: "Missing pushToken" }, { status: 400 });
  }

  const { error: deviceError } = await ctx
    .supabaseAdmin
    .from("devices")
    .upsert({
      id: deviceId,
      push_token: pushToken,
    }, { onConflict: "id" });

  if (deviceError) {
    console.error("register: device upsert failed", deviceError);
    return Response.json({ error: "Internal Server Error" }, { status: 500 });
  }

  const { data: existing_registration, error: duplicateError } = await ctx
    .supabaseAdmin
    .from("registrations")
    .select()
    .eq("device_id", deviceId)
    .eq("customer_id", customerId)
    .maybeSingle();

  if (duplicateError) {
    console.error("register: registration lookup failed", duplicateError);
    return Response.json({ error: "Internal Server Error" }, { status: 500 });
  }

  if (existing_registration) {
    return Response.json({
      message: "Serial Number Already Registered for Device",
    }, { status: 200 });
  }

  const { error: registrationError } = await ctx
    .supabaseAdmin
    .from("registrations")
    .insert({ customer_id: customerId, device_id: deviceId });

  if (registrationError) {
    console.error("register: registration insert failed", registrationError);
    return Response.json({ error: "Internal Server Error" }, { status: 500 });
  }

  return Response.json({ message: "Registration Successful" }, { status: 201 });
};
