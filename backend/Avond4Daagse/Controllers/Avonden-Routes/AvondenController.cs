using Avond4Daagse.Authorization;
using Avond4Daagse.Data;
using Avond4Daagse.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Avond4Daagse.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AvondenController : ControllerBase
{
    private readonly Avond4DaagseDbContext _context;

    public AvondenController(Avond4DaagseDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var avonden = await _context.Avonden
            .AsNoTracking()
            .OrderBy(a => a.Avond4DaagseId)
            .ThenBy(a => a.Avondnummer)
            .ToListAsync();

        return Ok(avonden);
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(int id)
    {
        var avond = await _context.Avonden
            .AsNoTracking()
            .FirstOrDefaultAsync(a => a.AvondId == id);

        if (avond is null)
        {
            return NotFound("De avond bestaat niet.");
        }

        return Ok(avond);
    }

    [HttpPost]
    [Authorize(Policy = Permissions.AvondenAanpassen)]
    public async Task<IActionResult> Create(
        [FromBody] Avond avond)
    {
        if (avond.Eindtijd <= avond.Starttijd)
        {
            return BadRequest(
                "De eindtijd moet later zijn dan de starttijd.");
        }

        var evenementBestaat = await _context.Avond4Daagses
            .AnyAsync(a =>
                a.Avond4DaagseId == avond.Avond4DaagseId);

        if (!evenementBestaat)
        {
            return BadRequest(
                "De opgegeven Avond4Daagse bestaat niet.");
        }

        var avondnummerBestaat = await _context.Avonden
            .AnyAsync(a =>
                a.Avond4DaagseId == avond.Avond4DaagseId &&
                a.Avondnummer == avond.Avondnummer);

        if (avondnummerBestaat)
        {
            return Conflict(
                "Dit avondnummer bestaat al binnen deze Avond4Daagse.");
        }

        _context.Avonden.Add(avond);
        await _context.SaveChangesAsync();

        return CreatedAtAction(
            nameof(GetById),
            new { id = avond.AvondId },
            avond);
    }

    [HttpPut("{id:int}")]
    [Authorize(Policy = Permissions.AvondenAanpassen)]
    public async Task<IActionResult> Update(
        int id,
        [FromBody] Avond updatedAvond)
    {
        var avond = await _context.Avonden
            .FindAsync(id);

        if (avond is null)
        {
            return NotFound("De avond bestaat niet.");
        }

        if (updatedAvond.Eindtijd <= updatedAvond.Starttijd)
        {
            return BadRequest(
                "De eindtijd moet later zijn dan de starttijd.");
        }

        var evenementBestaat = await _context.Avond4Daagses
            .AnyAsync(a =>
                a.Avond4DaagseId == updatedAvond.Avond4DaagseId);

        if (!evenementBestaat)
        {
            return BadRequest(
                "De opgegeven Avond4Daagse bestaat niet.");
        }

        var avondnummerBestaat = await _context.Avonden
            .AnyAsync(a =>
                a.AvondId != id &&
                a.Avond4DaagseId == updatedAvond.Avond4DaagseId &&
                a.Avondnummer == updatedAvond.Avondnummer);

        if (avondnummerBestaat)
        {
            return Conflict(
                "Dit avondnummer bestaat al binnen deze Avond4Daagse.");
        }

        avond.Avond4DaagseId = updatedAvond.Avond4DaagseId;
        avond.Avondnummer = updatedAvond.Avondnummer;
        avond.Datum = updatedAvond.Datum;
        avond.Starttijd = updatedAvond.Starttijd;
        avond.Eindtijd = updatedAvond.Eindtijd;

        await _context.SaveChangesAsync();

        return Ok(avond);
    }

    [HttpDelete("{id:int}")]
    [Authorize(Policy = Permissions.AvondenAanpassen)]
    public async Task<IActionResult> Delete(int id)
    {
        var avond = await _context.Avonden
            .FindAsync(id);

        if (avond is null)
        {
            return NotFound("De avond bestaat niet.");
        }

        var heeftRoutes = await _context.AvondRoutes
            .AnyAsync(ar => ar.AvondId == id);

        if (heeftRoutes)
        {
            return Conflict(
                "Deze avond kan niet worden verwijderd omdat er routes aan gekoppeld zijn.");
        }

        _context.Avonden.Remove(avond);
        await _context.SaveChangesAsync();

        return NoContent();
    }
}