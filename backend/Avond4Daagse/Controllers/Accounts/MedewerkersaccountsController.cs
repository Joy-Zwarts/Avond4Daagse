using Avond4Daagse.Authorization;
using Avond4Daagse.Data;
using Avond4Daagse.Models;
using Avond4Daagse.Models.AuthIdentity;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Avond4Daagse.Controllers;

[ApiController]
[Route("api/[controller]")]
public class MedewerkersaccountsController : ControllerBase
{
    private readonly Avond4DaagseDbContext _context;
    private readonly UserManager<User> _userManager;

    public MedewerkersaccountsController(
        Avond4DaagseDbContext context,
        UserManager<User> userManager)
    {
        _context = context;
        _userManager = userManager;
    }

    [HttpGet]
    [Authorize(Policy = Permissions.MedewerkersaccountsBekijken)]
    public async Task<IActionResult> GetAll()
    {
        var medewerkersaccounts = await _context.Medewerkersaccounts
            .AsNoTracking()
            .Include(m => m.Account)
                .ThenInclude(a => a!.IdentityUser)
            .Include(m => m.Rollen)
                .ThenInclude(mr => mr.Rol)
            .ToListAsync();

        var response = new List<object>();

        foreach (var medewerkersaccount in medewerkersaccounts)
        {
            response.Add(await MaakResponseAsync(medewerkersaccount));
        }

        return Ok(response);
    }

    [HttpGet("{id:int}")]
    [Authorize(Policy = Permissions.MedewerkersaccountDetailsBekijken)]
    public async Task<IActionResult> GetById(int id)
    {
        var medewerkersaccount = await _context.Medewerkersaccounts
            .AsNoTracking()
            .Include(m => m.Account)
                .ThenInclude(a => a!.IdentityUser)
            .Include(m => m.Rollen)
                .ThenInclude(mr => mr.Rol)
            .FirstOrDefaultAsync(m => m.AccountId == id);

        if (medewerkersaccount is null)
        {
            return NotFound("Het medewerkersaccount bestaat niet.");
        }

        return Ok(await MaakResponseAsync(medewerkersaccount));
    }

    [HttpPost]
    [Authorize(Policy = Permissions.MedewerkersaccountsBeheren)]
    public async Task<IActionResult> Create(
        [FromBody] Medewerkersaccount medewerkersaccount)
    {
        var account = await _context.Accounts
            .Include(a => a.IdentityUser)
            .FirstOrDefaultAsync(a =>
                a.AccountId == medewerkersaccount.AccountId);

        if (account is null)
        {
            return BadRequest("Het gekoppelde account bestaat niet.");
        }

        if (account.IdentityUser is null)
        {
            return BadRequest(
                "Het account heeft geen gekoppelde Identity-gebruiker.");
        }

        var accountIsAlMedewerker = await _context.Medewerkersaccounts
            .AnyAsync(m => m.AccountId == medewerkersaccount.AccountId);

        if (accountIsAlMedewerker)
        {
            return Conflict("Dit account is al een medewerkersaccount.");
        }

        var personeelsnummer = medewerkersaccount.Personeelsnummer.Trim();

        if (string.IsNullOrWhiteSpace(personeelsnummer))
        {
            return BadRequest("Het personeelsnummer is verplicht.");
        }

        var personeelsnummerBestaat = await _context.Medewerkersaccounts
            .AnyAsync(m => m.Personeelsnummer == personeelsnummer);

        if (personeelsnummerBestaat)
        {
            return Conflict("Dit personeelsnummer is al in gebruik.");
        }

        medewerkersaccount.AccountId = account.AccountId;
        medewerkersaccount.Personeelsnummer = personeelsnummer;
        medewerkersaccount.Profielfoto =
            medewerkersaccount.Profielfoto?.Trim() ?? string.Empty;

        _context.Medewerkersaccounts.Add(medewerkersaccount);
        await _context.SaveChangesAsync();

        return CreatedAtAction(
            nameof(GetById),
            new { id = medewerkersaccount.AccountId },
            await MaakResponseAsync(medewerkersaccount));
    }

    [HttpPut("{id:int}")]
    [Authorize(Policy = Permissions.MedewerkersaccountsBeheren)]
    public async Task<IActionResult> Update(
        int id,
        [FromBody] Medewerkersaccount updatedMedewerkersaccount)
    {
        var medewerkersaccount = await _context.Medewerkersaccounts
            .FindAsync(id);

        if (medewerkersaccount is null)
        {
            return NotFound("Het medewerkersaccount bestaat niet.");
        }

        var personeelsnummer =
            updatedMedewerkersaccount.Personeelsnummer.Trim();

        if (string.IsNullOrWhiteSpace(personeelsnummer))
        {
            return BadRequest("Het personeelsnummer is verplicht.");
        }

        var personeelsnummerBestaat = await _context.Medewerkersaccounts
            .AnyAsync(m =>
                m.AccountId != id &&
                m.Personeelsnummer == personeelsnummer);

        if (personeelsnummerBestaat)
        {
            return Conflict("Dit personeelsnummer is al in gebruik.");
        }

        medewerkersaccount.Personeelsnummer = personeelsnummer;
        medewerkersaccount.Profielfoto =
            updatedMedewerkersaccount.Profielfoto?.Trim() ?? string.Empty;

        await _context.SaveChangesAsync();

        var updated = await _context.Medewerkersaccounts
            .AsNoTracking()
            .Include(m => m.Account)
                .ThenInclude(a => a!.IdentityUser)
            .Include(m => m.Rollen)
                .ThenInclude(mr => mr.Rol)
            .FirstAsync(m => m.AccountId == id);
        return Ok(await MaakResponseAsync(updated));
    }

    [HttpDelete("{id:int}")]
    [Authorize(Policy = Permissions.MedewerkersaccountsBeheren)]
    public async Task<IActionResult> Delete(int id)
    {
        var medewerkersaccount = await _context.Medewerkersaccounts
            .Include(m => m.Account)
                .ThenInclude(a => a!.IdentityUser)
            .FirstOrDefaultAsync(m => m.AccountId == id);

        if (medewerkersaccount is null)
        {
            return NotFound("Het medewerkersaccount bestaat niet.");
        }

        var identityUser = medewerkersaccount.Account?.IdentityUser;

        if (identityUser is null)
        {
            return BadRequest(
                "Het account heeft geen gekoppelde Identity-gebruiker.");
        }

        var result = await _userManager.DeleteAsync(identityUser);

        if (!result.Succeeded)
        {
            return BadRequest(
                result.Errors.Select(error => error.Description));
        }

        return NoContent();
    }

    [HttpPut("{id:int}/gegevens")]
    [Authorize(Policy = Permissions.MedewerkersaccountsBeheren)]
    public async Task<IActionResult> UpdateGegevens(
        int id,
        [FromBody] UpdateMedewerkerGegevensRequest request)
    {
        var medewerkersaccount = await _context.Medewerkersaccounts
            .Include(m => m.Account)
                .ThenInclude(a => a!.IdentityUser)
            .Include(m => m.Rollen)
                .ThenInclude(mr => mr.Rol)
            .FirstOrDefaultAsync(m => m.AccountId == id);

        if (medewerkersaccount?.Account is null)
        {
            return NotFound("Het medewerkersaccount bestaat niet.");
        }

        var identityUser = medewerkersaccount.Account.IdentityUser;

        if (identityUser is null)
        {
            return BadRequest(
                "Het account heeft geen gekoppelde Identity-gebruiker.");
        }

        var voornaam = request.Voornaam.Trim();
        var achternaam = request.Achternaam.Trim();
        var emailadres = request.Emailadres.Trim();

        if (string.IsNullOrWhiteSpace(voornaam) ||
            string.IsNullOrWhiteSpace(achternaam) ||
            string.IsNullOrWhiteSpace(emailadres))
        {
            return BadRequest(
                "Voornaam, achternaam en e-mailadres zijn verplicht.");
        }

        var bestaandeGebruiker =
            await _userManager.FindByEmailAsync(emailadres);

        if (bestaandeGebruiker is not null &&
            bestaandeGebruiker.Id != identityUser.Id)
        {
            return Conflict(
                "Dit e-mailadres is al aan een ander account gekoppeld.");
        }

        identityUser.Voornaam = voornaam;
        identityUser.Achternaam = achternaam;
        identityUser.Geboortedatum = request.Geboortedatum;
        identityUser.Woonplaats = request.Woonplaats?.Trim();
        identityUser.PhoneNumber = request.Telefoonnummer?.Trim();
        identityUser.Email = emailadres;
        identityUser.UserName = emailadres;

        var identityResult =
            await _userManager.UpdateAsync(identityUser);

        if (!identityResult.Succeeded)
        {
            return BadRequest(
                identityResult.Errors.Select(error => error.Description));
        }

        medewerkersaccount.Account.Voornaam = voornaam;
        medewerkersaccount.Account.Achternaam = achternaam;
        medewerkersaccount.Account.Emailadres = emailadres;
        medewerkersaccount.Account.Geboortedatum =
            request.Geboortedatum;
        medewerkersaccount.Account.Telefoonnummer =
            request.Telefoonnummer?.Trim() ?? string.Empty;

        await _context.SaveChangesAsync();

        return Ok(await MaakResponseAsync(medewerkersaccount));
    }

    private async Task<object> MaakResponseAsync(
        Medewerkersaccount medewerkersaccount)
    {
        var eigenRollen = medewerkersaccount.Rollen
            .Where(mr => mr.Rol is not null)
            .Select(mr => mr.Rol!.RolTitel);

        var identityUser = medewerkersaccount.Account?.IdentityUser;
        var identityRollen = Array.Empty<string>();

        if (identityUser is not null)
        {
            identityRollen = (await _userManager.GetRolesAsync(identityUser))
                .ToArray();
        }

        var rollen = eigenRollen
            .Concat(identityRollen)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .OrderBy(rol => rol)
            .ToArray();

        return new
        {
            medewerkersaccount.AccountId,
            medewerkersaccount.Personeelsnummer,
            medewerkersaccount.Profielfoto,

            Account = medewerkersaccount.Account is null
                ? null
                : new
                {
                    medewerkersaccount.Account.AccountId,
                    medewerkersaccount.Account.IdentityUserId,
                    medewerkersaccount.Account.Voornaam,
                    medewerkersaccount.Account.Achternaam,
                    medewerkersaccount.Account.Emailadres,

                    Telefoonnummer =
                        identityUser?.PhoneNumber
                        ?? medewerkersaccount.Account.Telefoonnummer,

                    Geboortedatum =
                        identityUser?.Geboortedatum
                        ?? medewerkersaccount.Account.Geboortedatum,

                    Woonplaats =
                        identityUser?.Woonplaats
                        ?? string.Empty,

                    medewerkersaccount.Account.Actief
                },

            Rollen = rollen
        };
    }

    public sealed record UpdateMedewerkerGegevensRequest(
    string Voornaam,
    string Achternaam,
    string Emailadres,
    DateOnly? Geboortedatum,
    string? Woonplaats,
    string? Telefoonnummer);
}
