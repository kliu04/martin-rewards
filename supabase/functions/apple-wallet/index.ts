import "@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "@supabase/server";
import type { Database } from "../_shared/database.types.ts";
import { register } from "./register.ts";
import { unregister } from "./unregister.ts";

const routes = [
  {
    method: "POST",
    pattern: new URLPattern({
      pathname:
        "/apple-wallet/v1/devices/:device/registrations/:passTypeId/:serialNumber",
    }),
    handler: register,
  },
  {
    method: "DELETE",
    pattern: new URLPattern({
      pathname:
        "/apple-wallet/v1/devices/:device/registrations/:passTypeId/:serialNumber",
    }),
    handler: unregister,
  },
];

export default {
  fetch: withSupabase<Database>({ auth: "none" }, async (req, ctx) => {
    const url = new URL(req.url);

    for (const route of routes) {
      const match = route.pattern.exec(url);
      if (match && route.method === req.method) {
        return route.handler(req, ctx, match.pathname.groups);
      }
    }
    return Response.json({ error: "Not Found" }, { status: 404 });
  }),
};
