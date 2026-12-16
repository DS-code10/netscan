# NetScan

NetScan est une application Android de diagnostic réseau avec une boîte à outils de sécurité et un agent Linux/desktop contrôlé. L’application fournit l’interface, les profils et la journalisation. L’agent exécute les moteurs installés sur une machine que l’utilisateur contrôle.

Utilise NetScan uniquement sur des réseaux, appareils, domaines et fichiers pour lesquels tu as une autorisation explicite.

## État actuel

L’application Expo/React Native contient deux écrans :

- **Scanner** : cible IPv4, CIDR ou nom d’hôte, profils Nmap prudents et affichage des résultats ;
- **Outils** : catalogue des 26 outils demandés, recherche, filtres, mode d’intégration et prérequis.

L’agent distant exécute actuellement deux moteurs avec des profils allowlistés : **Nmap** et **Masscan**. Les autres outils sont décrits dans le catalogue et peuvent nécessiter un agent spécialisé, une API ou une installation sous licence.

## Architecture

```text
Application Android
        │
        │ HTTPS ou réseau privé
        ▼
Agent Linux/desktop
        │
        ├── Nmap
        └── Masscan
```

L’agent refuse les commandes shell libres. Il construit les arguments à partir de profils connus, lance les processus avec `shell: false`, limite la durée à 60 secondes et plafonne la sortie à 1 Mo. Par défaut, il accepte seulement les adresses IPv4 privées, loopback ou link-local et les réseaux qui ne dépassent pas `/24`.

Le token de l’agent est conservé dans le stockage sécurisé du téléphone. Il ne doit jamais être placé dans le code source, dans l’APK ou dans un dépôt Git.

## Développement de l’application

Prérequis : Node.js 20+ et pnpm.

```bash
pnpm install
pnpm check
pnpm lint
pnpm test
pnpm build
```

Le projet utilise Expo Router, React Native, TypeScript, NativeWind, Express, tRPC et Drizzle. Les commandes Metro et API sont déjà déclarées dans l’environnement Webdev.

## Installation de l’agent

Sur une machine Linux ou desktop autorisée :

```bash
git clone https://github.com/DS-code10/netscan.git
cd netscan
pnpm install
sudo apt update
sudo apt install nmap masscan
export AGENT_TOKEN="$(openssl rand -hex 32)"
export AGENT_HOST="127.0.0.1"
export AGENT_PORT="8787"
pnpm agent:dev
```

Pour un agent accessible depuis le téléphone, utilise un VPN privé ou un reverse proxy HTTPS. Un service exposé directement sur Internet n’est pas recommandé. Si l’agent écoute sur une interface réseau, limite son pare-feu aux appareils autorisés.

Le fichier `agent/.env.example` montre les variables disponibles. Le fichier `.env` est ignoré par Git.

## API de l’agent

Vérifier l’état du service :

```bash
curl http://127.0.0.1:8787/v1/health
```

Lancer un profil Nmap autorisé :

```bash
curl -X POST http://127.0.0.1:8787/v1/execute \
  -H "Authorization: Bearer $AGENT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"tool":"nmap","profile":"discovery","target":"192.168.1.0/24"}'
```

Les profils acceptés sont `discovery`, `ports`, `services` et `quick`. Masscan utilise un profil limité avec un débit maximal de 500 paquets par seconde et les ports 1 à 1024.

## Outils du catalogue

| Outil | Mode dans NetScan | État |
|---|---|---|
| Nmap | Agent | Profil distant disponible |
| Masscan | Agent | Profil distant disponible |
| Shodan | API | Clé API personnelle requise |
| theHarvester | Agent | Catalogue et prérequis |
| Wireshark | Agent | Agent desktop et capture pcap |
| tcpdump | Agent | Agent et interface de capture |
| Burp Suite | Licence | Installation et licence propres |
| OWASP ZAP | Agent | Agent ZAP autorisé |
| SQLmap | Agent | Cible de test autorisée |
| Nikto | Agent | Cible de test autorisée |
| Metasploit | Agent | Laboratoire contrôlé |
| Cobalt Strike | Licence | Installation et licence propres |
| John the Ripper | Agent | Hashes possédés |
| Hashcat | Agent | Agent GPU et hashes possédés |
| Hydra | Agent | Tests d’authentification contrôlés |
| Aircrack-ng | Agent | Linux, carte compatible et droits nécessaires |
| Kismet | Agent | Linux et interface sans fil compatible |
| Autopsy | Agent | Agent desktop et image acquise légalement |
| Volatility | Agent | Dump mémoire autorisé |
| Ghidra | Agent | Agent desktop et binaire autorisé |
| IDA Pro | Licence | Installation et licence propres |
| Gophish | Agent | Campagne approuvée |
| SET | Agent | Laboratoire et consentement explicite |
| Amass | Agent | Domaine possédé ou autorisé |
| Subfinder | Agent | Domaine possédé ou autorisé |
| ffuf | Agent | Cible web de test |

Les outils propriétaires ne sont pas redistribués par NetScan. Les outils desktop ou ceux qui exigent des capacités système particulières restent installés sur l’agent.

## Tests de sécurité du runtime

Les tests vérifient notamment le refus des options shell, des cibles publiques et des réseaux plus larges que `/24`. Les appels sans token sont rejetés par l’agent.

```bash
pnpm test -- server/scan.test.ts agent/src/policy.test.ts --run
```

## Licence et usage

Le code de NetScan ne fournit pas les licences commerciales des outils tiers et ne remplace pas leurs conditions d’utilisation. Chaque outil doit être installé et utilisé conformément à sa licence et aux lois applicables.
