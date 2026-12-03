using Avond4Daagse.Data;
using Avond4Daagse.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Avond4Daagse.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ContactaanvragenController : ControllerBase
{
    private readonly Avond4DaagseDbContext _context;

    public ContactaanvragenController(Avond4DaagseDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var aanvragen = await _context.Contactaanvragen
            .Include(a => a.Reacties)
            .AsNoTracking()
            .OrderByDescending(a => a.Datum)
            .ToListAsync();

        return Ok(aanvragen);
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(int id)
    {
        var aanvraag = await _context.Contactaanvragen
            .Include(a => a.Reacties)
            .AsNoTracking()
            .FirstOrDefaultAsync(a => a.ContactaanvraagId == id);

        if (aanvraag is null)
        {
            return NotFound("De contactaanvraag bestaat niet.");
        }

        return Ok(aanvraag);
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] Contactaanvraag aanvraag)
    {
        aanvraag.Datum = DateTime.UtcNow;
        aanvraag.Status = "Nieuw";

        _context.Contactaanvragen.Add(aanvraag);
        await _context.SaveChangesAsync();

        return CreatedAtAction(
            nameof(GetById),
            new { id = aanvraag.ContactaanvraagId },
            aanvraag);
    }

    [HttpPatch("{id:int}/status")]
    public async Task<IActionResult> UpdateStatus(
        int id,
        [FromQuery] string status)
    {
        var aanvraag = await _context.Contactaanvragen.FindAsync(id);

        if (aanvraag is null)
        {
            return NotFound("De contactaanvraag bestaat niet.");
        }

        var toegestaneStatussen = new[]
        {
            "Nieuw",
            "In behandeling",
            "Beantwoord",
            "Gesloten"
        };

        if (!toegestaneStatussen.Contains(status))
        {
            return BadRequest(
                "Gebruik Nieuw, In behandeling, Beantwoord of Gesloten.");
        }

        aanvraag.Status = status;
        await _context.SaveChangesAsync();

        return Ok(aanvraag);
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var aanvraag = await _context.Contactaanvragen
            .Include(a => a.Reacties)
            .FirstOrDefaultAsync(a => a.ContactaanvraagId == id);

        if (aanvraag is null)
        {
            return NotFound("De contactaanvraag bestaat niet.");
        }

        if (aanvraag.Reacties.Count > 0)
        {
            return Conflict(
                "Deze contactaanvraag kan niet worden verwijderd omdat er reacties aan gekoppeld zijn.");
        }

        _context.Contactaanvragen.Remove(aanvraag);
        await _context.SaveChangesAsync();

        return NoContent();
    }
}
