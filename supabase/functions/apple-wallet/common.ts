import type { SupabaseContext } from "@supabase/server";
import type { Database } from "../_shared/database.types.ts";
import { PASS_TYPE_ID, UUID_PATTERN } from "../_shared/constants.ts";

export type Handler = (
  req: Request,
  ctx: SupabaseContext<Database>,
  params: Record<string, string | undefined>,
) => Promise<Response>;

export function hasValidPassParams(
  customerId: string,
  passTypeId: string,
  authToken: string,
) {
  if (!UUID_PATTERN.test(customerId)) {
    return false;
  }

  if (!UUID_PATTERN.test(authToken)) {
    return false;
  }

  if (passTypeId !== PASS_TYPE_ID) {
    return false;
  }

  return true;
}
