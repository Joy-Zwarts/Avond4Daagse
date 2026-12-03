using Avond4Daagse.Data;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Avond4Daagse.Models;

namespace Avond4Daagse.Controllers;

[ApiController]
[Route("api/[controller]")]
public class Avond4DaagsesController : ControllerBase
{
    private readonly Avond4DaagseDbContext _context;

    public Avond4DaagsesController(Avond4DaagseDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var avond4Daagses = await _context.Avond4Daagses
            .Include(a => a.Avonden)
            .AsNoTracking()
            .ToListAsync();

        return Ok(avond4Daagses);
    }

    [HttpPost]
    public async Task<IActionResult> Create(Avond4Daagse.Models.Avond4Daagse avond4Daagse)
    {
        _context.Avond4Daagses.Add(avond4Daagse);
        await _context.SaveChangesAsync();

        return CreatedAtAction(
            nameof(GetAll),
            new { id = avond4Daagse.Avond4DaagseId },
            avond4Daagse);
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(int id)
    {
        var avond4Daagse = await _context.Avond4Daagses
            .Include(a => a.Avonden)
            .AsNoTracking()
            .FirstOrDefaultAsync(a => a.Avond4DaagseId == id);

        if (avond4Daagse is null)
        {
            return NotFound("De Avond4Daagse bestaat niet.");
        }

        return Ok(avond4Daagse);
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(
        int id,
        [FromBody] Avond4Daagse.Models.Avond4Daagse updatedAvond4Daagse)
    {
        var avond4Daagse = await _context.Avond4Daagses
            .FindAsync(id);

        if (avond4Daagse is null)
        {
            return NotFound("De Avond4Daagse bestaat niet.");
        }

        avond4Daagse.Naam = updatedAvond4Daagse.Naam;
        avond4Daagse.Startdatum = updatedAvond4Daagse.Startdatum;
        avond4Daagse.Einddatum = updatedAvond4Daagse.Einddatum;

        await _context.SaveChangesAsync();

        return Ok(avond4Daagse);
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var avond4Daagse = await _context.Avond4Daagses
            .FindAsync(id);

        if (avond4Daagse is null)
        {
            return NotFound("De Avond4Daagse bestaat niet.");
        }

        _context.Avond4Daagses.Remove(avond4Daagse);
        await _context.SaveChangesAsync();

        return NoContent();
    }
}