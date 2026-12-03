using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TravelAgency.Api.Data;
using TravelAgency.Api.Models;
using TravelAgency.Api.Services;

namespace TravelAgency.Api.Controllers;

[ApiController, Route("api/travel-forms"), Authorize]
public class TravelFormsController(AgencyDbContext db, BookingService bookingService) : ControllerBase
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
        if (string.IsNullOrWhiteSpace(input.ManagerMessage)) return BadRequest("Укажите причину отправки анкеты.");
        var email = input.TouristEmail.Trim().ToLowerInvariant();
        if (!await db.Users.AnyAsync(u => u.Email == email && u.Role == Roles.Tourist))
            return BadRequest("Tourist account not found");
        var form = new TravelForm { Title = input.Title.Trim(), TouristEmail = email, ManagerMessage = input.ManagerMessage.Trim() };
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
        if (!TravelFormRules.IsValidDateRange(answers.DesiredDeparture, answers.DesiredReturn) || answers.DesiredDeparture.Date < DateTime.UtcNow.Date)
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

    [HttpPost("personal"), Authorize(Roles = Roles.Tourist)]
    public async Task<IActionResult> Personal(FormAnswers answers)
    {
        if (!TravelFormRules.IsValidDateRange(answers.DesiredDeparture, answers.DesiredReturn) || answers.DesiredDeparture.Date < DateTime.UtcNow.Date)
            return BadRequest("Укажите будущие даты поездки и возвращения.");
        if (string.IsNullOrWhiteSpace(answers.Destination)) return BadRequest("Укажите направление.");
        var form = new TravelForm { Title = "Индивидуальный план отдыха", TouristEmail = User.Identity!.Name!,
            Destination = answers.Destination.Trim(), DesiredDeparture = answers.DesiredDeparture, DesiredReturn = answers.DesiredReturn,
            Travelers = answers.Travelers, Budget = answers.Budget, Notes = answers.Notes, Status = FormStatuses.Submitted };
        db.TravelForms.Add(form); await db.SaveChangesAsync();
        return CreatedAtAction(nameof(Find), new { id = form.Id }, form);
    }

    [HttpPost("{id:int}/clarify"), Authorize(Roles = Roles.Manager)]
    public async Task<IActionResult> Clarify(int id, ClarificationInput input)
    {
        var form = await db.TravelForms.FindAsync(id);
        if (form is null) return NotFound();
        if (form.Status != FormStatuses.Submitted && form.Status != FormStatuses.Reviewed || form.OfferDecision is "PENDING" or "ACCEPTED") return Conflict();
        form.ManagerMessage = input.Message.Trim(); form.Status = FormStatuses.Sent;
        form.ProposedTourId = null; form.OfferDecision = null;
        await db.SaveChangesAsync(); return Ok(form);
    }

    // A proposal is not a booking. Only the tourist's acceptance creates an application.
    [HttpPost("direct-offer"), Authorize(Roles = Roles.Manager)]
    public async Task<IActionResult> DirectOffer(DirectOfferInput input)
    {
        if (input.Travelers is < 1 or > 40) return BadRequest("Укажите количество туристов от 1 до 40.");
        var email = input.TouristEmail.Trim().ToLowerInvariant();
        await using var tx = await db.Database.BeginTransactionAsync();
        if (!await db.Users.AnyAsync(u => u.Email == email && u.Role == Roles.Tourist))
            return BadRequest("Турист не найден.");
        var tour = await db.Tours.FindAsync(input.TourId);
        if (tour is null || tour.StartDate.Date < DateTime.UtcNow.Date || tour.AvailableSeats < input.Travelers)
            return BadRequest("Тур недоступен.");
        if (await db.TravelForms.AnyAsync(f => f.TouristEmail == email && f.ProposedTourId == input.TourId && f.OfferDecision == "PENDING"))
            return Conflict("У туриста уже есть предложение на этот тур.");
        if (await db.Applications.AnyAsync(b => b.TouristEmail == email && b.TourId == input.TourId && b.Status != BookingStatuses.Cancelled && b.Status != BookingStatuses.Rejected))
            return Conflict("У туриста уже есть заявка на этот тур.");
        var form = new TravelForm {
            Title = "Предложение тура от DAYANA", TouristEmail = email,
            Status = FormStatuses.Reviewed, Travelers = input.Travelers,
            ManagerMessage = input.Message?.Trim(), ProposedTourId = tour.Id, OfferDecision = "PENDING"
        };
        db.TravelForms.Add(form);
        await db.SaveChangesAsync(); await tx.CommitAsync();
        return CreatedAtAction(nameof(Find), new { id = form.Id }, form);
    }

    [HttpPost("{id:int}/offer"), Authorize(Roles = Roles.Manager)]
    public async Task<IActionResult> Offer(int id, OfferInput input)
    {
        var form = await db.TravelForms.FindAsync(id);
        if (form is null) return NotFound();
        if (form.Status != FormStatuses.Reviewed || form.OfferDecision is "PENDING" or "ACCEPTED") return Conflict("Сначала проверьте анкету.");
        var tour = await db.Tours.FindAsync(input.TourId);
        if (tour is null || tour.StartDate.Date < DateTime.UtcNow.Date || tour.AvailableSeats < (form.Travelers ?? 1)) return BadRequest("Тур недоступен.");
        form.ProposedTourId = tour.Id; form.OfferDecision = "PENDING";
        await db.SaveChangesAsync(); return Ok(form);
    }

    [HttpPost("{id:int}/decision"), Authorize(Roles = Roles.Tourist)]
    public async Task<IActionResult> Decide(int id, OfferDecisionInput input)
    {
        await using var tx = await db.Database.BeginTransactionAsync();
        var email = User.Identity!.Name!;
        var form = await db.TravelForms.SingleOrDefaultAsync(f => f.Id == id && f.TouristEmail == email);
        if (form is null) return NotFound();
        if (form.OfferDecision != "PENDING" || form.ProposedTourId is null) return Conflict("Предложение уже обработано.");
        if (input.Accept)
        {
            if (!input.ExpectedTotal.HasValue) return BadRequest("Укажите стоимость предложения.");
            var user = await db.Users.SingleAsync(u => u.Email == email);
            var (booking,error) = await bookingService.CreateAsync(user.FullName,email,form.ProposedTourId.Value,form.Travelers ?? 1,true,input.ExpectedTotal, origin: "ACCEPTED_OFFER");
            if (booking is null) return BadRequest(error);
        }
        form.OfferDecision = input.Accept ? "ACCEPTED" : "DECLINED";
        await db.SaveChangesAsync(); await tx.CommitAsync(); return Ok(form);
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
