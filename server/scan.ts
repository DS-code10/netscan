import { spawn } from "node:child_process";
import { z } from "zod";

export const scanProfileSchema = z.enum(["discovery", "ports", "services"]);
export type ScanProfile = z.infer<typeof scanProfileSchema>;

const ipv4Part = "(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)";
const ipv4Pattern = new RegExp(`^${ipv4Part}(?:\\.${ipv4Part}){3}$`);
const cidrPattern = new RegExp(`^(${ipv4Part}(?:\\.${ipv4Part}){3})\\/(\\d|[12]\\d|3[0-2])$`);
const hostnamePattern = /^(?=.{1,253}$)(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)*[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/;

export const scanInputSchema = z.object({
  target: z.string().trim().min(1).max(253),
  profile: scanProfileSchema,
});

export type ScanPort = {
  port: number;
  protocol: string;
  state: string;
  service?: string;
  product?: string;
};

export type ScanHost = {
  address: string;
  hostname?: string;
  status: string;
  ports: ScanPort[];
};

export type ScanResponse = {
  status: "completed" | "unavailable" | "failed";
  engine: "nmap" | "unavailable";
  target: string;
  profile: ScanProfile;
  durationMs: number;
  hosts: ScanHost[];
  message: string;
};

const PROFILE_ARGS: Record<ScanProfile, string[]> = {
  discovery: ["-sn", "-PE", "-n"],
  ports: ["-sT", "-Pn", "--top-ports", "100", "-n"],
  services: ["-sT", "-Pn", "-sV", "--version-light", "--top-ports", "20", "-n"],
};

export function validateTarget(target: string): string | null {
  if (target.startsWith("-") || /[\s\\;$`|&<>]/.test(target)) {
    return "La cible doit être une IP, un CIDR ou un nom d’hôte, sans option ni caractère spécial.";
  }

  const cidrMatch = cidrPattern.exec(target);
  if (cidrMatch) {
    const prefix = Number(cidrMatch[2]);
    if (prefix < 24) return "Pour protéger le moteur, le réseau ne doit pas être plus large que /24.";
    return null;
  }

  if (ipv4Pattern.test(target) || hostnamePattern.test(target)) return null;
  return "Saisissez une adresse IPv4, un CIDR (par exemple 192.168.1.0/24) ou un nom d’hôte valide.";
}

function parseHostLine(line: string): ScanHost | null {
  const match = /^Host:\s+(\S+)(?:\s+\((.*?)\))?\s+Status:\s+(\w+)/.exec(line);
  if (!match) return null;
  return {
    address: match[1],
    hostname: match[2] || undefined,
    status: match[3].toLowerCase(),
    ports: [],
  };
}

function parsePorts(line: string): ScanPort[] {
  const portsSection = line.split("Ports:")[1];
  if (!portsSection) return [];
  const parsed: Array<ScanPort | null> = portsSection
    .split(",")
    .map((entry): ScanPort | null => {
      const trimmedEntry = entry.trim();
      const fields = trimmedEntry.split("/");
      const port = Number(fields[0]);
      if (!Number.isInteger(port) || !fields[1] || !fields[2]) return null;
      const service = fields[4] || undefined;
      const product = fields[6] || undefined;
      return {
        port,
        state: fields[1],
        protocol: fields[2],
        service,
        product,
      } satisfies ScanPort;
    });
  return parsed.filter((port): port is ScanPort => port !== null);
}

function parseGrepableOutput(output: string): ScanHost[] {
  const hosts: ScanHost[] = [];
  for (const line of output.split(/\r?\n/)) {
    const host = parseHostLine(line);
    if (host) {
      const portLine = line.includes("Ports:") ? line : undefined;
      host.ports = portLine ? parsePorts(portLine) : [];
      hosts.push(host);
      continue;
    }
    if (line.startsWith("Host:") && hosts.length > 0) {
      hosts[hosts.length - 1].ports.push(...parsePorts(line));
    }
  }
  return hosts;
}

export async function runNmap(target: string, profile: ScanProfile): Promise<ScanResponse> {
  const startedAt = Date.now();
  const validationError = validateTarget(target);
  if (validationError) {
    return {
      status: "failed",
      engine: "nmap",
      target,
      profile,
      durationMs: 0,
      hosts: [],
      message: validationError,
    };
  }

  const args = [...PROFILE_ARGS[profile], "-oG", "-", target];
  return await new Promise<ScanResponse>((resolve) => {
    const child = spawn("nmap", args, { shell: false, stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    let settled = false;
    const finish = (result: ScanResponse) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      resolve(result);
    };
    const timeout = setTimeout(() => {
      child.kill("SIGTERM");
      finish({
        status: "failed",
        engine: "nmap",
        target,
        profile,
        durationMs: Date.now() - startedAt,
        hosts: [],
        message: "Le scan a dépassé la limite de 60 secondes.",
      });
    }, 60_000);

    child.stdout.on("data", (chunk: Buffer) => {
      stdout = `${stdout}${chunk.toString()}`.slice(0, 1_000_000);
    });
    child.stderr.on("data", (chunk: Buffer) => {
      stderr = `${stderr}${chunk.toString()}`.slice(0, 20_000);
    });
    child.on("error", (error: NodeJS.ErrnoException) => {
      const unavailable = error.code === "ENOENT";
      finish({
        status: unavailable ? "unavailable" : "failed",
        engine: unavailable ? "unavailable" : "nmap",
        target,
        profile,
        durationMs: Date.now() - startedAt,
        hosts: [],
        message: unavailable
          ? "Le moteur Nmap n’est pas installé sur ce service. L’interface est prête, mais aucun résultat n’a été simulé."
          : `Impossible de lancer Nmap : ${error.message}`,
      });
    });
    child.on("close", (code) => {
      if (code === 0 || stdout.includes("# Nmap done")) {
        finish({
          status: "completed",
          engine: "nmap",
          target,
          profile,
          durationMs: Date.now() - startedAt,
          hosts: parseGrepableOutput(stdout),
          message: "Analyse terminée.",
        });
        return;
      }
      finish({
        status: "failed",
        engine: "nmap",
        target,
        profile,
        durationMs: Date.now() - startedAt,
        hosts: [],
        message: stderr.trim() || `Nmap s’est arrêté avec le code ${code ?? "inconnu"}.`,
      });
    });
  });
}
