using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TravelAgency.Api.Data;

namespace TravelAgency.Api.Controllers;

[ApiController, Route("api/auth")]
public class AuthController(AgencyDbContext db) : ControllerBase
{
    [HttpGet("me"), Authorize]
    public async Task<IActionResult> Me()
    {
        var user = await db.Users.SingleOrDefaultAsync(u => u.Email == User.Identity!.Name);
        return user is null ? Unauthorized() : Ok(new { id = user.Id, login = user.Email, fullName = user.FullName, role = user.Role });
    }
}
