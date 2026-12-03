using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using TravelAgency.Api.Data;
using TravelAgency.Api.Models;
using TravelAgency.Api.Services;
using Xunit;

namespace TravelAgency.Tests;

public class BookingV10Tests
{
    [Fact]
    public async Task GroupBookingCalculatesDiscountedTotalAndRestoresSeatsOnRejection()
    {
        using var connection = new SqliteConnection("Data Source=:memory:");
        await connection.OpenAsync();
        await using var db = new AgencyDbContext(new DbContextOptionsBuilder<AgencyDbContext>().UseSqlite(connection).Options);
        await db.Database.EnsureCreatedAsync();
        var tour = new Tour { Name = "Test tour", Country = new Country { Name = "Test" }, StartDate = DateTime.UtcNow.Date.AddDays(10), EndDate = DateTime.UtcNow.Date.AddDays(17), Price = 100m, IsHotTour = true, DiscountPercent = 20, AvailableSeats = 4 };
        db.Tours.Add(tour); await db.SaveChangesAsync();
        var service = new BookingService(db);
        var (booking, error) = await service.CreateAsync("Test", "tourist@local", tour.Id, 3, true);
        Assert.Null(error); Assert.NotNull(booking); Assert.Equal(240m, booking!.TotalPrice); Assert.Equal(1, tour.AvailableSeats);
        Assert.Null((await service.CreateAsync("Test", "tourist@local", tour.Id, 1, true)).Booking);
        Assert.Null((await service.CreateAsync("Other", "other@local", tour.Id, 2, true)).Booking);
        Assert.True(await service.ChangeStatusAsync(booking, BookingStatuses.UnderReview));
        Assert.True(await service.ChangeStatusAsync(booking, BookingStatuses.Rejected));
        Assert.Equal(4, tour.AvailableSeats);
        Assert.False(await service.ChangeStatusAsync(booking, BookingStatuses.Rejected));
        Assert.Equal(4, tour.AvailableSeats);
    }

    [Fact]
    public async Task StaleOfferPriceDoesNotReserveSeats()
    {
        using var connection = new SqliteConnection("Data Source=:memory:");
        await connection.OpenAsync();
        await using var db = new AgencyDbContext(new DbContextOptionsBuilder<AgencyDbContext>().UseSqlite(connection).Options);
        await db.Database.EnsureCreatedAsync();
        var tour = new Tour { Name = "Test tour", Country = new Country { Name = "Test" }, StartDate = DateTime.UtcNow.Date.AddDays(10), EndDate = DateTime.UtcNow.Date.AddDays(17), Price = 100m, AvailableSeats = 4 };
        db.Tours.Add(tour); await db.SaveChangesAsync();
        var (booking, _) = await new BookingService(db).CreateAsync("Test", "tourist@local", tour.Id, 2, true, 180m);
        Assert.Null(booking); Assert.Equal(4, tour.AvailableSeats); Assert.Equal(0, await db.Applications.CountAsync());
    }
    [Fact]
    public async Task CancellationRestoresSeatsOnlyOnceAndPreservesOrigin()
    {
        using var connection = new SqliteConnection("Data Source=:memory:");
        await connection.OpenAsync();
        await using var db = new AgencyDbContext(new DbContextOptionsBuilder<AgencyDbContext>().UseSqlite(connection).Options);
        await db.Database.EnsureCreatedAsync();
        var tour = new Tour { Name = "Test", Country = new Country { Name = "Test" }, StartDate = DateTime.UtcNow.Date.AddDays(10), EndDate = DateTime.UtcNow.Date.AddDays(17), Price = 100m, AvailableSeats = 4 };
        db.Tours.Add(tour); await db.SaveChangesAsync();
        var service = new BookingService(db);
        var (booking, error) = await service.CreateAsync("Test", "tourist@local", tour.Id, 2, true, origin: "TOURIST");
        Assert.Null(error); Assert.NotNull(booking); Assert.Equal("TOURIST", booking!.Origin);
        Assert.Equal(2, tour.AvailableSeats);
        Assert.True(await service.ChangeStatusAsync(booking, BookingStatuses.Cancelled));
        Assert.Equal(4, tour.AvailableSeats);
        Assert.False(await service.ChangeStatusAsync(booking, BookingStatuses.Cancelled));
        Assert.Equal(4, tour.AvailableSeats);
    }
}
