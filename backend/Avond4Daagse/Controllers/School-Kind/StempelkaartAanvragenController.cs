using Avond4Daagse.Authorization;
using Avond4Daagse.Data;
using Avond4Daagse.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Avond4Daagse.Controllers;

[ApiController]
[Route("api/[controller]")]
public class StempelkaartAanvragenController : ControllerBase
{
    private readonly Avond4DaagseDbContext _context;

    public StempelkaartAanvragenController(
        Avond4DaagseDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    [Authorize(Policy = Permissions.stempelkaartAanvraagBekijken)]
    public async Task<IActionResult> GetAll()
    {
        var aanvragen = await _context.StempelkaartAanvragen
            .Include(a => a.Schoolaccount)
                .ThenInclude(s => s!.School)
            .AsNoTracking()
            .OrderByDescending(a => a.AanvraagDatum)
            .ToListAsync();

        return Ok(aanvragen);
    }

    [HttpGet("{id:int}")]
    [Authorize(Policy = Permissions.stempelkaartAanvraagBekijken)]
    public async Task<IActionResult> GetById(int id)
    {
        var aanvraag = await _context.StempelkaartAanvragen
            .Include(a => a.Schoolaccount)
                .ThenInclude(s => s!.School)
            .AsNoTracking()
            .FirstOrDefaultAsync(a => a.AanvraagId == id);

        if (aanvraag is null)
        {
            return NotFound(
                "De stempelkaartaanvraag bestaat niet.");
        }

        return Ok(aanvraag);
    }

    [HttpGet("schoolaccount/{schoolaccountId:int}")]
    [Authorize(Policy = Permissions.stempelkaartAanvraagBekijken)]
    public async Task<IActionResult> GetForSchoolaccount(
        int schoolaccountId)
    {
        var schoolaccountBestaat = await _context.Schoolaccounts
            .AnyAsync(s => s.AccountId == schoolaccountId);

        if (!schoolaccountBestaat)
        {
            return NotFound(
                "Het schoolaccount bestaat niet.");
        }

        var aanvragen = await _context.StempelkaartAanvragen
            .Where(a => a.SchoolaccountId == schoolaccountId)
            .AsNoTracking()
            .OrderByDescending(a => a.AanvraagDatum)
            .ToListAsync();

        return Ok(aanvragen);
    }

    [HttpPost]
    [Authorize(Policy = Permissions.stempelkaartAanvraagAanpassen)]
    public async Task<IActionResult> Create(
        [FromBody] StempelkaartAanvraag aanvraag)
    {
        if (aanvraag.SchoolaccountId <= 0)
        {
            return BadRequest(
                "SchoolaccountId is verplicht.");
        }

        if (aanvraag.AantalKaarten <= 0)
        {
            return BadRequest(
                "Het aantal kaarten moet groter zijn dan 0.");
        }

        var schoolaccountBestaat = await _context.Schoolaccounts
            .AnyAsync(s =>
                s.AccountId == aanvraag.SchoolaccountId);

        if (!schoolaccountBestaat)
        {
            return BadRequest(
                "Het schoolaccount bestaat niet.");
        }

        aanvraag.AanvraagId = 0;
        aanvraag.AanvraagDatum = DateTime.UtcNow;
        aanvraag.Status = "Ingediend";

        _context.StempelkaartAanvragen.Add(aanvraag);
        await _context.SaveChangesAsync();

        return CreatedAtAction(
            nameof(GetById),
            new { id = aanvraag.AanvraagId },
            aanvraag);
    }

    [HttpPut("{id:int}")]
    [Authorize(Policy = Permissions.stempelkaartAanvraagAanpassen)]
    public async Task<IActionResult> Update(
        int id,
        [FromBody] StempelkaartAanvraag updatedAanvraag)
    {
        var aanvraag = await _context.StempelkaartAanvragen
            .FindAsync(id);

        if (aanvraag is null)
        {
            return NotFound(
                "De stempelkaartaanvraag bestaat niet.");
        }

        if (updatedAanvraag.AantalKaarten <= 0)
        {
            return BadRequest(
                "Het aantal kaarten moet groter zijn dan 0.");
        }

        aanvraag.AantalKaarten =
            updatedAanvraag.AantalKaarten;

        await _context.SaveChangesAsync();

        return Ok(aanvraag);
    }

    [HttpDelete("{id:int}")]
    [Authorize(Policy = Permissions.stempelkaartAanvraagAanpassen)]
    public async Task<IActionResult> Delete(int id)
    {
        var aanvraag = await _context.StempelkaartAanvragen
            .FindAsync(id);

        if (aanvraag is null)
        {
            return NotFound(
                "De stempelkaartaanvraag bestaat niet.");
        }

        _context.StempelkaartAanvragen.Remove(aanvraag);
        await _context.SaveChangesAsync();

        return NoContent();
    }
}