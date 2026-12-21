using Avond4Daagse.Data;
using Avond4Daagse.Models;
using Avond4Daagse.Models.AuthIdentity;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;

namespace Avond4Daagse.Controllers;

[ApiController]
[Route("api/account-registrations")]
public class AccountRegistrationsController : ControllerBase
{
    private readonly UserManager<User> _userManager;
    private readonly Avond4DaagseDbContext _context;

    public AccountRegistrationsController(
        UserManager<User> userManager,
        Avond4DaagseDbContext context)
    {
        _userManager = userManager;
        _context = context;
    }

    [HttpPost]
    public async Task<IActionResult> Register(
        [FromBody] RegisterAccountRequest request)
    {
        var email = request.Emailadres.Trim();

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
            Voornaam = request.Voornaam,
            Achternaam = request.Achternaam,
            Geboortedatum = request.Geboortedatum,
            Woonplaats = request.Woonplaats,
            PhoneNumber = request.Telefoonnummer,
            Actief = true
        };

        var userResult = await _userManager.CreateAsync(
            user,
            request.Wachtwoord);

        if (!userResult.Succeeded)
        {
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
}

public sealed record RegisterAccountRequest(
    string Voornaam,
    string Achternaam,
    string Emailadres,
    string Wachtwoord,
    DateOnly? Geboortedatum,
    string? Woonplaats,
    string? Telefoonnummer);