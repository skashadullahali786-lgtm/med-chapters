import { authenticateAccess } from "./access";
import handler from "vinext/server/fetch-handler";
import { runWithConnectorBinding } from "../lib/connector-context";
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
      const identity = await authenticateAccess(request, env);
      if (!identity) {
        return new Response("Med Chapters requires Cloudflare Access sign-in.", {
          status: 403,
          headers: { "Cache-Control": "private, no-store" },
        });
      }

      const headers = new Headers(request.headers);
      headers.set("oai-authenticated-user-id", identity.userId);
      headers.set("oai-authenticated-user-email", identity.email);
      headers.delete("oai-authenticated-user-full-name");
      headers.delete("oai-authenticated-user-full-name-encoding");
      headers.delete("Cf-Access-Jwt-Assertion");

      const authenticatedRequest = new Request(request, { headers });
      if (env.ASSETS && (request.method === "GET" || request.method === "HEAD")) {
        const asset = await env.ASSETS.fetch(authenticatedRequest);
        if (asset.status !== 404) return privateResponse(asset);
      }
      return privateResponse(await handler.fetch(authenticatedRequest, env, ctx));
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

export default worker;
