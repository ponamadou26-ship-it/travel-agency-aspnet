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
        TourName = b.Tour?.Name, b.Status, b.TotalPrice, b.CreatedAt
    };
    public static object TicketInfo(Ticket t) => new
    {
        t.Id, t.TourId, TourName = t.Tour?.Name, t.Type,
        t.DepartureDate, t.ArrivalDate, t.Price, t.TransportCompany,
        t.DeparturePlace, t.ArrivalPlace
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

public record CountryInput([Required] string Name, string Description);
public record BookingInput([Required] string TouristName, [Required, EmailAddress] string TouristEmail, int TourId);
public record StatusInput([Required] string Status);
public record FormInput([Required] string Title, [Required, EmailAddress] string TouristEmail);
public record FormAnswers([Required] string Destination, DateTime DesiredDeparture, DateTime DesiredReturn,
    [Range(1, 40)] int Travelers, [Range(1, 100000000)] decimal Budget, string? Notes);
public record TicketInput(int TourId, [Required] string Type, DateTime DepartureDate,
    DateTime ArrivalDate, [Range(0, 100000000)] decimal Price,
    string TransportCompany, string DeparturePlace, string ArrivalPlace);
public record PlanInput(int TourId);
