using Avond4Daagse.Authorization;
using Avond4Daagse.Data;
using Avond4Daagse.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Avond4Daagse.Controllers;

[ApiController]
[Route("api/[controller]")]
public class SponsorenController : ControllerBase
{
    private readonly Avond4DaagseDbContext _context;

    public SponsorenController(
        Avond4DaagseDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    [AllowAnonymous]
    public async Task<IActionResult> GetAll()
    {
        var sponsoren = await _context.Sponsoren
            .AsNoTracking()
            .OrderBy(s => s.SponsorNaam)
            .ToListAsync();

        return Ok(sponsoren);
    }

    [HttpGet("{id:int}")]
    [AllowAnonymous]
    public async Task<IActionResult> GetById(int id)
    {
        var sponsor = await _context.Sponsoren
            .AsNoTracking()
            .FirstOrDefaultAsync(s => s.SponsorId == id);

        if (sponsor is null)
        {
            return NotFound("De sponsor bestaat niet.");
        }

        return Ok(sponsor);
    }

    [HttpPost]
    [Authorize(Policy = Permissions.sponsorenAanpassen)]
    public async Task<IActionResult> Create(
        [FromBody] Sponsor sponsor)
    {
        if (string.IsNullOrWhiteSpace(sponsor.SponsorNaam))
        {
            return BadRequest(
                "De naam van de sponsor is verplicht.");
        }

        sponsor.SponsorId = 0;
        sponsor.SponsorNaam = sponsor.SponsorNaam.Trim();

        var bestaatAl = await _context.Sponsoren
            .AnyAsync(s =>
                s.SponsorNaam == sponsor.SponsorNaam);

        if (bestaatAl)
        {
            return Conflict("Deze sponsor bestaat al.");
        }

        _context.Sponsoren.Add(sponsor);
        await _context.SaveChangesAsync();

        return CreatedAtAction(
            nameof(GetById),
            new { id = sponsor.SponsorId },
            sponsor);
    }

    [HttpPut("{id:int}")]
    [Authorize(Policy = Permissions.sponsorenAanpassen)]
    public async Task<IActionResult> Update(
        int id,
        [FromBody] Sponsor updatedSponsor)
    {
        var sponsor = await _context.Sponsoren
            .FindAsync(id);

        if (sponsor is null)
        {
            return NotFound("De sponsor bestaat niet.");
        }

        if (string.IsNullOrWhiteSpace(
                updatedSponsor.SponsorNaam))
        {
            return BadRequest(
                "De naam van de sponsor is verplicht.");
        }

        var sponsorNaam =
            updatedSponsor.SponsorNaam.Trim();

        var naamBestaatAl = await _context.Sponsoren
            .AnyAsync(s =>
                s.SponsorId != id &&
                s.SponsorNaam == sponsorNaam);

        if (naamBestaatAl)
        {
            return Conflict("Deze sponsor bestaat al.");
        }

        sponsor.SponsorNaam = sponsorNaam;
        sponsor.Beschrijving =
            updatedSponsor.Beschrijving;
        sponsor.LogoUrl =
            updatedSponsor.LogoUrl;
        sponsor.WebsiteUrl =
            updatedSponsor.WebsiteUrl;

        await _context.SaveChangesAsync();

        return Ok(sponsor);
    }

    [HttpDelete("{id:int}")]
    [Authorize(Policy = Permissions.sponsorenAanpassen)]
    public async Task<IActionResult> Delete(int id)
    {
        var sponsor = await _context.Sponsoren
            .FindAsync(id);

        if (sponsor is null)
        {
            return NotFound("De sponsor bestaat niet.");
        }

        _context.Sponsoren.Remove(sponsor);
        await _context.SaveChangesAsync();

        return NoContent();
    }
}