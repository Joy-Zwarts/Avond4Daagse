using Avond4Daagse.Data;
using Avond4Daagse.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Avond4Daagse.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ActiviteitenController : ControllerBase
{
    private readonly Avond4DaagseDbContext _context;

    public ActiviteitenController(Avond4DaagseDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var activiteiten = await _context.Activiteiten
            .Include(a => a.Toewijzingen)
                .ThenInclude(t => t.Medewerkersaccount)
            .AsNoTracking()
            .ToListAsync();

        return Ok(activiteiten);
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(int id)
    {
        var activiteit = await _context.Activiteiten
            .Include(a => a.Toewijzingen)
                .ThenInclude(t => t.Medewerkersaccount)
            .AsNoTracking()
            .FirstOrDefaultAsync(a => a.ActiviteitId == id);

        if (activiteit is null)
        {
            return NotFound("De activiteit bestaat niet.");
        }

        return Ok(activiteit);
    }

    [HttpPost]
    public async Task<IActionResult> Create(
        [FromBody] Activiteit activiteit)
    {
        _context.Activiteiten.Add(activiteit);
        await _context.SaveChangesAsync();

        return CreatedAtAction(
            nameof(GetById),
            new { id = activiteit.ActiviteitId },
            activiteit);
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(
        int id,
        [FromBody] Activiteit updatedActiviteit)
    {
        var activiteit = await _context.Activiteiten.FindAsync(id);

        if (activiteit is null)
        {
            return NotFound("De activiteit bestaat niet.");
        }

        activiteit.ActiviteitTitel = updatedActiviteit.ActiviteitTitel;
        activiteit.Datum = updatedActiviteit.Datum;
        activiteit.Tijd = updatedActiviteit.Tijd;
        activiteit.Adres = updatedActiviteit.Adres;
        activiteit.Notitie = updatedActiviteit.Notitie;

        await _context.SaveChangesAsync();

        return Ok(activiteit);
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var activiteit = await _context.Activiteiten
            .FindAsync(id);

        if (activiteit is null)
        {
            return NotFound("De activiteit bestaat niet.");
        }

        _context.Activiteiten.Remove(activiteit);
        await _context.SaveChangesAsync();

        return NoContent();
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

        var activiteiten = await _context.ActiviteitToewijzingen
            .Where(t => t.MedewerkersaccountId == accountId)
            .Include(t => t.Activiteit)
            .Select(t => t.Activiteit)
            .AsNoTracking()
            .OrderBy(a => a!.Datum)
            .ThenBy(a => a!.Tijd)
            .ToListAsync();

        return Ok(activiteiten);
    }

    [HttpPost("{activiteitId:int}/medewerkers/{accountId:int}")]
    public async Task<IActionResult> WijsMedewerkerToe(
        int activiteitId,
        int accountId)
    {
        var activiteitBestaat = await _context.Activiteiten
            .AnyAsync(a => a.ActiviteitId == activiteitId);

        if (!activiteitBestaat)
        {
            return NotFound("De activiteit bestaat niet.");
        }

        var medewerkerBestaat = await _context.Medewerkersaccounts
            .AnyAsync(m => m.AccountId == accountId);

        if (!medewerkerBestaat)
        {
            return NotFound("Het medewerkersaccount bestaat niet.");
        }

        var bestaatAl = await _context.ActiviteitToewijzingen
            .AnyAsync(t =>
                t.ActiviteitId == activiteitId &&
                t.MedewerkersaccountId == accountId);

        if (bestaatAl)
        {
            return Conflict(
                "Deze medewerker is al aan de activiteit toegewezen.");
        }

        var toewijzing = new ActiviteitToewijzing
        {
            ActiviteitId = activiteitId,
            MedewerkersaccountId = accountId
        };

        _context.ActiviteitToewijzingen.Add(toewijzing);
        await _context.SaveChangesAsync();

        return Ok(toewijzing);
    }

    [HttpDelete("{activiteitId:int}/medewerkers/{accountId:int}")]
    public async Task<IActionResult> VerwijderToewijzing(
        int activiteitId,
        int accountId)
    {
        var toewijzing = await _context.ActiviteitToewijzingen
            .FirstOrDefaultAsync(t =>
                t.ActiviteitId == activiteitId &&
                t.MedewerkersaccountId == accountId);

        if (toewijzing is null)
        {
            return NotFound(
                "Deze medewerker is niet aan de activiteit toegewezen.");
        }

        _context.ActiviteitToewijzingen.Remove(toewijzing);
        await _context.SaveChangesAsync();

        return NoContent();
    }
}