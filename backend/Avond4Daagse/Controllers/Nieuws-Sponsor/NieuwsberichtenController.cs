using Avond4Daagse.Data;
using Avond4Daagse.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Avond4Daagse.Controllers;

[ApiController]
[Route("api/[controller]")]
public class NieuwsberichtenController : ControllerBase
{
    private readonly Avond4DaagseDbContext _context;

    public NieuwsberichtenController(Avond4DaagseDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var nieuwsberichten = await _context.Nieuwsberichten
            .AsNoTracking()
            .OrderByDescending(n => n.PublicatieDatum)
            .ToListAsync();

        return Ok(nieuwsberichten);
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(int id)
    {
        var nieuwsbericht = await _context.Nieuwsberichten
            .AsNoTracking()
            .FirstOrDefaultAsync(n =>
                n.NieuwsberichtId == id);

        if (nieuwsbericht is null)
        {
            return NotFound("Het nieuwsbericht bestaat niet.");
        }

        return Ok(nieuwsbericht);
    }

    [HttpPost]
    public async Task<IActionResult> Create(
        [FromBody] Nieuwsbericht nieuwsbericht)
    {
        var medewerkerBestaat = await _context.Medewerkersaccounts
            .AnyAsync(m =>
                m.AccountId == nieuwsbericht.MedewerkersaccountId);

        if (!medewerkerBestaat)
        {
            return BadRequest(
                "Het schrijvende medewerkersaccount bestaat niet.");
        }

        nieuwsbericht.PublicatieDatum = DateTime.UtcNow;

        _context.Nieuwsberichten.Add(nieuwsbericht);
        await _context.SaveChangesAsync();

        return CreatedAtAction(
            nameof(GetById),
            new { id = nieuwsbericht.NieuwsberichtId },
            nieuwsbericht);
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(
        int id,
        [FromBody] Nieuwsbericht updatedNieuwsbericht)
    {
        var nieuwsbericht = await _context.Nieuwsberichten
            .FindAsync(id);

        if (nieuwsbericht is null)
        {
            return NotFound("Het nieuwsbericht bestaat niet.");
        }

        var medewerkerBestaat = await _context.Medewerkersaccounts
            .AnyAsync(m =>
                m.AccountId == updatedNieuwsbericht.MedewerkersaccountId);

        if (!medewerkerBestaat)
        {
            return BadRequest(
                "Het schrijvende medewerkersaccount bestaat niet.");
        }

        nieuwsbericht.MedewerkersaccountId =
            updatedNieuwsbericht.MedewerkersaccountId;

        nieuwsbericht.NieuwsTitel =
            updatedNieuwsbericht.NieuwsTitel;

        nieuwsbericht.Beschrijving =
            updatedNieuwsbericht.Beschrijving;

        nieuwsbericht.ThumbnailImage =
            updatedNieuwsbericht.ThumbnailImage;

        nieuwsbericht.Inhoud =
            updatedNieuwsbericht.Inhoud;

        nieuwsbericht.NieuwsbriefUpdate =
            updatedNieuwsbericht.NieuwsbriefUpdate;

        await _context.SaveChangesAsync();

        return Ok(nieuwsbericht);
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var nieuwsbericht = await _context.Nieuwsberichten
            .FindAsync(id);

        if (nieuwsbericht is null)
        {
            return NotFound("Het nieuwsbericht bestaat niet.");
        }

        _context.Nieuwsberichten.Remove(nieuwsbericht);
        await _context.SaveChangesAsync();

        return NoContent();
    }
}