using Avond4Daagse.Data;
using Avond4Daagse.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Avond4Daagse.Controllers;

[ApiController]
[Route("api/[controller]")]
public class KlassenController : ControllerBase
{
    private readonly Avond4DaagseDbContext _context;

    public KlassenController(Avond4DaagseDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var klassen = await _context.Klassen
            .Include(k => k.Kinderen)
            .AsNoTracking()
            .ToListAsync();

        return Ok(klassen);
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(int id)
    {
        var klas = await _context.Klassen
            .Include(k => k.Kinderen)
            .AsNoTracking()
            .FirstOrDefaultAsync(k => k.KlasId == id);

        if (klas is null)
        {
            return NotFound("De klas bestaat niet.");
        }

        return Ok(klas);
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] Klas klas)
    {
        var groepBestaat = await _context.Groepen
            .AnyAsync(g => g.GroepId == klas.GroepId);

        if (!groepBestaat)
        {
            return BadRequest("De opgegeven groep bestaat niet.");
        }

        var bestaatAl = await _context.Klassen
            .AnyAsync(k =>
                k.GroepId == klas.GroepId &&
                k.KlasNaam == klas.KlasNaam);

        if (bestaatAl)
        {
            return Conflict("Deze klas bestaat al binnen deze groep.");
        }

        _context.Klassen.Add(klas);
        await _context.SaveChangesAsync();

        return CreatedAtAction(
            nameof(GetById),
            new { id = klas.KlasId },
            klas);
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(
        int id,
        [FromBody] Klas updatedKlas)
    {
        var klas = await _context.Klassen.FindAsync(id);

        if (klas is null)
        {
            return NotFound("De klas bestaat niet.");
        }

        var groepBestaat = await _context.Groepen
            .AnyAsync(g => g.GroepId == updatedKlas.GroepId);

        if (!groepBestaat)
        {
            return BadRequest("De opgegeven groep bestaat niet.");
        }

        var bestaatAl = await _context.Klassen
            .AnyAsync(k =>
                k.KlasId != id &&
                k.GroepId == updatedKlas.GroepId &&
                k.KlasNaam == updatedKlas.KlasNaam);

        if (bestaatAl)
        {
            return Conflict("Deze klas bestaat al binnen deze groep.");
        }

        klas.GroepId = updatedKlas.GroepId;
        klas.KlasNaam = updatedKlas.KlasNaam;

        await _context.SaveChangesAsync();

        return Ok(klas);
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var klas = await _context.Klassen
            .Include(k => k.Kinderen)
            .FirstOrDefaultAsync(k => k.KlasId == id);

        if (klas is null)
        {
            return NotFound("De klas bestaat niet.");
        }

        if (klas.Kinderen.Count > 0)
        {
            return Conflict(
                "Deze klas kan niet worden verwijderd omdat er kinderen aan gekoppeld zijn.");
        }

        _context.Klassen.Remove(klas);
        await _context.SaveChangesAsync();

        return NoContent();
    }
}