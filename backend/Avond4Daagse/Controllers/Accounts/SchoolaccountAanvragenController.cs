using Avond4Daagse.Data;
using Avond4Daagse.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Avond4Daagse.Controllers;

[ApiController]
[Route("api/[controller]")]
public class SchoolaccountAanvragenController : ControllerBase
{
    private readonly Avond4DaagseDbContext _context;

    public SchoolaccountAanvragenController(
        Avond4DaagseDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var aanvragen = await _context.SchoolaccountAanvragen
            .Include(a => a.Schoolaccount)
                .ThenInclude(sa => sa!.Account)
            .Include(a => a.Schoolaccount)
                .ThenInclude(sa => sa!.School)
            .AsNoTracking()
            .ToListAsync();

        return Ok(aanvragen);
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(int id)
    {
        var aanvraag = await _context.SchoolaccountAanvragen
            .Include(a => a.Schoolaccount)
                .ThenInclude(sa => sa!.Account)
            .Include(a => a.Schoolaccount)
                .ThenInclude(sa => sa!.School)
            .AsNoTracking()
            .FirstOrDefaultAsync(a => a.AanvraagId == id);

        if (aanvraag is null)
        {
            return NotFound("De schoolaccountaanvraag bestaat niet.");
        }

        return Ok(aanvraag);
    }

    [HttpPost]
    public async Task<IActionResult> Create(
        [FromBody] SchoolaccountAanvraag aanvraag)
    {
        var schoolaccount = await _context.Schoolaccounts
            .Include(s => s.Account)
            .FirstOrDefaultAsync(s =>
                s.AccountId == aanvraag.SchoolaccountId);

        if (schoolaccount is null)
        {
            return BadRequest(
                "Het opgegeven schoolaccount bestaat niet.");
        }

        if (schoolaccount.Account is null)
        {
            return BadRequest(
                "Het gekoppelde account bestaat niet.");
        }

        var heeftOpenAanvraag = await _context.SchoolaccountAanvragen
            .AnyAsync(a =>
                a.SchoolaccountId == aanvraag.SchoolaccountId &&
                a.Status == "In behandeling");

        if (heeftOpenAanvraag)
        {
            return Conflict(
                "Voor dit schoolaccount bestaat al een open aanvraag.");
        }

        aanvraag.AanvraagDatum = DateTime.UtcNow;
        aanvraag.Status = "In behandeling";

        // Een schoolaccount wordt al vóór goedkeuring aangemaakt,
        // maar het bijbehorende account blijft inactief.
        schoolaccount.Account.Actief = false;

        _context.SchoolaccountAanvragen.Add(aanvraag);
        await _context.SaveChangesAsync();

        return CreatedAtAction(
            nameof(GetById),
            new { id = aanvraag.AanvraagId },
            aanvraag);
    }

    [HttpPost("{id:int}/goedkeuren")]
    public async Task<IActionResult> Approve(int id)
    {
        var aanvraag = await _context.SchoolaccountAanvragen
            .Include(a => a.Schoolaccount)
                .ThenInclude(sa => sa!.Account)
            .FirstOrDefaultAsync(a => a.AanvraagId == id);

        if (aanvraag is null)
        {
            return NotFound(
                "De schoolaccountaanvraag bestaat niet.");
        }

        if (aanvraag.Status == "Goedgekeurd")
        {
            return Conflict(
                "Deze aanvraag is al goedgekeurd.");
        }

        if (aanvraag.Status == "Afgewezen")
        {
            return Conflict(
                "Een afgewezen aanvraag kan niet worden goedgekeurd.");
        }

        if (aanvraag.Schoolaccount?.Account is null)
        {
            return BadRequest(
                "Het gekoppelde account bestaat niet.");
        }

        aanvraag.Status = "Goedgekeurd";
        aanvraag.Schoolaccount.Account.Actief = true;

        await _context.SaveChangesAsync();

        return Ok(aanvraag);
    }

    [HttpPost("{id:int}/afwijzen")]
    public async Task<IActionResult> Reject(int id)
    {
        var aanvraag = await _context.SchoolaccountAanvragen
            .Include(a => a.Schoolaccount)
                .ThenInclude(sa => sa!.Account)
            .FirstOrDefaultAsync(a => a.AanvraagId == id);

        if (aanvraag is null)
        {
            return NotFound(
                "De schoolaccountaanvraag bestaat niet.");
        }

        if (aanvraag.Status == "Goedgekeurd")
        {
            return Conflict(
                "Een goedgekeurde aanvraag kan niet worden afgewezen.");
        }

        if (aanvraag.Status == "Afgewezen")
        {
            return Conflict(
                "Deze aanvraag is al afgewezen.");
        }

        if (aanvraag.Schoolaccount?.Account is null)
        {
            return BadRequest(
                "Het gekoppelde account bestaat niet.");
        }

        aanvraag.Status = "Afgewezen";
        aanvraag.Schoolaccount.Account.Actief = false;

        await _context.SaveChangesAsync();

        return Ok(aanvraag);
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var aanvraag = await _context.SchoolaccountAanvragen
            .FindAsync(id);

        if (aanvraag is null)
        {
            return NotFound(
                "De schoolaccountaanvraag bestaat niet.");
        }

        _context.SchoolaccountAanvragen.Remove(aanvraag);
        await _context.SaveChangesAsync();

        return NoContent();
    }
}