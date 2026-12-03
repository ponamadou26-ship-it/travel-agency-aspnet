using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TravelAgency.Api.Data;
using TravelAgency.Api.Models;

namespace TravelAgency.Api.Controllers;

[ApiController, Route("api/statistics"), Authorize(Roles = Roles.Manager)]
public class StatisticsController(AgencyDbContext db) : ControllerBase
{
    [HttpGet("countries")]
    public async Task<IActionResult> Countries([FromQuery] DateTime? from, [FromQuery] DateTime? to)
    {
        // Agrégation en mémoire pour préserver la précision des montants decimal sous SQLite.
        if (from.HasValue && to.HasValue && from.Value.Date > to.Value.Date) return BadRequest("Некорректный период.");
        var query = db.Applications.Include(x => x.Tour).ThenInclude(t => t.Country)
            .Where(x => x.Status == BookingStatuses.Confirmed);
        if (from.HasValue) query = query.Where(x => x.CreatedAt >= from.Value.Date);
        if (to.HasValue) query = query.Where(x => x.CreatedAt < to.Value.Date.AddDays(1));
        var data = await query.ToListAsync();
        return Ok(data.GroupBy(x => x.Tour.Country.Name)
            .Select(group => new { country = group.Key, confirmedApplications = group.Count(),
                totalAmount = group.Sum(x => x.TotalPrice) })
            .OrderBy(x => x.country));
    }
}
