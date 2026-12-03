using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TravelAgency.Api.Data;
using TravelAgency.Api.Models;

namespace TravelAgency.Api.Controllers;

[ApiController, Route("api/tours")]
public class ToursController(AgencyDbContext db) : ControllerBase
{
    [HttpGet, AllowAnonymous]
    public async Task<IActionResult> List() => Ok((await db.Tours.Include(t => t.Country).OrderBy(t => t.Id).ToListAsync()).Select(ApiDtos.TourInfo));

    [HttpGet("{id:int}"), AllowAnonymous]
    public async Task<IActionResult> Find(int id)
    {
        var tour = await db.Tours.Include(t => t.Country).SingleOrDefaultAsync(t => t.Id == id);
        return tour is null ? NotFound() : Ok(ApiDtos.TourInfo(tour));
    }

    [HttpPost, Authorize(Roles = Roles.Manager)]
    public async Task<IActionResult> Create(TourInput input)
    {
        if (!await db.Countries.AnyAsync(c => c.Id == input.CountryId)) return BadRequest("Unknown country");
        if (input.EndDate <= input.StartDate) return BadRequest("End date must follow start date");
        var tour = new Tour { Name = input.Name.Trim(), CountryId = input.CountryId,
            StartDate = input.StartDate, EndDate = input.EndDate, Price = input.Price,
            AvailableSeats = input.AvailableSeats, IsHotTour = input.IsHotTour,
            DiscountPercent = input.DiscountPercent };
        db.Tours.Add(tour);
        await db.SaveChangesAsync();
        await db.Entry(tour).Reference(t => t.Country).LoadAsync();
        return CreatedAtAction(nameof(Find), new { id = tour.Id }, ApiDtos.TourInfo(tour));
    }

    [HttpPut("{id:int}"), Authorize(Roles = Roles.Manager)]
    public async Task<IActionResult> Update(int id, TourInput input)
    {
        var tour = await db.Tours.Include(x => x.Country).SingleOrDefaultAsync(x => x.Id == id);
        if (tour is null) return NotFound();
        if (!await db.Countries.AnyAsync(c => c.Id == input.CountryId)) return BadRequest("Unknown country");
        if (input.EndDate <= input.StartDate) return BadRequest("End date must follow start date");
        tour.Name = input.Name.Trim(); tour.CountryId = input.CountryId;
        tour.StartDate = input.StartDate; tour.EndDate = input.EndDate;
        tour.Price = input.Price; tour.AvailableSeats = input.AvailableSeats;
        tour.IsHotTour = input.IsHotTour; tour.DiscountPercent = input.DiscountPercent;
        await db.SaveChangesAsync();
        await db.Entry(tour).Reference(t => t.Country).LoadAsync();
        return Ok(ApiDtos.TourInfo(tour));
    }

    [HttpDelete("{id:int}"), Authorize(Roles = Roles.Manager)]
    public async Task<IActionResult> Delete(int id)
    {
        var tour = await db.Tours.FindAsync(id);
        if (tour is null) return NotFound();
        if (await db.Applications.AnyAsync(a => a.TourId == id) ||
            await db.Tickets.AnyAsync(a => a.TourId == id) ||
            await db.VacationPlanItems.AnyAsync(a => a.TourId == id) ||
            await db.TravelForms.AnyAsync(a => a.ProposedTourId == id && a.OfferDecision == "PENDING"))
            return Conflict("Tour is referenced by bookings, tickets or plans");
        db.Tours.Remove(tour);
        await db.SaveChangesAsync();
        return NoContent();
    }
}
