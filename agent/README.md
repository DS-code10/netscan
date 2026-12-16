# NetScan Agent

Agent Linux/desktop minimal pour exécuter des profils Nmap et Masscan contrôlés depuis NetScan. Il ne prend jamais une commande shell libre : le serveur construit lui-même les arguments à partir d’une allowlist.

## Installation

Prérequis : Node.js 20+, Nmap et/ou Masscan installés par l’administrateur de la machine. Depuis la racine du projet :

```bash
pnpm install
export AGENT_TOKEN="générer-un-secret-d-au-moins-32-caractères"
export AGENT_HOST="0.0.0.0"   # utiliser 127.0.0.1 derrière un reverse proxy si possible
export AGENT_PORT="8787"
pnpm exec tsx agent/src/index.ts
```

Le endpoint `GET /v1/health` permet de vérifier la présence du service. L’exécution utilise `POST /v1/execute` avec un Bearer token et un JSON limité à `tool`, `profile` et `target`.

```json
{"tool":"nmap","profile":"discovery","target":"192.168.1.0/24"}
```

Les seuls outils activés par défaut sont `nmap` et `masscan`. Les cibles doivent être des IPv4 privées, loopback ou link-local, avec un réseau maximal de `/24`. Pour une utilisation distante, placer l’agent derrière HTTPS ou un VPN privé, ne pas exposer directement le port à Internet et autoriser uniquement l’adresse du téléphone ou du backend.

## Sécurité opérationnelle

Le token ne doit jamais être commité ni placé dans l’APK. L’agent journalise les demandes, limite la sortie à 1 Mo, termine les processus après 60 secondes et lance les binaires avec `shell: false`. Tout élargissement de périmètre doit être traité comme une modification de politique, pas comme un champ libre envoyé par l’utilisateur.
