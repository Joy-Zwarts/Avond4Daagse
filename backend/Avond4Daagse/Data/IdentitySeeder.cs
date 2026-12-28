using System.Reflection;
using System.Security.Claims;
using Avond4Daagse.Authorization;
using Avond4Daagse.Models;
using Avond4Daagse.Models.AuthIdentity;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Avond4Daagse.Data;

public static class IdentitySeeder
{
    private const string PermissionClaimType = "permission";

    private static readonly string[] Rollen =
    [
        "Admin",
        "Communicatiemanager",
        "Penningmeester",
        "Secretaris",
        "Voorzitter",
        "Vrijwilliger",
        "Schoolaccount"
    ];

        private static readonly Dictionary<string, string[]> RechtenPerRol = new()
        {
            ["Admin"] =
            [
                Permissions.AccountsBeheren,
                Permissions.MedewerkersaccountsBekijken,
                Permissions.MedewerkersaccountsBeheren,
                Permissions.MedewerkersaccountDetailsBekijken,
                Permissions.RollenEnRechtenBeheren,
                Permissions.DraaiboekAanpassen,
                Permissions.DraaiboekControleren,
                Permissions.DraaiboekBekijken,
                Permissions.TakenAanpassen,
                Permissions.TakenBekijkenEnEditen,
                Permissions.TakenPersoonlijkBekijkenEnAfvinken,
                Permissions.Avond4DaagsesAanpassen,
                Permissions.AvondenAanpassen,
                Permissions.RoutesAanpassen,
                Permissions.InschrijvingenAanpassen,
                Permissions.InschrijvingenBekijken,
                Permissions.InschrijvingenBetalingenAanpassen,
                Permissions.InschrijvingenBetalingenBekijken,
                Permissions.contactpersonenAanpassen,
                Permissions.contactpersonenBekijken,
                Permissions.kinderenAanpassen,
                Permissions.kinderenBekijken,
                Permissions.scholenAanpassen,
                Permissions.scholenBekijken,
                Permissions.groepenAanpassen,
                Permissions.groepenBekijken,
                Permissions.klassenAanpassen,
                Permissions.klassenBekijken,
                Permissions.schoolaccountAanpassen,
                Permissions.schoolaccountBekijken,
                Permissions.schoolaccountAanvragenBekijken,
                Permissions.schoolaccountAanvragenBeoordelen,
                Permissions.stempelkaartAanvraagAanpassen,
                Permissions.stempelkaartAanvraagBekijken,
                Permissions.nieuwsberichtenAanpassen,
                Permissions.sponsorenAanpassen,
                Permissions.ContactaanvragenBekijken,
                Permissions.ContactaanvragenStatusAanpassen,
                Permissions.contactreactiesAanpassen,
                Permissions.ContactreactiesBekijken,
                Permissions.ContactgegevensOrganisatieAanpassen,
                Permissions.FacturenAanpassen,
                Permissions.FacturenBekijken,
                Permissions.FinancieleOverzichtenAanpassen,
                Permissions.FinancieleOverzichtenBekijken,
                Permissions.financieleTransactiesBekijken,
                Permissions.financieleTransactiesAanpassen,
                Permissions.SaldoHistorieBekijken,
                Permissions.SaldoHistorieAanpassen,
                Permissions.CertificatenBekijken,
                Permissions.certificatenBeoordelen,
                Permissions.ShiftsAanpassen,
                Permissions.ShiftsBekijken
            ],

            ["Communicatiemanager"] =
            [
                Permissions.MedewerkersaccountsBekijken,
                Permissions.TakenPersoonlijkBekijkenEnAfvinken, 
                Permissions.contactpersonenBekijken,
                Permissions.nieuwsberichtenAanpassen,
                Permissions.sponsorenAanpassen,
                Permissions.ContactaanvragenBekijken,
                Permissions.ContactaanvragenStatusAanpassen,
                Permissions.contactreactiesAanpassen,
                Permissions.ContactreactiesBekijken,
                Permissions.ContactgegevensOrganisatieAanpassen
            ],

            ["Penningmeester"] =
            [
                Permissions.MedewerkersaccountsBekijken,
                Permissions.DraaiboekBekijken,
                Permissions.TakenPersoonlijkBekijkenEnAfvinken,
                Permissions.InschrijvingenBetalingenAanpassen,
                Permissions.InschrijvingenBetalingenBekijken,
                Permissions.ContactaanvragenBekijken,
                Permissions.ContactreactiesBekijken,
                Permissions.FacturenAanpassen,
                Permissions.FacturenBekijken,
                Permissions.FinancieleOverzichtenAanpassen,
                Permissions.FinancieleOverzichtenBekijken,
                Permissions.financieleTransactiesBekijken,
                Permissions.financieleTransactiesAanpassen,
                Permissions.financieleTransactiesBekijken,
                Permissions.SaldoHistorieBekijken,
                Permissions.SaldoHistorieAanpassen
            ],

            ["Secretaris"] =
            [
                Permissions.MedewerkersaccountsBekijken,
                Permissions.MedewerkersaccountDetailsBekijken,
                Permissions.DraaiboekAanpassen,
                Permissions.DraaiboekControleren,
                Permissions.DraaiboekBekijken,
                Permissions.TakenAanpassen,
                Permissions.TakenBekijkenEnEditen,
                Permissions.TakenPersoonlijkBekijkenEnAfvinken,
                Permissions.Avond4DaagsesAanpassen,
                Permissions.AvondenAanpassen,
                Permissions.RoutesAanpassen,
                Permissions.InschrijvingenAanpassen,
                Permissions.InschrijvingenBekijken,
                Permissions.InschrijvingenBetalingenAanpassen,
                Permissions.InschrijvingenBetalingenBekijken,
                Permissions.contactpersonenAanpassen,
                Permissions.contactpersonenBekijken,
                Permissions.kinderenAanpassen,
                Permissions.kinderenBekijken,
                Permissions.scholenAanpassen,
                Permissions.scholenBekijken,
                Permissions.groepenAanpassen,
                Permissions.groepenBekijken,
                Permissions.klassenAanpassen,
                Permissions.klassenBekijken,
                Permissions.schoolaccountAanpassen,
                Permissions.schoolaccountBekijken,
                Permissions.schoolaccountAanvragenBekijken,
                Permissions.schoolaccountAanvragenBeoordelen,
                Permissions.stempelkaartAanvraagAanpassen,
                Permissions.stempelkaartAanvraagBekijken,
                Permissions.ContactaanvragenBekijken,
                Permissions.ContactaanvragenStatusAanpassen,
                Permissions.ContactreactiesBekijken,
                Permissions.contactreactiesAanpassen,
                Permissions.CertificatenBekijken,
                Permissions.certificatenBeoordelen,
                Permissions.ShiftsAanpassen,
                Permissions.ShiftsBekijken
            ],

            ["Voorzitter"] =
            [
                Permissions.MedewerkersaccountsBekijken,
                Permissions.DraaiboekControleren,
                Permissions.DraaiboekBekijken,
                Permissions.TakenBekijkenEnEditen,
                Permissions.TakenPersoonlijkBekijkenEnAfvinken,
                Permissions.InschrijvingenAanpassen,
                Permissions.InschrijvingenBekijken,
                Permissions.contactpersonenBekijken,
                Permissions.kinderenBekijken,
                Permissions.scholenBekijken,
                Permissions.groepenBekijken,
                Permissions.klassenBekijken,
                Permissions.schoolaccountAanvragenBekijken,
                Permissions.stempelkaartAanvraagBekijken,
                Permissions.sponsorenAanpassen,
                Permissions.ContactaanvragenBekijken,
                Permissions.ContactreactiesBekijken,
                Permissions.FacturenBekijken,
                Permissions.financieleTransactiesBekijken,
                Permissions.financieleTransactiesBekijken,
                Permissions.SaldoHistorieBekijken,
                Permissions.CertificatenBekijken,
                Permissions.ShiftsBekijken
            ],

            ["Vrijwilliger"] =
            [
                Permissions.TakenPersoonlijkBekijkenEnAfvinken,
                Permissions.CertificatenAanpassen,
                Permissions.CertificatenBekijken,
                Permissions.ShiftsBekijken,
                Permissions.ShiftsInschrijven,
                Permissions.ShiftsPersoonlijkBekijken
            ],

            ["Schoolaccount"] =
            [
                Permissions.InschrijvingenAanpassen,
                Permissions.InschrijvingenBekijken,
                Permissions.contactpersonenAanpassen,
                Permissions.contactpersonenBekijken,    
                Permissions.kinderenAanpassen,
                Permissions.kinderenBekijken,
                Permissions.scholenAanpassen,
                Permissions.scholenBekijken,
                Permissions.groepenAanpassen,
                Permissions.groepenBekijken,
                Permissions.klassenAanpassen,
                Permissions.klassenBekijken,
                Permissions.schoolaccountAanpassen,
                Permissions.schoolaccountBekijken,
                Permissions.stempelkaartAanvraagAanpassen,
                Permissions.stempelkaartAanvraagBekijken
                
            ]
        };

        public static async Task SeedAsync(
        IServiceProvider services,
        IConfiguration configuration)
    {
        var roleManager = services.GetRequiredService<
            RoleManager<IdentityRole<Guid>>>();

        var userManager = services.GetRequiredService<UserManager<User>>();
        var context = services.GetRequiredService<Avond4DaagseDbContext>();

        foreach (var rolNaam in Rollen)
        {
            var identityRol = await roleManager.FindByNameAsync(rolNaam);

            if (identityRol is null)
            {
                var createRoleResult = await roleManager.CreateAsync(
                    new IdentityRole<Guid>(rolNaam));

                ThrowIfFailed(
                    createRoleResult,
                    $"Identity-rol '{rolNaam}' kon niet worden aangemaakt.");

                identityRol = await roleManager.FindByNameAsync(rolNaam)
                    ?? throw new InvalidOperationException(
                        $"Identity-rol '{rolNaam}' kon niet worden teruggevonden.");
            }

            var permissions = RechtenPerRol.GetValueOrDefault(rolNaam, []);

            await SeedIdentityRolePermissionsAsync(
                roleManager,
                identityRol,
                permissions);

            await SeedApplicationRolePermissionsAsync(
                context,
                rolNaam,
                permissions);
        }

        await SeedAdminAsync(
            userManager,
            context,
            configuration);
    }

    private static async Task SeedIdentityRolePermissionsAsync(
        RoleManager<IdentityRole<Guid>> roleManager,
        IdentityRole<Guid> role,
        IEnumerable<string> permissions)
    {
        var existingPermissions = (await roleManager.GetClaimsAsync(role))
            .Where(claim => claim.Type == PermissionClaimType)
            .Select(claim => claim.Value)
            .ToHashSet(StringComparer.OrdinalIgnoreCase);

        foreach (var permission in permissions.Distinct(
                     StringComparer.OrdinalIgnoreCase))
        {
            if (existingPermissions.Contains(permission))
            {
                continue;
            }

            var result = await roleManager.AddClaimAsync(
                role,
                new Claim(PermissionClaimType, permission));

            ThrowIfFailed(
                result,
                $"Permission '{permission}' kon niet aan Identity-rol '{role.Name}' worden gekoppeld.");
        }
    }

    private static async Task SeedApplicationRolePermissionsAsync(
        Avond4DaagseDbContext context,
        string rolNaam,
        IEnumerable<string> permissions)
    {
        var rol = await context.Rollen
            .SingleOrDefaultAsync(r => r.RolTitel == rolNaam);

        if (rol is null)
        {
            rol = new Rol
            {
                RolTitel = rolNaam
            };

            context.Rollen.Add(rol);
            await context.SaveChangesAsync();
        }

        foreach (var permissionNaam in permissions.Distinct(
                     StringComparer.OrdinalIgnoreCase))
        {
            var recht = await context.Rechten
                .SingleOrDefaultAsync(r => r.RechtNaam == permissionNaam);

            if (recht is null)
            {
                recht = new Recht
                {
                    RechtNaam = permissionNaam
                };

                context.Rechten.Add(recht);
                await context.SaveChangesAsync();
            }

            var koppelingBestaat = await context.RolRechten
                .AnyAsync(rr =>
                    rr.RolId == rol.RolId &&
                    rr.RechtId == recht.RechtId);

            if (!koppelingBestaat)
            {
                context.RolRechten.Add(new RolRecht
                {
                    RolId = rol.RolId,
                    RechtId = recht.RechtId
                });
            }
        }

        await context.SaveChangesAsync();
    }

    private static async Task SeedAdminAsync(
        UserManager<User> userManager,
        Avond4DaagseDbContext context,
        IConfiguration configuration)
    {
        var adminEmail = configuration["AdminSeed:Email"]
            ?? throw new InvalidOperationException(
                "AdminSeed:Email ontbreekt.");

        var adminPassword = configuration["AdminSeed:Password"]
            ?? throw new InvalidOperationException(
                "AdminSeed:Password ontbreekt.");

        var admin = await userManager.FindByEmailAsync(adminEmail);

        if (admin is null)
        {
            admin = new User
            {
                UserName = adminEmail,
                Email = adminEmail,
                EmailConfirmed = true,
                Voornaam = configuration["AdminSeed:Voornaam"] ?? "Admin",
                Achternaam = configuration["AdminSeed:Achternaam"]
                    ?? "Avond4Daagse",
                Actief = true
            };

            var createUserResult = await userManager.CreateAsync(
                admin,
                adminPassword);

            ThrowIfFailed(
                createUserResult,
                "Adminaccount kon niet worden aangemaakt.");
        }

        if (!await userManager.IsInRoleAsync(admin, "Admin"))
        {
            var addRoleResult = await userManager.AddToRoleAsync(
                admin,
                "Admin");

            ThrowIfFailed(
                addRoleResult,
                "Adminrol kon niet worden gekoppeld.");
        }

        var account = await context.Accounts
            .SingleOrDefaultAsync(a => a.IdentityUserId == admin.Id);

        if (account is null)
        {
            context.Accounts.Add(new Account
            {
                IdentityUserId = admin.Id,
                Voornaam = admin.Voornaam,
                Achternaam = admin.Achternaam,
                Emailadres = admin.Email ?? adminEmail,
                Telefoonnummer = admin.PhoneNumber ?? string.Empty,
                Geboortedatum = admin.Geboortedatum
                    ?? new DateOnly(2000, 1, 1),
                Actief = admin.Actief
            });

            await context.SaveChangesAsync();
        }
    }

    private static void ThrowIfFailed(
        IdentityResult result,
        string message)
    {
        if (result.Succeeded)
        {
            return;
        }

        var errors = string.Join(
            ", ",
            result.Errors.Select(error => error.Description));

        throw new InvalidOperationException($"{message} {errors}");
    }
}