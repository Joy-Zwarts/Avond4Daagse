using Avond4Daagse.Data;
using Avond4Daagse.Models;
using Avond4Daagse.Models.AuthIdentity;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Avond4Daagse.Controllers;

[ApiController]
[Authorize]
[Route("api/me")]
public class MeController : ControllerBase
{
    private readonly UserManager<User> _userManager;
    private readonly Avond4DaagseDbContext _context;

    public MeController(
        UserManager<User> userManager,
        Avond4DaagseDbContext context)
    {
        _userManager = userManager;
        _context = context;
    }

    [HttpGet]
    public async Task<IActionResult> GetMijnAccount()
    {
        var user = await _userManager.GetUserAsync(User);

        if (user is null)
        {
            return Unauthorized();
        }

        var account = await GetAccountAsync(user.Id);

        var rollen = await _userManager.GetRolesAsync(user);

        return Ok(ToResponse(user, account, rollen));
    }

    [HttpPut]
    public async Task<IActionResult> UpdateMijnAccount(
        [FromBody] UpdateMijnAccountRequest request)
    {
        var user = await _userManager.GetUserAsync(User);

        if (user is null)
        {
            return Unauthorized();
        }

        user.Voornaam = request.Voornaam;
        user.Achternaam = request.Achternaam;
        user.Geboortedatum = request.Geboortedatum;
        user.Woonplaats = request.Woonplaats;
        user.PhoneNumber = request.Telefoonnummer;

        var userResult = await _userManager.UpdateAsync(user);

        if (!userResult.Succeeded)
        {
            return BadRequest(
                userResult.Errors.Select(error => error.Description));
        }

        var account = await GetAccountAsync(user.Id);

        if (account is not null)
        {
            account.Voornaam = request.Voornaam;
            account.Achternaam = request.Achternaam;
            account.Telefoonnummer = request.Telefoonnummer ?? string.Empty;

            if (request.Geboortedatum.HasValue)
            {
                account.Geboortedatum = request.Geboortedatum.Value;
            }

            await _context.SaveChangesAsync();
        }

        var rollen = await _userManager.GetRolesAsync(user);

        return Ok(ToResponse(user, account, rollen));
    }

    [HttpPut("password")]
    public async Task<IActionResult> ChangePassword(
        [FromBody] ChangePasswordRequest request)
    {
        var user = await _userManager.GetUserAsync(User);

        if (user is null)
        {
            return Unauthorized();
        }

        var result = await _userManager.ChangePasswordAsync(
            user,
            request.HuidigWachtwoord,
            request.NieuwWachtwoord);

        if (!result.Succeeded)
        {
            return BadRequest(
                result.Errors.Select(error => error.Description));
        }

        return NoContent();
    }

    private async Task<Account?> GetAccountAsync(Guid userId)
    {
        return await _context.Accounts
            .Include(account => account.Medewerkersaccount)
            .Include(account => account.Schoolaccount)
                .ThenInclude(schoolaccount => schoolaccount!.School)
            .AsNoTracking()
            .FirstOrDefaultAsync(account => account.IdentityUserId == userId);
    }

    private static object ToResponse(
        User user,
        Account? account,
        IList<string> rollen)
    {
        return new
        {
            user.Id,
            user.Email,
            user.Voornaam,
            user.Achternaam,
            user.Geboortedatum,
            user.Woonplaats,
            Telefoonnummer = user.PhoneNumber,
            user.Actief,

            Rollen = rollen,

            Account = account is null
                ? null
                : new
                {
                    account.AccountId,

                    Medewerkersaccount =
                        account.Medewerkersaccount is null
                            ? null
                            : new
                            {
                                account.Medewerkersaccount.Personeelsnummer,
                                account.Medewerkersaccount.Profielfoto
                            },

                    Schoolaccount =
                        account.Schoolaccount is null
                            ? null
                            : new
                            {
                                account.Schoolaccount.SchoolId,
                                account.Schoolaccount.BestuurslidNummer,

                                School = account.Schoolaccount.School is null
                                    ? null
                                    : new
                                    {
                                        account.Schoolaccount.School.SchoolId,
                                        account.Schoolaccount.School.NaamSchool
                                    }
                            }
                }
        };
    }
}

public sealed record UpdateMijnAccountRequest(
    string Voornaam,
    string Achternaam,
    DateOnly? Geboortedatum,
    string? Woonplaats,
    string? Telefoonnummer);

public sealed record ChangePasswordRequest(
    string HuidigWachtwoord,
    string NieuwWachtwoord);