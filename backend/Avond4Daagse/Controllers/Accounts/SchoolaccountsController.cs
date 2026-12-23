using Avond4Daagse.Data;
using Avond4Daagse.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Avond4Daagse.Models.AuthIdentity;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Authorization;
using Avond4Daagse.Authorization;

namespace Avond4Daagse.Controllers;

[ApiController]
[Route("api/[controller]")]
public class SchoolaccountsController : ControllerBase
{
    private readonly Avond4DaagseDbContext _context;

    private readonly UserManager<User> _userManager;

    public SchoolaccountsController(
        Avond4DaagseDbContext context,
        UserManager<User> userManager)
    {
        _context = context;
        _userManager = userManager;
    }

    [HttpGet]
    [Authorize(Policy = Permissions.schoolaccountBekijken)]
    public async Task<IActionResult> GetAll()
    {
        var schoolaccounts = await _context.Schoolaccounts
            .Include(s => s.Account)
            .Include(s => s.School)
            .AsNoTracking()
            .ToListAsync();

        return Ok(schoolaccounts);
    }

    [HttpGet("{id:int}")]
    [Authorize(Policy = Permissions.schoolaccountBekijken)]
    public async Task<IActionResult> GetById(int id)
    {
        var schoolaccount = await _context.Schoolaccounts
            .Include(s => s.Account)
            .Include(s => s.School)
            .AsNoTracking()
            .FirstOrDefaultAsync(s => s.SchoolaccountId == id);

        if (schoolaccount is null)
        {
            return NotFound("Het schoolaccount bestaat niet.");
        }

        return Ok(schoolaccount);
    }

    [HttpPost]
    [Authorize(Policy = Permissions.schoolaccountAanpassen)]
    public async Task<IActionResult> Create(
        [FromBody] Schoolaccount schoolaccount)
    {
        var account = await _context.Accounts
            .Include(a => a.IdentityUser)
            .FirstOrDefaultAsync(a =>
                a.AccountId == schoolaccount.AccountId);

        if (account is null)
        {
            return BadRequest("Het gekoppelde account bestaat niet.");
        }

        if (account.IdentityUser is null)
        {
            return BadRequest(
                "Het account heeft geen gekoppelde Identity-gebruiker.");
        }

        var schoolBestaat = await _context.Scholen
            .AnyAsync(s => s.SchoolId == schoolaccount.SchoolId);

        if (!schoolBestaat)
        {
            return BadRequest("De opgegeven school bestaat niet.");
        }

        var accountIsAlSchoolaccount = await _context.Schoolaccounts
            .AnyAsync(s => s.AccountId == schoolaccount.AccountId);

        if (accountIsAlSchoolaccount)
        {
            return Conflict("Dit account is al een schoolaccount.");
        }

        var schoolHeeftAlAccount = await _context.Schoolaccounts
            .AnyAsync(s => s.SchoolId == schoolaccount.SchoolId);

        if (schoolHeeftAlAccount)
        {
            return Conflict("Deze school heeft al een schoolaccount.");
        }

        await using var transaction =
            await _context.Database.BeginTransactionAsync();

        try
        {
            _context.Schoolaccounts.Add(schoolaccount);
            await _context.SaveChangesAsync();

            var heeftSchoolaccountRol =
                await _userManager.IsInRoleAsync(
                    account.IdentityUser,
                    "Schoolaccount");

            if (!heeftSchoolaccountRol)
            {
                var roleResult = await _userManager.AddToRoleAsync(
                    account.IdentityUser,
                    "Schoolaccount");

                if (!roleResult.Succeeded)
                {
                    await transaction.RollbackAsync();

                    return BadRequest(
                        roleResult.Errors.Select(
                            error => error.Description));
                }
            }

            await transaction.CommitAsync();

            return CreatedAtAction(
                nameof(GetById),
                new { id = schoolaccount.SchoolaccountId },
                schoolaccount);
        }
        catch
        {
            await transaction.RollbackAsync();
            throw;
        }
    }

    [HttpPut("{id:int}")]
    [Authorize(Policy = Permissions.schoolaccountAanpassen)]
    public async Task<IActionResult> Update(
        int id,
        [FromBody] Schoolaccount updatedSchoolaccount)
    {
        var schoolaccount = await _context.Schoolaccounts
            .FindAsync(id);

        if (schoolaccount is null)
        {
            return NotFound("Het schoolaccount bestaat niet.");
        }

        var schoolBestaat = await _context.Scholen
            .AnyAsync(s => s.SchoolId == updatedSchoolaccount.SchoolId);

        if (!schoolBestaat)
        {
            return BadRequest("De opgegeven school bestaat niet.");
        }

        var schoolHeeftAnderAccount = await _context.Schoolaccounts
            .AnyAsync(s =>
                s.SchoolaccountId != id &&
                s.SchoolId == updatedSchoolaccount.SchoolId);

        if (schoolHeeftAnderAccount)
        {
            return Conflict("Deze school heeft al een ander schoolaccount.");
        }

        schoolaccount.SchoolId = updatedSchoolaccount.SchoolId;
        schoolaccount.BestuurslidNummer =
            updatedSchoolaccount.BestuurslidNummer;

        await _context.SaveChangesAsync();

        return Ok(schoolaccount);
    }

    [HttpDelete("{id:int}")]
    [Authorize(Policy = Permissions.schoolaccountAanpassen)]
    public async Task<IActionResult> Delete(int id)
    {
        var schoolaccount = await _context.Schoolaccounts
            .Include(s => s.Account)
                .ThenInclude(a => a!.IdentityUser)
            .FirstOrDefaultAsync(s => s.SchoolaccountId == id);

        if (schoolaccount is null)
        {
            return NotFound("Het schoolaccount bestaat niet.");
        }

        var heeftAanvragen = await _context.SchoolaccountAanvragen
            .AnyAsync(a => a.SchoolaccountId == id);

        if (heeftAanvragen)
        {
            return Conflict(
                "Dit schoolaccount kan niet worden verwijderd zolang er aanvragen aan gekoppeld zijn.");
        }

        await using var transaction =
            await _context.Database.BeginTransactionAsync();

        try
        {
            if (schoolaccount.Account?.IdentityUser is not null &&
                await _userManager.IsInRoleAsync(
                    schoolaccount.Account.IdentityUser,
                    "Schoolaccount"))
            {
                var roleResult = await _userManager.RemoveFromRoleAsync(
                    schoolaccount.Account.IdentityUser,
                    "Schoolaccount");

                if (!roleResult.Succeeded)
                {
                    return BadRequest(
                        roleResult.Errors.Select(error => error.Description));
                }
            }

            _context.Schoolaccounts.Remove(schoolaccount);
            await _context.SaveChangesAsync();

            await transaction.CommitAsync();

            return NoContent();
        }
        catch
        {
            await transaction.RollbackAsync();
            throw;
        }
    }
}