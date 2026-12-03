using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TravelAgency.Api.Data;
using TravelAgency.Api.Models;
using TravelAgency.Api.Services;

namespace TravelAgency.Api.Controllers;

[ApiController, Route("api/applications"), Authorize]
public class ApplicationsController(AgencyDbContext db, BookingService bookingService) : ControllerBase
{
    private bool IsManager => User.IsInRole(Roles.Manager);

    [HttpGet]
    public async Task<IActionResult> List()
    {
        var query = db.Applications.Include(a => a.Tour).AsQueryable();
        if (!IsManager) query = query.Where(a => a.TouristEmail == User.Identity!.Name);
        return Ok((await query.OrderByDescending(a => a.Id).ToListAsync()).Select(ApiDtos.BookingInfo));
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> Find(int id)
    {
        var booking = await db.Applications.Include(a => a.Tour).SingleOrDefaultAsync(a => a.Id == id);
        if (booking is null || (!IsManager && booking.TouristEmail != User.Identity!.Name)) return NotFound();
        return Ok(ApiDtos.BookingInfo(booking));
    }

    [HttpPost, Authorize(Roles = Roles.Manager)]
    public async Task<IActionResult> Create(BookingInput input)
    {
        if (!input.ClientRequested) return BadRequest("Подтвердите, что клиент попросил оформить заявку.");
        var email = input.TouristEmail.Trim().ToLowerInvariant();
        var client = await db.Users.SingleOrDefaultAsync(u => u.Email == email && u.Role == Roles.Tourist);
        if (client is null)
            return BadRequest("Tourist account not found");
        var (booking, error) = await bookingService.CreateAsync(client.FullName, email, input.TourId, input.Travelers, true, origin: "MANAGER_REQUEST");
        if (booking is null) return BadRequest(error);
        return CreatedAtAction(nameof(Find), new { id = booking.Id }, ApiDtos.BookingInfo(booking));
    }

    [HttpPost("me"), Authorize(Roles = Roles.Tourist)]
    public async Task<IActionResult> CreateMine(TouristBookingInput input)
    {
        var email = User.Identity!.Name!;
        var user = await db.Users.SingleOrDefaultAsync(x => x.Email == email && x.Role == Roles.Tourist);
        if (user is null) return Unauthorized();
        var (booking, error) = await bookingService.CreateAsync(user.FullName, email, input.TourId, input.Travelers, true, origin: "TOURIST");
        if (booking is null) return BadRequest(error);
        return CreatedAtAction(nameof(Find), new { id = booking.Id }, ApiDtos.BookingInfo(booking));
    }

    [HttpPost("{id:int}/cancel"), Authorize(Roles = Roles.Tourist)]
    public async Task<IActionResult> CancelMine(int id)
    {
        await using var tx = await db.Database.BeginTransactionAsync();
        var email = User.Identity!.Name!;
        var booking = await db.Applications.Include(a => a.Tour).SingleOrDefaultAsync(a => a.Id == id && a.TouristEmail == email);
        if (booking is null) return NotFound();
        if (!await bookingService.ChangeStatusAsync(booking, BookingStatuses.Cancelled))
            return Conflict("Отмена возможна только до подтверждения заявки.");
        await tx.CommitAsync();
        return Ok(ApiDtos.BookingInfo(booking));
    }

    [HttpPatch("{id:int}/status"), Authorize(Roles = Roles.Manager)]
    public async Task<IActionResult> ChangeStatus(int id, StatusInput input)
    {
        await using var tx = await db.Database.BeginTransactionAsync();
        var booking = await db.Applications.Include(a => a.Tour).SingleOrDefaultAsync(a => a.Id == id);
        if (booking is null) return NotFound();
        var status = input.Status.Trim().ToUpperInvariant();
        if (!await bookingService.ChangeStatusAsync(booking, status))
            return Conflict($"Invalid transition: {booking.Status} -> {status}");
        await tx.CommitAsync();
        return Ok(ApiDtos.BookingInfo(booking));
    }
}
