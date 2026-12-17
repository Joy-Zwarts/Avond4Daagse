using System.Security.Claims;
using Avond4Daagse.Authorization;
using Avond4Daagse.Models.AuthIdentity;
using Microsoft.AspNetCore.Identity;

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
            Permissions.MedewerkersaccountsBeheren,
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
            Permissions.FacturenBekijken,
            Permissions.FinancieleOverzichtenAanpassen,
            Permissions.financieleTransactiesBekijken,
            Permissions.financieleTransactiesAanpassen,
            Permissions.financieleTransactiesBekijken,
            Permissions.SaldoHistorieBekijken,
            Permissions.SaldoHistorieAanpassen,
            Permissions.CertificatenBekijken,
            Permissions.certificatenBeoordelen,
            Permissions.ShiftsAanpassen,
            Permissions.ShiftsBekijken
        ],

        ["Communicatiemanager"] =
        [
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
            Permissions.DraaiboekBekijken,
            Permissions.TakenPersoonlijkBekijkenEnAfvinken,
            Permissions.InschrijvingenBetalingenAanpassen,
            Permissions.InschrijvingenBetalingenBekijken,
            Permissions.ContactaanvragenBekijken,
            Permissions.FacturenAanpassen,
            Permissions.FacturenBekijken,
            Permissions.FinancieleOverzichtenAanpassen,
            Permissions.financieleTransactiesBekijken,
            Permissions.financieleTransactiesAanpassen,
            Permissions.financieleTransactiesBekijken,
            Permissions.SaldoHistorieBekijken,
            Permissions.SaldoHistorieAanpassen
        ],

        ["Secretaris"] =
        [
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
            Permissions.contactreactiesAanpassen,
            Permissions.CertificatenBekijken,
            Permissions.certificatenBeoordelen,
            Permissions.ShiftsAanpassen,
            Permissions.ShiftsBekijken
        ],

        ["Voorzitter"] =
        [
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

        foreach (var rolNaam in Rollen)
        {
            var rol = await roleManager.FindByNameAsync(rolNaam);

            if (rol is null)
            {
                var createRoleResult = await roleManager.CreateAsync(
                    new IdentityRole<Guid>(rolNaam));

                ThrowIfFailed(createRoleResult,
                    $"Rol '{rolNaam}' kon niet worden aangemaakt.");

                rol = await roleManager.FindByNameAsync(rolNaam)
                    ?? throw new InvalidOperationException(
                        $"Rol '{rolNaam}' kon niet worden teruggevonden.");
            }

            await SeedRolePermissionsAsync(
                roleManager,
                rol,
                RechtenPerRol.GetValueOrDefault(rolNaam, []));
        }

        await SeedAdminAsync(userManager, configuration);
    }

    private static async Task SeedRolePermissionsAsync(
        RoleManager<IdentityRole<Guid>> roleManager,
        IdentityRole<Guid> rol,
        IEnumerable<string> permissions)
    {
        var bestaandePermissions = (await roleManager.GetClaimsAsync(rol))
            .Where(claim => claim.Type == PermissionClaimType)
            .Select(claim => claim.Value)
            .ToHashSet(StringComparer.OrdinalIgnoreCase);

        foreach (var permission in permissions.Distinct())
        {
            if (bestaandePermissions.Contains(permission))
            {
                continue;
            }

            var result = await roleManager.AddClaimAsync(
                rol,
                new Claim(PermissionClaimType, permission));

            ThrowIfFailed(result,
                $"Permission '{permission}' kon niet aan rol '{rol.Name}' worden gekoppeld.");
        }
    }

    private static async Task SeedAdminAsync(
        UserManager<User> userManager,
        IConfiguration configuration)
    {
        var adminEmail = configuration["AdminSeed:Email"]
            ?? throw new InvalidOperationException("AdminSeed:Email ontbreekt.");

        var adminPassword = configuration["AdminSeed:Password"]
            ?? throw new InvalidOperationException("AdminSeed:Password ontbreekt.");

        var admin = await userManager.FindByEmailAsync(adminEmail);

        if (admin is null)
        {
            admin = new User
            {
                UserName = adminEmail,
                Email = adminEmail,
                EmailConfirmed = true,
                Voornaam = configuration["AdminSeed:Voornaam"] ?? "Admin",
                Achternaam = configuration["AdminSeed:Achternaam"] ?? "Avond4Daagse",
                Actief = true
            };

            var createUserResult = await userManager.CreateAsync(
                admin,
                adminPassword);

            ThrowIfFailed(createUserResult,
                "Adminaccount kon niet worden aangemaakt.");
        }

        if (!await userManager.IsInRoleAsync(admin, "Admin"))
        {
            var addRoleResult = await userManager.AddToRoleAsync(admin, "Admin");
            ThrowIfFailed(addRoleResult, "Adminrol kon niet worden gekoppeld.");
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
