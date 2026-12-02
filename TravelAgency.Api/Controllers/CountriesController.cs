using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TravelAgency.Api.Data;
using TravelAgency.Api.Models;

namespace TravelAgency.Api.Controllers;

[ApiController, Route("api/countries")]
public class CountriesController(AgencyDbContext db) : ControllerBase
{
    [HttpGet, AllowAnonymous]
    public async Task<IActionResult> List() => Ok(await db.Countries.OrderBy(x => x.Name).ToListAsync());

    [HttpPost, Authorize(Roles = Roles.Manager)]
    public async Task<IActionResult> Create(CountryInput input)
    {
        var name = input.Name.Trim();
        if (string.IsNullOrWhiteSpace(name)) return BadRequest("Name required");
        if (await db.Countries.AnyAsync(x => x.Name == name)) return Conflict("Country exists");
        var country = new Country { Name = name, Description = input.Description ?? "" };
        db.Countries.Add(country);
        await db.SaveChangesAsync();
        return Created($"/api/countries/{country.Id}", country);
    }
}
