using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TravelAgency.Api.Data;
using TravelAgency.Api.Models;

namespace TravelAgency.Api.Controllers;

[ApiController, Route("api/travel-forms"), Authorize]
public class TravelFormsController(AgencyDbContext db) : ControllerBase
{
    private bool IsManager => User.IsInRole(Roles.Manager);

    [HttpGet]
    public async Task<IActionResult> List()
    {
        var query = db.TravelForms.AsQueryable();
        if (!IsManager) query = query.Where(x => x.TouristEmail == User.Identity!.Name);
        return Ok(await query.OrderByDescending(f => f.Id).ToListAsync());
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> Find(int id)
    {
        var form = await db.TravelForms.FindAsync(id);
        if (form is null || (!IsManager && form.TouristEmail != User.Identity!.Name)) return NotFound();
        return Ok(form);
    }

    [HttpPost, Authorize(Roles = Roles.Manager)]
    public async Task<IActionResult> Create(FormInput input)
    {
        var email = input.TouristEmail.Trim().ToLowerInvariant();
        if (!await db.Users.AnyAsync(u => u.Email == email && u.Role == Roles.Tourist))
            return BadRequest("Tourist account not found");
        var form = new TravelForm { Title = input.Title.Trim(), TouristEmail = email };
        db.TravelForms.Add(form);
        await db.SaveChangesAsync();
        return CreatedAtAction(nameof(Find), new { id = form.Id }, form);
    }

    [HttpPost("{id:int}/submit"), Authorize(Roles = Roles.Tourist)]
    public async Task<IActionResult> Submit(int id, FormAnswers answers)
    {
        var form = await db.TravelForms.SingleOrDefaultAsync(f => f.Id == id && f.TouristEmail == User.Identity!.Name);
        if (form is null) return NotFound();
        if (form.Status != FormStatuses.Sent) return Conflict("Form is not awaiting submission");
        if (!TravelFormRules.IsValidDateRange(answers.DesiredDeparture, answers.DesiredReturn))
            return BadRequest("Return date must be after departure date");
        form.Destination = answers.Destination.Trim();
        form.DesiredDeparture = answers.DesiredDeparture;
        form.DesiredReturn = answers.DesiredReturn;
        form.Travelers = answers.Travelers;
        form.Budget = answers.Budget;
        form.Notes = answers.Notes;
        form.Status = FormStatuses.Submitted;
        await db.SaveChangesAsync();
        return Ok(form);
    }

    [HttpPatch("{id:int}/review"), Authorize(Roles = Roles.Manager)]
    public async Task<IActionResult> Review(int id)
    {
        var form = await db.TravelForms.FindAsync(id);
        if (form is null) return NotFound();
        if (form.Status != FormStatuses.Submitted) return Conflict("Form must be submitted first");
        form.Status = FormStatuses.Reviewed;
        await db.SaveChangesAsync();
        return Ok(form);
    }
}
