import "dotenv/config";
import { spawn } from "node:child_process";
import { timingSafeEqual } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

import { buildExecutionPlan, type AgentProfile, type AgentTool } from "./policy";

const HOST = process.env.AGENT_HOST ?? "127.0.0.1";
const PORT = Number(process.env.AGENT_PORT ?? 8787);
const TOKEN = process.env.AGENT_TOKEN;
const MAX_OUTPUT = 1_000_000;

if (!TOKEN || TOKEN.length < 32) {
  throw new Error("AGENT_TOKEN doit contenir au moins 32 caractères.");
}

function send(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

function authorized(req: IncomingMessage): boolean {
  const header = req.headers.authorization ?? "";
  const expected = `Bearer ${TOKEN}`;
  if (header.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(header), Buffer.from(expected));
}

async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk.toString();
    if (raw.length > 16_384) throw new Error("Requête trop volumineuse.");
  }
  const parsed: unknown = JSON.parse(raw || "{}");
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("JSON invalide.");
  return parsed as Record<string, unknown>;
}

function execute(tool: AgentTool, profile: AgentProfile, target: string): Promise<unknown> {
  const plan = buildExecutionPlan(tool, profile, target);
  return new Promise((resolve) => {
    const startedAt = Date.now();
    const child = spawn(plan.binary, plan.args, { shell: false, stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    let settled = false;
    const timeout = setTimeout(() => {
      child.kill("SIGTERM");
      finish({ ok: false, error: "TIMEOUT", message: "Le profil a dépassé 60 secondes." });
    }, 60_000);
    const finish = (result: unknown) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      resolve(result);
    };

    child.stdout.on("data", (chunk: Buffer) => {
      stdout = `${stdout}${chunk.toString()}`.slice(0, MAX_OUTPUT);
    });
    child.stderr.on("data", (chunk: Buffer) => {
      stderr = `${stderr}${chunk.toString()}`.slice(0, 50_000);
    });
    child.on("error", (error: NodeJS.ErrnoException) => {
      finish({ ok: false, error: error.code === "ENOENT" ? "TOOL_NOT_INSTALLED" : "SPAWN_ERROR", message: error.message });
    });
    child.on("close", (code) => {
      finish({ ok: code === 0, tool, profile, target, label: plan.label, exitCode: code, durationMs: Date.now() - startedAt, stdout, stderr });
    });
  });
}

const server = createServer(async (req, res) => {
  try {
    if (req.method === "GET" && req.url === "/v1/health") {
      send(res, 200, { ok: true, service: "netscan-agent", version: "0.1.0", enabledTools: ["nmap", "masscan"] });
      return;
    }
    if (req.method !== "POST" || req.url !== "/v1/execute") {
      send(res, 404, { ok: false, error: "NOT_FOUND" });
      return;
    }
    if (!authorized(req)) {
      send(res, 401, { ok: false, error: "UNAUTHORIZED" });
      return;
    }
    const input = await readJson(req);
    const tool = input.tool;
    const profile = input.profile;
    const target = input.target;
    if ((tool !== "nmap" && tool !== "masscan") || typeof profile !== "string" || typeof target !== "string") {
      send(res, 400, { ok: false, error: "PROFILE_NOT_ALLOWED" });
      return;
    }
    console.info(JSON.stringify({ event: "execution_requested", tool, profile, target, at: new Date().toISOString() }));
    send(res, 200, await execute(tool, profile as AgentProfile, target));
  } catch (error) {
    send(res, 400, { ok: false, error: error instanceof Error ? error.message : "BAD_REQUEST" });
  }
});

server.listen(PORT, HOST, () => {
  console.info(`[netscan-agent] listening on http://${HOST}:${PORT}`);
});
