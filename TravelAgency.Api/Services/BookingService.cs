using Microsoft.EntityFrameworkCore;
using TravelAgency.Api.Data;
using TravelAgency.Api.Models;

namespace TravelAgency.Api.Services;

public class BookingService(AgencyDbContext db)
{
    // Une réservation initiale réserve immédiatement une place.
    public async Task<(BookingApplication? Booking, string? Error)> CreateAsync(string name, string email, int tourId, int travelers = 1, bool preventDuplicate = false, decimal? expectedTotal = null, string? origin = null)
    {
        if (travelers is < 1 or > 40) return (null, "Недопустимое количество туристов.");
        await using var tx = db.Database.CurrentTransaction is null ? await db.Database.BeginTransactionAsync() : null;
        if (preventDuplicate && await db.Applications.AnyAsync(b => b.TouristEmail == email && b.TourId == tourId && b.Status != BookingStatuses.Cancelled && b.Status != BookingStatuses.Rejected))
            return (null, "Заявка на этот тур уже существует.");
        var tour = await db.Tours.SingleOrDefaultAsync(t => t.Id == tourId);
        if (tour is null) return (null, "Tour not found");
        if (tour.StartDate.Date < DateTime.UtcNow.Date) return (null, "Дата начала тура уже прошла.");
        if (tour.AvailableSeats < travelers) return (null, "Недостаточно свободных мест.");
        if (expectedTotal.HasValue && expectedTotal.Value != tour.FinalPrice * travelers) return (null, "Цена изменилась. Обновите предложение.");
        tour.AvailableSeats -= travelers;
        var item = new BookingApplication { TouristName = name, TouristEmail = email,
            TourId = tourId, TotalPrice = tour.FinalPrice * travelers, Travelers = travelers, Origin = origin, Status = BookingStatuses.Created };
        db.Applications.Add(item);
        await db.SaveChangesAsync();
        if (tx != null) await tx.CommitAsync();
        item.Tour = tour;
        return (item, null);
    }

    public async Task<bool> ChangeStatusAsync(BookingApplication item, string status)
    {
        if (!BookingRules.CanTransition(item.Status, status)) return false;
        if (status is BookingStatuses.Cancelled or BookingStatuses.Rejected)
            item.Tour.AvailableSeats += item.Travelers;
        item.Status = status;
        await db.SaveChangesAsync();
        return true;
    }
}
