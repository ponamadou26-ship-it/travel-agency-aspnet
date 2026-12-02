using Microsoft.EntityFrameworkCore;
using TravelAgency.Api.Data;
using TravelAgency.Api.Models;

namespace TravelAgency.Api.Services;

public class BookingService(AgencyDbContext db)
{
    // Une réservation initiale réserve immédiatement une place.
    public async Task<(BookingApplication? Booking, string? Error)> CreateAsync(string name, string email, int tourId)
    {
        var tour = await db.Tours.SingleOrDefaultAsync(t => t.Id == tourId);
        if (tour is null) return (null, "Tour not found");
        if (tour.AvailableSeats < 1) return (null, "No available seats");
        tour.AvailableSeats--;
        var item = new BookingApplication { TouristName = name, TouristEmail = email,
            TourId = tourId, TotalPrice = tour.FinalPrice, Status = BookingStatuses.Created };
        db.Applications.Add(item);
        await db.SaveChangesAsync();
        item.Tour = tour;
        return (item, null);
    }

    public async Task<bool> ChangeStatusAsync(BookingApplication item, string status)
    {
        if (!BookingRules.CanTransition(item.Status, status)) return false;
        if (status is BookingStatuses.Cancelled or BookingStatuses.Rejected)
            item.Tour.AvailableSeats++;
        item.Status = status;
        await db.SaveChangesAsync();
        return true;
    }
}
