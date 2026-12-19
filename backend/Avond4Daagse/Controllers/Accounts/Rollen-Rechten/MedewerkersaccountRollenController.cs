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
[Authorize(Policy = Permissions.RollenEnRechtenBeheren)]
[Route("api/Medewerkersaccounts/{accountId:int}/rollen")]
public class MedewerkersaccountRollenController : ControllerBase
{
    private readonly Avond4DaagseDbContext _context;
    private readonly UserManager<User> _userManager;
    private readonly RoleManager<IdentityRole<Guid>> _roleManager;

    public MedewerkersaccountRollenController(
        Avond4DaagseDbContext context,
        UserManager<User> userManager,
        RoleManager<IdentityRole<Guid>> roleManager)
    {
        _context = context;
        _userManager = userManager;
        _roleManager = roleManager;
    }

    [HttpGet]
    public async Task<IActionResult> GetRollen(int accountId)
    {
        var medewerkersaccount = await _context.Medewerkersaccounts
            .Include(m => m.Account)
            .ThenInclude(a => a!.IdentityUser)
            .AsNoTracking()
            .FirstOrDefaultAsync(m => m.AccountId == accountId);

        if (medewerkersaccount is null)
        {
            return NotFound("Het medewerkersaccount bestaat niet.");
        }

        var ingelogdeUser = await _userManager.GetUserAsync(User);

        if (ingelogdeUser is null)
        {
            return Unauthorized();
        }

        var isAdmin = User.HasClaim(
            "permission",
            Permissions.RollenEnRechtenBeheren);

        var bekijktEigenRollen =
            medewerkersaccount.Account?.IdentityUserId ==
            ingelogdeUser.Id;

        if (!isAdmin && !bekijktEigenRollen)
        {
            return Forbid();
        }

        var rollen = await _context.MedewerkersaccountRollen
            .Where(ar => ar.AccountId == accountId)
            .Include(ar => ar.Rol)
            .Select(ar => new
            {
                ar.RolId,
                RolTitel = ar.Rol!.RolTitel
            })
            .AsNoTracking()
            .ToListAsync();

        return Ok(rollen);
    }

    [HttpPost("{rolId:int}")]
    [Authorize(Policy = Permissions.RollenEnRechtenBeheren)]
    public async Task<IActionResult> KoppelRol(
        int accountId,
        int rolId)
    {
        var medewerkersaccount = await _context.Medewerkersaccounts
            .Include(m => m.Account)
            .ThenInclude(a => a!.IdentityUser)
            .FirstOrDefaultAsync(m => m.AccountId == accountId);

        if (medewerkersaccount is null)
        {
            return NotFound("Het medewerkersaccount bestaat niet.");
        }

        var identityUser = medewerkersaccount.Account?.IdentityUser;

        if (identityUser is null)
        {
            return BadRequest(
                "Het account heeft geen gekoppelde Identity-gebruiker.");
        }

        var rol = await _context.Rollen
            .FirstOrDefaultAsync(r => r.RolId == rolId);

        if (rol is null)
        {
            return NotFound("De rol bestaat niet.");
        }

        var identityRoleExists =
            await _roleManager.RoleExistsAsync(rol.RolTitel);

        if (!identityRoleExists)
        {
            return BadRequest(
                $"De Identity-rol '{rol.RolTitel}' bestaat niet.");
        }

        var bestaatAl = await _context.MedewerkersaccountRollen
            .AnyAsync(ar =>
                ar.AccountId == accountId &&
                ar.RolId == rolId);

        if (bestaatAl)
        {
            return Conflict("Deze rol is al aan het account gekoppeld.");
        }

        await using var transaction =
            await _context.Database.BeginTransactionAsync();

        var koppeling = new MedewerkersaccountRol
        {
            AccountId = accountId,
            RolId = rolId
        };

        _context.MedewerkersaccountRollen.Add(koppeling);
        await _context.SaveChangesAsync();

        if (!await _userManager.IsInRoleAsync(
                identityUser,
                rol.RolTitel))
        {
            var identityResult = await _userManager.AddToRoleAsync(
                identityUser,
                rol.RolTitel);

            if (!identityResult.Succeeded)
            {
                await transaction.RollbackAsync();

                return BadRequest(
                    identityResult.Errors.Select(
                        error => error.Description));
            }
        }

        await transaction.CommitAsync();

        return Ok(new
        {
            koppeling.AccountId,
            koppeling.RolId,
            RolTitel = rol.RolTitel
        });
    }

    [HttpDelete("{rolId:int}")]
    [Authorize(Policy = Permissions.RollenEnRechtenBeheren)]
    public async Task<IActionResult> VerwijderRol(
        int accountId,
        int rolId)
    {
        var koppeling = await _context.MedewerkersaccountRollen
            .Include(ar => ar.Medewerkersaccount)
            .ThenInclude(m => m!.Account)
            .ThenInclude(a => a!.IdentityUser)
            .Include(ar => ar.Rol)
            .FirstOrDefaultAsync(ar =>
                ar.AccountId == accountId &&
                ar.RolId == rolId);

        if (koppeling is null)
        {
            return NotFound(
                "Deze rol is niet aan het account gekoppeld.");
        }

        var identityUser =
            koppeling.Medewerkersaccount?.Account?.IdentityUser;

        if (identityUser is null)
        {
            return BadRequest(
                "Het account heeft geen gekoppelde Identity-gebruiker.");
        }

        var rol = koppeling.Rol;

        if (rol is null)
        {
            return BadRequest("De rol bestaat niet meer.");
        }

        // Voorkom dat de laatste rol van een medewerker wordt verwijderd.
        var aantalRollen = await _context.MedewerkersaccountRollen
            .CountAsync(ar => ar.AccountId == accountId);

        if (aantalRollen <= 1)
        {
            return Conflict(
                "Een medewerker moet minimaal één rol behouden.");
        }

        await using var transaction =
            await _context.Database.BeginTransactionAsync();

        _context.MedewerkersaccountRollen.Remove(koppeling);
        await _context.SaveChangesAsync();

        if (await _userManager.IsInRoleAsync(
                identityUser,
                rol.RolTitel))
        {
            var identityResult = await _userManager.RemoveFromRoleAsync(
                identityUser,
                rol.RolTitel);

            if (!identityResult.Succeeded)
            {
                await transaction.RollbackAsync();

                return BadRequest(
                    identityResult.Errors.Select(
                        error => error.Description));
            }
        }

        await transaction.CommitAsync();

        return NoContent();
    }
}