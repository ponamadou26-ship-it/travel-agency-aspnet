using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TravelAgency.Api.Data;
using TravelAgency.Api.Models;

namespace TravelAgency.Api.Controllers;

[ApiController, Route("api/plans"), Authorize(Roles = Roles.Tourist)]
public class PlansController(AgencyDbContext db) : ControllerBase
{
    [HttpGet("me")]
    public async Task<IActionResult> MyPlan()
    {
        var email = User.Identity!.Name!;
        var items = await db.VacationPlanItems.Include(x => x.Tour).ThenInclude(x => x.Country)
            .Where(x => x.TouristEmail == email).ToListAsync();
        return Ok(new { touristEmail = email, tours = items.Select(x => ApiDtos.TourInfo(x.Tour)),
            totalPrice = items.Sum(x => x.Tour.FinalPrice) });
    }

    [HttpPost("add-tour")]
    public async Task<IActionResult> Add(PlanInput input)
    {
        var email = User.Identity!.Name!;
        if (!await db.Tours.AnyAsync(t => t.Id == input.TourId)) return NotFound("Tour not found");
        if (await db.VacationPlanItems.AnyAsync(i => i.TouristEmail == email && i.TourId == input.TourId))
            return Conflict("Tour already in plan");
        db.VacationPlanItems.Add(new VacationPlanItem { TouristEmail = email, TourId = input.TourId });
        await db.SaveChangesAsync();
        return await MyPlan();
    }

    [HttpDelete("remove-tour/{tourId:int}")]
    public async Task<IActionResult> Remove(int tourId)
    {
        var email = User.Identity!.Name!;
        var item = await db.VacationPlanItems.SingleOrDefaultAsync(x => x.TouristEmail == email && x.TourId == tourId);
        if (item is null) return NotFound();
        db.VacationPlanItems.Remove(item);
        await db.SaveChangesAsync();
        return await MyPlan();
    }
}
