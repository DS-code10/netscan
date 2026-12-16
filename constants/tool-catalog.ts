export type ToolMode = "LOCAL" | "AGENT" | "API" | "LICENCE";
export type ToolCategory = "Reconnaissance" | "Réseau" | "Web" | "Audit" | "Forensic" | "Reverse" | "Social";

export type SecurityTool = {
  id: string;
  name: string;
  category: ToolCategory;
  mode: ToolMode;
  description: string;
  requirement: string;
  icon: string;
};

export const TOOL_CATALOG: SecurityTool[] = [
  { id: "nmap", name: "Nmap", category: "Réseau", mode: "AGENT", description: "Découverte d’hôtes et audit de ports TCP.", requirement: "Agent autorisé ou moteur Android natif", icon: "radar" },
  { id: "masscan", name: "Masscan", category: "Réseau", mode: "AGENT", description: "Scan TCP haute vitesse pour des périmètres contrôlés.", requirement: "Agent autorisé · privilégies réseau", icon: "speedometer" },
  { id: "shodan", name: "Shodan", category: "Reconnaissance", mode: "API", description: "Recherche de services déjà indexés sur Internet.", requirement: "Clé API Shodan personnelle", icon: "cloud-search" },
  { id: "theharvester", name: "theHarvester", category: "Reconnaissance", mode: "AGENT", description: "Collecte OSINT de domaines, e-mails et hôtes publics.", requirement: "Agent autorisé · fournisseurs OSINT", icon: "magnify" },
  { id: "wireshark", name: "Wireshark", category: "Réseau", mode: "AGENT", description: "Inspection et analyse de captures réseau.", requirement: "Agent desktop · capture pcap", icon: "shark-fin" },
  { id: "tcpdump", name: "tcpdump", category: "Réseau", mode: "AGENT", description: "Capture réseau en ligne de commande.", requirement: "Agent autorisé · interface de capture", icon: "record-circle-outline" },
  { id: "burp", name: "Burp Suite", category: "Web", mode: "LICENCE", description: "Proxy et tests de sécurité applicative web.", requirement: "Installation et licence Burp Suite", icon: "bug-outline" },
  { id: "zap", name: "OWASP ZAP", category: "Web", mode: "AGENT", description: "Proxy et analyse dynamique web open source.", requirement: "Agent ZAP autorisé", icon: "shield-bug-outline" },
  { id: "sqlmap", name: "SQLmap", category: "Web", mode: "AGENT", description: "Audit SQL automatisé sur applications autorisées.", requirement: "Agent autorisé · cible de test", icon: "database-search" },
  { id: "nikto", name: "Nikto", category: "Web", mode: "AGENT", description: "Contrôles de configuration de serveurs web.", requirement: "Agent autorisé · cible de test", icon: "web-check" },
  { id: "metasploit", name: "Metasploit", category: "Audit", mode: "AGENT", description: "Validation de vulnérabilités dans un lab contrôlé.", requirement: "Agent lab · aucun périmètre public", icon: "flash-alert" },
  { id: "cobalt-strike", name: "Cobalt Strike", category: "Audit", mode: "LICENCE", description: "Plateforme d’émulation d’adversaire sous licence.", requirement: "Installation et licence propres", icon: "target-account" },
  { id: "john", name: "John the Ripper", category: "Audit", mode: "AGENT", description: "Audit de robustesse de mots de passe hors ligne.", requirement: "Agent autorisé · hashes possédés", icon: "key-variant" },
  { id: "hashcat", name: "Hashcat", category: "Audit", mode: "AGENT", description: "Évaluation GPU de hashes dans un lab contrôlé.", requirement: "Agent GPU · hashes possédés", icon: "cpu-64-bit" },
  { id: "hydra", name: "Hydra", category: "Audit", mode: "AGENT", description: "Test contrôlé de politiques d’authentification.", requirement: "Agent autorisé · rate limits stricts", icon: "lock-open-outline" },
  { id: "aircrack", name: "Aircrack-ng", category: "Réseau", mode: "AGENT", description: "Audit Wi-Fi de réseaux dont tu es propriétaire.", requirement: "Agent Linux · carte compatible", icon: "wifi-lock" },
  { id: "kismet", name: "Kismet", category: "Réseau", mode: "AGENT", description: "Surveillance et détection de réseaux sans fil.", requirement: "Agent Linux · interface compatible", icon: "wifi-strength-3" },
  { id: "autopsy", name: "Autopsy", category: "Forensic", mode: "AGENT", description: "Analyse forensique de supports et d’images disque.", requirement: "Agent desktop · image acquise légalement", icon: "harddisk" },
  { id: "volatility", name: "Volatility", category: "Forensic", mode: "AGENT", description: "Analyse forensique de dumps mémoire.", requirement: "Agent autorisé · dump possédé", icon: "memory" },
  { id: "ghidra", name: "Ghidra", category: "Reverse", mode: "AGENT", description: "Reverse engineering et analyse de binaires.", requirement: "Agent desktop · binaire autorisé", icon: "code-braces" },
  { id: "ida", name: "IDA Pro", category: "Reverse", mode: "LICENCE", description: "Désassemblage et analyse avancée sous licence.", requirement: "Installation et licence IDA Pro", icon: "file-cog-outline" },
  { id: "gophish", name: "Gophish", category: "Social", mode: "AGENT", description: "Simulations de sensibilisation avec consentement documenté.", requirement: "Agent lab · campagne approuvée", icon: "email-alert-outline" },
  { id: "set", name: "SET", category: "Social", mode: "AGENT", description: "Scénarios de sensibilisation en environnement de test.", requirement: "Agent lab · consentement explicite", icon: "account-alert-outline" },
  { id: "amass", name: "Amass", category: "Reconnaissance", mode: "AGENT", description: "Cartographie de surface d’attaque de domaines autorisés.", requirement: "Agent autorisé · domaine possédé", icon: "sitemap" },
  { id: "subfinder", name: "Subfinder", category: "Reconnaissance", mode: "AGENT", description: "Énumération passive de sous-domaines autorisés.", requirement: "Agent autorisé · domaine possédé", icon: "transit-connection-variant" },
  { id: "ffuf", name: "ffuf", category: "Web", mode: "AGENT", description: "Découverte de contenu web sur cibles de test.", requirement: "Agent autorisé · cible de test", icon: "file-search-outline" },
];

export const TOOL_CATEGORIES: Array<"Tous" | ToolCategory> = ["Tous", "Reconnaissance", "Réseau", "Web", "Audit", "Forensic", "Reverse", "Social"];
