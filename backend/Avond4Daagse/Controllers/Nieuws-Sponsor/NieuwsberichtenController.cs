using Avond4Daagse.Authorization;
using Avond4Daagse.Data;
using Avond4Daagse.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Avond4Daagse.Controllers;

[ApiController]
[Route("api/[controller]")]
public class NieuwsberichtenController : ControllerBase
{
    private readonly Avond4DaagseDbContext _context;

    public NieuwsberichtenController(
        Avond4DaagseDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    [AllowAnonymous]
    public async Task<IActionResult> GetAll()
    {
        var nieuwsberichten = await _context.Nieuwsberichten
            .AsNoTracking()
            .OrderByDescending(n => n.PublicatieDatum)
            .ToListAsync();

        return Ok(nieuwsberichten);
    }

    [HttpGet("{id:int}")]
    [AllowAnonymous]
    public async Task<IActionResult> GetById(int id)
    {
        var nieuwsbericht = await _context.Nieuwsberichten
            .AsNoTracking()
            .FirstOrDefaultAsync(n =>
                n.NieuwsberichtId == id);

        if (nieuwsbericht is null)
        {
            return NotFound(
                "Het nieuwsbericht bestaat niet.");
        }

        return Ok(nieuwsbericht);
    }

    [HttpPost]
    [Authorize(Policy = Permissions.nieuwsberichtenAanpassen)]
    public async Task<IActionResult> Create(
        [FromBody] Nieuwsbericht nieuwsbericht)
    {
        var medewerkerBestaat = await _context.Medewerkersaccounts
            .AnyAsync(m =>
                m.AccountId == nieuwsbericht.MedewerkersaccountId);

        if (!medewerkerBestaat)
        {
            return BadRequest(
                "Het schrijvende medewerkersaccount bestaat niet.");
        }

        if (string.IsNullOrWhiteSpace(nieuwsbericht.NieuwsTitel))
        {
            return BadRequest(
                "De titel van het nieuwsbericht is verplicht.");
        }

        if (string.IsNullOrWhiteSpace(nieuwsbericht.Inhoud))
        {
            return BadRequest(
                "De inhoud van het nieuwsbericht is verplicht.");
        }

        nieuwsbericht.NieuwsberichtId = 0;
        nieuwsbericht.NieuwsTitel =
            nieuwsbericht.NieuwsTitel.Trim();

        nieuwsbericht.Inhoud =
            nieuwsbericht.Inhoud.Trim();

        nieuwsbericht.PublicatieDatum =
            DateTime.UtcNow;

        _context.Nieuwsberichten.Add(nieuwsbericht);
        await _context.SaveChangesAsync();

        return CreatedAtAction(
            nameof(GetById),
            new { id = nieuwsbericht.NieuwsberichtId },
            nieuwsbericht);
    }

    [HttpPut("{id:int}")]
    [Authorize(Policy = Permissions.nieuwsberichtenAanpassen)]
    public async Task<IActionResult> Update(
        int id,
        [FromBody] Nieuwsbericht updatedNieuwsbericht)
    {
        var nieuwsbericht = await _context.Nieuwsberichten
            .FindAsync(id);

        if (nieuwsbericht is null)
        {
            return NotFound(
                "Het nieuwsbericht bestaat niet.");
        }

        var medewerkerBestaat = await _context.Medewerkersaccounts
            .AnyAsync(m =>
                m.AccountId ==
                updatedNieuwsbericht.MedewerkersaccountId);

        if (!medewerkerBestaat)
        {
            return BadRequest(
                "Het schrijvende medewerkersaccount bestaat niet.");
        }

        if (string.IsNullOrWhiteSpace(
                updatedNieuwsbericht.NieuwsTitel))
        {
            return BadRequest(
                "De titel van het nieuwsbericht is verplicht.");
        }

        if (string.IsNullOrWhiteSpace(
                updatedNieuwsbericht.Inhoud))
        {
            return BadRequest(
                "De inhoud van het nieuwsbericht is verplicht.");
        }

        nieuwsbericht.MedewerkersaccountId =
            updatedNieuwsbericht.MedewerkersaccountId;

        nieuwsbericht.NieuwsTitel =
            updatedNieuwsbericht.NieuwsTitel.Trim();

        nieuwsbericht.Beschrijving =
            updatedNieuwsbericht.Beschrijving;

        nieuwsbericht.ThumbnailImage =
            updatedNieuwsbericht.ThumbnailImage;

        nieuwsbericht.Inhoud =
            updatedNieuwsbericht.Inhoud.Trim();

        nieuwsbericht.NieuwsbriefUpdate =
            updatedNieuwsbericht.NieuwsbriefUpdate;

        await _context.SaveChangesAsync();

        return Ok(nieuwsbericht);
    }

    [HttpDelete("{id:int}")]
    [Authorize(Policy = Permissions.nieuwsberichtenAanpassen)]
    public async Task<IActionResult> Delete(int id)
    {
        var nieuwsbericht = await _context.Nieuwsberichten
            .FindAsync(id);

        if (nieuwsbericht is null)
        {
            return NotFound(
                "Het nieuwsbericht bestaat niet.");
        }

        _context.Nieuwsberichten.Remove(nieuwsbericht);
        await _context.SaveChangesAsync();

        return NoContent();
    }
}