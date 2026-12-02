using Microsoft.EntityFrameworkCore;
using TravelAgency.Api.Models;

namespace TravelAgency.Api.Data;

public class AgencyDbContext(DbContextOptions<AgencyDbContext> options) : DbContext(options)
{
    public DbSet<Country> Countries => Set<Country>();
    public DbSet<Tour> Tours => Set<Tour>();
    public DbSet<AgencyUser> Users => Set<AgencyUser>();
    public DbSet<BookingApplication> Applications => Set<BookingApplication>();
    public DbSet<TravelForm> TravelForms => Set<TravelForm>();
    public DbSet<Ticket> Tickets => Set<Ticket>();
    public DbSet<VacationPlanItem> VacationPlanItems => Set<VacationPlanItem>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Country>().HasIndex(x => x.Name).IsUnique();
        modelBuilder.Entity<AgencyUser>().HasIndex(x => x.Email).IsUnique();
        modelBuilder.Entity<VacationPlanItem>().HasIndex(x => new { x.TouristEmail, x.TourId }).IsUnique();
        modelBuilder.Entity<Tour>().HasOne(x => x.Country).WithMany().HasForeignKey(x => x.CountryId).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<BookingApplication>().HasOne(x => x.Tour).WithMany().HasForeignKey(x => x.TourId).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<Ticket>().HasOne(x => x.Tour).WithMany().HasForeignKey(x => x.TourId).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<VacationPlanItem>().HasOne(x => x.Tour).WithMany().HasForeignKey(x => x.TourId).OnDelete(DeleteBehavior.Restrict);
    }
}
