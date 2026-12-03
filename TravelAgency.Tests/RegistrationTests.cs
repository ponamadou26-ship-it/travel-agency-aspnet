using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using TravelAgency.Api.Controllers;
using TravelAgency.Api.Data;
using TravelAgency.Api.Models;
using Xunit;

namespace TravelAgency.Tests;

public class RegistrationTests
{
    private static RegisterTouristInput Valid(string email = "new@example.com") =>
        new("Test Tourist", email, "+7 999 123 45 67", "Test123!", "Test123!");

    [Fact]
    public async Task RegistrationCreatesTouristWithHashedPasswordAndPhone()
    {
        using var connection = new SqliteConnection("Data Source=:memory:");
        await connection.OpenAsync();
        await using var db = new AgencyDbContext(new DbContextOptionsBuilder<AgencyDbContext>().UseSqlite(connection).Options);
        await db.Database.EnsureCreatedAsync();
        var controller = new AuthController(db);
        var result = Assert.IsType<ObjectResult>(await controller.Register(Valid(" NEW@example.com ")));
        Assert.Equal(201, result.StatusCode);
        var user = await db.Users.SingleAsync();
        Assert.Equal(Roles.Tourist, user.Role);
        Assert.Equal("new@example.com", user.Email);
        Assert.Equal("+7 999 123 45 67", user.Phone);
        Assert.NotEqual("Test123!", user.PasswordHash);
        Assert.Equal(PasswordVerificationResult.Success, new PasswordHasher<AgencyUser>().VerifyHashedPassword(user, user.PasswordHash, "Test123!"));
        Assert.IsType<ConflictObjectResult>(await controller.Register(Valid("NEW@example.com")));
        Assert.Equal(1, await db.Users.CountAsync());
    }

    [Fact]
    public async Task InvalidRegistrationAndReservedManagerEmailAreRejected()
    {
        using var connection = new SqliteConnection("Data Source=:memory:");
        await connection.OpenAsync();
        await using var db = new AgencyDbContext(new DbContextOptionsBuilder<AgencyDbContext>().UseSqlite(connection).Options);
        await db.Database.EnsureCreatedAsync();
        var controller = new AuthController(db);
        Assert.IsType<BadRequestObjectResult>(await controller.Register(Valid() with { ConfirmPassword = "Other123!" }));
        Assert.IsType<BadRequestObjectResult>(await controller.Register(Valid() with { Phone = "abc" }));
        Assert.IsType<BadRequestObjectResult>(await controller.Register(Valid() with { Password = "short", ConfirmPassword = "short" }));
        Assert.IsType<ConflictObjectResult>(await controller.Register(Valid("manager@local")));
        Assert.Equal(0, await db.Users.CountAsync());
    }
}
