using Avond4Daagse.Data;
using Avond4Daagse.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Avond4Daagse.Controllers;

[ApiController]
[Route("api/[controller]")]
public class RoutesController : ControllerBase
{
    private readonly Avond4DaagseDbContext _context;

    public RoutesController(Avond4DaagseDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var routes = await _context.Routes
            .AsNoTracking()
            .ToListAsync();

        return Ok(routes);
    }

    [HttpPost]
    public async Task<IActionResult> Create(Routes route)
    {
        _context.Routes.Add(route);
        await _context.SaveChangesAsync();

        return CreatedAtAction(
            nameof(GetAll),
            new { id = route.RouteId },
            route);
    }

    [HttpGet("/api/Avonden/{avondId:int}/routes")]
    public async Task<IActionResult> GetRoutesForAvond(int avondId)
    {
        var avondExists = await _context.Avonden
            .AnyAsync(a => a.AvondId == avondId);

        if (!avondExists)
        {
            return NotFound("De opgegeven avond bestaat niet.");
        }

        var routes = await _context.AvondRoutes
            .Where(ar => ar.AvondId == avondId)
            .Include(ar => ar.Route)
                .ThenInclude(r => r!.RouteVoorzieningen)
                    .ThenInclude(rv => rv.Voorziening)
            .Select(ar => new
            {
                ar.RouteId,
                ar.Starttijd,
                ar.Eindtijd,
                Route = new
                {
                    ar.Route!.RouteId,
                    ar.Route.Startlocatie,
                    ar.Route.Eindlocatie,
                    ar.Route.RouteLengte,
                    ar.Route.KorteBeschrijving,
                    ar.Route.Routebeschrijving,
                    Voorzieningen = ar.Route.RouteVoorzieningen
                        .Select(rv => new
                        {
                            rv.Voorziening!.VoorzieningId,
                            rv.Voorziening.VoorzieningNaam,
                            rv.Voorziening.Beschrijving,
                            rv.Voorziening.Icoon
                        })
                        .ToList()
                }
            })
            .AsNoTracking()
            .ToListAsync();

        return Ok(routes);
    }

    [HttpPost("{routeId:int}/avonden/{avondId:int}")]
    public async Task<IActionResult> KoppelRouteAanAvond(
        int routeId,
        int avondId,
        [FromBody] AvondRoute koppeling)
    {
        var routeBestaat = await _context.Routes
            .AnyAsync(r => r.RouteId == routeId);

        var avondBestaat = await _context.Avonden
            .AnyAsync(a => a.AvondId == avondId);

        if (!routeBestaat)
        {
            return NotFound("De route bestaat niet.");
        }

        if (!avondBestaat)
        {
            return NotFound("De avond bestaat niet.");
        }

        var bestaatAl = await _context.AvondRoutes
            .AnyAsync(ar =>
                ar.RouteId == routeId &&
                ar.AvondId == avondId);

        if (bestaatAl)
        {
            return Conflict("Deze route is al aan deze avond gekoppeld.");
        }

        koppeling.RouteId = routeId;
        koppeling.AvondId = avondId;

        _context.AvondRoutes.Add(koppeling);
        await _context.SaveChangesAsync();

        return Ok(koppeling);
    }

    [HttpPost("{routeId:int}/voorzieningen/{voorzieningId:int}")]
    public async Task<IActionResult> KoppelVoorzieningAanRoute(
        int routeId,
        int voorzieningId)
    {
        var routeBestaat = await _context.Routes
            .AnyAsync(r => r.RouteId == routeId);

        var voorzieningBestaat = await _context.Voorzieningen
            .AnyAsync(v => v.VoorzieningId == voorzieningId);

        if (!routeBestaat)
        {
            return NotFound("De route bestaat niet.");
        }

        if (!voorzieningBestaat)
        {
            return NotFound("De voorziening bestaat niet.");
        }

        var bestaatAl = await _context.RouteVoorzieningen
            .AnyAsync(rv =>
                rv.RouteId == routeId &&
                rv.VoorzieningId == voorzieningId);

        if (bestaatAl)
        {
            return Conflict("Deze voorziening is al aan deze route gekoppeld.");
        }

        var koppeling = new RouteVoorziening
        {
            RouteId = routeId,
            VoorzieningId = voorzieningId
        };

        _context.RouteVoorzieningen.Add(koppeling);
        await _context.SaveChangesAsync();

        return Ok(koppeling);
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(int id)
    {
        var route = await _context.Routes
            .AsNoTracking()
            .FirstOrDefaultAsync(r => r.RouteId == id);

        if (route is null)
        {
            return NotFound("De route bestaat niet.");
        }

        return Ok(route);
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(
        int id,
        [FromBody] Routes updatedRoute)
    {
        var route = await _context.Routes
            .FindAsync(id);

        if (route is null)
        {
            return NotFound("De route bestaat niet.");
        }

        route.Startlocatie = updatedRoute.Startlocatie;
        route.Eindlocatie = updatedRoute.Eindlocatie;
        route.RouteLengte = updatedRoute.RouteLengte;
        route.KorteBeschrijving = updatedRoute.KorteBeschrijving;
        route.Routebeschrijving = updatedRoute.Routebeschrijving;

        await _context.SaveChangesAsync();

        return Ok(route);
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var route = await _context.Routes
            .FindAsync(id);

        if (route is null)
        {
            return NotFound("De route bestaat niet.");
        }

        var heeftAvonden = await _context.AvondRoutes
            .AnyAsync(ar => ar.RouteId == id);

        if (heeftAvonden)
        {
            return Conflict(
                "Deze route kan niet worden verwijderd omdat hij aan een avond gekoppeld is.");
        }

        var heeftVoorzieningen = await _context.RouteVoorzieningen
            .AnyAsync(rv => rv.RouteId == id);

        if (heeftVoorzieningen)
        {
            return Conflict(
                "Deze route kan niet worden verwijderd omdat hij voorzieningen heeft.");
        }

        _context.Routes.Remove(route);
        await _context.SaveChangesAsync();

        return NoContent();
    }
}