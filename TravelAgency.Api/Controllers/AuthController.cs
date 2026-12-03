using System.ComponentModel.DataAnnotations;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.Data.Sqlite;
using TravelAgency.Api.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TravelAgency.Api.Data;

namespace TravelAgency.Api.Controllers;

[ApiController, Route("api/auth")]
public class AuthController(AgencyDbContext db) : ControllerBase
{
    [HttpPost("register"), AllowAnonymous]
    public async Task<IActionResult> Register(RegisterTouristInput input)
    {
        var name = (input.FullName ?? "").Trim();
        var email = (input.Email ?? "").Trim().ToLowerInvariant();
        var phone = (input.Phone ?? "").Trim();
        var password = input.Password ?? "";
        if (name.Length is < 2 or > 150)
            return BadRequest(new { message = "Укажите имя и фамилию (от 2 до 150 символов)." });
        if (email.Length is < 3 or > 150 || !new EmailAddressAttribute().IsValid(email) || email.Contains(':') || email.Any(char.IsWhiteSpace))
            return BadRequest(new { message = "Укажите корректную электронную почту." });
        if (phone.Length > 32 || !Regex.IsMatch(phone, @"^\+?[0-9 ()-]+$") || phone.Count(c => c >= '0' && c <= '9') is < 7 or > 15)
            return BadRequest(new { message = "Укажите телефон (от 7 до 15 цифр)." });
        if (password.Length is < 8 or > 128 || string.IsNullOrWhiteSpace(password))
            return BadRequest(new { message = "Пароль должен содержать от 8 до 128 символов." });
        if (password != input.ConfirmPassword)
            return BadRequest(new { message = "Пароли не совпадают." });
        if (email is "manager@local" or "manager@travelagency.local" or "tourist@local" or "tourist@travelagency.local" ||
            await db.Users.AnyAsync(x => x.Email == email))
            return Conflict(new { message = "Этот адрес уже занят. Войдите в существующий аккаунт." });

        var user = new AgencyUser { FullName = name, Email = email, Phone = phone, Role = Roles.Tourist };
        user.PasswordHash = new PasswordHasher<AgencyUser>().HashPassword(user, password);
        db.Users.Add(user);
        try { await db.SaveChangesAsync(); }
        catch (DbUpdateException ex) when (ex.InnerException is SqliteException { SqliteExtendedErrorCode: 2067 })
        {
            return Conflict(new { message = "Этот адрес уже занят." });
        }
        return StatusCode(201, new { id = user.Id, login = user.Email, fullName = user.FullName, role = user.Role });
    }

    [HttpGet("tourists"), Authorize(Roles = Roles.Manager)]
    public async Task<IActionResult> Tourists() => Ok(await db.Users.AsNoTracking()
        .Where(x => x.Role == Roles.Tourist).OrderBy(x => x.FullName)
        .Select(x => new { x.Id, x.FullName, x.Email, x.Phone }).ToListAsync());

    [HttpGet("me"), Authorize]
    public async Task<IActionResult> Me()
    {
        var user = await db.Users.SingleOrDefaultAsync(u => u.Email == User.Identity!.Name);
        return user is null ? Unauthorized() : Ok(new { id = user.Id, login = user.Email, fullName = user.FullName, role = user.Role });
    }
}

public record RegisterTouristInput(string? FullName, string? Email, string? Phone, string? Password, string? ConfirmPassword);
