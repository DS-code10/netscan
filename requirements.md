# NetScan — exigences produit

## Objectif

Fournir une application Android de diagnostic réseau qui aide à lancer des scans Nmap lisibles sur des cibles autorisées.

## Première version

1. Permettre la saisie d’une adresse IPv4, d’un CIDR ou d’un nom d’hôte.
2. Refuser les cibles mal formées, les options de ligne de commande et les CIDR plus larges que `/24`.
3. Proposer trois profils identifiés : découverte d’hôtes, ports TCP fréquents et services légers.
4. Afficher clairement l’état prêt, la progression, les erreurs, l’absence du moteur Nmap et les résultats.
5. Afficher les hôtes découverts, leur état, leurs ports ouverts et les services détectés.
6. Rappeler que l’utilisateur doit disposer d’une autorisation pour scanner la cible.
7. Ne jamais afficher de résultats inventés : si Nmap est indisponible, le signaler.
8. Présenter dans une boîte à outils les 26 modules demandés, avec leur catégorie, leur mode d’intégration et leurs prérequis réels.
9. Réserver l’exécution des outils lourds à un agent autorisé et journalisé ; l’APK ne doit pas redistribuer les outils propriétaires ni prétendre embarquer un binaire absent.
10. Permettre à l’utilisateur de renseigner l’URL et le token d’un agent distant, de vérifier son état et de conserver le token dans le stockage sécurisé natif.
11. Commencer l’exécution distante par Nmap et Masscan avec des profils fixes, des cibles privées limitées à `/24`, un timeout et une sortie plafonnée.
12. Permettre de sélectionner un outil directement dans l’interface, d’afficher ses paramètres et prérequis, puis de présenter l’état et le résultat de l’action dans l’application sans dépendre du terminal.

## Contraintes techniques

- Application mobile Expo/React Native/TypeScript fournie par le starter Mobile Dev.
- API Express/tRPC avec validation Zod.
- Exécution Nmap via `spawn` avec `shell: false` et liste d’arguments contrôlée.
- Les profils n’exposent ni scripts NSE, ni scan UDP, ni détection d’OS, ni options d’évasion.
- Le serveur de développement actuel ne contient pas Nmap ; la version UI doit donc gérer l’état `unavailable` proprement.
- Le starter Expo géré ne suffit pas à embarquer automatiquement un binaire Nmap Android ; l’intégration locale native reste un lot ultérieur.
