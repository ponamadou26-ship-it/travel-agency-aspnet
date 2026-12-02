using Microsoft.AspNetCore.Authentication;
using Microsoft.EntityFrameworkCore;
using TravelAgency.Api.Data;
using TravelAgency.Api.Security;
using TravelAgency.Api.Services;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddControllers();
var dbPath = Path.Combine(builder.Environment.ContentRootPath, "travelagency-aspnet.db");
builder.Services.AddDbContext<AgencyDbContext>(options =>
    options.UseSqlite($"Data Source={dbPath}"));
builder.Services.AddScoped<BookingService>();
builder.Services.AddAuthentication("Basic")
    .AddScheme<AuthenticationSchemeOptions, BasicAuthHandler>("Basic", _ => { });
builder.Services.AddAuthorization();
var app = builder.Build();
app.UseHttpsRedirection();
app.UseDefaultFiles();
app.UseStaticFiles();
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();
app.MapGet("/api/health", () => Results.Ok(new { system = "Travel Agency", status = "UP", technology = "ASP.NET Core 10" }));
app.MapGet("/", () => Results.Redirect("/index.html"));
await SeedData.InitializeAsync(app.Services, app.Environment);
app.Run();
