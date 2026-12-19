using Avond4Daagse.Authorization;
using Avond4Daagse.Data;
using Avond4Daagse.Models;
using Microsoft.AspNetCore.Authorization;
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
                    ar.Route.RoutePdf,
                    Tussenstops = ar.Route.Tussenstops
                        .OrderBy(t => t.Volgorde)
                        .Select(t => new
                        {
                            t.TussenstopId,
                            t.Volgorde,
                            t.Locatie
                        })
                        .ToList(),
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

    [HttpPost]
    [Authorize(Policy = Permissions.RoutesAanpassen)]
    public async Task<IActionResult> Create([FromBody] Routes route)
    {
        _context.Routes.Add(route);
        await _context.SaveChangesAsync();

        return CreatedAtAction(
            nameof(GetById),
            new { id = route.RouteId },
            route);
    }

    [HttpPut("{id:int}")]
    [Authorize(Policy = Permissions.RoutesAanpassen)]
    public async Task<IActionResult> Update(
        int id,
        [FromBody] Routes updatedRoute)
    {
        var route = await _context.Routes.FindAsync(id);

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
    [Authorize(Policy = Permissions.RoutesAanpassen)]
    public async Task<IActionResult> Delete(int id)
    {
        var route = await _context.Routes.FindAsync(id);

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

    [HttpPost("{routeId:int}/avonden/{avondId:int}")]
    [Authorize(Policy = Permissions.RoutesAanpassen)]
    public async Task<IActionResult> KoppelRouteAanAvond(
        int routeId,
        int avondId,
        [FromBody] AvondRoute koppeling)
    {
        var routeBestaat = await _context.Routes
            .AnyAsync(r => r.RouteId == routeId);

        if (!routeBestaat)
        {
            return NotFound("De route bestaat niet.");
        }

        var avondBestaat = await _context.Avonden
            .AnyAsync(a => a.AvondId == avondId);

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

    [HttpPut("{routeId:int}/avonden/{avondId:int}")]
    [Authorize(Policy = Permissions.RoutesAanpassen)]
    public async Task<IActionResult> UpdateRouteTijd(
        int routeId,
        int avondId,
        [FromBody] AvondRoute updatedKoppeling)
    {
        var koppeling = await _context.AvondRoutes
            .FirstOrDefaultAsync(ar =>
                ar.RouteId == routeId &&
                ar.AvondId == avondId);

        if (koppeling is null)
        {
            return NotFound("Deze route is niet aan deze avond gekoppeld.");
        }

        if (updatedKoppeling.Starttijd >= updatedKoppeling.Eindtijd)
        {
            return BadRequest(
                "De starttijd moet vóór de eindtijd liggen.");
        }

        koppeling.Starttijd = updatedKoppeling.Starttijd;
        koppeling.Eindtijd = updatedKoppeling.Eindtijd;

        await _context.SaveChangesAsync();

        return Ok(koppeling);
    }

    [HttpPost("{routeId:int}/voorzieningen/{voorzieningId:int}")]
    [Authorize(Policy = Permissions.RoutesAanpassen)]
    public async Task<IActionResult> KoppelVoorzieningAanRoute(
        int routeId,
        int voorzieningId)
    {
        var routeBestaat = await _context.Routes
            .AnyAsync(r => r.RouteId == routeId);

        if (!routeBestaat)
        {
            return NotFound("De route bestaat niet.");
        }

        var voorzieningBestaat = await _context.Voorzieningen
            .AnyAsync(v => v.VoorzieningId == voorzieningId);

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

    [HttpPost("{id:int}/pdf")]
    [Authorize(Policy = Permissions.RoutesAanpassen)]
    [RequestSizeLimit(10_000_000)]
    public async Task<IActionResult> UploadPdf(
        int id,
        IFormFile bestand)
    {
        var route = await _context.Routes.FindAsync(id);

        if (route is null)
        {
            return NotFound("De route bestaat niet.");
        }

        if (bestand is null || bestand.Length == 0)
        {
            return BadRequest("Selecteer een PDF-bestand.");
        }

        var extensie = Path.GetExtension(bestand.FileName);

        if (!string.Equals(
                extensie,
                ".pdf",
                StringComparison.OrdinalIgnoreCase) ||
            !string.Equals(
                bestand.ContentType,
                "application/pdf",
                StringComparison.OrdinalIgnoreCase))
        {
            return BadRequest("Alleen PDF-bestanden zijn toegestaan.");
        }

        var uploadMap = Path.Combine(
            Directory.GetCurrentDirectory(),
            "wwwroot",
            "route-pdfs");

        Directory.CreateDirectory(uploadMap);

        var bestandsnaam = $"route-{id}-{Guid.NewGuid():N}.pdf";
        var volledigPad = Path.Combine(uploadMap, bestandsnaam);

        await using (var stream = new FileStream(
            volledigPad,
            FileMode.CreateNew))
        {
            await bestand.CopyToAsync(stream);
        }

        if (!string.IsNullOrWhiteSpace(route.RoutePdf))
        {
            var oudPad = Path.Combine(
                Directory.GetCurrentDirectory(),
                "wwwroot",
                route.RoutePdf
                    .TrimStart('/')
                    .Replace('/', Path.DirectorySeparatorChar));

            if (System.IO.File.Exists(oudPad))
            {
                System.IO.File.Delete(oudPad);
            }
        }

        route.RoutePdf = $"/route-pdfs/{bestandsnaam}";
        await _context.SaveChangesAsync();

        return Ok(new
        {
            route.RouteId,
            route.RoutePdf
        });
    }

    [HttpGet("{id:int}/pdf")]
    public async Task<IActionResult> GetPdf(int id)
    {
        var route = await _context.Routes
            .AsNoTracking()
            .FirstOrDefaultAsync(r => r.RouteId == id);

        if (route is null)
        {
            return NotFound("De route bestaat niet.");
        }

        if (string.IsNullOrWhiteSpace(route.RoutePdf))
        {
            return NotFound("Voor deze route is nog geen PDF beschikbaar.");
        }

        var relatiefPad = route.RoutePdf
            .TrimStart('/')
            .Replace('/', Path.DirectorySeparatorChar);

        var volledigPad = Path.Combine(
            Directory.GetCurrentDirectory(),
            "wwwroot",
            relatiefPad);

        if (!System.IO.File.Exists(volledigPad))
        {
            return NotFound("Het route-PDF-bestand bestaat niet meer.");
        }

        return PhysicalFile(
            volledigPad,
            "application/pdf",
            enableRangeProcessing: true);
    }
}
