using Avond4Daagse.Data;
using Avond4Daagse.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Avond4Daagse.Controllers;

[ApiController]
[Route("api/[controller]")]
public class SchoolaccountsController : ControllerBase
{
    private readonly Avond4DaagseDbContext _context;

    public SchoolaccountsController(Avond4DaagseDbContext context)
    {
        _context = context;
    }

    [HttpGet]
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
    public async Task<IActionResult> GetById(int id)
    {
        var schoolaccount = await _context.Schoolaccounts
            .Include(s => s.Account)
            .Include(s => s.School)
            .AsNoTracking()
            .FirstOrDefaultAsync(s => s.AccountId == id);

        if (schoolaccount is null)
        {
            return NotFound("Het schoolaccount bestaat niet.");
        }

        return Ok(schoolaccount);
    }

    [HttpPost]
    public async Task<IActionResult> Create(
        [FromBody] Schoolaccount schoolaccount)
    {
        var accountBestaat = await _context.Accounts
            .AnyAsync(a => a.AccountId == schoolaccount.AccountId);

        if (!accountBestaat)
        {
            return BadRequest("Het gekoppelde account bestaat niet.");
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

        _context.Schoolaccounts.Add(schoolaccount);
        await _context.SaveChangesAsync();

        return CreatedAtAction(
            nameof(GetById),
            new { id = schoolaccount.AccountId },
            schoolaccount);
    }

    [HttpPut("{id:int}")]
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
                s.AccountId != id &&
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
    public async Task<IActionResult> Delete(int id)
    {
        var schoolaccount = await _context.Schoolaccounts
            .FindAsync(id);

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

        _context.Schoolaccounts.Remove(schoolaccount);
        await _context.SaveChangesAsync();

        return NoContent();
    }
}