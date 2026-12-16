import net from "node:net";

export type AgentTool = "nmap" | "masscan";
export type AgentProfile = "discovery" | "ports" | "services" | "quick";

export type ExecutionPlan = {
  binary: AgentTool;
  args: string[];
  label: string;
};

const ipv4Part = "(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)";
const ipv4Pattern = new RegExp(`^${ipv4Part}(?:\\.${ipv4Part}){3}$`);
const cidrPattern = new RegExp(`^(${ipv4Part}(?:\\.${ipv4Part}){3})\\/(\\d|[12]\\d|3[0-2])$`);

function parseIPv4(value: string): number[] | null {
  if (!ipv4Pattern.test(value)) return null;
  return value.split(".").map(Number);
}

function isPrivateIPv4(value: string): boolean {
  const parts = parseIPv4(value);
  if (!parts) return false;
  const [a, b] = parts;
  return (
    a === 10 ||
    a === 127 ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 169 && b === 254)
  );
}

export function validateAgentTarget(target: string): string | null {
  if (target.startsWith("-") || /[\s\\;$`|&<>]/.test(target)) {
    return "La cible est invalide.";
  }
  const cidr = cidrPattern.exec(target);
  if (cidr) {
    if (Number(cidr[2]) < 24) return "L’agent refuse les réseaux plus larges que /24.";
    return isPrivateIPv4(cidr[1]) ? null : "L’agent est limité aux réseaux privés ou locaux.";
  }
  return isPrivateIPv4(target) ? null : "L’agent est limité aux adresses IPv4 privées ou locales.";
}

export function buildExecutionPlan(tool: AgentTool, profile: AgentProfile, target: string): ExecutionPlan {
  const validationError = validateAgentTarget(target);
  if (validationError) throw new Error(validationError);
  if (!net.isIPv4(target.split("/")[0])) throw new Error("La cible doit être une adresse IPv4 ou un CIDR privé.");

  if (tool === "nmap") {
    const profileArgs: Record<AgentProfile, string[]> = {
      discovery: ["-sn", "-PE", "-n"],
      ports: ["-sT", "-Pn", "--top-ports", "100", "-n"],
      services: ["-sT", "-Pn", "-sV", "--version-light", "--top-ports", "20", "-n"],
      quick: ["-sT", "-Pn", "--top-ports", "20", "-n"],
    };
    return { binary: "nmap", args: [...profileArgs[profile], "-oG", "-", target], label: `nmap/${profile}` };
  }

  return {
    binary: "masscan",
    args: [target, "--ports", "1-1024", "--max-rate", "500", "--wait", "1"],
    label: "masscan/quick",
  };
}
