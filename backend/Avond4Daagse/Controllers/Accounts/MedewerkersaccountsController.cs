using Avond4Daagse.Authorization;
using Avond4Daagse.Data;
using Avond4Daagse.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Avond4Daagse.Controllers;

[ApiController]
[Route("api/[controller]")]
public class MedewerkersaccountsController : ControllerBase
{
    private readonly Avond4DaagseDbContext _context;

    public MedewerkersaccountsController(
        Avond4DaagseDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    [Authorize(Policy = Permissions.MedewerkersaccountsBekijken)]
    public async Task<IActionResult> GetAll()
    {
        var medewerkersaccounts = await _context.Medewerkersaccounts
            .AsNoTracking()
            .Select(m => new
            {
                m.AccountId,
                m.Personeelsnummer,
                m.Profielfoto,
                Account = m.Account == null
                    ? null
                    : new
                    {
                        m.Account.AccountId,
                        m.Account.IdentityUserId,
                        m.Account.Voornaam,
                        m.Account.Achternaam,
                        m.Account.Emailadres,
                        m.Account.Telefoonnummer,
                        m.Account.Geboortedatum,
                        m.Account.Actief
                    }
            })
            .ToListAsync();

        return Ok(medewerkersaccounts);
    }

    [HttpGet("{id:int}")]
    [Authorize(Policy = Permissions.MedewerkersaccountsBekijken)]
    public async Task<IActionResult> GetById(int id)
    {
        var medewerkersaccount = await _context.Medewerkersaccounts
            .AsNoTracking()
            .Where(m => m.AccountId == id)
            .Select(m => new
            {
                m.AccountId,
                m.Personeelsnummer,
                m.Profielfoto,
                Account = m.Account == null
                    ? null
                    : new
                    {
                        m.Account.AccountId,
                        m.Account.IdentityUserId,
                        m.Account.Voornaam,
                        m.Account.Achternaam,
                        m.Account.Emailadres,
                        m.Account.Telefoonnummer,
                        m.Account.Geboortedatum,
                        m.Account.Actief
                    }
            })
            .FirstOrDefaultAsync();

        if (medewerkersaccount is null)
        {
            return NotFound("Het medewerkersaccount bestaat niet.");
        }

        return Ok(medewerkersaccount);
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
            return Conflict(
                "Dit account is al een medewerkersaccount.");
        }

        var personeelsnummerBestaat = await _context.Medewerkersaccounts
            .AnyAsync(m =>
                m.Personeelsnummer == medewerkersaccount.Personeelsnummer);

        if (personeelsnummerBestaat)
        {
            return Conflict(
                "Dit personeelsnummer is al in gebruik.");
        }

        medewerkersaccount.AccountId = account.AccountId;

        _context.Medewerkersaccounts.Add(medewerkersaccount);
        await _context.SaveChangesAsync();

        // Er wordt bewust geen Identity-rol automatisch toegevoegd.
        // Rollen worden apart beheerd via MedewerkersaccountRollenController.
        return CreatedAtAction(
            nameof(GetById),
            new { id = medewerkersaccount.AccountId },
            medewerkersaccount);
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

        var personeelsnummerBestaat = await _context.Medewerkersaccounts
            .AnyAsync(m =>
                m.AccountId != id &&
                m.Personeelsnummer ==
                updatedMedewerkersaccount.Personeelsnummer);

        if (personeelsnummerBestaat)
        {
            return Conflict(
                "Dit personeelsnummer is al in gebruik.");
        }

        medewerkersaccount.Personeelsnummer =
            updatedMedewerkersaccount.Personeelsnummer;

        medewerkersaccount.Profielfoto =
            updatedMedewerkersaccount.Profielfoto;

        await _context.SaveChangesAsync();

        return Ok(medewerkersaccount);
    }

    [HttpDelete("{id:int}")]
    [Authorize(Policy = Permissions.MedewerkersaccountsBeheren)]
    public async Task<IActionResult> Delete(int id)
    {
        var medewerkersaccount = await _context.Medewerkersaccounts
            .FirstOrDefaultAsync(m => m.AccountId == id);

        if (medewerkersaccount is null)
        {
            return NotFound("Het medewerkersaccount bestaat niet.");
        }

        var heeftRollen = await _context.MedewerkersaccountRollen
            .AnyAsync(mr => mr.AccountId == id);

        if (heeftRollen)
        {
            return Conflict(
                "Dit medewerkersaccount kan niet worden verwijderd zolang er rollen aan gekoppeld zijn.");
        }

        _context.Medewerkersaccounts.Remove(medewerkersaccount);
        await _context.SaveChangesAsync();

        return NoContent();
    }
}
