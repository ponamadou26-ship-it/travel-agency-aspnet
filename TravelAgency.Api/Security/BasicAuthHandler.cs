using System.Net.Http.Headers;
using System.Security.Claims;
using System.Text;
using System.Text.Encodings.Web;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using TravelAgency.Api.Data;
using TravelAgency.Api.Models;

namespace TravelAgency.Api.Security;

// Authentification Basic réservée à cette démonstration locale avec HTTPS.
public class BasicAuthHandler(
    IOptionsMonitor<AuthenticationSchemeOptions> options,
    ILoggerFactory logger,
    UrlEncoder encoder,
    AgencyDbContext db)
    : AuthenticationHandler<AuthenticationSchemeOptions>(options, logger, encoder)
{
    protected override async Task<AuthenticateResult> HandleAuthenticateAsync()
    {
        string header = Request.Headers.Authorization.ToString();
        if (!AuthenticationHeaderValue.TryParse(header, out var parsed) ||
            !string.Equals(parsed.Scheme, "Basic", StringComparison.OrdinalIgnoreCase) ||
            string.IsNullOrWhiteSpace(parsed.Parameter))
            return AuthenticateResult.NoResult();
        string raw;
        try { raw = Encoding.UTF8.GetString(Convert.FromBase64String(parsed.Parameter)); }
        catch (FormatException) { return AuthenticateResult.Fail("Invalid credentials encoding"); }
        int separator = raw.IndexOf(':');
        if (separator <= 0) return AuthenticateResult.Fail("Invalid credentials");
        string email = raw[..separator].Trim().ToLowerInvariant();
        string password = raw[(separator + 1)..];
        var user = await db.Users.SingleOrDefaultAsync(x => x.Email == email);
        if (user is null) return AuthenticateResult.Fail("Invalid credentials");
        var hashCheck = new PasswordHasher<AgencyUser>()
            .VerifyHashedPassword(user, user.PasswordHash, password);
        if (hashCheck == PasswordVerificationResult.Failed)
            return AuthenticateResult.Fail("Invalid credentials");
        var claims = new[]
        {
            new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new Claim(ClaimTypes.Name, user.Email),
            new Claim(ClaimTypes.Role, user.Role)
        };
        var principal = new ClaimsPrincipal(new ClaimsIdentity(claims, Scheme.Name));
        return AuthenticateResult.Success(new AuthenticationTicket(principal, Scheme.Name));
    }

    // Une reponse 401 JSON evite la fenetre native de connexion du navigateur.
    protected override Task HandleChallengeAsync(AuthenticationProperties properties)
    {
        Response.StatusCode = StatusCodes.Status401Unauthorized;
        Response.ContentType = "application/json; charset=utf-8";
        return Response.WriteAsync("{\"message\":\"Invalid or missing credentials\"}");
    }
}
