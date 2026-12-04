using Avond4Daagse.Data;
using Avond4Daagse.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Avond4Daagse.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ShiftsController : ControllerBase
{
    private readonly Avond4DaagseDbContext _context;

    public ShiftsController(Avond4DaagseDbContext context)
    {
        _context = context;
    }

    [HttpGet]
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
    public async Task<IActionResult> Create([FromBody] Shift shift)
    {
        var toegestaneTypes = new[]
        {
            "Opbouw",
            "Tijdens Avond4Daagse",
            "Afbouw"
        };

        if (!toegestaneTypes.Contains(shift.TypeShift))
        {
            return BadRequest(
                "TypeShift moet Opbouw, Tijdens Avond4Daagse of Afbouw zijn.");
        }

        if (shift.Begintijd >= shift.Eindtijd)
        {
            return BadRequest(
                "De begintijd moet vóór de eindtijd liggen.");
        }

        if (shift.BenodigdeMedewerkers <= 0)
        {
            return BadRequest(
                "Het aantal benodigde medewerkers moet groter zijn dan 0.");
        }

        _context.Shifts.Add(shift);
        await _context.SaveChangesAsync();

        return CreatedAtAction(
            nameof(GetById),
            new { id = shift.ShiftId },
            shift);
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(
        int id,
        [FromBody] Shift updatedShift)
    {
        var shift = await _context.Shifts.FindAsync(id);

        if (shift is null)
        {
            return NotFound("De shift bestaat niet.");
        }

        if (updatedShift.Begintijd >= updatedShift.Eindtijd)
        {
            return BadRequest(
                "De begintijd moet vóór de eindtijd liggen.");
        }

        if (updatedShift.BenodigdeMedewerkers <= 0)
        {
            return BadRequest(
                "Het aantal benodigde medewerkers moet groter zijn dan 0.");
        }

        shift.TypeShift = updatedShift.TypeShift;
        shift.Datum = updatedShift.Datum;
        shift.Begintijd = updatedShift.Begintijd;
        shift.Eindtijd = updatedShift.Eindtijd;
        shift.BenodigdeMedewerkers =
            updatedShift.BenodigdeMedewerkers;

        await _context.SaveChangesAsync();

        return Ok(shift);
    }

    [HttpDelete("{id:int}")]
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

    [HttpPost("{shiftId:int}/aanmelden/{accountId:int}")]
    public async Task<IActionResult> Aanmelden(
        int shiftId,
        int accountId)
    {
        var shift = await _context.Shifts
            .Include(s => s.Aanmeldingen)
            .FirstOrDefaultAsync(s => s.ShiftId == shiftId);

        if (shift is null)
        {
            return NotFound("De shift bestaat niet.");
        }

        var medewerkerBestaat = await _context.Medewerkersaccounts
            .AnyAsync(m => m.AccountId == accountId);

        if (!medewerkerBestaat)
        {
            return NotFound("Het medewerkersaccount bestaat niet.");
        }

        var isVrijwilliger = await _context.MedewerkersaccountRollen
            .Include(mr => mr.Rol)
            .AnyAsync(mr =>
                mr.AccountId == accountId &&
                mr.Rol!.RolTitel == "Vrijwilliger");

        if (!isVrijwilliger)
        {
            return BadRequest(
                "Alleen medewerkers met de rol Vrijwilliger kunnen zich aanmelden.");
        }

        var bestaatAl = await _context.ShiftAanmeldingen
            .AnyAsync(sa =>
                sa.ShiftId == shiftId &&
                sa.MedewerkersaccountId == accountId);

        if (bestaatAl)
        {
            return Conflict(
                "Deze medewerker is al aangemeld voor deze shift.");
        }

        var aantalAanmeldingen = await _context.ShiftAanmeldingen
            .CountAsync(sa => sa.ShiftId == shiftId);

        if (aantalAanmeldingen >= shift.BenodigdeMedewerkers)
        {
            return Conflict(
                "Deze shift heeft al voldoende medewerkers.");
        }

        var aanmelding = new ShiftAanmelding
        {
            ShiftId = shiftId,
            MedewerkersaccountId = accountId
        };

        _context.ShiftAanmeldingen.Add(aanmelding);
        await _context.SaveChangesAsync();

        return Ok(aanmelding);
    }

    [HttpDelete("{shiftId:int}/aanmelden/{accountId:int}")]
    public async Task<IActionResult> Afmelden(
        int shiftId,
        int accountId)
    {
        var aanmelding = await _context.ShiftAanmeldingen
            .FirstOrDefaultAsync(sa =>
                sa.ShiftId == shiftId &&
                sa.MedewerkersaccountId == accountId);

        if (aanmelding is null)
        {
            return NotFound(
                "Deze medewerker is niet aangemeld voor deze shift.");
        }

        _context.ShiftAanmeldingen.Remove(aanmelding);
        await _context.SaveChangesAsync();

        return NoContent();
    }
}