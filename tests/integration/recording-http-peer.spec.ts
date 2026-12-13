import { authenticatedConnection } from "../helpers/recording-http-server.js";
import { createServer, request } from "node:http";
import { networkInterfaces } from "node:os";
import { Context } from "@deepseek-ai/cordis";
import { expect, it, vi } from "vitest";
import { recordingHttpConnection, type RecordingWebServer } from "../../src/recording/http-connection.js";

type Route = Parameters<RecordingWebServer["register"]>[0];

const lan = Object.entries(networkInterfaces()).filter(([name]) => name.startsWith("en"))
  .flatMap(([, rows]) => rows ?? []).find(row => row.family === "IPv4" && !row.internal);

it("requires both a loopback socket and an authenticated peer for recording", async () => {
  const context = new Context();
  const connection = authenticatedConnection(context);
  let authenticated = false;
  const routes = new Map<string, Route>();
  const handler = vi.fn(async () => ({ ok: true as const, value: null }));
  const dispose = recordingHttpConnection(connection, {
    register: (route: Route) => { routes.set(route.path, route); return () => { routes.delete(route.path); }; },
  }).rpc.handle("/dsh-asr-recording", handler, { authority: "loopback" });
  const server = createServer(async (req, res) => {
    const route = routes.get(req.url!);
    if (!route) { res.writeHead(404); res.end(); return; }
    return route.handler(req, res, authenticated ? connection.browserPeer : undefined);
  });
  try {
    await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
    const address = server.address();
    if (address === null || typeof address === "string") throw new Error("No TCP address");
    const call = (localAddress?: string) => new Promise<number>((resolve, reject) => {
      const req = request({ hostname: "127.0.0.1", localAddress, port: address.port, path: "/api/dsh-asr-recording/state", method: "POST",
        headers: { host: `127.0.0.1:${address.port}`, "content-type": "application/json" } }, res => {
        res.resume(); res.on("end", () => resolve(res.statusCode!));
      });
      req.on("error", reject);
      req.end(JSON.stringify({ type: "client-request", rpcId: "peer-check", method: "dsh-asr-recording/state", payload: {} }));
    });
    expect(routes.get("/api/dsh-asr-recording/state")?.auth).toBe("required");
    expect(await call()).toBe(401);
    authenticated = true;
    expect(await call()).toBe(200);
    if (lan) expect(await call(lan.address)).toBe(403);
    expect(handler).toHaveBeenCalledTimes(1);
  } finally {
    await dispose(); await context.fiber.dispose();
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});
