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
        var email = input.TouristEmail.Trim().ToLowerInvariant();
        if (!await db.Users.AnyAsync(u => u.Email == email && u.Role == Roles.Tourist))
            return BadRequest("Tourist account not found");
        var (booking, error) = await bookingService.CreateAsync(input.TouristName.Trim(), email, input.TourId);
        if (booking is null) return BadRequest(error);
        return CreatedAtAction(nameof(Find), new { id = booking.Id }, ApiDtos.BookingInfo(booking));
    }

    [HttpPatch("{id:int}/status"), Authorize(Roles = Roles.Manager)]
    public async Task<IActionResult> ChangeStatus(int id, StatusInput input)
    {
        var booking = await db.Applications.Include(a => a.Tour).SingleOrDefaultAsync(a => a.Id == id);
        if (booking is null) return NotFound();
        var status = input.Status.Trim().ToUpperInvariant();
        if (!await bookingService.ChangeStatusAsync(booking, status))
            return Conflict($"Invalid transition: {booking.Status} -> {status}");
        return Ok(ApiDtos.BookingInfo(booking));
    }
}
