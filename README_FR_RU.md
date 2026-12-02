# Travel Agency — Туристическое агентство

**Курсовой проект по дисциплине «Технологии программирования» — этап 3.**

ASP.NET Core 10 · C# · Entity Framework Core · SQLite · xUnit · Visual Studio 2026.

## FR — Démarrage rapide

1. Extraire ce dossier dans `D:\User\TravelAgencyAspNet10` (dossier séparé de l'ancien projet Java).
2. Ouvrir **`TravelAgency.sln`** dans **Visual Studio 2026**.
3. Attendre la restauration NuGet. Faire **Build → Build Solution** (Ctrl+Shift+B).
4. Choisir le profil **https** puis démarrer avec **F5**. Si Visual Studio demande d'accepter le certificat local HTTPS, l'accepter.
5. Ouvrir **https://localhost:7221/** pour voir **une vraie interface web**.
6. Dans **Test → Test Explorer**, cliquer **Run All** (ou exécuter `dotnet test TravelAgency.sln`).

Deux comptes d'essai existent **uniquement en mode Development** :
- Manager : `manager@travelagency.local` / `Manager123!`
- Tourist : `tourist@travelagency.local` / `Tourist123!`

Ces identifiants sont **strictement locaux pour le cours**. Modifier les mots de passe via les variables d'environnement `TRAVEL_MANAGER_PASSWORD` et `TRAVEL_TOURIST_PASSWORD` **avant la première initialisation** si nécessaire. Ne pas déployer avec ces comptes de test. Le stockage des identifiants via HTTP Basic n'est ici qu'une simplification pédagogique, à utiliser uniquement en HTTPS local ; préférer des cookies sécurisés ou OpenID Connect pour une véritable application.

**Important :** si tu as déjà une instance de `TravelAgency.Api` qui fonctionne sur le port 7221, arrête-la avant de lancer cette solution. Ne pas supprimer la base SQLite qui conserve les données.

## RU — Порядок запуска

1. Распаковать архив в `D:\User\TravelAgencyAspNet10`.
2. Открыть решение `TravelAgency.sln` в Visual Studio 2026.
3. Выполнить сборку (**Build Solution**), запустить профиль **https**.
4. Открыть `https://localhost:7221/` — веб-интерфейс. API: `https://localhost:7221/api/tours`.
5. Запустить автоматические тесты через **Test Explorer**.
6. Показать интерфейс менеджера и туриста, оформление заявок, анкеты и статистику.
7. Создать новый репозиторий GitHub `travel-agency-aspnet`, выполнить коммиты и отправить ссылку преподавателю.

## Architecture

- `TravelAgency.Api/Controllers` : REST API.
- `TravelAgency.Api/Models` : entités et règles métier.
- `TravelAgency.Api/Data` : EF Core, stockage SQLite et données initiales.
- `TravelAgency.Api/Services` : logique de réservation.
- `TravelAgency.Api/Security` : authentification locale de démonstration.
- `TravelAgency.Api/wwwroot` : interface web Manager / Tourist.
- `TravelAgency.Tests` : 10 tests xUnit.

## API principales

| Méthode | Endpoint | Rôle |
|---|---|---|
| GET | `/api/health` | public |
| GET | `/api/tours` | public |
| GET | `/api/countries` | public |
| GET | `/api/auth/me` | authentifié |
| POST/PUT/DELETE | `/api/tours` | manager |
| POST | `/api/travel-forms` | manager |
| GET | `/api/travel-forms` | manager / tourist filtré |
| POST | `/api/travel-forms/{id}/submit` | tourist propriétaire |
| PATCH | `/api/travel-forms/{id}/review` | manager |
| POST | `/api/applications` | manager |
| GET | `/api/applications` | manager / tourist filtré |
| PATCH | `/api/applications/{id}/status` | manager |
| GET | `/api/statistics/countries` | manager |
| GET/POST | `/api/tickets` | authentifié / manager |
| GET/POST/DELETE | `/api/plans/me`, `/api/plans/add-tour`, `/api/plans/remove-tour/{id}` | tourist |

## Démonstration pour le professeur / Защита

1. Ouvrir l'interface sur le navigateur, montrer le catalogue de 5 voyages.
2. Se connecter en **Manager**, envoyer une анкета (formulaire) au compte Tourist.
3. Se déconnecter, se connecter en **Tourist**, répondre à l'анкета et ajouter un tour au plan.
4. Revenir en Manager : examiner le formulaire et créer une réservation pour le compte Tourist.
5. Passer la réservation de **CREATED** → **UNDER_REVIEW** → **CONFIRMED**.
6. Montrer les statistiques par pays, les billets, les tests xUnit, le code et GitHub.

**La base est créée à la première exécution, à côté du fichier `.csproj` de l'API** (`travelagency-aspnet.db`). Les données initiales ne sont pas réinitialisées à chaque lancement. Les écrans ne dépendent pas du backend Java.

## GitHub

Créer un **nouveau dépôt** pour le projet ASP.NET. Git depuis le dossier racine (là où se trouve `TravelAgency.sln`) :

```powershell
git init
git add .
git commit -m "Initialize Travel Agency ASP.NET Core backend and web interface"
git branch -M main
git remote add origin https://github.com/VOTRE_COMPTE/travel-agency-aspnet.git
git push -u origin main
```

Remplacer `VOTRE_COMPTE` par ton nom d'utilisateur. Ne pas inclure `*.db`, `bin/`, `obj/`, ni les vrais mots de passe. Conserver le dépôt privé selon les consignes de l'université.

## Limites à connaître

- Travail pédagogique local, non audité pour un usage public.
- Authentification Basic par session de navigateur (non stockée dans localStorage), seulement sous HTTPS.
- Pas d'envoi réel d'e-mails, pas de paiement, pas de déploiement en production.
- `EnsureCreated()` simplifie le démarrage initial ; pour faire évoluer le schéma après déploiement, utiliser des migrations EF Core plutôt que de supprimer la base.


## Управление версиями проекта


## Ветки проекта

- master — основная ветка проекта.
- feature — ветка для разработки и тестирования новых функций.

После завершения разработки и проверки изменений выполняется слияние веток.

Для управления версиями программного проекта «Туристическое агентство» используется система Git.

Основные технологии проекта:
- C#;
- ASP.NET Core;
- SQLite;
- HTML, CSS, JavaScript.

Разработка проекта продолжается.
