using System.Security.Claims;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using TravelAgency.Api.Controllers;
using TravelAgency.Api.Data;
using TravelAgency.Api.Models;
using TravelAgency.Api.Services;
using Xunit;

namespace TravelAgency.Tests;

public class DirectOfferTests
{
    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task TouristDecisionControlsCreationOfBooking(bool accept)
    {
        using var connection = new SqliteConnection("Data Source=:memory:");
        await connection.OpenAsync();
        await using var db = new AgencyDbContext(new DbContextOptionsBuilder<AgencyDbContext>().UseSqlite(connection).Options);
        await db.Database.EnsureCreatedAsync();
        var tour = new Tour { Name = "Test", Country = new Country { Name = "Test" }, StartDate = DateTime.UtcNow.Date.AddDays(10), EndDate = DateTime.UtcNow.Date.AddDays(15), Price = 100m, AvailableSeats = 4 };
        db.Tours.Add(tour);
        db.Users.Add(new AgencyUser { Email = "test@local", FullName = "Test", Role = Roles.Tourist });
        await db.SaveChangesAsync();
        var controller = new TravelFormsController(db, new BookingService(db));
        var input = new DirectOfferInput("test@local", tour.Id, 2, "Test");
        Assert.IsType<CreatedAtActionResult>(await controller.DirectOffer(input));
        Assert.IsType<ConflictObjectResult>(await controller.DirectOffer(input));
        Assert.Equal(0, await db.Applications.CountAsync());
        Assert.Equal(4, tour.AvailableSeats);
        var offer = await db.TravelForms.SingleAsync();
        Assert.Equal("PENDING", offer.OfferDecision);
        controller.ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext() };
        controller.HttpContext.User = new ClaimsPrincipal(new ClaimsIdentity(new[] { new Claim(ClaimTypes.Name, "other@local"), new Claim(ClaimTypes.Role, Roles.Tourist) }, "Test"));
        Assert.IsType<NotFoundResult>(await controller.Decide(offer.Id, new OfferDecisionInput(true, 200m)));
        controller.HttpContext.User = new ClaimsPrincipal(new ClaimsIdentity(new[] { new Claim(ClaimTypes.Name, "test@local"), new Claim(ClaimTypes.Role, Roles.Tourist) }, "Test"));
        Assert.IsType<OkObjectResult>(await controller.Decide(offer.Id, new OfferDecisionInput(accept, accept ? 200m : null)));
        Assert.Equal(accept ? "ACCEPTED" : "DECLINED", offer.OfferDecision);
        Assert.Equal(accept ? 2 : 4, tour.AvailableSeats);
        Assert.Equal(accept ? 1 : 0, await db.Applications.CountAsync());
        if (accept)
        {
            var booking = await db.Applications.SingleAsync();
            Assert.Equal(200m, booking.TotalPrice);
            Assert.Equal("ACCEPTED_OFFER", booking.Origin);
            Assert.Equal(BookingStatuses.Created, booking.Status);
        }
        Assert.IsType<ConflictObjectResult>(await controller.Decide(offer.Id, new OfferDecisionInput(accept, 200m)));
    }
}
