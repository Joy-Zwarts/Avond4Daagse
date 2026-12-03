using Avond4Daagse.Data;
using Avond4Daagse.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Avond4Daagse.Controllers;

[ApiController]
[Route("api/[controller]")]
public class TakenController : ControllerBase
{
    private readonly Avond4DaagseDbContext _context;

    public TakenController(Avond4DaagseDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var taken = await _context.Taken
            .AsNoTracking()
            .OrderBy(t => t.Afgevinkt)
            .ThenBy(t => t.DatumDeadline)
            .ToListAsync();

        return Ok(taken);
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(int id)
    {
        var taak = await _context.Taken
            .AsNoTracking()
            .FirstOrDefaultAsync(t => t.TaakId == id);

        if (taak is null)
        {
            return NotFound("De taak bestaat niet.");
        }

        return Ok(taak);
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

        var taken = await _context.Taken
            .Where(t => t.MedewerkersaccountId == accountId)
            .AsNoTracking()
            .OrderBy(t => t.Afgevinkt)
            .ThenBy(t => t.DatumDeadline)
            .ToListAsync();

        return Ok(taken);
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] Taak taak)
    {
        var medewerkerBestaat = await _context.Medewerkersaccounts
            .AnyAsync(m => m.AccountId == taak.MedewerkersaccountId);

        if (!medewerkerBestaat)
        {
            return BadRequest(
                "Het toegewezen medewerkersaccount bestaat niet.");
        }

        taak.DatumAanmaak = DateTime.UtcNow;
        taak.Afgevinkt = false;

        _context.Taken.Add(taak);
        await _context.SaveChangesAsync();

        return CreatedAtAction(
            nameof(GetById),
            new { id = taak.TaakId },
            taak);
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(
        int id,
        [FromBody] Taak updatedTaak)
    {
        var taak = await _context.Taken.FindAsync(id);

        if (taak is null)
        {
            return NotFound("De taak bestaat niet.");
        }

        var medewerkerBestaat = await _context.Medewerkersaccounts
            .AnyAsync(m => m.AccountId == updatedTaak.MedewerkersaccountId);

        if (!medewerkerBestaat)
        {
            return BadRequest(
                "Het toegewezen medewerkersaccount bestaat niet.");
        }

        taak.MedewerkersaccountId = updatedTaak.MedewerkersaccountId;
        taak.TaakTitel = updatedTaak.TaakTitel;
        taak.Beschrijving = updatedTaak.Beschrijving;
        taak.DatumDeadline = updatedTaak.DatumDeadline;

        await _context.SaveChangesAsync();

        return Ok(taak);
    }

    [HttpPatch("{id:int}/afvinken")]
    public async Task<IActionResult> ToggleAfvinken(int id)
    {
        var taak = await _context.Taken.FindAsync(id);

        if (taak is null)
        {
            return NotFound("De taak bestaat niet.");
        }

        taak.Afgevinkt = !taak.Afgevinkt;

        await _context.SaveChangesAsync();

        return Ok(taak);
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var taak = await _context.Taken.FindAsync(id);

        if (taak is null)
        {
            return NotFound("De taak bestaat niet.");
        }

        _context.Taken.Remove(taak);
        await _context.SaveChangesAsync();

        return NoContent();
    }
}