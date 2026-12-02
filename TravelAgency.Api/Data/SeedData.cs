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
        }

        var hasher = new PasswordHasher<AgencyUser>();
        await AddUserAsync(db, hasher, "manager@travelagency.local", "Agency Manager", Roles.Manager,
            Environment.GetEnvironmentVariable("TRAVEL_MANAGER_PASSWORD") ?? "Manager123!");
        await AddUserAsync(db, hasher, "tourist@travelagency.local", "Agency Tourist", Roles.Tourist,
            Environment.GetEnvironmentVariable("TRAVEL_TOURIST_PASSWORD") ?? "Tourist123!");

        if (!await db.Tickets.AnyAsync())
        {
            var paris = await db.Tours.FirstAsync(x => x.Name == "Paris 7 days");
            db.Tickets.Add(new Ticket { TourId = paris.Id, Type = "AIRPLANE", Price = 250m,
                DepartureDate = paris.StartDate, ArrivalDate = paris.StartDate,
                TransportCompany = "Demo Air", DeparturePlace = "Moscow", ArrivalPlace = "Paris" });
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

    private static async Task AddUserAsync(AgencyDbContext db, PasswordHasher<AgencyUser> hasher,
        string email, string fullName, string role, string password)
    {
        if (await db.Users.AnyAsync(x => x.Email == email)) return;
        var user = new AgencyUser { Email = email, FullName = fullName, Role = role };
        user.PasswordHash = hasher.HashPassword(user, password);
        db.Users.Add(user);
        await db.SaveChangesAsync();
    }
}
