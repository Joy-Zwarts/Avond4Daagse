using Avond4Daagse.Data;
using Avond4Daagse.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Avond4Daagse.Controllers;

[ApiController]
[Route("api/[controller]")]
public class VoorzieningenController : ControllerBase
{
    private readonly Avond4DaagseDbContext _context;

    public VoorzieningenController(Avond4DaagseDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var voorzieningen = await _context.Voorzieningen
            .AsNoTracking()
            .ToListAsync();

        return Ok(voorzieningen);
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] Voorziening voorziening)
    {
        _context.Voorzieningen.Add(voorziening);
        await _context.SaveChangesAsync();

        return CreatedAtAction(
            nameof(GetAll),
            new { id = voorziening.VoorzieningId },
            voorziening);
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(int id)
    {
        var voorziening = await _context.Voorzieningen
            .AsNoTracking()
            .FirstOrDefaultAsync(v => v.VoorzieningId == id);

        if (voorziening is null)
        {
            return NotFound("De voorziening bestaat niet.");
        }

        return Ok(voorziening);
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(
        int id,
        [FromBody] Voorziening updatedVoorziening)
    {
        var voorziening = await _context.Voorzieningen
            .FindAsync(id);

        if (voorziening is null)
        {
            return NotFound("De voorziening bestaat niet.");
        }

        voorziening.VoorzieningNaam = updatedVoorziening.VoorzieningNaam;
        voorziening.Beschrijving = updatedVoorziening.Beschrijving;
        voorziening.Icoon = updatedVoorziening.Icoon;

        await _context.SaveChangesAsync();

        return Ok(voorziening);
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var voorziening = await _context.Voorzieningen
            .FindAsync(id);

        if (voorziening is null)
        {
            return NotFound("De voorziening bestaat niet.");
        }

        var isGekoppeld = await _context.RouteVoorzieningen
            .AnyAsync(rv => rv.VoorzieningId == id);

        if (isGekoppeld)
        {
            return Conflict(
                "Deze voorziening kan niet worden verwijderd omdat hij aan een route gekoppeld is.");
        }

        _context.Voorzieningen.Remove(voorziening);
        await _context.SaveChangesAsync();

        return NoContent();
    }
}