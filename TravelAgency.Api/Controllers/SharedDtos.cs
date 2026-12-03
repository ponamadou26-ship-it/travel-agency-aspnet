using System.ComponentModel.DataAnnotations;
using TravelAgency.Api.Models;

namespace TravelAgency.Api.Controllers;

public static class ApiDtos
{
    public static object TourInfo(Tour t) => new
    {
        t.Id, t.Name, Country = t.Country?.Name, t.CountryId,
        t.StartDate, t.EndDate, t.Price, t.FinalPrice, t.AvailableSeats,
        t.IsHotTour, t.DiscountPercent
    };
    public static object BookingInfo(BookingApplication b) => new
    {
        b.Id, b.TouristName, b.TouristEmail, b.TourId,
        TourName = b.Tour?.Name, b.Status, b.TotalPrice, b.CreatedAt, b.Travelers, b.Origin, StartDate = b.Tour?.StartDate, EndDate = b.Tour?.EndDate
    };
    public static object TicketInfo(Ticket t) => new
    {
        t.Id, t.TourId, TourName = t.Tour?.Name, t.Type,
        t.DepartureDate, t.ArrivalDate, t.Price, t.TransportCompany,
        t.DeparturePlace, t.ArrivalPlace, t.Direction, t.ServiceNumber, t.TravelClass, t.IncludedInTour
    };
}

public record TourInput(
    [Required] string Name,
    [Range(1, int.MaxValue)] int CountryId,
    DateTime StartDate,
    DateTime EndDate,
    [Range(0, 100000000)] decimal Price,
    [Range(0, 10000)] int AvailableSeats,
    bool IsHotTour,
    [Range(0, 100)] int DiscountPercent);

public record CountryInput([Required, StringLength(120)] string Name, [StringLength(500)] string Description);
public record BookingInput([Required] string TouristName, [Required, EmailAddress] string TouristEmail, int TourId, [Range(1,40)] int Travelers = 1, bool ClientRequested = false);
public record TouristBookingInput([Range(1,int.MaxValue)] int TourId, [Range(1,40)] int Travelers = 1);
public record StatusInput([Required] string Status);
public record FormInput([Required, StringLength(120)] string Title, [Required, EmailAddress] string TouristEmail, [Required, StringLength(1000)] string ManagerMessage);
public record ClarificationInput([Required, StringLength(1000)] string Message);
public record DirectOfferInput([Required, EmailAddress, StringLength(150)] string TouristEmail,
    [Range(1,int.MaxValue)] int TourId, [Range(1,40)] int Travelers,
    [StringLength(1000)] string? Message);
public record OfferInput([Range(1,int.MaxValue)] int TourId);
public record OfferDecisionInput(bool Accept, decimal? ExpectedTotal);
public record FormAnswers([Required, StringLength(120)] string Destination, DateTime DesiredDeparture, DateTime DesiredReturn,
    [Range(1, 40)] int Travelers, [Range(1, 100000000)] decimal Budget, [StringLength(1500)] string? Notes);
public record TicketInput(int TourId, [Required] string Type, DateTime DepartureDate,
    DateTime ArrivalDate, [Range(0, 100000000)] decimal Price,
    string TransportCompany, string DeparturePlace, string ArrivalPlace,
    [StringLength(20)] string? Direction = null, [StringLength(40)] string? ServiceNumber = null,
    [StringLength(40)] string? TravelClass = null, bool? IncludedInTour = null);
public record PlanInput(int TourId);
