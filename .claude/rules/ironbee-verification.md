# Vérification dans le navigateur avec IronBee DevTools

Dès qu'une interface web tourne, toute interaction avec le navigateur passe par le serveur MCP IronBee (`ironbee-dt-browser`), et par aucun autre outil de navigateur.

Pour vérifier un changement d'interface : ouvre la page, utilise vraiment la fonctionnalité (clic, saisie, envoi), confirme par un snapshot ARIA ou une capture, puis consulte les messages de la console. Vérifie une fois, à la fin du changement, pas après chaque fichier.

Si le serveur IronBee n'est pas disponible dans la session, dis-le au lieu de vérifier autrement.
