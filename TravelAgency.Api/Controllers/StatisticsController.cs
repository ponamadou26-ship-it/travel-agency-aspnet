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
    public async Task<IActionResult> Countries()
    {
        // Agrégation en mémoire pour préserver la précision des montants decimal sous SQLite.
        var data = await db.Applications.Include(x => x.Tour).ThenInclude(t => t.Country)
            .Where(x => x.Status == BookingStatuses.Confirmed).ToListAsync();
        return Ok(data.GroupBy(x => x.Tour.Country.Name)
            .Select(group => new { country = group.Key, confirmedApplications = group.Count(),
                totalAmount = group.Sum(x => x.TotalPrice) })
            .OrderBy(x => x.country));
    }
}
