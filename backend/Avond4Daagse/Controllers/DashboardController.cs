using Avond4Daagse.Data;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Avond4Daagse.Controllers;

[ApiController]
[Route("api/[controller]")]
public class DashboardController : ControllerBase
{
    private readonly Avond4DaagseDbContext _context;

    public DashboardController(Avond4DaagseDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<IActionResult> GetDashboard(
        [FromQuery] int medewerkersaccountId)
    {
        var medewerkerBestaat = await _context.Medewerkersaccounts
            .AnyAsync(m => m.AccountId == medewerkersaccountId);

        if (!medewerkerBestaat)
        {
            return NotFound("Het medewerkersaccount bestaat niet.");
        }

        var vandaag = DateOnly.FromDateTime(DateTime.UtcNow);

        var inschrijvingentotaal =
            await _context.Inschrijvingen.CountAsync();

        var aangeslotenScholen =
            await _context.Scholen.CountAsync();

        var recenteInschrijvingen =
            await _context.Inschrijvingen
                .Include(i => i.Kinderen)
                    .ThenInclude(ik => ik.Kind)
                .OrderByDescending(i => i.Aanmelddatum)
                .Take(5)
                .AsNoTracking()
                .ToListAsync();

        var eigenOpenTaken =
            await _context.Taken
                .Where(t =>
                    t.MedewerkersaccountId == medewerkersaccountId &&
                    !t.Afgevinkt)
                .OrderBy(t => t.DatumDeadline)
                .AsNoTracking()
                .ToListAsync();

        var openFacturen =
            await _context.Facturen
                .Where(f => f.BetaalStatus != "Betaald")
                .OrderBy(f => f.Vervaldatum)
                .AsNoTracking()
                .ToListAsync();

        return Ok(new
        {
            inschrijvingentotaal,
            aangeslotenScholen,
            recenteInschrijvingen,
            eigenOpenTaken,
            openFacturen
        });
    }
}