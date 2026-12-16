# NetScan — architecture et direction visuelle

## Architecture

NetScan est une application Expo/React Native/TypeScript avec un serveur Express/tRPC. L’écran Scanner collecte une cible et un profil, puis appelle le client sécurisé de l’agent distant. Le serveur et l’agent valident la cible, construisent une liste d’arguments Nmap bornée et invoquent les outils sans shell lorsqu’ils sont installés. Le résultat Nmap est normalisé en hôtes, ports et services ; les exécutions Masscan sont présentées sous forme d’état et de sortie contrôlée. Si un moteur est absent, l’interface renvoie un état explicite au lieu de fabriquer des résultats.

Les profils disponibles restent volontairement limités : découverte d’hôtes (`-sn`), ports TCP fréquents (`--top-ports 100`) et détection légère de services (`--top-ports 20 --version-light`). Aucun argument libre, script NSE, scan UDP, détection d’OS ou option d’évasion n’est exposé. Les cibles sont limitées à une forme IPv4, CIDR ou nom d’hôte valide, et les CIDR plus larges que `/24` sont refusés.

L’APK Expo peut fournir l’interface et appeler un moteur distant autorisé. Pour un scan du réseau local depuis le téléphone, une future variante devra intégrer un moteur Nmap Android natif ou un agent local ; le starter Expo géré ne fournit pas de binaire Nmap embarqué.

## Direction visuelle retenue : Terminal Graphite

- **Design Movement** : console d’observabilité réseau contemporaine, inspirée des terminaux d’administration et des panneaux de supervision.
- **Core Principles** : dense mais lisible, états très explicites, actions réversibles, contraste fonctionnel plutôt que décoratif.
- **Color Philosophy** : le graphite absorbe le bruit visuel ; le vert `#35D07F` signale la disponibilité, l’activité et les confirmations ; l’ambre et le rouge sont réservés aux avertissements et erreurs.
- **Layout Paradigm** : colonne de diagnostic verticale, avec une cible mise en avant, des profils sous forme de rails compacts et un panneau de sortie qui se déploie sous l’action principale.
- **Signature Elements** : grille discrète en arrière-plan, petits indicateurs monospaces, barres latérales vertes sur les cartes d’état.
- **Interaction Philosophy** : chaque action annonce son effet ; le bouton de scan devient une progression lisible et l’annulation sera ajoutée avec le moteur natif.
- **Animation** : transitions courtes et calmes, rotation légère de l’indicateur pendant le scan, aucune animation décorative permanente.
- **Typography System** : IBM Plex Mono comme intention visuelle ; fallback monospace natif dans Expo, avec capitales espacées pour les libellés et corps sans empattement lisible pour les explications.
- **Brand Essence** : le poste de contrôle compact pour comprendre rapidement ce qui répond sur un réseau autorisé. Précis, calme, responsable.
- **Brand Voice** : les titres sont directs et opérationnels ; les CTA décrivent l’action. Exemples : « Réseau, sous contrôle. » et « Lancer le scan ».
- **Wordmark & Logo** : un viseur radar minimal formé de trois nœuds reliés et d’un point central, sans texte dans l’icône.
- **Signature Brand Color** : vert signal `#35D07F`.

## Boîte à outils et agents

Les 26 outils sont intégrés au produit sous forme de modules déclaratifs. `LOCAL` désigne un moteur embarqué compatible Android, `AGENT` un binaire installé sur une machine contrôlée, `API` un service nécessitant la clé de l’utilisateur et `LICENCE` une installation propriétaire qui ne peut pas être redistribuée. L’application ne lance pas de commande arbitraire depuis le téléphone : une future connexion agent devra utiliser des profils signés, des limites de cible et une journalisation explicite.

L’agent distant de `agent/src/index.ts` expose `GET /v1/health` et `POST /v1/execute`. Sa politique actuelle n’active que Nmap et Masscan, accepte uniquement les IPv4 privées/loopback/link-local et refuse les réseaux plus larges que `/24`. Les arguments sont générés côté agent, le shell est désactivé, la sortie est bornée à 1 Mo et les processus sont interrompus après 60 secondes. Le panneau de connexion Android vérifie l’agent et conserve le token dans le stockage sécurisé du téléphone ; le token n’est jamais placé dans le code source.

## Structure

- `app/(tabs)/index.tsx` : écran Scanner et rendu des états.
- `app/(tabs)/_layout.tsx` : navigation Scanner / Outils.
- `app/(tabs)/tools.tsx` : boîte à outils filtrable avec sélection d’un module, paramètres, action et résultat visuel.
- `constants/tool-catalog.ts` : catalogue des outils, catégories, modes et prérequis.
- `lib/agent-client.ts` : configuration sécurisée et appels contrôlés vers `/v1/health` et `/v1/execute`.
- `server/scan.ts` : validation, lancement borné et parsing du format grepable Nmap.
- `server/routers.ts` : procédure publique `scans.run`.
- `requirements.md` : exigences produit persistantes.
