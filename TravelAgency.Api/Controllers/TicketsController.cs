using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TravelAgency.Api.Data;
using TravelAgency.Api.Models;

namespace TravelAgency.Api.Controllers;

[ApiController, Route("api/tickets"), Authorize]
public class TicketsController(AgencyDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> List()
    {
        var query = db.Tickets.Include(x => x.Tour).AsQueryable();
        if (User.IsInRole(Roles.Tourist))
        {
            var email = User.Identity!.Name!;
            query = query.Where(x => db.Applications.Any(a => a.TourId == x.TourId && a.TouristEmail == email));
        }
        return Ok((await query.ToListAsync()).Select(ApiDtos.TicketInfo));
    }

    [HttpPost, Authorize(Roles = Roles.Manager)]
    public async Task<IActionResult> Create(TicketInput input)
    {
        var tour = await db.Tours.FindAsync(input.TourId);
        if (tour is null) return BadRequest("Unknown tour");
        if (input.ArrivalDate < input.DepartureDate) return BadRequest("Arrival must follow departure");
        var ticket = new Ticket { TourId = input.TourId, Tour = tour, Type = input.Type.Trim(),
            Price = input.Price, DepartureDate = input.DepartureDate, ArrivalDate = input.ArrivalDate,
            TransportCompany = input.TransportCompany ?? "", DeparturePlace = input.DeparturePlace ?? "",
            ArrivalPlace = input.ArrivalPlace ?? "" };
        db.Tickets.Add(ticket);
        await db.SaveChangesAsync();
        return Ok(ApiDtos.TicketInfo(ticket));
    }
}
