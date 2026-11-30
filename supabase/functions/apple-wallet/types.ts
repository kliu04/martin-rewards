import type { SupabaseContext } from "@supabase/server";
import type { Database } from "../_shared/database.types.ts";

export type Handler = (
  req: Request,
  ctx: SupabaseContext<Database>,
  params: Record<string, string | undefined>,
) => Promise<Response>;
