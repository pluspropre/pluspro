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

Le formulaire peut recevoir une origine déclarée facultative, même si le visiteur a refusé la mémorisation. En cas de divergence avec une origine détectée, le mail interne affiche les deux séparément. Un identifiant publicitaire seul permet de reconnaître Google Ads sans déduire le nom de la campagne à partir de la page visitée. Si les signaux manquent, la source est inconnue. Les informations sont stockées dans le champ `quote_requests.utm` déjà existant, sans identifiant publicitaire brut. Aucun changement de métadonnée SEO.

## Recette et prérequis

1. Utiliser le déploiement **Vercel Preview** de la branche. Les destinations GA4 et Ads de production y sont bloquées. Pour un vrai test GA4 dans Preview, renseigner `PREVIEW_GA4_MEASUREMENT_ID` avec un flux QA isolé de la propriété de production. Si cette variable est absente, aucun script Google n’est chargé.
2. Pour un enregistrement de devis réel dans Preview, appliquer `20261212102000_quote_submission_id.sql` à une base Supabase de recette, puis renseigner `QUOTE_PREVIEW_SUPABASE_URL` et `QUOTE_PREVIEW_SUPABASE_SECRET_KEY` dans les variables **Preview** uniquement. Ces variables sont réservées au serveur et distinctes des clés standard du projet. Sans elles, Preview n’insère aucune demande. L’envoi Resend est désactivé sur Preview. Les lignes du mail interne sont vérifiées par les tests unitaires. Pour la validation du rendu réel du mail, utiliser un transport de test indépendant avec une boîte de recette.
3. En GA4, **avant tout passage en production**, désactiver les vues de page automatiques basées sur les changements d’historique dans le flux utilisé. Le code envoie une vue manuelle par changement de chemin. Désactiver aussi les interactions de formulaire de la mesure améliorée si elles ne servent à aucun autre suivi. Vérifier `page_view`, `generate_lead` et `click_to_call` comme trois événements distincts. Marquer uniquement `generate_lead` comme événement clé de devis et éviter de l’importer comme deuxième conversion principale Ads en plus de l’action native.
4. Recette sur ordinateur et WebKit mobile. Tester l’accord publicitaire seul, l’audience seule, l’origine seule, le refus et le retrait. Tester les doubles soumissions et les erreurs Supabase. Vérifier le formulaire de recette sous Safari sur iPhone lorsque l’appareil est disponible.
5. Les clics `tel:` restent des événements GA4 secondaires. Le callback de transfert Ads met à jour le numéro affiché et le lien `tel:`, puis le numéro normal est restauré après retrait. Le suivi d’un vrai appel depuis l’annonce ou le site doit être rapproché de « Détails sur les appels » sur un trafic légitime. Le seuil relevé lors de l’audit était de 30 secondes. Aucun appel de test ne doit être effectué dans le compte publicitaire de production.
6. Revoir la politique et valider la date affichée pour la version publiée. Lors du déploiement autorisé, appliquer la migration avant d’activer le nouveau serveur. Vérifier une demande authentique déjà attendue par +Propre avant d’utiliser les conversions pour les enchères. Une réponse réseau perdue après l’insertion peut faire manquer la mesure de la demande. La reprise conserve le devis côté serveur et évite de compter deux fois la conversion.

[Configuration du Consent Mode](https://developers.google.com/tag-platform/security/guides/consent) · [Vues de page GA4](https://developers.google.com/analytics/devguides/collection/ga4/views) · [Déduplication Ads](https://support.google.com/google-ads/answer/6386790?hl=fr) · [Appels depuis le site](https://support.google.com/google-ads/answer/6095883?hl=fr) · [Environnements Vercel](https://vercel.com/docs/deployments/environments)
