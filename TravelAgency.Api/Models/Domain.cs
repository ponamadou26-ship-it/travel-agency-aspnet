using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using System.Text.Json.Serialization;

namespace TravelAgency.Api.Models;

public static class Roles
{
    public const string Manager = "MANAGER";
    public const string Tourist = "TOURIST";
}

public static class BookingStatuses
{
    public const string Created = "CREATED";
    public const string UnderReview = "UNDER_REVIEW";
    public const string Confirmed = "CONFIRMED";
    public const string Rejected = "REJECTED";
    public const string Cancelled = "CANCELLED";
}

public static class FormStatuses
{
    public const string Sent = "SENT";
    public const string Submitted = "SUBMITTED";
    public const string Reviewed = "REVIEWED";
}

public class Country
{
    public int Id { get; set; }
    [MaxLength(120)] public string Name { get; set; } = "";
    [MaxLength(500)] public string Description { get; set; } = "";
}

public class Tour
{
    public int Id { get; set; }
    [MaxLength(150)] public string Name { get; set; } = "";
    public int CountryId { get; set; }
    [JsonIgnore] public Country Country { get; set; } = null!;
    public DateTime StartDate { get; set; }
    public DateTime EndDate { get; set; }
    public decimal Price { get; set; }
    public int AvailableSeats { get; set; }
    public bool IsHotTour { get; set; }
    public int DiscountPercent { get; set; }
    [NotMapped] public decimal FinalPrice => PriceRules.FinalPrice(Price, IsHotTour, DiscountPercent);
}

public class AgencyUser
{
    public int Id { get; set; }
    [MaxLength(150)] public string Email { get; set; } = "";
    [MaxLength(150)] public string FullName { get; set; } = "";
    [MaxLength(20)] public string Role { get; set; } = Roles.Tourist;
    [MaxLength(32)] public string Phone { get; set; } = "";
    public string PasswordHash { get; set; } = "";
}

public class BookingApplication
{
    public int Id { get; set; }
    [MaxLength(150)] public string TouristName { get; set; } = "";
    [MaxLength(150)] public string TouristEmail { get; set; } = "";
    public int TourId { get; set; }
    [JsonIgnore] public Tour Tour { get; set; } = null!;
    [MaxLength(24)] public string Status { get; set; } = BookingStatuses.Created;
    public decimal TotalPrice { get; set; }
    public int Travelers { get; set; } = 1;
    [MaxLength(24)] public string? Origin { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class TravelForm
{
    public int Id { get; set; }
    [MaxLength(120)] public string Title { get; set; } = "Travel preferences";
    [MaxLength(150)] public string TouristEmail { get; set; } = "";
    [MaxLength(24)] public string Status { get; set; } = FormStatuses.Sent;
    [MaxLength(120)] public string? Destination { get; set; }
    public DateTime? DesiredDeparture { get; set; }
    public DateTime? DesiredReturn { get; set; }
    public int? Travelers { get; set; }
    public decimal? Budget { get; set; }
    [MaxLength(1500)] public string? Notes { get; set; }
    [MaxLength(1000)] public string? ManagerMessage { get; set; }
    public int? ProposedTourId { get; set; }
    [MaxLength(24)] public string? OfferDecision { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class Ticket
{
    public int Id { get; set; }
    public int TourId { get; set; }
    [JsonIgnore] public Tour Tour { get; set; } = null!;
    [MaxLength(30)] public string Type { get; set; } = "AIRPLANE";
    [MaxLength(20)] public string? Direction { get; set; }
    [MaxLength(40)] public string? ServiceNumber { get; set; }
    [MaxLength(40)] public string? TravelClass { get; set; }
    public bool? IncludedInTour { get; set; }
    public DateTime DepartureDate { get; set; }
    public DateTime ArrivalDate { get; set; }
    public decimal Price { get; set; }
    [MaxLength(150)] public string TransportCompany { get; set; } = "";
    [MaxLength(150)] public string DeparturePlace { get; set; } = "";
    [MaxLength(150)] public string ArrivalPlace { get; set; } = "";
}

public class VacationPlanItem
{
    public int Id { get; set; }
    [MaxLength(150)] public string TouristEmail { get; set; } = "";
    public int TourId { get; set; }
    [JsonIgnore] public Tour Tour { get; set; } = null!;
}

public static class PriceRules
{
    // Calculer une réduction avec un montant décimal exact.
    public static decimal FinalPrice(decimal price, bool hot, int discount)
    {
        if (price < 0 || discount is < 0 or > 100)
            throw new ArgumentOutOfRangeException(nameof(discount));
        return decimal.Round(price * (hot ? (100 - discount) : 100) / 100m, 2,
            MidpointRounding.AwayFromZero);
    }
}

public static class TravelFormRules
{
    // La date de retour doit être strictement postérieure à la date de départ.
    public static bool IsValidDateRange(DateTime departure, DateTime returnDate) =>
        departure != default && returnDate != default && returnDate.Date > departure.Date;
}

public static class BookingRules
{
    public static bool CanTransition(string current, string next) => (current, next) switch
    {
        (BookingStatuses.Created, BookingStatuses.UnderReview) => true,
        (BookingStatuses.Created, BookingStatuses.Cancelled) => true,
        (BookingStatuses.UnderReview, BookingStatuses.Confirmed) => true,
        (BookingStatuses.UnderReview, BookingStatuses.Rejected) => true,
        (BookingStatuses.UnderReview, BookingStatuses.Cancelled) => true,
        _ => false
    };
}
