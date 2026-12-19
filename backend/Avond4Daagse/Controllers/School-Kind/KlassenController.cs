using Avond4Daagse.Authorization;
using Avond4Daagse.Data;
using Avond4Daagse.Models;
using Microsoft.AspNetCore.Authorization;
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
    [Authorize(Policy = Permissions.klassenBekijken)]
    public async Task<IActionResult> GetAll()
    {
        var klassen = await _context.Klassen
            .Include(k => k.Kinderen)
            .AsNoTracking()
            .OrderBy(k => k.GroepId)
            .ThenBy(k => k.KlasNaam)
            .ToListAsync();

        return Ok(klassen);
    }

    [HttpGet("{id:int}")]
    [Authorize(Policy = Permissions.klassenBekijken)]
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
    [Authorize(Policy = Permissions.klassenAanpassen)]
    public async Task<IActionResult> Create([FromBody] Klas klas)
    {
        if (klas.GroepId <= 0)
        {
            return BadRequest("GroepId moet groter zijn dan 0.");
        }

        if (string.IsNullOrWhiteSpace(klas.KlasNaam))
        {
            return BadRequest("De naam van de klas is verplicht.");
        }

        var groepBestaat = await _context.Groepen
            .AnyAsync(g => g.GroepId == klas.GroepId);

        if (!groepBestaat)
        {
            return BadRequest("De opgegeven groep bestaat niet.");
        }

        klas.KlasId = 0;
        klas.KlasNaam = klas.KlasNaam.Trim();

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
    [Authorize(Policy = Permissions.klassenAanpassen)]
    public async Task<IActionResult> Update(
        int id,
        [FromBody] Klas updatedKlas)
    {
        var klas = await _context.Klassen
            .FindAsync(id);

        if (klas is null)
        {
            return NotFound("De klas bestaat niet.");
        }

        if (updatedKlas.GroepId <= 0)
        {
            return BadRequest("GroepId moet groter zijn dan 0.");
        }

        if (string.IsNullOrWhiteSpace(updatedKlas.KlasNaam))
        {
            return BadRequest("De naam van de klas is verplicht.");
        }

        var groepBestaat = await _context.Groepen
            .AnyAsync(g => g.GroepId == updatedKlas.GroepId);

        if (!groepBestaat)
        {
            return BadRequest("De opgegeven groep bestaat niet.");
        }

        var klasNaam = updatedKlas.KlasNaam.Trim();

        var bestaatAl = await _context.Klassen
            .AnyAsync(k =>
                k.KlasId != id &&
                k.GroepId == updatedKlas.GroepId &&
                k.KlasNaam == klasNaam);

        if (bestaatAl)
        {
            return Conflict("Deze klas bestaat al binnen deze groep.");
        }

        klas.GroepId = updatedKlas.GroepId;
        klas.KlasNaam = klasNaam;

        await _context.SaveChangesAsync();

        return Ok(klas);
    }

    [HttpDelete("{id:int}")]
    [Authorize(Policy = Permissions.klassenAanpassen)]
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
