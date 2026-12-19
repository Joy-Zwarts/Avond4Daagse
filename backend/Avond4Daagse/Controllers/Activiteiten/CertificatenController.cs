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
public class CertificatenController : ControllerBase
{
    private readonly Avond4DaagseDbContext _context;
    private readonly UserManager<User> _userManager;

    public CertificatenController(
        Avond4DaagseDbContext context,
        UserManager<User> userManager)
    {
        _context = context;
        _userManager = userManager;
    }

    [HttpGet]
    [Authorize(Policy = Permissions.CertificatenBekijken)]
    public async Task<IActionResult> GetAll()
    {
        var certificaten = await _context.Certificaten
            .AsNoTracking()
            .ToListAsync();

        return Ok(certificaten);
    }

    [HttpGet("{id:int}")]
    [Authorize(Policy = Permissions.CertificatenBekijken)]
    public async Task<IActionResult> GetById(int id)
    {
        var certificaat = await _context.Certificaten
            .AsNoTracking()
            .FirstOrDefaultAsync(c => c.CertificaatId == id);

        if (certificaat is null)
        {
            return NotFound("Het certificaat bestaat niet.");
        }

        return Ok(certificaat);
    }

    [HttpGet("medewerker/{accountId:int}")]
    [Authorize(Policy = Permissions.CertificatenBekijken)]
    public async Task<IActionResult> GetForMedewerker(int accountId)
    {
        var medewerkerBestaat = await _context.Medewerkersaccounts
            .AnyAsync(m => m.AccountId == accountId);

        if (!medewerkerBestaat)
        {
            return NotFound("Het medewerkersaccount bestaat niet.");
        }

        if (!await MagAccountBekijkenAsync(accountId))
        {
            return Forbid();
        }

        var certificaten = await _context.Certificaten
            .Where(c => c.MedewerkersaccountId == accountId)
            .AsNoTracking()
            .ToListAsync();

        return Ok(certificaten);
    }

    [HttpPost]
    [Authorize(Policy = Permissions.CertificatenAanpassen)]
    public async Task<IActionResult> Create([FromBody] Certificaat certificaat)
    {
        var medewerkerBestaat = await _context.Medewerkersaccounts
            .AnyAsync(m =>
                m.AccountId == certificaat.MedewerkersaccountId);

        if (!medewerkerBestaat)
        {
            return BadRequest("Het medewerkersaccount bestaat niet.");
        }

        if (!await MagAccountAanpassenAsync(
                certificaat.MedewerkersaccountId))
        {
            return Forbid();
        }

        certificaat.CertificaatId = 0;
        certificaat.UploadDatum = DateTime.UtcNow;
        certificaat.StatusGoedkeuring = "Nog geen besluit";
        certificaat.BeoordeeldDoor = null;
        certificaat.BeoordelingsDatum = null;

        _context.Certificaten.Add(certificaat);
        await _context.SaveChangesAsync();

        return CreatedAtAction(
            nameof(GetById),
            new { id = certificaat.CertificaatId },
            certificaat);
    }

    [HttpPut("{id:int}")]
    [Authorize(Policy = Permissions.CertificatenAanpassen)]
    public async Task<IActionResult> Update(
        int id,
        [FromBody] Certificaat updatedCertificaat)
    {
        var certificaat = await _context.Certificaten
            .FindAsync(id);

        if (certificaat is null)
        {
            return NotFound("Het certificaat bestaat niet.");
        }

        if (!await MagAccountAanpassenAsync(
                certificaat.MedewerkersaccountId))
        {
            return Forbid();
        }

        certificaat.Titel = updatedCertificaat.Titel;
        certificaat.Bestand = updatedCertificaat.Bestand;
        certificaat.GeldigTot = updatedCertificaat.GeldigTot;

        await _context.SaveChangesAsync();

        return Ok(certificaat);
    }

    [HttpPost("{id:int}/beoordelen")]
    [Authorize(Policy = Permissions.certificatenBeoordelen)]
    public async Task<IActionResult> Beoordelen(
        int id,
        [FromQuery] string statusGoedkeuring)
    {
        var certificaat = await _context.Certificaten
            .FindAsync(id);

        if (certificaat is null)
        {
            return NotFound("Het certificaat bestaat niet.");
        }

        var toegestaneStatussen = new[]
        {
            "Goedgekeurd",
            "Afgekeurd",
            "Nog geen besluit"
        };

        if (!toegestaneStatussen.Contains(statusGoedkeuring))
        {
            return BadRequest(
                "Gebruik Goedgekeurd, Afgekeurd of Nog geen besluit.");
        }

        var beoordelaarAccountId = await GetMijnMedewerkersaccountIdAsync();

        if (beoordelaarAccountId is null)
        {
            return BadRequest(
                "De ingelogde gebruiker heeft geen medewerkersaccount.");
        }

        certificaat.StatusGoedkeuring = statusGoedkeuring;
        certificaat.BeoordeeldDoor = beoordelaarAccountId.Value;
        certificaat.BeoordelingsDatum = DateTime.UtcNow;

        await _context.SaveChangesAsync();

        return Ok(certificaat);
    }

    [HttpDelete("{id:int}")]
    [Authorize(Policy = Permissions.CertificatenAanpassen)]
    public async Task<IActionResult> Delete(int id)
    {
        var certificaat = await _context.Certificaten
            .FindAsync(id);

        if (certificaat is null)
        {
            return NotFound("Het certificaat bestaat niet.");
        }

        if (!await MagAccountAanpassenAsync(
                certificaat.MedewerkersaccountId))
        {
            return Forbid();
        }

        _context.Certificaten.Remove(certificaat);
        await _context.SaveChangesAsync();

        return NoContent();
    }

    private async Task<bool> MagAccountBekijkenAsync(int accountId)
    {
        if (User.HasClaim(
                "permission",
                Permissions.certificatenBeoordelen))
        {
            return true;
        }

        return await IsEigenMedewerkersaccountAsync(accountId);
    }

    private async Task<bool> MagAccountAanpassenAsync(int accountId)
    {
        if (User.HasClaim(
                "permission",
                Permissions.certificatenBeoordelen))
        {
            return true;
        }

        return await IsEigenMedewerkersaccountAsync(accountId);
    }

    private async Task<bool> IsEigenMedewerkersaccountAsync(int accountId)
    {
        var user = await _userManager.GetUserAsync(User);

        if (user is null)
        {
            return false;
        }

        return await _context.Accounts
            .AnyAsync(a =>
                a.AccountId == accountId &&
                a.IdentityUserId == user.Id &&
                a.Medewerkersaccount != null);
    }

    private async Task<int?> GetMijnMedewerkersaccountIdAsync()
    {
        var user = await _userManager.GetUserAsync(User);

        if (user is null)
        {
            return null;
        }

        return await _context.Accounts
            .Where(a =>
                a.IdentityUserId == user.Id &&
                a.Medewerkersaccount != null)
            .Select(a => (int?)a.AccountId)
            .FirstOrDefaultAsync();
    }
}
