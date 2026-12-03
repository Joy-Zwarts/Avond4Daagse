using Avond4Daagse.Data;
using Avond4Daagse.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Avond4Daagse.Controllers;

[ApiController]
[Route("api/[controller]")]
public class KinderenController : ControllerBase
{
    private readonly Avond4DaagseDbContext _context;

    public KinderenController(Avond4DaagseDbContext context)
    {
        _context = context; 
    }

    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var kinderen = await _context.Kinderen
            .AsNoTracking()
            .ToListAsync();

        return Ok(kinderen);
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(int id)
    {
        var kind = await _context.Kinderen
            .AsNoTracking()
            .FirstOrDefaultAsync(k => k.KindId == id);

        if (kind is null)
        {
            return NotFound("Het kind bestaat niet.");
        }

        return Ok(kind);
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] Kind kind)
    {
        var contactpersoonBestaat = await _context.Contactpersonen
            .AnyAsync(c => c.ContactpersoonId == kind.ContactpersoonId);

        if (!contactpersoonBestaat)
        {
            return BadRequest("De opgegeven contactpersoon bestaat niet.");
        }

        if (kind.KlasId.HasValue)
        {
            var klasBestaat = await _context.Klassen
                .AnyAsync(k => k.KlasId == kind.KlasId.Value);

            if (!klasBestaat)
            {
                return BadRequest("De opgegeven klas bestaat niet.");
            }
        }

        _context.Kinderen.Add(kind);
        await _context.SaveChangesAsync();

        return CreatedAtAction(
            nameof(GetById),
            new { id = kind.KindId },
            kind);
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(
        int id,
        [FromBody] Kind updatedKind)
    {
        var kind = await _context.Kinderen.FindAsync(id);

        if (kind is null)
        {
            return NotFound("Het kind bestaat niet.");
        }

        var contactpersoonBestaat = await _context.Contactpersonen
            .AnyAsync(c => c.ContactpersoonId == updatedKind.ContactpersoonId);

        if (!contactpersoonBestaat)
        {
            return BadRequest("De opgegeven contactpersoon bestaat niet.");
        }

        if (updatedKind.KlasId.HasValue)
        {
            var klasBestaat = await _context.Klassen
                .AnyAsync(k => k.KlasId == updatedKind.KlasId.Value);

            if (!klasBestaat)
            {
                return BadRequest("De opgegeven klas bestaat niet.");
            }
        }

        kind.ContactpersoonId = updatedKind.ContactpersoonId;
        kind.KlasId = updatedKind.KlasId;
        kind.Voornaam = updatedKind.Voornaam;
        kind.Achternaam = updatedKind.Achternaam;

        await _context.SaveChangesAsync();

        return Ok(kind);
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var kind = await _context.Kinderen.FindAsync(id);

        if (kind is null)
        {
            return NotFound("Het kind bestaat niet.");
        }

        var heeftInschrijvingen = await _context.InschrijvingKinderen
            .AnyAsync(ik => ik.KindId == id);

        if (heeftInschrijvingen)
        {
            return Conflict(
                "Dit kind kan niet worden verwijderd omdat het aan een inschrijving gekoppeld is.");
        }

        _context.Kinderen.Remove(kind);
        await _context.SaveChangesAsync();

        return NoContent();
    }
}