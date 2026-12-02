using TravelAgency.Api.Models;
using Xunit;

namespace TravelAgency.Tests;

public class RulesTests
{
    [Fact] public void ValidTravelFormDatesAreAccepted() =>
        Assert.True(TravelFormRules.IsValidDateRange(new DateTime(2026, 12, 1), new DateTime(2026, 12, 9)));
    [Fact] public void ReturnBeforeDepartureIsRejected() =>
        Assert.False(TravelFormRules.IsValidDateRange(new DateTime(2026, 12, 9), new DateTime(2026, 12, 1)));
    [Fact] public void SameDayReturnIsRejected() =>
        Assert.False(TravelFormRules.IsValidDateRange(new DateTime(2026, 12, 1), new DateTime(2026, 12, 1)));
    [Fact] public void RegularTourHasFullPrice() => Assert.Equal(900m, PriceRules.FinalPrice(900m, false, 0));
    [Fact] public void IstanbulHotTourHasTwentyPercentDiscount() => Assert.Equal(640m, PriceRules.FinalPrice(800m, true, 20));
    [Fact] public void DubaiTourHasTenPercentDiscount() => Assert.Equal(1080m, PriceRules.FinalPrice(1200m, true, 10));
    [Fact] public void TourRejectsInvalidDiscount() => Assert.Throws<ArgumentOutOfRangeException>(() => PriceRules.FinalPrice(100m, true, 110));
    [Fact] public void TourRejectsNegativePrice() => Assert.Throws<ArgumentOutOfRangeException>(() => PriceRules.FinalPrice(-1m, false, 0));
    [Fact] public void NewBookingCanEnterReview() => Assert.True(BookingRules.CanTransition(BookingStatuses.Created, BookingStatuses.UnderReview));
    [Fact] public void BookingReviewCanBeConfirmed() => Assert.True(BookingRules.CanTransition(BookingStatuses.UnderReview, BookingStatuses.Confirmed));
    [Fact] public void NewBookingCannotBeConfirmedImmediately() => Assert.False(BookingRules.CanTransition(BookingStatuses.Created, BookingStatuses.Confirmed));
    [Fact] public void ConfirmedBookingCannotReturnToReview() => Assert.False(BookingRules.CanTransition(BookingStatuses.Confirmed, BookingStatuses.UnderReview));
    [Fact] public void ReviewedBookingCanBeRejected() => Assert.True(BookingRules.CanTransition(BookingStatuses.UnderReview, BookingStatuses.Rejected));
}
