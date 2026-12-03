using Avond4Daagse.Data;
using Avond4Daagse.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Avond4Daagse.Controllers;

[ApiController]
[Route("api/Medewerkersaccounts/{accountId:int}/rollen")]
public class MedewerkersaccountRollenController : ControllerBase
{
    private readonly Avond4DaagseDbContext _context;

    public MedewerkersaccountRollenController(
        Avond4DaagseDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<IActionResult> GetRollen(int accountId)
    {
        var accountBestaat = await _context.Medewerkersaccounts
            .AnyAsync(a => a.AccountId == accountId);

        if (!accountBestaat)
        {
            return NotFound("Het medewerkersaccount bestaat niet.");
        }

        var rollen = await _context.MedewerkersaccountRollen
            .Where(ar => ar.AccountId == accountId)
            .Include(ar => ar.Rol)
            .Select(ar => ar.Rol)
            .AsNoTracking()
            .ToListAsync();

        return Ok(rollen);
    }

    [HttpPost("{rolId:int}")]
    public async Task<IActionResult> KoppelRol(
        int accountId,
        int rolId)
    {
        var accountBestaat = await _context.Medewerkersaccounts
            .AnyAsync(a => a.AccountId == accountId);

        if (!accountBestaat)
        {
            return NotFound("Het medewerkersaccount bestaat niet.");
        }

        var rolBestaat = await _context.Rollen
            .AnyAsync(r => r.RolId == rolId);

        if (!rolBestaat)
        {
            return NotFound("De rol bestaat niet.");
        }

        var bestaatAl = await _context.MedewerkersaccountRollen
            .AnyAsync(ar =>
                ar.AccountId == accountId &&
                ar.RolId == rolId);

        if (bestaatAl)
        {
            return Conflict("Deze rol is al aan het account gekoppeld.");
        }

        var koppeling = new MedewerkersaccountRol
        {
            AccountId = accountId,
            RolId = rolId
        };

        _context.MedewerkersaccountRollen.Add(koppeling);
        await _context.SaveChangesAsync();

        return Ok(koppeling);
    }

    [HttpDelete("{rolId:int}")]
    public async Task<IActionResult> VerwijderRol(
        int accountId,
        int rolId)
    {
        var koppeling = await _context.MedewerkersaccountRollen
            .FirstOrDefaultAsync(ar =>
                ar.AccountId == accountId &&
                ar.RolId == rolId);

        if (koppeling is null)
        {
            return NotFound("Deze rol is niet aan het account gekoppeld.");
        }

        _context.MedewerkersaccountRollen.Remove(koppeling);
        await _context.SaveChangesAsync();

        return NoContent();
    }
}