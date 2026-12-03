using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using TravelAgency.Api.Models;

namespace TravelAgency.Api.Data;

public static class SeedData
{
    public static async Task InitializeAsync(IServiceProvider services, IWebHostEnvironment environment)
    {
        using var scope = services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AgencyDbContext>();
        await db.Database.EnsureCreatedAsync();
        // Ajouter le champ de retour aux bases SQLite existantes sans effacer les questionnaires.
        await EnsureReturnDateColumnAsync(db);
        await EnsurePhoneColumnAsync(db);
        await EnsureV10ColumnsAsync(db);
        if (!environment.IsDevelopment()) return;

        // Jeux de données exclusivement destinés à l'environnement local de développement.
        if (!await db.Countries.AnyAsync())
        {
            var france = new Country { Name = "France", Description = "Paris and seaside holidays" };
            var turkiye = new Country { Name = "Turkiye", Description = "Istanbul and Antalya" };
            var egypt = new Country { Name = "Egypt", Description = "Cairo and pyramids" };
            var emirates = new Country { Name = "United Arab Emirates", Description = "Dubai" };
            var china = new Country { Name = "China", Description = "Beijing and Great Wall" };
            db.Countries.AddRange(france, turkiye, egypt, emirates, china,
                new Country { Name = "Mali", Description = "Cultural tourism" });
            await db.SaveChangesAsync();
            var start = DateTime.UtcNow.Date.AddDays(30);
            db.Tours.AddRange(
                new Tour { Name = "Paris 7 days", CountryId = france.Id, StartDate = start, EndDate = start.AddDays(7), Price = 900m, AvailableSeats = 7 },
                new Tour { Name = "Istanbul Hot Tour", CountryId = turkiye.Id, StartDate = start.AddDays(3), EndDate = start.AddDays(9), Price = 800m, AvailableSeats = 5, IsHotTour = true, DiscountPercent = 20 },
                new Tour { Name = "Cairo and Pyramids - 6 days", CountryId = egypt.Id, StartDate = start.AddDays(5), EndDate = start.AddDays(11), Price = 750m, AvailableSeats = 12 },
                new Tour { Name = "Dubai City Tour - 5 days", CountryId = emirates.Id, StartDate = start.AddDays(8), EndDate = start.AddDays(13), Price = 1200m, AvailableSeats = 10, IsHotTour = true, DiscountPercent = 10 },
                new Tour { Name = "Beijing and Great Wall - 8 days", CountryId = china.Id, StartDate = start.AddDays(12), EndDate = start.AddDays(20), Price = 1400m, AvailableSeats = 15 });
            await db.SaveChangesAsync();
            var sn = new Country { Name = "Senegal", Description = "Дакар и остров Нгор" };
            var za = new Country { Name = "South Africa", Description = "Кейптаун" };
            var ru = new Country { Name = "Russia", Description = "Санкт-Петербург и Сочи" };
            db.Countries.AddRange(sn, za, ru); await db.SaveChangesAsync();
            db.Tours.AddRange(
                new Tour { Name = "Дакар и остров Нгор — 7 дней", CountryId = sn.Id, StartDate = start, EndDate = start.AddDays(7), Price = 850m, AvailableSeats = 12 },
                new Tour { Name = "Кейптаун — 8 дней", CountryId = za.Id, StartDate = start, EndDate = start.AddDays(8), Price = 1250m, AvailableSeats = 15 },
                new Tour { Name = "Санкт-Петербург — 10 дней", CountryId = ru.Id, StartDate = start, EndDate = start.AddDays(10), Price = 450m, AvailableSeats = 20 },
                new Tour { Name = "Сочи — 6 дней", CountryId = ru.Id, StartDate = start, EndDate = start.AddDays(6), Price = 550m, AvailableSeats = 18 });
            await db.SaveChangesAsync();
        }

        var hasher = new PasswordHasher<AgencyUser>();
        await MigrateUserAsync(db, hasher, "manager@travelagency.local", "manager@local", "Agency Manager", Roles.Manager,
            Environment.GetEnvironmentVariable("TRAVEL_MANAGER_PASSWORD") ?? "Mg123!");
        await MigrateUserAsync(db, hasher, "tourist@travelagency.local", "tourist@local", "Agency Tourist", Roles.Tourist,
            Environment.GetEnvironmentVariable("TRAVEL_TOURIST_PASSWORD") ?? "Tr123!");

        if (!await db.Tickets.AnyAsync())
        {
            var paris = await db.Tours.FirstOrDefaultAsync(x => x.Name == "Paris 7 days");
            if (paris is null) return;
            db.Tickets.Add(new Ticket { TourId = paris.Id, Type = "AIRPLANE", Price = 250m,
                DepartureDate = paris.StartDate, ArrivalDate = paris.StartDate,
                TransportCompany = "Demo Air", DeparturePlace = "Moscow", ArrivalPlace = "Paris", Direction = "OUTBOUND" });
            await db.SaveChangesAsync();
        }
    }

    private static async Task EnsureReturnDateColumnAsync(AgencyDbContext db)
    {
        var connection = db.Database.GetDbConnection();
        bool openedHere = connection.State == System.Data.ConnectionState.Closed;
        if (openedHere) await connection.OpenAsync();
        try
        {
            bool columnExists = false;
            await using (var check = connection.CreateCommand())
            {
                check.CommandText = "PRAGMA table_info(\"TravelForms\");";
                await using var reader = await check.ExecuteReaderAsync();
                while (await reader.ReadAsync())
                {
                    if (string.Equals(reader.GetString(1), "DesiredReturn", StringComparison.OrdinalIgnoreCase))
                    {
                        columnExists = true;
                        break;
                    }
                }
            }

            if (!columnExists)
            {
                await using var alter = connection.CreateCommand();
                alter.CommandText = "ALTER TABLE \"TravelForms\" ADD COLUMN \"DesiredReturn\" TEXT NULL;";
                await alter.ExecuteNonQueryAsync();
            }
        }
        finally
        {
            if (openedHere) await connection.CloseAsync();
        }
    }

    // Existing SQLite installations keep all users and related records.
    private static async Task EnsurePhoneColumnAsync(AgencyDbContext db)
    {
        var connection = db.Database.GetDbConnection();
        bool openedHere = connection.State == System.Data.ConnectionState.Closed;
        if (openedHere) await connection.OpenAsync();
        try
        {
            bool exists = false;
            await using (var check = connection.CreateCommand())
            {
                check.CommandText = "PRAGMA table_info(\"Users\");";
                await using var reader = await check.ExecuteReaderAsync();
                while (await reader.ReadAsync())
                    if (string.Equals(reader.GetString(1), "Phone", StringComparison.OrdinalIgnoreCase))
                    { exists = true; break; }
            }
            if (!exists)
            {
                await using var alter = connection.CreateCommand();
                alter.CommandText = "ALTER TABLE \"Users\" ADD COLUMN \"Phone\" TEXT NOT NULL DEFAULT '';";
                await alter.ExecuteNonQueryAsync();
            }
        }
        finally { if (openedHere) await connection.CloseAsync(); }
    }

    private static async Task EnsureV10ColumnsAsync(AgencyDbContext db)
    {
        var connection = db.Database.GetDbConnection();
        bool openedHere = connection.State == System.Data.ConnectionState.Closed;
        if (openedHere) await connection.OpenAsync();
        try
        {
            var columns = new (string Table, string Name, string SqlType)[] {
                ("Applications", "Travelers", "INTEGER NOT NULL DEFAULT 1"),
                ("Applications", "Origin", "TEXT NULL"),
                ("TravelForms", "ManagerMessage", "TEXT NULL"),
                ("TravelForms", "ProposedTourId", "INTEGER NULL"),
                ("TravelForms", "OfferDecision", "TEXT NULL"),
                ("Tickets", "Direction", "TEXT NULL"), ("Tickets", "ServiceNumber", "TEXT NULL"),
                ("Tickets", "TravelClass", "TEXT NULL"), ("Tickets", "IncludedInTour", "INTEGER NULL")
            };
            foreach (var column in columns)
            {
                bool exists = false;
                await using (var check = connection.CreateCommand())
                {
                    check.CommandText = $"PRAGMA table_info(\"{column.Table}\");";
                    await using var reader = await check.ExecuteReaderAsync();
                    while (await reader.ReadAsync()) if (reader.GetString(1) == column.Name) { exists = true; break; }
                }
                if (!exists)
                {
                    await using var alter = connection.CreateCommand();
                    alter.CommandText = $"ALTER TABLE \"{column.Table}\" ADD COLUMN \"{column.Name}\" {column.SqlType};";
                    await alter.ExecuteNonQueryAsync();
                }
            }
        }
        finally { if (openedHere) await connection.CloseAsync(); }
    }

    private static async Task MigrateUserAsync(AgencyDbContext db, PasswordHasher<AgencyUser> hasher,
        string oldEmail, string email, string fullName, string role, string password)
    {
        if (await db.Users.AnyAsync(x => x.Email == email)) return;
        await using var tx = await db.Database.BeginTransactionAsync();
        var existing = await db.Users.SingleOrDefaultAsync(x => x.Email == oldEmail && x.Role == role);
        if (existing != null)
        {
            existing.Email = email;
            existing.PasswordHash = hasher.HashPassword(existing, password);
            foreach (var x in await db.Applications.Where(x => x.TouristEmail == oldEmail).ToListAsync()) x.TouristEmail = email;
            foreach (var x in await db.TravelForms.Where(x => x.TouristEmail == oldEmail).ToListAsync()) x.TouristEmail = email;
            foreach (var x in await db.VacationPlanItems.Where(x => x.TouristEmail == oldEmail).ToListAsync()) x.TouristEmail = email;
            await db.SaveChangesAsync(); await tx.CommitAsync(); return;
        }
        var user = new AgencyUser { Email = email, FullName = fullName, Role = role };
        user.PasswordHash = hasher.HashPassword(user, password);
        db.Users.Add(user);
        await db.SaveChangesAsync(); await tx.CommitAsync();
    }
}
