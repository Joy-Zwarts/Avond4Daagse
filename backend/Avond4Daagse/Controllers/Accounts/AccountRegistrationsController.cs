using Avond4Daagse.Data;
using Avond4Daagse.Models;
using Avond4Daagse.Models.AuthIdentity;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Avond4Daagse.Controllers;

[ApiController]
[Route("api/account-registrations")]
public class AccountRegistrationsController : ControllerBase
{
    private readonly UserManager<User> _userManager;
    private readonly RoleManager<IdentityRole<Guid>> _roleManager;
    private readonly Avond4DaagseDbContext _context;

    public AccountRegistrationsController(
        UserManager<User> userManager,
        RoleManager<IdentityRole<Guid>> roleManager,
        Avond4DaagseDbContext context)
    {
        _userManager = userManager;
        _roleManager = roleManager;
        _context = context;
    }

    [HttpPost]
    public async Task<IActionResult> Register(
        [FromBody] RegisterAccountRequest request)
    {
        var email = request.Emailadres.Trim().ToLowerInvariant();

        if (await _userManager.FindByEmailAsync(email) is not null)
        {
            return Conflict("Dit e-mailadres is al in gebruik.");
        }

        await using var transaction =
            await _context.Database.BeginTransactionAsync();

        var user = new User
        {
            UserName = email,
            Email = email,
            EmailConfirmed = false,
            Voornaam = request.Voornaam.Trim(),
            Achternaam = request.Achternaam.Trim(),
            Geboortedatum = request.Geboortedatum,
            Woonplaats = request.Woonplaats?.Trim(),
            PhoneNumber = request.Telefoonnummer?.Trim(),
            Actief = true
        };

        var userResult = await _userManager.CreateAsync(
            user,
            request.Wachtwoord);

        if (!userResult.Succeeded)
        {
            await transaction.RollbackAsync();

            return BadRequest(
                userResult.Errors.Select(error => error.Description));
        }

        var account = new Account
        {
            IdentityUserId = user.Id,
            Voornaam = user.Voornaam,
            Achternaam = user.Achternaam,
            Emailadres = email,
            Telefoonnummer = user.PhoneNumber ?? string.Empty,
            Geboortedatum = request.Geboortedatum,
            Actief = true
        };

        _context.Accounts.Add(account);
        await _context.SaveChangesAsync();

        await transaction.CommitAsync();

        return Created("/api/me", new
        {
            user.Id,
            account.AccountId,
            user.Email,
            user.Voornaam,
            user.Achternaam
        });
    }

    [HttpPost("school")]
    public async Task<IActionResult> RegisterSchool(
        [FromBody] RegisterSchoolAccountRequest request)
    {
        var email = request.Emailadres.Trim().ToLowerInvariant();
        var schoolnaam = request.Schoolnaam.Trim();

        if (string.IsNullOrWhiteSpace(request.Naam))
        {
            return BadRequest("De naam van de contactpersoon is verplicht.");
        }

        if (string.IsNullOrWhiteSpace(schoolnaam))
        {
            return BadRequest("De naam van de school is verplicht.");
        }

        if (string.IsNullOrWhiteSpace(request.Wachtwoord))
        {
            return BadRequest("Het wachtwoord is verplicht.");
        }

        if (await _userManager.FindByEmailAsync(email) is not null)
        {
            return Conflict("Dit e-mailadres is al in gebruik.");
        }

        var naamdelen = request.Naam
            .Trim()
            .Split(
                ' ',
                StringSplitOptions.RemoveEmptyEntries);

        var voornaam = naamdelen[0];

        var achternaam = naamdelen.Length > 1
            ? string.Join(" ", naamdelen.Skip(1))
            : string.Empty;

        var bestaandeSchool = await _context.Scholen
            .FirstOrDefaultAsync(s =>
                s.NaamSchool.ToLower() == schoolnaam.ToLower());

        if (bestaandeSchool is not null)
        {
            var schoolHeeftAccount = await _context.Schoolaccounts
                .AnyAsync(s =>
                    s.SchoolId == bestaandeSchool.SchoolId);

            if (schoolHeeftAccount)
            {
                return Conflict(
                    "Deze school heeft al een schoolaccount.");
            }
        }

        await using var transaction =
            await _context.Database.BeginTransactionAsync();

        try
        {
            var user = new User
            {
                UserName = email,
                Email = email,
                EmailConfirmed = false,
                Voornaam = voornaam,
                Achternaam = achternaam,
                PhoneNumber = request.Telefoonnummer.Trim(),

                // De school kan pas inloggen na goedkeuring.
                Actief = false
            };

            var userResult = await _userManager.CreateAsync(
                user,
                request.Wachtwoord);

            if (!userResult.Succeeded)
            {
                await transaction.RollbackAsync();

                return BadRequest(
                    userResult.Errors.Select(
                        error => error.Description));
            }

            var account = new Account
            {
                IdentityUserId = user.Id,
                Voornaam = voornaam,
                Achternaam = achternaam,
                Emailadres = email,
                Telefoonnummer = request.Telefoonnummer.Trim(),

                // Ook het gewone account blijft inactief.
                Actief = false
            };

            _context.Accounts.Add(account);
            await _context.SaveChangesAsync();

            var school = bestaandeSchool;

            if (school is null)
            {
                school = new School
                {
                    NaamSchool = schoolnaam
                };

                _context.Scholen.Add(school);
                await _context.SaveChangesAsync();
            }

            var schoolaccount = new Schoolaccount
            {
                AccountId = account.AccountId,
                SchoolId = school.SchoolId,

                // Pas dit aan als je dit veld verplicht moet invullen.
                BestuurslidNummer = string.Empty
            };

            _context.Schoolaccounts.Add(schoolaccount);

            var aanvraag = new SchoolaccountAanvraag
            {
                SchoolaccountId = account.AccountId,
                AanvraagDatum = DateTime.UtcNow,
                Status = SchoolaccountAanvraagStatus.InBehandeling
            };

            _context.SchoolaccountAanvragen.Add(aanvraag);
            await _context.SaveChangesAsync();

            if (!await _roleManager.RoleExistsAsync("Schoolaccount"))
            {
                await _roleManager.CreateAsync(
                    new IdentityRole<Guid>("Schoolaccount"));
            }

            var roleResult = await _userManager.AddToRoleAsync(
                user,
                "Schoolaccount");

            if (!roleResult.Succeeded)
            {
                await transaction.RollbackAsync();

                return BadRequest(
                    roleResult.Errors.Select(
                        error => error.Description));
            }

            await transaction.CommitAsync();

            return StatusCode(
                StatusCodes.Status201Created,
                new
                {
                    message =
                        "De schoolaccountaanvraag is succesvol ingediend.",
                    aanvraagId = aanvraag.AanvraagId,
                    accountId = account.AccountId,
                    schoolaccountId = schoolaccount.AccountId,
                    schoolId = school.SchoolId,
                    status = aanvraag.Status
                });
        }
        catch
        {
            await transaction.RollbackAsync();
            throw;
        }
    }
}

public sealed record RegisterAccountRequest(
    string Voornaam,
    string Achternaam,
    string Emailadres,
    string Wachtwoord,
    DateOnly? Geboortedatum,
    string? Woonplaats,
    string? Telefoonnummer);

public sealed record RegisterSchoolAccountRequest(
    string Naam,
    string Schoolnaam,
    string Telefoonnummer,
    string Emailadres,
    string Wachtwoord);