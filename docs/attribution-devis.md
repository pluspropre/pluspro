# Attribution des demandes de devis +Propre

La branche réutilise le flux de production `G-GX4R80XL7B`, le tag Ads `AW-17091561752` et leurs actions existantes. L’association au compte Search 466-036-7546 est vérifiée dans l’audit du 12 décembre 2026. Le code installe un seul gtag. La catégorie « Origine de votre demande » autorise une mémorisation de session distincte des deux catégories de mesure Google.

## Paramètres de campagne à appliquer après validation

Dans Google Ads, utiliser le champ **Suffixe de l’URL finale** au niveau de chaque campagne. Garder le marquage automatique actif et conserver toute configuration de suivi compatible déjà en place. Saisir le suffixe sans le caractère `?`.

| Campagne Search | Page de destination à vérifier | Suffixe |
| --- | --- | --- |
| Fin de bail | [/services/fin-de-bail](https://www.plus-propre.fr/services/fin-de-bail) | `utm_source=google&utm_medium=cpc&utm_campaign=fin_de_bail_strasbourg` |
| Bureaux | [/services/bureaux](https://www.plus-propre.fr/services/bureaux) | `utm_source=google&utm_medium=cpc&utm_campaign=bureaux_strasbourg` |
| Cabinets médicaux | [/services/cabinets-medicaux](https://www.plus-propre.fr/services/cabinets-medicaux) | `utm_source=google&utm_medium=cpc&utm_campaign=cabinets_medicaux_strasbourg` |

| Canal | Lien ou paramètres à utiliser |
| --- | --- |
| Google Maps | [Fiche Google](https://www.plus-propre.fr/?utm_source=google_maps&utm_medium=organic&utm_campaign=fiche_etablissement) |
| Google naturel | Liens de recherche naturels, sans UTM. Détection via le référent lorsqu’il est transmis. |
| Solocal / PagesJaunes | [Lien à renseigner dans Solocal](https://www.plus-propre.fr/?utm_source=solocal&utm_medium=referral&utm_campaign=pagesjaunes) |
| Facebook | [Lien Facebook](https://www.plus-propre.fr/?utm_source=facebook&utm_medium=social&utm_campaign=facebook_publications) |
| Instagram | [Lien Instagram](https://www.plus-propre.fr/?utm_source=instagram&utm_medium=social&utm_campaign=instagram_publications) |
| LinkedIn | [Lien LinkedIn](https://www.plus-propre.fr/?utm_source=linkedin&utm_medium=social&utm_campaign=linkedin_publications) |
| Apollo · Cabinets médicaux | [Page cabinets médicaux](https://www.plus-propre.fr/services/cabinets-medicaux?utm_source=apollo&utm_medium=email&utm_campaign=apollo_cabinets_medicaux) |
| Apollo · Bureaux | [Page bureaux](https://www.plus-propre.fr/services/bureaux?utm_source=apollo&utm_medium=email&utm_campaign=apollo_bureaux) |
| Apollo · Après travaux | [Page fin de chantier](https://www.plus-propre.fr/services/fin-de-chantier?utm_source=apollo&utm_medium=email&utm_campaign=apollo_apres_travaux) |

Dans Apollo, renseigner l’URL de la campagne dans le lien vers le site du modèle de mail. Employer des marqueurs communs à tous les destinataires de la campagne. Préserver les liens de désinscription. Si un lien transite par un service de redirection, vérifier que les trois paramètres arrivent sur le site. Aucun marquage n’a été appliqué aux campagnes, aux fiches ou aux modèles d’e-mail.

L’origine est détectée automatiquement avec le consentement du visiteur. La fiche de la demande dans l’admin et le courriel interne affichent la source et la campagne détectées. La confirmation adressée au client reprend uniquement les données de son devis. Un identifiant publicitaire seul permet de reconnaître Google Ads. Le nom de la campagne provient du marquage de l’annonce. Une arrivée sans signal exploitable, avec des signaux contradictoires ou sans consentement est affichée comme « Source inconnue ». Un domaine Google générique ne suffit pas à identifier une recherche naturelle. Les informations sont stockées dans le champ `quote_requests.utm` déjà existant, sans identifiant publicitaire brut. Le stockage de session est effacé au retrait de l’accord et expire après deux heures.

## Environnement de recette

Le projet Vercel `pluspropres-projects/pluspro` est déjà relié au dépôt. L’aperçu protégé de la [PR 13](https://github.com/pluspropre/pluspro/pull/13) peut être réutilisé avec un accès à cette équipe. La recette peut aussi être faite en local, avec Node.js 22 ou supérieur, `npm ci`, `npm run build` et `npm run start`. Next.js est à la racine du dépôt. Un hébergement statique ne peut pas exécuter le formulaire et les actions serveur.

| Variable | Recette |
| --- | --- |
| `VERCEL_ENV` | `preview` pour la compilation et le démarrage locaux. Vercel la fournit sur les déploiements Preview. |
| `NEXT_PUBLIC_SITE_URL` | Adresse locale pour la compilation locale. Sur Vercel Preview, laisser la configuration utiliser son URL d’aperçu. |
| `QUOTE_PREVIEW_SUPABASE_URL` et `QUOTE_PREVIEW_SUPABASE_SECRET_KEY` | URL et clé serveur de la base de recette dédiée. Appliquer les migrations du dépôt, dont `20261212102000_quote_submission_id.sql`. |
| `PREVIEW_GA4_MEASUREMENT_ID` | Facultatif. Vrai flux d’une propriété GA4 de recette distincte, ou identifiant fictif pour les tests qui interceptent le chargement de la balise. |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` et `TURNSTILE_SECRET_KEY` | Utiliser la paire de clés de test Cloudflare pour une recette du CAPTCHA. |

L’application compile sans secrets. Sans base dédiée, le formulaire de recette affiche une erreur à l’envoi. Les écritures et les notifications réelles nécessitent l’environnement de production et le domaine `www.plus-propre.fr`. Pour la base de production, le serveur utilise `NEXT_PUBLIC_SUPABASE_URL` et `SUPABASE_SECRET_KEY`. Pour les mails, il utilise `RESEND_API_KEY`, `EMAIL_FROM` et `QUOTE_NOTIFICATION_TO`. Vérifier ces réglages dans le projet existant sans copier leurs valeurs dans les variables de recette.

Les tests du parcours complet dans `tests/e2e/attribution.spec.ts` utilisent une base locale et interceptent toutes les requêtes tierces. L’intégration du formulaire vérifie la ligne enregistrée et l’événement GA4 placé dans la file du navigateur. Les événements Ads de production sont vérifiés par des tests unitaires du code. Un flux QA distinct est nécessaire pour un contrôle de réception dans DebugView. La validation du rendu du mail utiliserait un transport de test indépendant, car Resend n’est pas appelé en recette.

## Validation avant et après publication

1. En GA4, désactiver les vues automatiques basées sur les changements d’historique dans le flux utilisé, en coordination avec la publication. Le code envoie une vue manuelle par changement de chemin. Réexaminer les interactions de formulaire de la mesure améliorée selon les usages existants. Vérifier `page_view`, `generate_lead` et `click_to_call`. Ajouter `generate_lead` comme événement clé pour le formulaire. Éviter de l’importer comme deuxième conversion principale Ads en plus de l’action native.
2. Terminer l’essai sur Safari avec un iPhone réel, en navigation normale et privée. Vérifier l’arrivée après une redirection, le changement de page, le refus et l’envoi du devis. Les essais WebKit avec un profil iPhone couvrent le parcours et la mise en page, avec des limites pour le suivi des clics publicitaires réel.
3. Les clics `tel:` restent des événements GA4 secondaires. Le callback de transfert Ads met à jour le numéro affiché et le lien `tel:`, puis le numéro normal est restauré après retrait. Rapprocher un appel légitime des « Détails sur les appels » dans Google Ads. Le seuil relevé lors de l’audit était de 30 secondes.
4. Valider la date de la politique de confidentialité et appliquer la migration à la base de production avant d’activer le nouveau serveur. Après la publication autorisée, vérifier la réception dans Google Ads d’une demande légitime liée à un clic, et contrôler le devis correspondant dans l’admin. Une réponse réseau perdue après l’insertion peut faire manquer la mesure du devis. La reprise conserve la demande et évite de compter deux fois la conversion.

[Configuration du Consent Mode](https://developers.google.com/tag-platform/security/guides/consent) · [Vues de page GA4](https://developers.google.com/analytics/devguides/collection/ga4/views) · [Déduplication Ads](https://support.google.com/google-ads/answer/6386790?hl=fr) · [Appels depuis le site](https://support.google.com/google-ads/answer/6095883?hl=fr) · [Environnements Vercel](https://vercel.com/docs/deployments/environments)
