using Avond4Daagse.Authorization;
using Avond4Daagse.Data;
using Avond4Daagse.Models;
using Avond4Daagse.Models.AuthIdentity;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Avond4Daagse.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ActiviteitenController : ControllerBase
{
    private readonly Avond4DaagseDbContext _context;
    private readonly UserManager<User> _userManager;

    public ActiviteitenController(
        Avond4DaagseDbContext context,
        UserManager<User> userManager)
    {
        _context = context;
        _userManager = userManager;
    }

    [HttpGet]
    [Authorize(Policy = Permissions.DraaiboekBekijken)]
    public async Task<IActionResult> GetAll()
    {
        var activiteiten = await _context.Activiteiten
            .Include(a => a.Toewijzingen)
                .ThenInclude(t => t.Medewerkersaccount)
            .AsNoTracking()
            .OrderBy(a => a.Datum)
            .ThenBy(a => a.Tijd)
            .ToListAsync();

        return Ok(activiteiten);
    }

    [HttpGet("{id:int}")]
    [Authorize(Policy = Permissions.DraaiboekBekijken)]
    public async Task<IActionResult> GetById(int id)
    {
        var activiteit = await _context.Activiteiten
            .Include(a => a.Toewijzingen)
                .ThenInclude(t => t.Medewerkersaccount)
            .AsNoTracking()
            .FirstOrDefaultAsync(a => a.ActiviteitId == id);

        if (activiteit is null)
        {
            return NotFound("De activiteit bestaat niet.");
        }

        return Ok(activiteit);
    }

    [HttpPost]
    [Authorize(Policy = Permissions.DraaiboekAanpassen)]
    public async Task<IActionResult> Create([FromBody] Activiteit activiteit)
    {
        activiteit.ActiviteitId = 0;

        _context.Activiteiten.Add(activiteit);
        await _context.SaveChangesAsync();

        return CreatedAtAction(
            nameof(GetById),
            new { id = activiteit.ActiviteitId },
            activiteit);
    }

    [HttpPut("{id:int}")]
    [Authorize(Policy = Permissions.DraaiboekControleren)]
    public async Task<IActionResult> Update(
        int id,
        [FromBody] Activiteit updatedActiviteit)
    {
        var activiteit = await _context.Activiteiten.FindAsync(id);

        if (activiteit is null)
        {
            return NotFound("De activiteit bestaat niet.");
        }

        activiteit.ActiviteitTitel = updatedActiviteit.ActiviteitTitel;
        activiteit.Datum = updatedActiviteit.Datum;
        activiteit.Tijd = updatedActiviteit.Tijd;
        activiteit.Adres = updatedActiviteit.Adres;
        activiteit.Notitie = updatedActiviteit.Notitie;

        await _context.SaveChangesAsync();

        return Ok(activiteit);
    }

    [HttpDelete("{id:int}")]
    [Authorize(Policy = Permissions.DraaiboekAanpassen)]
    public async Task<IActionResult> Delete(int id)
    {
        var activiteit = await _context.Activiteiten.FindAsync(id);

        if (activiteit is null)
        {
            return NotFound("De activiteit bestaat niet.");
        }

        _context.Activiteiten.Remove(activiteit);
        await _context.SaveChangesAsync();

        return NoContent();
    }

    [HttpGet("medewerker/{accountId:int}")]
    [Authorize]
    public async Task<IActionResult> GetForMedewerker(int accountId)
    {
        var medewerker = await _context.Medewerkersaccounts
            .Include(m => m.Account)
            .AsNoTracking()
            .FirstOrDefaultAsync(m => m.AccountId == accountId);

        if (medewerker is null)
        {
            return NotFound("Het medewerkersaccount bestaat niet.");
        }

        var magAlleSchemaBekijken = User.HasClaim(
            "permission",
            Permissions.DraaiboekControleren);

        var isEigenSchema = await IsEigenAccountAsync(
            medewerker.Account?.IdentityUserId);

        if (!magAlleSchemaBekijken && !isEigenSchema)
        {
            return Forbid();
        }

        var activiteiten = await _context.ActiviteitToewijzingen
            .Where(t => t.MedewerkersaccountId == accountId)
            .Select(t => t.Activiteit)
            .AsNoTracking()
            .OrderBy(a => a!.Datum)
            .ThenBy(a => a!.Tijd)
            .ToListAsync();

        return Ok(activiteiten);
    }

    [HttpPost("{activiteitId:int}/medewerkers/{accountId:int}")]
    [Authorize(Policy = Permissions.DraaiboekAanpassen)]
    public async Task<IActionResult> WijsMedewerkerToe(
        int activiteitId,
        int accountId)
    {
        var activiteitBestaat = await _context.Activiteiten
            .AnyAsync(a => a.ActiviteitId == activiteitId);

        if (!activiteitBestaat)
        {
            return NotFound("De activiteit bestaat niet.");
        }

        var medewerkerBestaat = await _context.Medewerkersaccounts
            .AnyAsync(m => m.AccountId == accountId);

        if (!medewerkerBestaat)
        {
            return NotFound("Het medewerkersaccount bestaat niet.");
        }

        var bestaatAl = await _context.ActiviteitToewijzingen
            .AnyAsync(t =>
                t.ActiviteitId == activiteitId &&
                t.MedewerkersaccountId == accountId);

        if (bestaatAl)
        {
            return Conflict(
                "Deze medewerker is al aan de activiteit toegewezen.");
        }

        var toewijzing = new ActiviteitToewijzing
        {
            ActiviteitId = activiteitId,
            MedewerkersaccountId = accountId
        };

        _context.ActiviteitToewijzingen.Add(toewijzing);
        await _context.SaveChangesAsync();

        return Ok(toewijzing);
    }

    [HttpDelete("{activiteitId:int}/medewerkers/{accountId:int}")]
    [Authorize(Policy = Permissions.DraaiboekAanpassen)]
    public async Task<IActionResult> VerwijderToewijzing(
        int activiteitId,
        int accountId)
    {
        var toewijzing = await _context.ActiviteitToewijzingen
            .FirstOrDefaultAsync(t =>
                t.ActiviteitId == activiteitId &&
                t.MedewerkersaccountId == accountId);

        if (toewijzing is null)
        {
            return NotFound(
                "Deze medewerker is niet aan de activiteit toegewezen.");
        }

        _context.ActiviteitToewijzingen.Remove(toewijzing);
        await _context.SaveChangesAsync();

        return NoContent();
    }

    private async Task<bool> IsEigenAccountAsync(Guid? identityUserId)
    {
        if (identityUserId is null)
        {
            return false;
        }

        var user = await _userManager.GetUserAsync(User);
        return user is not null && identityUserId.Value == user.Id;
    }
}
