using Avond4Daagse.Data;
using Avond4Daagse.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Avond4Daagse.Authorization;
using Avond4Daagse.Models.AuthIdentity;
using Microsoft.AspNetCore.Authorization;

namespace Avond4Daagse.Controllers;

[ApiController]
[Authorize(Policy = Permissions.RollenEnRechtenBeheren)]
[Route("api/[controller]")]
public class RechtenController : ControllerBase
{
    private readonly Avond4DaagseDbContext _context;

    public RechtenController(Avond4DaagseDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var rechten = await _context.Rechten
            .Include(r => r.RolRechten)
                .ThenInclude(rr => rr.Rol)
            .AsNoTracking()
            .ToListAsync();

        return Ok(rechten);
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(int id)
    {
        var recht = await _context.Rechten
            .Include(r => r.RolRechten)
                .ThenInclude(rr => rr.Rol)
            .AsNoTracking()
            .FirstOrDefaultAsync(r => r.RechtId == id);

        if (recht is null)
        {
            return NotFound("Het recht bestaat niet.");
        }

        return Ok(recht);
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] Recht recht)
    {
        var bestaatAl = await _context.Rechten
            .AnyAsync(r => r.RechtNaam == recht.RechtNaam);

        if (bestaatAl)
        {
            return Conflict("Dit recht bestaat al.");
        }

        _context.Rechten.Add(recht);
        await _context.SaveChangesAsync();

        return CreatedAtAction(
            nameof(GetById),
            new { id = recht.RechtId },
            recht);
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(
        int id,
        [FromBody] Recht updatedRecht)
    {
        var recht = await _context.Rechten.FindAsync(id);

        if (recht is null)
        {
            return NotFound("Het recht bestaat niet.");
        }

        var bestaatAl = await _context.Rechten
            .AnyAsync(r =>
                r.RechtId != id &&
                r.RechtNaam == updatedRecht.RechtNaam);

        if (bestaatAl)
        {
            return Conflict("Dit recht bestaat al.");
        }

        recht.RechtNaam = updatedRecht.RechtNaam;

        await _context.SaveChangesAsync();

        return Ok(recht);
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var recht = await _context.Rechten.FindAsync(id);

        if (recht is null)
        {
            return NotFound("Het recht bestaat niet.");
        }

        var isGekoppeld = await _context.RolRechten
            .AnyAsync(rr => rr.RechtId == id);

        if (isGekoppeld)
        {
            return Conflict(
                "Dit recht kan niet worden verwijderd omdat het aan een rol gekoppeld is.");
        }

        _context.Rechten.Remove(recht);
        await _context.SaveChangesAsync();

        return NoContent();
    }
}