import type { Context } from "@deepseek-ai/cordis";
import { MemorySessionDataService } from "@deepseek-ai/dsh-agent-loop-testkit";
import SessionProjectionRegistry from "@deepseek-ai/dsh-session-projection";

export async function mountSessionServices(context: Context) {
  await context.plugin(MemorySessionDataService);
  await context.plugin(SessionProjectionRegistry);
}
