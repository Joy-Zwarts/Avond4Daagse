using Avond4Daagse.Data;
using Avond4Daagse.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Avond4Daagse.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ContactpersonenController : ControllerBase
{
    private readonly Avond4DaagseDbContext _context;

    public ContactpersonenController(Avond4DaagseDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var contactpersonen = await _context.Contactpersonen
            .AsNoTracking()
            .ToListAsync();

        return Ok(contactpersonen);
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(int id)
    {
        var contactpersoon = await _context.Contactpersonen
            .AsNoTracking()
            .FirstOrDefaultAsync(c => c.ContactpersoonId == id);

        if (contactpersoon is null)
        {
            return NotFound("De contactpersoon bestaat niet.");
        }

        return Ok(contactpersoon);
    }

    [HttpPost]
    public async Task<IActionResult> Create(
        [FromBody] Contactpersoon contactpersoon)
    {
        _context.Contactpersonen.Add(contactpersoon);
        await _context.SaveChangesAsync();

        return CreatedAtAction(
            nameof(GetById),
            new { id = contactpersoon.ContactpersoonId },
            contactpersoon);
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(
        int id,
        [FromBody] Contactpersoon updatedContactpersoon)
    {
        var contactpersoon = await _context.Contactpersonen
            .FindAsync(id);

        if (contactpersoon is null)
        {
            return NotFound("De contactpersoon bestaat niet.");
        }

        contactpersoon.Voornaam = updatedContactpersoon.Voornaam;
        contactpersoon.Achternaam = updatedContactpersoon.Achternaam;
        contactpersoon.Emailadres = updatedContactpersoon.Emailadres;
        contactpersoon.Telefoonnummer = updatedContactpersoon.Telefoonnummer;
        contactpersoon.Postcode = updatedContactpersoon.Postcode;
        contactpersoon.NieuwsbriefRegistratie =
            updatedContactpersoon.NieuwsbriefRegistratie;

        await _context.SaveChangesAsync();

        return Ok(contactpersoon);
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var contactpersoon = await _context.Contactpersonen
            .FindAsync(id);

        if (contactpersoon is null)
        {
            return NotFound("De contactpersoon bestaat niet.");
        }

        var heeftKinderen = await _context.Kinderen
            .AnyAsync(k => k.ContactpersoonId == id);

        if (heeftKinderen)
        {
            return Conflict(
                "Deze contactpersoon kan niet worden verwijderd omdat er kinderen aan gekoppeld zijn.");
        }

        _context.Contactpersonen.Remove(contactpersoon);
        await _context.SaveChangesAsync();

        return NoContent();
    }
}