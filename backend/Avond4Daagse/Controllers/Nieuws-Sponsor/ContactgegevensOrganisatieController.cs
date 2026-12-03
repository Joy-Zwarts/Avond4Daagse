using Avond4Daagse.Data;
using Avond4Daagse.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Avond4Daagse.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ContactgegevensOrganisatieController : ControllerBase
{
    private readonly Avond4DaagseDbContext _context;

    public ContactgegevensOrganisatieController(
        Avond4DaagseDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var gegevens = await _context.ContactgegevensOrganisaties
            .AsNoTracking()
            .ToListAsync();

        return Ok(gegevens);
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(int id)
    {
        var gegevens = await _context.ContactgegevensOrganisaties
            .AsNoTracking()
            .FirstOrDefaultAsync(c =>
                c.ContactgegevensId == id);

        if (gegevens is null)
        {
            return NotFound(
                "De contactgegevens van de organisatie bestaan niet.");
        }

        return Ok(gegevens);
    }

    [HttpPost]
    public async Task<IActionResult> Create(
        [FromBody] ContactgegevensOrganisatie gegevens)
    {
        _context.ContactgegevensOrganisaties.Add(gegevens);
        await _context.SaveChangesAsync();

        return CreatedAtAction(
            nameof(GetById),
            new { id = gegevens.ContactgegevensId },
            gegevens);
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(
        int id,
        [FromBody] ContactgegevensOrganisatie updatedGegevens)
    {
        var gegevens = await _context.ContactgegevensOrganisaties
            .FindAsync(id);

        if (gegevens is null)
        {
            return NotFound(
                "De contactgegevens van de organisatie bestaan niet.");
        }

        gegevens.Emailadres = updatedGegevens.Emailadres;
        gegevens.Telefoonnummer = updatedGegevens.Telefoonnummer;
        gegevens.Beschikbaarheid = updatedGegevens.Beschikbaarheid;

        await _context.SaveChangesAsync();

        return Ok(gegevens);
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var gegevens = await _context.ContactgegevensOrganisaties
            .FindAsync(id);

        if (gegevens is null)
        {
            return NotFound(
                "De contactgegevens van de organisatie bestaan niet.");
        }

        _context.ContactgegevensOrganisaties.Remove(gegevens);
        await _context.SaveChangesAsync();

        return NoContent();
    }
}