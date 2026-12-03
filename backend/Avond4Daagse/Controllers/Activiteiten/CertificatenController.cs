using Avond4Daagse.Data;
using Avond4Daagse.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Avond4Daagse.Controllers;

[ApiController]
[Route("api/[controller]")]
public class CertificatenController : ControllerBase
{
    private readonly Avond4DaagseDbContext _context;

    public CertificatenController(Avond4DaagseDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var certificaten = await _context.Certificaten
            .AsNoTracking()
            .ToListAsync();

        return Ok(certificaten);
    }

    [HttpGet("{id:int}")]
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
    public async Task<IActionResult> GetForMedewerker(int accountId)
    {
        var medewerkerBestaat = await _context.Medewerkersaccounts
            .AnyAsync(m => m.AccountId == accountId);

        if (!medewerkerBestaat)
        {
            return NotFound("Het medewerkersaccount bestaat niet.");
        }

        var certificaten = await _context.Certificaten
            .Where(c => c.MedewerkersaccountId == accountId)
            .AsNoTracking()
            .ToListAsync();

        return Ok(certificaten);
    }

    [HttpPost]
    public async Task<IActionResult> Create(
        [FromBody] Certificaat certificaat)
    {
        var medewerkerBestaat = await _context.Medewerkersaccounts
            .AnyAsync(m =>
                m.AccountId == certificaat.MedewerkersaccountId);

        if (!medewerkerBestaat)
        {
            return BadRequest(
                "Het medewerkersaccount bestaat niet.");
        }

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

        certificaat.Titel = updatedCertificaat.Titel;
        certificaat.Bestand = updatedCertificaat.Bestand;
        certificaat.GeldigTot = updatedCertificaat.GeldigTot;

        await _context.SaveChangesAsync();

        return Ok(certificaat);
    }

    [HttpPost("{id:int}/beoordelen")]
    public async Task<IActionResult> Beoordelen(
        int id,
        [FromQuery] int beoordeeldDoor,
        [FromQuery] string statusGoedkeuring)
    {
        var certificaat = await _context.Certificaten
            .FindAsync(id);

        if (certificaat is null)
        {
            return NotFound("Het certificaat bestaat niet.");
        }

        var beoordelaarBestaat = await _context.Medewerkersaccounts
            .AnyAsync(m => m.AccountId == beoordeeldDoor);

        if (!beoordelaarBestaat)
        {
            return BadRequest(
                "Het beoordelende medewerkersaccount bestaat niet.");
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

        certificaat.StatusGoedkeuring = statusGoedkeuring;
        certificaat.BeoordeeldDoor = beoordeeldDoor;
        certificaat.BeoordelingsDatum = DateTime.UtcNow;

        await _context.SaveChangesAsync();

        return Ok(certificaat);
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var certificaat = await _context.Certificaten
            .FindAsync(id);

        if (certificaat is null)
        {
            return NotFound("Het certificaat bestaat niet.");
        }

        _context.Certificaten.Remove(certificaat);
        await _context.SaveChangesAsync();

        return NoContent();
    }
}