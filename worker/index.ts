import { authenticateAccess } from "./access";
import handler from "vinext/server/fetch-handler";
import { runWithConnectorBinding } from "../lib/connector-context";
import { runReminders } from "../lib/reminders";
import type { ConnectorBinding } from "../lib/connector-contract.mjs";

function privateResponse(response: Response) {
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", "private, no-store");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

const worker = {
  async fetch(
    request: Request,
    env: Cloudflare.Env,
    ctx: ExecutionContext<{ CONNECTORS?: ConnectorBinding }>,
  ) {
    if (__MED_CHAPTERS_DIRECT__) {
      // One public address: the workers.dev URL permanently redirects to the custom domain.
      const url = new URL(request.url);
      if (url.hostname.endsWith(".workers.dev"))
        return Response.redirect("https://medchapters.in" + url.pathname + url.search, 308);
      // Identity headers are only ever set here, from a verified Cloudflare Access token.
      const headers = new Headers(request.headers);
      for (const name of [...headers.keys()])
        if (name.toLowerCase().startsWith("oai-authenticated-user-")) headers.delete(name);
      const identity = await authenticateAccess(request, env);
      headers.delete("Cf-Access-Jwt-Assertion");
      if (identity) {
        headers.set("oai-authenticated-user-id", identity.userId);
        headers.set("oai-authenticated-user-email", identity.email);
      }
      // Visitors and readers continue without editor identity: pages show only approved notes
      // (gated by tier on the server) and every editorial API answers 401 without it.
      const forwarded = new Request(request, { headers });
      if (env.ASSETS && (request.method === "GET" || request.method === "HEAD")) {
        const asset = await env.ASSETS.fetch(forwarded);
        if (asset.status !== 404) return privateResponse(asset);
      }
      return privateResponse(await handler.fetch(forwarded, env, ctx));
    }

    let binding = ctx.props?.CONNECTORS;
    // Local preview emulates the same request-scoped capability. This branch and
    // the auxiliary service binding are absent from production builds.
    if (import.meta.env.DEV && !binding && env.CONNECTORS) {
      const preview = env.CONNECTORS;
      const expiresAt = Date.now() + 60_000;
      binding = {
        async getContext() {
          if (Date.now() >= expiresAt) return { status: "request_context_expired" };
          return preview.getContext?.() ?? { status: "binding_unavailable" };
        },
        async invoke(connectorId, actionName, args) {
          if (Date.now() >= expiresAt) {
            return {
              status: "request_context_expired",
              message: "This request has expired. Please try again.",
            };
          }
          return preview.invoke(connectorId, actionName, args);
        },
      };
    }
    return runWithConnectorBinding(binding, () => handler.fetch(request, env, ctx));
  },
};

const scheduledWorker = {
  ...worker,
  /** Daily cron (see scripts/prepare-cloudflare.mjs): reminder emails. */
  async scheduled(_controller: ScheduledController, _env: Cloudflare.Env, ctx: ExecutionContext) {
    ctx.waitUntil(
      runReminders().then(
        (result) => console.log("Reminders:", JSON.stringify(result)),
        (error) => console.error("Reminders failed:", error),
      ),
    );
  },
};

export default scheduledWorker;
