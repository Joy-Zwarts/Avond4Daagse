using Avond4Daagse.Authorization;
using Avond4Daagse.Data;
using Avond4Daagse.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Avond4Daagse.Controllers;

[ApiController]
[Route("api/[controller]")]
public class TussenstopsController : ControllerBase
{
    private readonly Avond4DaagseDbContext _context;

    public TussenstopsController(Avond4DaagseDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var tussenstops = await _context.Tussenstops
            .AsNoTracking()
            .OrderBy(t => t.RouteId)
            .ThenBy(t => t.Volgorde)
            .ToListAsync();

        return Ok(tussenstops);
    }

    [HttpGet("route/{routeId:int}")]
    public async Task<IActionResult> GetForRoute(int routeId)
    {
        var routeBestaat = await _context.Routes
            .AnyAsync(r => r.RouteId == routeId);

        if (!routeBestaat)
        {
            return NotFound("De route bestaat niet.");
        }

        var tussenstops = await _context.Tussenstops
            .Where(t => t.RouteId == routeId)
            .AsNoTracking()
            .OrderBy(t => t.Volgorde)
            .ToListAsync();

        return Ok(tussenstops);
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(int id)
    {
        var tussenstop = await _context.Tussenstops
            .AsNoTracking()
            .FirstOrDefaultAsync(t => t.TussenstopId == id);

        if (tussenstop is null)
        {
            return NotFound("De tussenstop bestaat niet.");
        }

        return Ok(tussenstop);
    }

    [HttpPost]
    [Authorize(Policy = Permissions.RoutesAanpassen)]
    public async Task<IActionResult> Create(
        [FromBody] Tussenstop tussenstop)
    {
        var routeBestaat = await _context.Routes
            .AnyAsync(r => r.RouteId == tussenstop.RouteId);

        if (!routeBestaat)
        {
            return BadRequest("De opgegeven route bestaat niet.");
        }

        if (tussenstop.Volgorde < 1)
        {
            return BadRequest("De volgorde moet minimaal 1 zijn.");
        }

        var volgordeBestaat = await _context.Tussenstops
            .AnyAsync(t =>
                t.RouteId == tussenstop.RouteId &&
                t.Volgorde == tussenstop.Volgorde);

        if (volgordeBestaat)
        {
            return Conflict(
                "Deze volgorde bestaat al voor deze route.");
        }

        _context.Tussenstops.Add(tussenstop);
        await _context.SaveChangesAsync();

        return CreatedAtAction(
            nameof(GetById),
            new { id = tussenstop.TussenstopId },
            tussenstop);
    }

    [HttpPut("{id:int}")]
    [Authorize(Policy = Permissions.RoutesAanpassen)]
    public async Task<IActionResult> Update(
        int id,
        [FromBody] Tussenstop updatedTussenstop)
    {
        var tussenstop = await _context.Tussenstops
            .FindAsync(id);

        if (tussenstop is null)
        {
            return NotFound("De tussenstop bestaat niet.");
        }

        var routeBestaat = await _context.Routes
            .AnyAsync(r => r.RouteId == updatedTussenstop.RouteId);

        if (!routeBestaat)
        {
            return BadRequest("De opgegeven route bestaat niet.");
        }

        if (updatedTussenstop.Volgorde < 1)
        {
            return BadRequest("De volgorde moet minimaal 1 zijn.");
        }

        var volgordeBestaat = await _context.Tussenstops
            .AnyAsync(t =>
                t.TussenstopId != id &&
                t.RouteId == updatedTussenstop.RouteId &&
                t.Volgorde == updatedTussenstop.Volgorde);

        if (volgordeBestaat)
        {
            return Conflict(
                "Deze volgorde bestaat al voor deze route.");
        }

        tussenstop.RouteId = updatedTussenstop.RouteId;
        tussenstop.Volgorde = updatedTussenstop.Volgorde;
        tussenstop.Locatie = updatedTussenstop.Locatie;

        await _context.SaveChangesAsync();

        return Ok(tussenstop);
    }

    [HttpDelete("{id:int}")]
    [Authorize(Policy = Permissions.RoutesAanpassen)]
    public async Task<IActionResult> Delete(int id)
    {
        var tussenstop = await _context.Tussenstops
            .FindAsync(id);

        if (tussenstop is null)
        {
            return NotFound("De tussenstop bestaat niet.");
        }

        _context.Tussenstops.Remove(tussenstop);
        await _context.SaveChangesAsync();

        return NoContent();
    }
}