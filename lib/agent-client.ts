import * as SecureStore from "expo-secure-store";

import { AGENT_TOKEN_KEY, AGENT_URL_KEY } from "@/constants/agent";

type AgentResponse = {
  ok?: boolean;
  error?: string;
  message?: string;
  tool?: string;
  profile?: string;
  target?: string;
  exitCode?: number | null;
  durationMs?: number;
  stdout?: string;
  stderr?: string;
};

export type AgentTool = "nmap" | "masscan";

export type AgentToolExecution = {
  tool: AgentTool;
  profile: string;
  target: string;
  exitCode: number | null;
  durationMs: number;
  stdout: string;
  stderr: string;
};

export type AgentScanHost = {
  address: string;
  hostname?: string;
  status: string;
  ports: Array<{ port: number; protocol: string; state: string; service?: string }>;
};

export type AgentScanResult = {
  status: "completed" | "failed" | "unavailable";
  engine: "nmap" | "unavailable";
  target: string;
  profile: "discovery" | "ports" | "services";
  durationMs: number;
  hosts: AgentScanHost[];
  message: string;
};

type AgentPort = AgentScanHost["ports"][number];

export async function getStoredAgentConfig(): Promise<{ url: string; token: string } | null> {
  const [url, token] = await Promise.all([
    SecureStore.getItemAsync(AGENT_URL_KEY),
    SecureStore.getItemAsync(AGENT_TOKEN_KEY),
  ]);
  if (!url || !token) return null;
  return { url: url.replace(/\/$/, ""), token };
}

function parsePorts(line: string) {
  const portsSection = line.split("Ports:")[1];
  if (!portsSection) return [];
  const parsed: Array<AgentPort | null> = portsSection.split(",").map((entry): AgentPort | null => {
      const fields = entry.trim().split("/");
      const port = Number(fields[0]);
      if (!Number.isInteger(port) || !fields[1] || !fields[2]) return null;
      return { port, state: fields[1], protocol: fields[2], service: fields[4] || undefined };
    });
  return parsed.filter((port): port is AgentPort => port !== null);
}

function parseGrepableOutput(stdout: string): AgentScanHost[] {
  const parsed: Array<AgentScanHost | null> = stdout
    .split(/\r?\n/)
    .map((line): AgentScanHost | null => {
      const match = /^Host:\s+(\S+)(?:\s+\((.*?)\))?\s+Status:\s+(\w+)/.exec(line);
      if (!match) return null;
      return {
        address: match[1],
        hostname: match[2] || undefined,
        status: match[3].toLowerCase(),
        ports: line.includes("Ports:") ? parsePorts(line) : [],
      } satisfies AgentScanHost;
    });
  return parsed.filter((host): host is AgentScanHost => host !== null);
}

export async function executeAgentNmap(
  target: string,
  profile: AgentScanResult["profile"],
): Promise<AgentScanResult> {
  const execution = await executeAgentTool("nmap", profile, target);

  return {
    status: "completed",
    engine: "nmap",
    target,
    profile,
    durationMs: execution.durationMs,
    hosts: parseGrepableOutput(execution.stdout),
    message: "Analyse terminée par l’agent distant.",
  };
}

export async function executeAgentTool(
  tool: AgentTool,
  profile: string,
  target: string,
): Promise<AgentToolExecution> {
  const config = await getStoredAgentConfig();
  if (!config) {
    throw new Error("Configure d’abord l’URL et le token de l’agent dans l’onglet Outils.");
  }

  let response: Response;
  try {
    response = await fetch(`${config.url}/v1/execute`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ tool, profile, target }),
    });
  } catch {
    throw new Error("Agent inaccessible. Vérifie que Termux est actif et que l’URL est correcte.");
  }

  const payload = (await response.json()) as AgentResponse;
  if (!response.ok || !payload.ok) {
    throw new Error(payload.message ?? payload.error ?? `L’agent a répondu HTTP ${response.status}.`);
  }

  return {
    tool,
    profile: payload.profile ?? profile,
    target,
    exitCode: payload.exitCode ?? null,
    durationMs: payload.durationMs ?? 0,
    stdout: payload.stdout ?? "",
    stderr: payload.stderr ?? "",
  };
}
