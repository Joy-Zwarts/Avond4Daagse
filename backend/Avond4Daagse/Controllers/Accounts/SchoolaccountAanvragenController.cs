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

    public SchoolaccountAanvragenController(Avond4DaagseDbContext context)
    {
        _context = context;
    }

    // GET: api/SchoolaccountAanvragen
    [HttpGet]
    public async Task<ActionResult<IEnumerable<SchoolaccountAanvraagResponse>>> GetAll()
    {
        var aanvragen = await AanvragenQuery()
            .OrderByDescending(a => a.AanvraagDatum)
            .ToListAsync();

        return Ok(aanvragen);
    }

    // GET: api/SchoolaccountAanvragen/openstaand
    [HttpGet("openstaand")]
    public async Task<ActionResult<IEnumerable<SchoolaccountAanvraagResponse>>> GetOpenstaand()
    {
        var aanvragen = await AanvragenQuery()
            .Where(a => a.Status == SchoolaccountAanvraagStatus.InBehandeling)
            .OrderBy(a => a.AanvraagDatum)
            .ToListAsync();

        return Ok(aanvragen);
    }

    // GET: api/SchoolaccountAanvragen/1
    [HttpGet("{id:int}")]
    public async Task<ActionResult<SchoolaccountAanvraagResponse>> GetById(int id)
    {
        var aanvraag = await AanvragenQuery()
            .FirstOrDefaultAsync(a => a.AanvraagId == id);

        if (aanvraag is null)
        {
            return NotFound("De schoolaccountaanvraag bestaat niet.");
        }

        return Ok(aanvraag);
    }

    // POST: api/SchoolaccountAanvragen
    // Body: { "schoolaccountId": 1 }
    [HttpPost]
    public async Task<ActionResult<SchoolaccountAanvraagResponse>> Create(
        [FromBody] SchoolaccountAanvraag aanvraag)
    {
        if (aanvraag.SchoolaccountId <= 0)
        {
            return BadRequest("SchoolaccountId is verplicht.");
        }

        var schoolaccount = await _context.Schoolaccounts
            .Include(s => s.Account)
            .FirstOrDefaultAsync(s => s.AccountId == aanvraag.SchoolaccountId);

        if (schoolaccount is null)
        {
            return BadRequest("Het opgegeven schoolaccount bestaat niet.");
        }

        if (schoolaccount.Account is null)
        {
            return BadRequest("Het gekoppelde account bestaat niet.");
        }

        var heeftOpenAanvraag = await _context.SchoolaccountAanvragen
            .AnyAsync(a =>
                a.SchoolaccountId == aanvraag.SchoolaccountId &&
                a.Status == SchoolaccountAanvraagStatus.InBehandeling);

        if (heeftOpenAanvraag)
        {
            return Conflict("Voor dit schoolaccount bestaat al een open aanvraag.");
        }

        aanvraag.AanvraagId = 0;
        aanvraag.AanvraagDatum = DateTime.UtcNow;
        aanvraag.Status = SchoolaccountAanvraagStatus.InBehandeling;

        // Toegang wordt pas actief nadat het bestuur goedkeurt.
        schoolaccount.Account.Actief = false;

        _context.SchoolaccountAanvragen.Add(aanvraag);
        await _context.SaveChangesAsync();

        var response = await AanvragenQuery()
            .FirstAsync(a => a.AanvraagId == aanvraag.AanvraagId);

        return CreatedAtAction(
            nameof(GetById),
            new { id = aanvraag.AanvraagId },
            response);
    }

    // POST: api/SchoolaccountAanvragen/1/goedkeuren
    [HttpPost("{id:int}/goedkeuren")]
    public async Task<ActionResult<SchoolaccountAanvraagResponse>> Goedkeuren(int id)
    {
        var aanvraag = await AanvraagMetAccount(id);

        if (aanvraag is null)
        {
            return NotFound("De schoolaccountaanvraag bestaat niet.");
        }

        if (aanvraag.Status != SchoolaccountAanvraagStatus.InBehandeling)
        {
            return Conflict(
                "Alleen aanvragen met de status 'In behandeling' kunnen worden goedgekeurd.");
        }

        if (aanvraag.Schoolaccount?.Account is null)
        {
            return BadRequest("Het gekoppelde account bestaat niet.");
        }

        aanvraag.Status = SchoolaccountAanvraagStatus.Goedgekeurd;
        aanvraag.Schoolaccount.Account.Actief = true;

        await _context.SaveChangesAsync();

        return Ok(await AanvragenQuery()
            .FirstAsync(a => a.AanvraagId == id));
    }

    // POST: api/SchoolaccountAanvragen/1/afwijzen
    [HttpPost("{id:int}/afwijzen")]
    public async Task<ActionResult<SchoolaccountAanvraagResponse>> Afwijzen(int id)
    {
        var aanvraag = await AanvraagMetAccount(id);

        if (aanvraag is null)
        {
            return NotFound("De schoolaccountaanvraag bestaat niet.");
        }

        if (aanvraag.Status != SchoolaccountAanvraagStatus.InBehandeling)
        {
            return Conflict(
                "Alleen aanvragen met de status 'In behandeling' kunnen worden afgewezen.");
        }

        if (aanvraag.Schoolaccount?.Account is null)
        {
            return BadRequest("Het gekoppelde account bestaat niet.");
        }

        aanvraag.Status = SchoolaccountAanvraagStatus.Afgewezen;
        aanvraag.Schoolaccount.Account.Actief = false;

        await _context.SaveChangesAsync();

        return Ok(await AanvragenQuery()
            .FirstAsync(a => a.AanvraagId == id));
    }

    // DELETE: api/SchoolaccountAanvragen/1
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var aanvraag = await _context.SchoolaccountAanvragen
            .FindAsync(id);

        if (aanvraag is null)
        {
            return NotFound("De schoolaccountaanvraag bestaat niet.");
        }

        _context.SchoolaccountAanvragen.Remove(aanvraag);
        await _context.SaveChangesAsync();

        return NoContent();
    }

    private IQueryable<SchoolaccountAanvraagResponse> AanvragenQuery()
    {
        return _context.SchoolaccountAanvragen
            .AsNoTracking()
            .Select(a => new SchoolaccountAanvraagResponse
            {
                AanvraagId = a.AanvraagId,
                SchoolaccountId = a.SchoolaccountId,
                AanvraagDatum = a.AanvraagDatum,
                Status = a.Status,
                Voornaam = a.Schoolaccount != null && a.Schoolaccount.Account != null
                    ? a.Schoolaccount.Account.Voornaam
                    : string.Empty,
                Achternaam = a.Schoolaccount != null && a.Schoolaccount.Account != null
                    ? a.Schoolaccount.Account.Achternaam
                    : string.Empty,
                Emailadres = a.Schoolaccount != null && a.Schoolaccount.Account != null
                    ? a.Schoolaccount.Account.Emailadres
                    : string.Empty,
                Telefoonnummer = a.Schoolaccount != null && a.Schoolaccount.Account != null
                    ? a.Schoolaccount.Account.Telefoonnummer
                    : string.Empty,
                Schoolnaam = a.Schoolaccount != null && a.Schoolaccount.School != null
                    ? a.Schoolaccount.School.NaamSchool
                    : string.Empty
            });
    }

    private Task<SchoolaccountAanvraag?> AanvraagMetAccount(int id)
    {
        return _context.SchoolaccountAanvragen
            .Include(a => a.Schoolaccount)
                .ThenInclude(s => s!.Account)
            .FirstOrDefaultAsync(a => a.AanvraagId == id);
    }
}