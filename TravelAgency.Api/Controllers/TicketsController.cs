using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TravelAgency.Api.Data;
using TravelAgency.Api.Models;

namespace TravelAgency.Api.Controllers;

[ApiController, Route("api/tickets"), Authorize]
public class TicketsController(AgencyDbContext db) : ControllerBase
{
    private static string? ValidateTicket(TicketInput input)
    {
        if (input.Type is not ("AIRPLANE" or "TRAIN" or "BUS")) return "Выберите вид транспорта.";
        if (input.Direction is not ("OUTBOUND" or "RETURN")) return "Укажите направление: туда или обратно.";
        if (!input.IncludedInTour.HasValue) return "Укажите, входит ли билет в стоимость тура.";
        if (string.IsNullOrWhiteSpace(input.TransportCompany) || string.IsNullOrWhiteSpace(input.DeparturePlace) || string.IsNullOrWhiteSpace(input.ArrivalPlace)) return "Укажите перевозчика и маршрут.";
        if (input.DepartureDate == default || input.ArrivalDate == default || input.ArrivalDate < input.DepartureDate) return "Проверьте даты отправления и прибытия.";
        return null;
    }

    [HttpGet]
    public async Task<IActionResult> List()
    {
        var query = db.Tickets.Include(x => x.Tour).AsQueryable();
        if (User.IsInRole(Roles.Tourist))
        {
            var email = User.Identity!.Name!;
            query = query.Where(x => db.Applications.Any(a => a.TourId == x.TourId && a.TouristEmail == email && a.Status == BookingStatuses.Confirmed));
        }
        return Ok((await query.ToListAsync()).Select(ApiDtos.TicketInfo));
    }

    [HttpPost, Authorize(Roles = Roles.Manager)]
    public async Task<IActionResult> Create(TicketInput input)
    {
        var tour = await db.Tours.FindAsync(input.TourId);
        if (tour is null) return BadRequest("Unknown tour");
        if (ValidateTicket(input) is { } error) return BadRequest(error);
        var ticket = new Ticket { TourId = input.TourId, Tour = tour, Type = input.Type.Trim(),
            Price = input.Price, DepartureDate = input.DepartureDate, ArrivalDate = input.ArrivalDate,
            TransportCompany = input.TransportCompany ?? "", DeparturePlace = input.DeparturePlace ?? "",
            ArrivalPlace = input.ArrivalPlace ?? "", Direction = input.Direction, ServiceNumber = input.ServiceNumber, TravelClass = input.TravelClass, IncludedInTour = input.IncludedInTour };
        db.Tickets.Add(ticket);
        await db.SaveChangesAsync();
        return Ok(ApiDtos.TicketInfo(ticket));
    }
    [HttpDelete("{id:int}"), Authorize(Roles = Roles.Manager)]
    public async Task<IActionResult> Delete(int id)
    {
        var ticket = await db.Tickets.FindAsync(id);
        if (ticket is null) return NotFound();
        if (await db.Applications.AnyAsync(a => a.TourId == ticket.TourId && a.Status == BookingStatuses.Confirmed)) return Conflict("Билет связан с подтверждённым туром.");
        db.Tickets.Remove(ticket); await db.SaveChangesAsync(); return NoContent();
    }
    [HttpPut("{id:int}"), Authorize(Roles = Roles.Manager)]
    public async Task<IActionResult> Update(int id, TicketInput input)
    {
        var ticket = await db.Tickets.FindAsync(id);
        if (ticket is null) return NotFound();
        var tour = await db.Tours.FindAsync(input.TourId);
        if (tour is null) return BadRequest("Unknown tour");
        if (ValidateTicket(input) is { } error) return BadRequest(error);
        ticket.TourId = tour.Id; ticket.Tour = tour; ticket.Type = input.Type.Trim();
        ticket.DepartureDate = input.DepartureDate; ticket.ArrivalDate = input.ArrivalDate; ticket.Price = input.Price;
        ticket.TransportCompany = input.TransportCompany ?? ""; ticket.DeparturePlace = input.DeparturePlace ?? ""; ticket.ArrivalPlace = input.ArrivalPlace ?? "";
        ticket.Direction = input.Direction; ticket.ServiceNumber = input.ServiceNumber; ticket.TravelClass = input.TravelClass; ticket.IncludedInTour = input.IncludedInTour;
        await db.SaveChangesAsync(); return Ok(ApiDtos.TicketInfo(ticket));
    }
}
