using Avond4Daagse.Models;
using Avond4Daagse.Models.AuthIdentity;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace Avond4Daagse.Data;

public class Avond4DaagseDbContext
    : IdentityDbContext<User, IdentityRole<Guid>, Guid>
{
    public Avond4DaagseDbContext(
        DbContextOptions<Avond4DaagseDbContext> options)
        : base(options)
    {
    }

    public DbSet<Avond4Daagse.Models.Avond4Daagse> Avond4Daagses { get; set; }
    public DbSet<Avond> Avonden { get; set; }
    public DbSet<Routes> Routes { get; set; }
    public DbSet<AvondRoute> AvondRoutes { get; set; }
    public DbSet<Voorziening> Voorzieningen { get; set; }
    public DbSet<RouteVoorziening> RouteVoorzieningen { get; set; }

    public DbSet<Contactpersoon> Contactpersonen { get; set; }
    public DbSet<School> Scholen { get; set; }
    public DbSet<Groep> Groepen { get; set; }
    public DbSet<Klas> Klassen { get; set; }
    public DbSet<Kind> Kinderen { get; set; }

    public DbSet<Account> Accounts { get; set; }
    public DbSet<Medewerkersaccount> Medewerkersaccounts { get; set; }
    public DbSet<Schoolaccount> Schoolaccounts { get; set; }
    public DbSet<SchoolaccountAanvraag> SchoolaccountAanvragen { get; set; }

    public DbSet<Rol> Rollen { get; set; }
    public DbSet<Recht> Rechten { get; set; }
    public DbSet<MedewerkersaccountRol> MedewerkersaccountRollen { get; set; }
    public DbSet<RolRecht> RolRechten { get; set; }

    public DbSet<Inschrijving> Inschrijvingen { get; set; }
    public DbSet<InschrijvingKind> InschrijvingKinderen { get; set; }
    public DbSet<Betaling> Betalingen { get; set; }

    public DbSet<Contactaanvraag> Contactaanvragen { get; set; }
    public DbSet<Contactreactie> Contactreacties { get; set; }

    public DbSet<Activiteit> Activiteiten { get; set; }
    public DbSet<ActiviteitToewijzing> ActiviteitToewijzingen { get; set; }
    public DbSet<Taak> Taken { get; set; }
    public DbSet<Certificaat> Certificaten { get; set; }

    public DbSet<Nieuwsbericht> Nieuwsberichten { get; set; }
    public DbSet<Sponsor> Sponsoren { get; set; }

    public DbSet<FinancieelOverzicht> FinancieleOverzichten { get; set; }
    public DbSet<Factuur> Facturen { get; set; }
    public DbSet<FinancieleTransactie> FinancieleTransacties { get; set; }
    public DbSet<SaldoHistorie> SaldoHistorie { get; set; }
    public DbSet<ContactgegevensOrganisatie> ContactgegevensOrganisaties { get; set; }

    public DbSet<StempelkaartAanvraag> StempelkaartAanvragen { get; set; }

    public DbSet<Tussenstop> Tussenstops { get; set; }

    public DbSet<Shift> Shifts { get; set; }
    public DbSet<ShiftAanmelding> ShiftAanmeldingen { get; set; }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<Routes>()
            .HasKey(route => route.RouteId);

        modelBuilder.Entity<AvondRoute>()
            .HasKey(avondRoute => new
            {
                avondRoute.AvondId,
                avondRoute.RouteId
            });

        modelBuilder.Entity<RouteVoorziening>()
            .HasKey(rv => new
            {
                rv.RouteId,
                rv.VoorzieningId
            });

        modelBuilder.Entity<Medewerkersaccount>()
            .HasKey(m => m.AccountId);

        modelBuilder.Entity<Medewerkersaccount>()
            .HasOne(m => m.Account)
            .WithOne(a => a.Medewerkersaccount)
            .HasForeignKey<Medewerkersaccount>(m => m.AccountId)
            .OnDelete(DeleteBehavior.Cascade)
            .IsRequired();

        modelBuilder.Entity<Schoolaccount>()
            .HasKey(s => s.SchoolaccountId);

        modelBuilder.Entity<Schoolaccount>()
            .HasOne(s => s.Account)
            .WithOne(a => a.Schoolaccount)
            .HasForeignKey<Schoolaccount>(s => s.AccountId)
            .OnDelete(DeleteBehavior.Cascade)
            .IsRequired();

        modelBuilder.Entity<Schoolaccount>()
            .HasOne(s => s.School)
            .WithOne()
            .HasForeignKey<Schoolaccount>(s => s.SchoolId)
            .OnDelete(DeleteBehavior.Restrict)
            .IsRequired();

        modelBuilder.Entity<Schoolaccount>()
            .HasIndex(s => s.AccountId)
            .IsUnique();

        modelBuilder.Entity<Schoolaccount>()
            .HasIndex(s => s.SchoolId)
            .IsUnique();

        modelBuilder.Entity<SchoolaccountAanvraag>()
            .HasKey(a => a.AanvraagId);

        modelBuilder.Entity<SchoolaccountAanvraag>()
            .HasOne(a => a.Schoolaccount)
            .WithMany()
            .HasForeignKey(a => a.SchoolaccountId);   

        modelBuilder.Entity<Rol>()
            .HasKey(r => r.RolId);

        modelBuilder.Entity<Recht>()
            .HasKey(r => r.RechtId);

        modelBuilder.Entity<MedewerkersaccountRol>()
            .HasKey(mr => new
            {
                mr.AccountId,
                mr.RolId
            });

        modelBuilder.Entity<MedewerkersaccountRol>()
            .HasOne(mr => mr.Medewerkersaccount)
            .WithMany(m => m.Rollen)
            .HasForeignKey(mr => mr.AccountId)
            .OnDelete(DeleteBehavior.Cascade);

        modelBuilder.Entity<MedewerkersaccountRol>()
            .HasOne(mr => mr.Rol)
            .WithMany(r => r.MedewerkersaccountRollen)
            .HasForeignKey(mr => mr.RolId)
            .OnDelete(DeleteBehavior.Restrict);

        modelBuilder.Entity<RolRecht>()
            .HasKey(rr => new
            {
                rr.RolId,
                rr.RechtId
            });

        modelBuilder.Entity<RolRecht>()
            .HasOne(rr => rr.Rol)
            .WithMany(r => r.RolRechten)
            .HasForeignKey(rr => rr.RolId);

        modelBuilder.Entity<RolRecht>()
            .HasOne(rr => rr.Recht)
            .WithMany(r => r.RolRechten)
            .HasForeignKey(rr => rr.RechtId);    

        modelBuilder.Entity<InschrijvingKind>()
            .HasKey(ik => new
            {
                ik.InschrijvingId,
                ik.KindId
            });

        modelBuilder.Entity<InschrijvingKind>()
            .HasOne(ik => ik.Inschrijving)
            .WithMany(i => i.Kinderen)
            .HasForeignKey(ik => ik.InschrijvingId);

        modelBuilder.Entity<InschrijvingKind>()
            .HasOne(ik => ik.Kind)
            .WithMany()
            .HasForeignKey(ik => ik.KindId);

        modelBuilder.Entity<Inschrijving>()
            .HasOne(i => i.Betaling)
            .WithOne(b => b.Inschrijving)
            .HasForeignKey<Betaling>(b => b.InschrijvingId);

        modelBuilder.Entity<Betaling>()
            .HasIndex(b => b.InschrijvingId)
            .IsUnique();

        modelBuilder.Entity<Inschrijving>()
            .HasOne(i => i.Avond4Daagse)
            .WithMany()
            .HasForeignKey(i => i.Avond4DaagseId);

        modelBuilder.Entity<Inschrijving>()
            .HasOne(i => i.Contactpersoon)
            .WithMany()
            .HasForeignKey(i => i.ContactpersoonId)
            .IsRequired(false);

        modelBuilder.Entity<Inschrijving>()
            .HasOne(i => i.Schoolaccount)
            .WithMany()
            .HasForeignKey(i => i.SchoolaccountId)
            .IsRequired(false);    

        modelBuilder.Entity<Contactaanvraag>()
            .HasKey(c => c.ContactaanvraagId);

        modelBuilder.Entity<Contactreactie>()
            .HasKey(c => c.ContactreactieId);

        modelBuilder.Entity<Contactreactie>()
            .HasOne(c => c.Contactaanvraag)
            .WithMany(a => a.Reacties)
            .HasForeignKey(c => c.ContactaanvraagId);

        modelBuilder.Entity<Contactreactie>()
            .HasOne(c => c.Medewerkersaccount)
            .WithMany()
            .HasForeignKey(c => c.MedewerkersaccountId);    

        modelBuilder.Entity<Activiteit>()
            .HasKey(a => a.ActiviteitId);

        modelBuilder.Entity<ActiviteitToewijzing>()
            .HasKey(at => new
            {
                at.ActiviteitId,
                at.MedewerkersaccountId
            });

        modelBuilder.Entity<ActiviteitToewijzing>()
            .HasOne(at => at.Activiteit)
            .WithMany(a => a.Toewijzingen)
            .HasForeignKey(at => at.ActiviteitId);

        modelBuilder.Entity<ActiviteitToewijzing>()
            .HasOne(at => at.Medewerkersaccount)
            .WithMany()
            .HasForeignKey(at => at.MedewerkersaccountId)
            .OnDelete(DeleteBehavior.Cascade);

        modelBuilder.Entity<Taak>()
            .HasKey(t => t.TaakId);

        modelBuilder.Entity<Taak>()
            .HasOne(t => t.Medewerkersaccount)
            .WithMany()
            .HasForeignKey(t => t.MedewerkersaccountId)
            .IsRequired();

        modelBuilder.Entity<Certificaat>()
            .HasKey(c => c.CertificaatId);

        modelBuilder.Entity<Certificaat>()
            .HasOne(c => c.Medewerkersaccount)
            .WithMany()
            .HasForeignKey(c => c.MedewerkersaccountId)
            .IsRequired();

        modelBuilder.Entity<Certificaat>()
            .HasOne(c => c.Beoordelaar)
            .WithMany()
            .HasForeignKey(c => c.BeoordeeldDoor)
            .IsRequired(false);

        modelBuilder.Entity<Nieuwsbericht>()
            .HasKey(n => n.NieuwsberichtId);

        modelBuilder.Entity<Sponsor>()
            .HasKey(s => s.SponsorId);

        modelBuilder.Entity<ContactgegevensOrganisatie>()
            .HasKey(c => c.ContactgegevensId);
            
        modelBuilder.Entity<Nieuwsbericht>()
            .HasOne<Medewerkersaccount>()
            .WithMany()
            .HasForeignKey(n => n.MedewerkersaccountId)
            .IsRequired();

        modelBuilder.Entity<FinancieelOverzicht>()
            .HasKey(f => f.OverzichtId);

        modelBuilder.Entity<Factuur>()
            .HasKey(f => f.FactuurId);

        modelBuilder.Entity<Factuur>()
            .HasOne(f => f.FinancieelOverzicht)
            .WithMany(o => o.Facturen)
            .HasForeignKey(f => f.OverzichtId);

        modelBuilder.Entity<Factuur>()
            .HasOne(f => f.Medewerkersaccount)
            .WithMany()
            .HasForeignKey(f => f.MedewerkersaccountId);

        modelBuilder.Entity<FinancieleTransactie>()
            .HasKey(t => t.TransactieId);

        modelBuilder.Entity<FinancieleTransactie>()
            .HasOne(t => t.FinancieelOverzicht)
            .WithMany(o => o.Transacties)
            .HasForeignKey(t => t.OverzichtId);

        modelBuilder.Entity<FinancieleTransactie>()
            .HasOne(t => t.Medewerkersaccount)
            .WithMany()
            .HasForeignKey(t => t.MedewerkersaccountId);

        modelBuilder.Entity<FinancieleTransactie>()
            .HasOne(t => t.Betaling)
            .WithOne(b => b.FinancieleTransactie)
            .HasForeignKey<FinancieleTransactie>(t => t.BetalingId)
            .IsRequired(false);

        modelBuilder.Entity<FinancieleTransactie>()
            .HasIndex(t => t.BetalingId)
            .IsUnique();

        modelBuilder.Entity<SaldoHistorie>()
            .HasKey(s => s.SaldoHistorieId);

        modelBuilder.Entity<SaldoHistorie>()
            .HasOne(s => s.FinancieelOverzicht)
            .WithMany(o => o.Saldohistorie)
            .HasForeignKey(s => s.OverzichtId);

        modelBuilder.Entity<StempelkaartAanvraag>()
            .HasKey(s => s.AanvraagId);

        modelBuilder.Entity<StempelkaartAanvraag>()
            .HasOne(s => s.Schoolaccount)
            .WithMany()
            .HasForeignKey(s => s.SchoolaccountId)
            .IsRequired();

        modelBuilder.Entity<Tussenstop>()
            .HasKey(t => t.TussenstopId);

        modelBuilder.Entity<Tussenstop>()
            .HasOne(t => t.Route)
            .WithMany(r => r.Tussenstops)
            .HasForeignKey(t => t.RouteId)
            .IsRequired();

        modelBuilder.Entity<Tussenstop>()
            .HasIndex(t => new
            {
                t.RouteId,
                t.Volgorde
            })
            .IsUnique();

        modelBuilder.Entity<Shift>()
            .HasKey(s => s.ShiftId);

        modelBuilder.Entity<ShiftAanmelding>()
            .HasKey(sa => new
            {
                sa.ShiftId,
                sa.MedewerkersaccountId
            });

        modelBuilder.Entity<ShiftAanmelding>()
            .HasOne(sa => sa.Shift)
            .WithMany(s => s.Aanmeldingen)
            .HasForeignKey(sa => sa.ShiftId)
            .IsRequired();

        modelBuilder.Entity<ShiftAanmelding>()
            .HasOne(sa => sa.Medewerkersaccount)
            .WithMany()
            .HasForeignKey(sa => sa.MedewerkersaccountId)
            .OnDelete(DeleteBehavior.Cascade);

        modelBuilder.Entity<Account>()
            .HasOne(a => a.IdentityUser)
            .WithOne()
            .HasForeignKey<Account>(a => a.IdentityUserId)
            .OnDelete(DeleteBehavior.Cascade)
            .IsRequired();

        modelBuilder.Entity<Account>()
            .HasIndex(a => a.IdentityUserId)
            .IsUnique();

        modelBuilder.Entity<Taak>()
            .Property(t => t.DatumDeadline)
            .HasColumnType("date");

        modelBuilder.Entity<Taak>()
            .Property(t => t.DatumAanmaak)
            .HasColumnType("timestamp with time zone");
    }
}

