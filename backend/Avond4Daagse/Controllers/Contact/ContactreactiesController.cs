using Avond4Daagse.Data;
using Avond4Daagse.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Avond4Daagse.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ContactreactiesController : ControllerBase
{
    private readonly Avond4DaagseDbContext _context;

    public ContactreactiesController(Avond4DaagseDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var reacties = await _context.Contactreacties
            .AsNoTracking()
            .OrderByDescending(r => r.Datum)
            .ToListAsync();

        return Ok(reacties);
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(int id)
    {
        var reactie = await _context.Contactreacties
            .AsNoTracking()
            .FirstOrDefaultAsync(r => r.ContactreactieId == id);

        if (reactie is null)
        {
            return NotFound("De contactreactie bestaat niet.");
        }

        return Ok(reactie);
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] Contactreactie reactie)
    {
        var aanvraagBestaat = await _context.Contactaanvragen
            .AnyAsync(a => a.ContactaanvraagId == reactie.ContactaanvraagId);

        if (!aanvraagBestaat)
        {
            return BadRequest("De contactaanvraag bestaat niet.");
        }

        var medewerkerBestaat = await _context.Medewerkersaccounts
            .AnyAsync(m => m.AccountId == reactie.MedewerkersaccountId);

        if (!medewerkerBestaat)
        {
            return BadRequest("Het medewerkersaccount bestaat niet.");
        }

        reactie.Datum = DateTime.UtcNow;

        _context.Contactreacties.Add(reactie);
        await _context.SaveChangesAsync();

        return CreatedAtAction(
            nameof(GetById),
            new { id = reactie.ContactreactieId },
            reactie);
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var reactie = await _context.Contactreacties.FindAsync(id);

        if (reactie is null)
        {
            return NotFound("De contactreactie bestaat niet.");
        }

        _context.Contactreacties.Remove(reactie);
        await _context.SaveChangesAsync();

        return NoContent();
    }
}
