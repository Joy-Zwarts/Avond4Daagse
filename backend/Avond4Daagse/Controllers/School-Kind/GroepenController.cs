using Avond4Daagse.Authorization;
using Avond4Daagse.Data;
using Avond4Daagse.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Avond4Daagse.Controllers;

[ApiController]
[Route("api/[controller]")]
public class GroepenController : ControllerBase
{
    private readonly Avond4DaagseDbContext _context;

    public GroepenController(
        Avond4DaagseDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    [Authorize(Policy = Permissions.groepenBekijken)]
    public async Task<IActionResult> GetAll()
    {
        var groepen = await _context.Groepen
            .Include(g => g.Klassen)
            .AsNoTracking()
            .OrderBy(g => g.SchoolId)
            .ThenBy(g => g.Schooljaar)
            .ThenBy(g => g.GroepNaam)
            .ToListAsync();

        return Ok(groepen);
    }

    [HttpGet("{id:int}")]
    [Authorize(Policy = Permissions.groepenBekijken)]
    public async Task<IActionResult> GetById(int id)
    {
        var groep = await _context.Groepen
            .Include(g => g.Klassen)
            .AsNoTracking()
            .FirstOrDefaultAsync(g => g.GroepId == id);

        if (groep is null)
        {
            return NotFound("De groep bestaat niet.");
        }

        return Ok(groep);
    }

    [HttpPost]
    [Authorize(Policy = Permissions.groepenAanpassen)]
    public async Task<IActionResult> Create(
        [FromBody] Groep groep)
    {
        if (groep.SchoolId <= 0)
        {
            return BadRequest(
                "SchoolId moet groter zijn dan 0.");
        }

        if (string.IsNullOrWhiteSpace(groep.GroepNaam))
        {
            return BadRequest(
                "De naam van de groep is verplicht.");
        }

        if (string.IsNullOrWhiteSpace(groep.Schooljaar))
        {
            return BadRequest(
                "Het schooljaar is verplicht.");
        }

        var schoolBestaat = await _context.Scholen
            .AnyAsync(s => s.SchoolId == groep.SchoolId);

        if (!schoolBestaat)
        {
            return BadRequest(
                "De opgegeven school bestaat niet.");
        }

        groep.GroepId = 0;
        groep.GroepNaam = groep.GroepNaam.Trim();

        var bestaatAl = await _context.Groepen
            .AnyAsync(g =>
                g.SchoolId == groep.SchoolId &&
                g.GroepNaam == groep.GroepNaam &&
                g.Schooljaar == groep.Schooljaar);

        if (bestaatAl)
        {
            return Conflict(
                "Deze groep bestaat al voor deze school en dit schooljaar.");
        }

        _context.Groepen.Add(groep);
        await _context.SaveChangesAsync();

        return CreatedAtAction(
            nameof(GetById),
            new { id = groep.GroepId },
            groep);
    }

    [HttpPut("{id:int}")]
    [Authorize(Policy = Permissions.groepenAanpassen)]
    public async Task<IActionResult> Update(
        int id,
        [FromBody] Groep updatedGroep)
    {
        var groep = await _context.Groepen
            .FindAsync(id);

        if (groep is null)
        {
            return NotFound("De groep bestaat niet.");
        }

        if (updatedGroep.SchoolId <= 0)
        {
            return BadRequest(
                "SchoolId moet groter zijn dan 0.");
        }

        if (string.IsNullOrWhiteSpace(updatedGroep.GroepNaam))
        {
            return BadRequest(
                "De naam van de groep is verplicht.");
        }

        if (string.IsNullOrWhiteSpace(updatedGroep.Schooljaar))
        {
            return BadRequest(
                "Het schooljaar is verplicht.");
        }

        var schoolBestaat = await _context.Scholen
            .AnyAsync(s =>
                s.SchoolId == updatedGroep.SchoolId);

        if (!schoolBestaat)
        {
            return BadRequest(
                "De opgegeven school bestaat niet.");
        }

        var groepNaam = updatedGroep.GroepNaam.Trim();

        var bestaatAl = await _context.Groepen
            .AnyAsync(g =>
                g.GroepId != id &&
                g.SchoolId == updatedGroep.SchoolId &&
                g.GroepNaam == groepNaam &&
                g.Schooljaar == updatedGroep.Schooljaar);

        if (bestaatAl)
        {
            return Conflict(
                "Deze groep bestaat al voor deze school en dit schooljaar.");
        }

        groep.SchoolId = updatedGroep.SchoolId;
        groep.GroepNaam = groepNaam;
        groep.Schooljaar = updatedGroep.Schooljaar;

        await _context.SaveChangesAsync();

        return Ok(groep);
    }

    [HttpDelete("{id:int}")]
    [Authorize(Policy = Permissions.groepenAanpassen)]
    public async Task<IActionResult> Delete(int id)
    {
        var groep = await _context.Groepen
            .FindAsync(id);

        if (groep is null)
        {
            return NotFound("De groep bestaat niet.");
        }

        var heeftKlassen = await _context.Klassen
            .AnyAsync(k => k.GroepId == id);

        if (heeftKlassen)
        {
            return Conflict(
                "Deze groep kan niet worden verwijderd omdat er klassen aan gekoppeld zijn.");
        }

        _context.Groepen.Remove(groep);
        await _context.SaveChangesAsync();

        return NoContent();
    }
}