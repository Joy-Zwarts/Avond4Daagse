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
[Route("api/Rollen/{rolId:int}/rechten")]
public class RolRechtenController : ControllerBase
{
    private readonly Avond4DaagseDbContext _context;

    public RolRechtenController(Avond4DaagseDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<IActionResult> GetRechten(int rolId)
    {
        var rolBestaat = await _context.Rollen
            .AnyAsync(r => r.RolId == rolId);

        if (!rolBestaat)
        {
            return NotFound("De rol bestaat niet.");
        }

        var rechten = await _context.RolRechten
            .Where(rr => rr.RolId == rolId)
            .Include(rr => rr.Recht)
            .Select(rr => rr.Recht)
            .AsNoTracking()
            .ToListAsync();

        return Ok(rechten);
    }

    [HttpPost("{rechtId:int}")]
    public async Task<IActionResult> KoppelRecht(
        int rolId,
        int rechtId)
    {
        var rolBestaat = await _context.Rollen
            .AnyAsync(r => r.RolId == rolId);

        if (!rolBestaat)
        {
            return NotFound("De rol bestaat niet.");
        }

        var rechtBestaat = await _context.Rechten
            .AnyAsync(r => r.RechtId == rechtId);

        if (!rechtBestaat)
        {
            return NotFound("Het recht bestaat niet.");
        }

        var bestaatAl = await _context.RolRechten
            .AnyAsync(rr =>
                rr.RolId == rolId &&
                rr.RechtId == rechtId);

        if (bestaatAl)
        {
            return Conflict("Dit recht is al aan de rol gekoppeld.");
        }

        var koppeling = new RolRecht
        {
            RolId = rolId,
            RechtId = rechtId
        };

        _context.RolRechten.Add(koppeling);
        await _context.SaveChangesAsync();

        return Ok(koppeling);
    }

    [HttpDelete("{rechtId:int}")]
    public async Task<IActionResult> VerwijderRecht(
        int rolId,
        int rechtId)
    {
        var koppeling = await _context.RolRechten
            .FirstOrDefaultAsync(rr =>
                rr.RolId == rolId &&
                rr.RechtId == rechtId);

        if (koppeling is null)
        {
            return NotFound("Dit recht is niet aan de rol gekoppeld.");
        }

        _context.RolRechten.Remove(koppeling);
        await _context.SaveChangesAsync();

        return NoContent();
    }
}