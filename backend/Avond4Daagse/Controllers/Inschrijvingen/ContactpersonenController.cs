using Avond4Daagse.Authorization;
using Avond4Daagse.Data;
using Avond4Daagse.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Avond4Daagse.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ContactpersonenController : ControllerBase
{
    private readonly Avond4DaagseDbContext _context;

    public ContactpersonenController(
        Avond4DaagseDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    [Authorize(Policy = Permissions.contactpersonenBekijken)]
    public async Task<IActionResult> GetAll()
    {
        var contactpersonen = await _context.Contactpersonen
            .AsNoTracking()
            .ToListAsync();

        return Ok(contactpersonen);
    }

    [HttpGet("{id:int}")]
    [Authorize(Policy = Permissions.contactpersonenBekijken)]
    public async Task<IActionResult> GetById(int id)
    {
        var contactpersoon = await _context.Contactpersonen
            .AsNoTracking()
            .FirstOrDefaultAsync(c =>
                c.ContactpersoonId == id);

        if (contactpersoon is null)
        {
            return NotFound(
                "De contactpersoon bestaat niet.");
        }

        return Ok(contactpersoon);
    }

    [HttpPost]
    [Authorize(Policy = Permissions.contactpersonenAanpassen)]
    public async Task<IActionResult> Create(
        [FromBody] Contactpersoon contactpersoon)
    {
        contactpersoon.ContactpersoonId = 0;

        contactpersoon.Voornaam =
            contactpersoon.Voornaam.Trim();

        contactpersoon.Achternaam =
            contactpersoon.Achternaam.Trim();

        contactpersoon.Emailadres =
            contactpersoon.Emailadres.Trim();

        contactpersoon.Telefoonnummer =
            contactpersoon.Telefoonnummer.Trim();

        contactpersoon.Postcode =
            contactpersoon.Postcode.Trim();

        _context.Contactpersonen.Add(contactpersoon);
        await _context.SaveChangesAsync();

        return CreatedAtAction(
            nameof(GetById),
            new { id = contactpersoon.ContactpersoonId },
            contactpersoon);
    }

    [HttpPut("{id:int}")]
    [Authorize(Policy = Permissions.contactpersonenAanpassen)]
    public async Task<IActionResult> Update(
        int id,
        [FromBody] Contactpersoon updatedContactpersoon)
    {
        var contactpersoon = await _context.Contactpersonen
            .FindAsync(id);

        if (contactpersoon is null)
        {
            return NotFound(
                "De contactpersoon bestaat niet.");
        }

        contactpersoon.Voornaam =
            updatedContactpersoon.Voornaam.Trim();

        contactpersoon.Achternaam =
            updatedContactpersoon.Achternaam.Trim();

        contactpersoon.Emailadres =
            updatedContactpersoon.Emailadres.Trim();

        contactpersoon.Telefoonnummer =
            updatedContactpersoon.Telefoonnummer.Trim();

        contactpersoon.Postcode =
            updatedContactpersoon.Postcode.Trim();

        contactpersoon.NieuwsbriefRegistratie =
            updatedContactpersoon.NieuwsbriefRegistratie;

        await _context.SaveChangesAsync();

        return Ok(contactpersoon);
    }

    [HttpDelete("{id:int}")]
    [Authorize(Policy = Permissions.contactpersonenAanpassen)]
    public async Task<IActionResult> Delete(int id)
    {
        var contactpersoon = await _context.Contactpersonen
            .FindAsync(id);

        if (contactpersoon is null)
        {
            return NotFound(
                "De contactpersoon bestaat niet.");
        }

        var heeftKinderen = await _context.Kinderen
            .AnyAsync(k =>
                k.ContactpersoonId == id);

        if (heeftKinderen)
        {
            return Conflict(
                "Deze contactpersoon kan niet worden verwijderd omdat er kinderen aan gekoppeld zijn.");
        }

        var heeftInschrijvingen = await _context.Inschrijvingen
            .AnyAsync(i =>
                i.ContactpersoonId == id);

        if (heeftInschrijvingen)
        {
            return Conflict(
                "Deze contactpersoon kan niet worden verwijderd omdat er inschrijvingen aan gekoppeld zijn.");
        }

        _context.Contactpersonen.Remove(contactpersoon);
        await _context.SaveChangesAsync();

        return NoContent();
    }
}