using Avond4Daagse.Data;
using Avond4Daagse.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Avond4Daagse.Controllers;

[ApiController]
[Route("api/[controller]")]
public class MedewerkersaccountsController : ControllerBase
{
    private readonly Avond4DaagseDbContext _context;

    public MedewerkersaccountsController(Avond4DaagseDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var medewerkersaccounts = await _context.Medewerkersaccounts
            .Include(m => m.Account)
            .AsNoTracking()
            .ToListAsync();

        return Ok(medewerkersaccounts);
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(int id)
    {
        var medewerkersaccount = await _context.Medewerkersaccounts
            .Include(m => m.Account)
            .AsNoTracking()
            .FirstOrDefaultAsync(m => m.AccountId == id);

        if (medewerkersaccount is null)
        {
            return NotFound("Het medewerkersaccount bestaat niet.");
        }

        return Ok(medewerkersaccount);
    }

    [HttpPost]
    public async Task<IActionResult> Create(
        [FromBody] Medewerkersaccount medewerkersaccount)
    {
        var accountBestaat = await _context.Accounts
            .AnyAsync(a => a.AccountId == medewerkersaccount.AccountId);

        if (!accountBestaat)
        {
            return BadRequest("Het gekoppelde account bestaat niet.");
        }

        var accountIsAlMedewerker = await _context.Medewerkersaccounts
            .AnyAsync(m => m.AccountId == medewerkersaccount.AccountId);

        if (accountIsAlMedewerker)
        {
            return Conflict(
                "Dit account is al een medewerkersaccount.");
        }

        var personeelsnummerBestaat = await _context.Medewerkersaccounts
            .AnyAsync(m =>
                m.Personeelsnummer == medewerkersaccount.Personeelsnummer);

        if (personeelsnummerBestaat)
        {
            return Conflict(
                "Dit personeelsnummer is al in gebruik.");
        }

        _context.Medewerkersaccounts.Add(medewerkersaccount);
        await _context.SaveChangesAsync();

        return CreatedAtAction(
            nameof(GetById),
            new { id = medewerkersaccount.AccountId },
            medewerkersaccount);
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(
        int id,
        [FromBody] Medewerkersaccount updatedMedewerkersaccount)
    {
        var medewerkersaccount = await _context.Medewerkersaccounts
            .FindAsync(id);

        if (medewerkersaccount is null)
        {
            return NotFound("Het medewerkersaccount bestaat niet.");
        }

        var personeelsnummerBestaat = await _context.Medewerkersaccounts
            .AnyAsync(m =>
                m.AccountId != id &&
                m.Personeelsnummer ==
                updatedMedewerkersaccount.Personeelsnummer);

        if (personeelsnummerBestaat)
        {
            return Conflict(
                "Dit personeelsnummer is al in gebruik.");
        }

        medewerkersaccount.Personeelsnummer =
            updatedMedewerkersaccount.Personeelsnummer;

        medewerkersaccount.Profielfoto =
            updatedMedewerkersaccount.Profielfoto;

        await _context.SaveChangesAsync();

        return Ok(medewerkersaccount);
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var medewerkersaccount = await _context.Medewerkersaccounts
            .FindAsync(id);

        if (medewerkersaccount is null)
        {
            return NotFound("Het medewerkersaccount bestaat niet.");
        }

        var heeftRollen = await _context.MedewerkersaccountRollen
            .AnyAsync(mr => mr.AccountId == id);

        if (heeftRollen)
        {
            return Conflict(
                "Dit medewerkersaccount kan niet worden verwijderd zolang er rollen aan gekoppeld zijn.");
        }

        _context.Medewerkersaccounts.Remove(medewerkersaccount);
        await _context.SaveChangesAsync();

        return NoContent();
    }
}