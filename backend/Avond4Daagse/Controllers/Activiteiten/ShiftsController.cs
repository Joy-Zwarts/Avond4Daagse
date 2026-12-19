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
public class ShiftsController : ControllerBase
{
    private static readonly string[] ToegestaneTypes =
    [
        "Opbouw",
        "Tijdens Avond4Daagse",
        "Afbouw"
    ];

    private readonly Avond4DaagseDbContext _context;
    private readonly UserManager<User> _userManager;

    public ShiftsController(
        Avond4DaagseDbContext context,
        UserManager<User> userManager)
    {
        _context = context;
        _userManager = userManager;
    }

    [HttpGet]
    [Authorize(Policy = Permissions.ShiftsBekijken)]
    public async Task<IActionResult> GetAll()
    {
        var shifts = await _context.Shifts
            .Include(s => s.Aanmeldingen)
            .AsNoTracking()
            .OrderBy(s => s.Datum)
            .ThenBy(s => s.Begintijd)
            .ToListAsync();

        return Ok(shifts);
    }

    [HttpGet("{id:int}")]
    [Authorize(Policy = Permissions.ShiftsBekijken)]
    public async Task<IActionResult> GetById(int id)
    {
        var shift = await _context.Shifts
            .Include(s => s.Aanmeldingen)
            .AsNoTracking()
            .FirstOrDefaultAsync(s => s.ShiftId == id);

        if (shift is null)
        {
            return NotFound("De shift bestaat niet.");
        }

        return Ok(shift);
    }

    [HttpPost]
    [Authorize(Policy = Permissions.ShiftsAanpassen)]
    public async Task<IActionResult> Create([FromBody] Shift shift)
    {
        var validatieResultaat = ValideerShift(shift);

        if (validatieResultaat is not null)
        {
            return BadRequest(validatieResultaat);
        }

        _context.Shifts.Add(shift);
        await _context.SaveChangesAsync();

        return CreatedAtAction(
            nameof(GetById),
            new { id = shift.ShiftId },
            shift);
    }

    [HttpPut("{id:int}")]
    [Authorize(Policy = Permissions.ShiftsAanpassen)]
    public async Task<IActionResult> Update(
        int id,
        [FromBody] Shift updatedShift)
    {
        var shift = await _context.Shifts.FindAsync(id);

        if (shift is null)
        {
            return NotFound("De shift bestaat niet.");
        }

        var validatieResultaat = ValideerShift(updatedShift);

        if (validatieResultaat is not null)
        {
            return BadRequest(validatieResultaat);
        }

        shift.TypeShift = updatedShift.TypeShift;
        shift.Datum = updatedShift.Datum;
        shift.Begintijd = updatedShift.Begintijd;
        shift.Eindtijd = updatedShift.Eindtijd;
        shift.BenodigdeMedewerkers = updatedShift.BenodigdeMedewerkers;

        await _context.SaveChangesAsync();

        return Ok(shift);
    }

    [HttpDelete("{id:int}")]
    [Authorize(Policy = Permissions.ShiftsAanpassen)]
    public async Task<IActionResult> Delete(int id)
    {
        var shift = await _context.Shifts.FindAsync(id);

        if (shift is null)
        {
            return NotFound("De shift bestaat niet.");
        }

        _context.Shifts.Remove(shift);
        await _context.SaveChangesAsync();

        return NoContent();
    }

    [HttpGet("{shiftId:int}/aanmeldingen")]
    [Authorize(Policy = Permissions.ShiftsBekijken)]
    public async Task<IActionResult> GetAanmeldingen(int shiftId)
    {
        var shiftBestaat = await _context.Shifts
            .AnyAsync(s => s.ShiftId == shiftId);

        if (!shiftBestaat)
        {
            return NotFound("De shift bestaat niet.");
        }

        var aanmeldingen = await _context.ShiftAanmeldingen
            .Where(sa => sa.ShiftId == shiftId)
            .Include(sa => sa.Medewerkersaccount)
                .ThenInclude(ma => ma!.Account)
            .AsNoTracking()
            .ToListAsync();

        return Ok(aanmeldingen);
    }

    [HttpPost("{shiftId:int}/aanmelden")]
    [Authorize(Policy = Permissions.ShiftsInschrijven)]
    public async Task<IActionResult> Aanmelden(int shiftId)
    {
        var account = await GetMijnAccountAsync();

        if (account is null)
        {
            return BadRequest("Je hebt geen gekoppeld account.");
        }

        var medewerker = await _context.Medewerkersaccounts
            .FirstOrDefaultAsync(m => m.AccountId == account.AccountId);

        if (medewerker is null)
        {
            return BadRequest("Je hebt geen medewerkersaccount.");
        }

        var shift = await _context.Shifts
            .FirstOrDefaultAsync(s => s.ShiftId == shiftId);

        if (shift is null)
        {
            return NotFound("De shift bestaat niet.");
        }

        var isVrijwilliger = await _context.MedewerkersaccountRollen
            .Include(mr => mr.Rol)
            .AnyAsync(mr =>
                mr.AccountId == medewerker.AccountId &&
                mr.Rol != null &&
                mr.Rol.RolTitel == "Vrijwilliger");

        if (!isVrijwilliger)
        {
            return BadRequest(
                "Alleen medewerkers met de rol Vrijwilliger kunnen zich aanmelden.");
        }

        var bestaatAl = await _context.ShiftAanmeldingen
            .AnyAsync(sa =>
                sa.ShiftId == shiftId &&
                sa.MedewerkersaccountId == medewerker.AccountId);

        if (bestaatAl)
        {
            return Conflict("Je bent al aangemeld voor deze shift.");
        }

        var aantalAanmeldingen = await _context.ShiftAanmeldingen
            .CountAsync(sa => sa.ShiftId == shiftId);

        if (aantalAanmeldingen >= shift.BenodigdeMedewerkers)
        {
            return Conflict("Deze shift heeft al voldoende medewerkers.");
        }

        _context.ShiftAanmeldingen.Add(new ShiftAanmelding
        {
            ShiftId = shiftId,
            MedewerkersaccountId = medewerker.AccountId
        });

        await _context.SaveChangesAsync();

        return Ok(new
        {
            ShiftId = shiftId,
            MedewerkersaccountId = medewerker.AccountId
        });
    }

    [HttpDelete("{shiftId:int}/aanmelden")]
    [Authorize(Policy = Permissions.ShiftsInschrijven)]
    public async Task<IActionResult> Afmelden(int shiftId)
    {
        var account = await GetMijnAccountAsync();

        if (account is null)
        {
            return BadRequest("Je hebt geen gekoppeld account.");
        }

        var medewerker = await _context.Medewerkersaccounts
            .FirstOrDefaultAsync(m => m.AccountId == account.AccountId);

        if (medewerker is null)
        {
            return BadRequest("Je hebt geen medewerkersaccount.");
        }

        var aanmelding = await _context.ShiftAanmeldingen
            .FirstOrDefaultAsync(sa =>
                sa.ShiftId == shiftId &&
                sa.MedewerkersaccountId == medewerker.AccountId);

        if (aanmelding is null)
        {
            return NotFound("Je bent niet aangemeld voor deze shift.");
        }

        _context.ShiftAanmeldingen.Remove(aanmelding);
        await _context.SaveChangesAsync();

        return NoContent();
    }

    private async Task<Account?> GetMijnAccountAsync()
    {
        var user = await _userManager.GetUserAsync(User);

        if (user is null)
        {
            return null;
        }

        return await _context.Accounts
            .AsNoTracking()
            .FirstOrDefaultAsync(a => a.IdentityUserId == user.Id);
    }

    private static string? ValideerShift(Shift shift)
    {
        if (!ToegestaneTypes.Contains(shift.TypeShift))
        {
            return "TypeShift moet Opbouw, Tijdens Avond4Daagse of Afbouw zijn.";
        }

        if (shift.Begintijd >= shift.Eindtijd)
        {
            return "De begintijd moet vóór de eindtijd liggen.";
        }

        if (shift.BenodigdeMedewerkers <= 0)
        {
            return "Het aantal benodigde medewerkers moet groter zijn dan 0.";
        }

        return null;
    }
}
