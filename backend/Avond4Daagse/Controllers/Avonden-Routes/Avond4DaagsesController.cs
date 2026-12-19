using Avond4Daagse.Authorization;
using Avond4Daagse.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Avond4Daagse.Controllers;

[ApiController]
[Route("api/[controller]")]
public class Avond4DaagsesController : ControllerBase
{
    private readonly Avond4DaagseDbContext _context;

    public Avond4DaagsesController(
        Avond4DaagseDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var avond4Daagses = await _context.Avond4Daagses
            .Include(a => a.Avonden)
            .AsNoTracking()
            .OrderByDescending(a => a.Startdatum)
            .ToListAsync();

        return Ok(avond4Daagses);
    }

    [HttpGet("komend")]
    public async Task<IActionResult> GetKomend()
    {
        var vandaag = DateOnly.FromDateTime(DateTime.Now);

        var avond4Daagse = await _context.Avond4Daagses
            .Include(a => a.Avonden)
            .AsNoTracking()
            .Where(a => a.Einddatum >= vandaag)
            .OrderBy(a => a.Startdatum)
            .FirstOrDefaultAsync();

        if (avond4Daagse is null)
        {
            return NotFound(
                "Er is geen komende Avond4Daagse gevonden.");
        }

        return Ok(avond4Daagse);
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(int id)
    {
        var avond4Daagse = await _context.Avond4Daagses
            .Include(a => a.Avonden)
            .AsNoTracking()
            .FirstOrDefaultAsync(
                a => a.Avond4DaagseId == id);

        if (avond4Daagse is null)
        {
            return NotFound(
                "De Avond4Daagse bestaat niet.");
        }

        return Ok(avond4Daagse);
    }

    [HttpPost]
    [Authorize(Policy = Permissions.Avond4DaagsesAanpassen)]
    public async Task<IActionResult> Create(
        [FromBody] Avond4Daagse.Models.Avond4Daagse avond4Daagse)
    {
        var validationMessage = ValidateEvent(avond4Daagse);

        if (validationMessage is not null)
        {
            return BadRequest(validationMessage);
        }

        avond4Daagse.Naam = avond4Daagse.Naam.Trim();

        _context.Avond4Daagses.Add(avond4Daagse);
        await _context.SaveChangesAsync();

        return CreatedAtAction(
            nameof(GetById),
            new { id = avond4Daagse.Avond4DaagseId },
            avond4Daagse);
    }

    [HttpPut("{id:int}")]
    [Authorize(Policy = Permissions.Avond4DaagsesAanpassen)]
    public async Task<IActionResult> Update(
        int id,
        [FromBody] Avond4Daagse.Models.Avond4Daagse updatedAvond4Daagse)
    {
        var validationMessage = ValidateEvent(
            updatedAvond4Daagse);

        if (validationMessage is not null)
        {
            return BadRequest(validationMessage);
        }

        var avond4Daagse = await _context.Avond4Daagses
            .FirstOrDefaultAsync(
                a => a.Avond4DaagseId == id);

        if (avond4Daagse is null)
        {
            return NotFound(
                "De Avond4Daagse bestaat niet.");
        }

        avond4Daagse.Naam =
            updatedAvond4Daagse.Naam.Trim();

        avond4Daagse.Startdatum =
            updatedAvond4Daagse.Startdatum;

        avond4Daagse.Einddatum =
            updatedAvond4Daagse.Einddatum;

        await _context.SaveChangesAsync();

        return Ok(avond4Daagse);
    }

    [HttpDelete("{id:int}")]
    [Authorize(Policy = Permissions.Avond4DaagsesAanpassen)]
    public async Task<IActionResult> Delete(int id)
    {
        var avond4Daagse = await _context.Avond4Daagses
            .FindAsync(id);

        if (avond4Daagse is null)
        {
            return NotFound(
                "De Avond4Daagse bestaat niet.");
        }

        var heeftAvonden = await _context.Avonden
            .AnyAsync(a => a.Avond4DaagseId == id);

        if (heeftAvonden)
        {
            return Conflict(
                "Deze Avond4Daagse kan niet worden verwijderd omdat er avonden aan gekoppeld zijn.");
        }

        _context.Avond4Daagses.Remove(avond4Daagse);
        await _context.SaveChangesAsync();

        return NoContent();
    }

    private static string? ValidateEvent(
        Avond4Daagse.Models.Avond4Daagse avond4Daagse)
    {
        if (string.IsNullOrWhiteSpace(avond4Daagse.Naam))
        {
            return "De naam van de Avond4Daagse is verplicht.";
        }

        if (avond4Daagse.Startdatum == default ||
            avond4Daagse.Einddatum == default)
        {
            return "De startdatum en einddatum zijn verplicht.";
        }

        if (avond4Daagse.Startdatum >
            avond4Daagse.Einddatum)
        {
            return "De startdatum mag niet na de einddatum liggen.";
        }

        return null;
    }
}