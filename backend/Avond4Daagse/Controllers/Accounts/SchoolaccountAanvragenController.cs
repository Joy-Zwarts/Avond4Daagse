using System.Security.Claims;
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
public class SchoolaccountAanvragenController : ControllerBase
{
    private readonly Avond4DaagseDbContext _context;
    private readonly UserManager<User> _userManager;

    public SchoolaccountAanvragenController(
        Avond4DaagseDbContext context,
        UserManager<User> userManager)
    {
        _context = context;
        _userManager = userManager;
    }

    [HttpGet]
    [Authorize(Policy = Permissions.schoolaccountAanvragenBekijken)]
    public async Task<ActionResult<IEnumerable<SchoolaccountAanvraagResponse>>> GetAll()
    {
        var aanvragen = await AanvragenQuery()
            .OrderByDescending(a => a.AanvraagDatum)
            .ToListAsync();

        return Ok(aanvragen);
    }

    [HttpGet("openstaand")]
    [Authorize(Policy = Permissions.schoolaccountAanvragenBekijken)]
    public async Task<ActionResult<IEnumerable<SchoolaccountAanvraagResponse>>> GetOpenstaand()
    {
        var aanvragen = await AanvragenQuery()
            .Where(a => a.Status == SchoolaccountAanvraagStatus.InBehandeling)
            .OrderBy(a => a.AanvraagDatum)
            .ToListAsync();

        return Ok(aanvragen);
    }

    [HttpGet("{id:int}")]
    [Authorize(Policy = Permissions.schoolaccountAanvragenBekijken)]
    public async Task<ActionResult<SchoolaccountAanvraagResponse>> GetById(int id)
    {
        var aanvraag = await AanvraagMetAccount(id);

        if (aanvraag is null)
        {
            return NotFound("De schoolaccountaanvraag bestaat niet.");
        }

        if (!IsBeheerder() && !IsEigenAanvraag(aanvraag))
        {
            return Forbid();
        }

        return Ok(ToResponse(aanvraag));
    }

    [HttpPost]
    public async Task<ActionResult<SchoolaccountAanvraagResponse>> Create(
        [FromBody] SchoolaccountAanvraag aanvraag)
    {
        var user = await _userManager.GetUserAsync(User);

        if (user is null)
        {
            return Unauthorized();
        }

        if (aanvraag.SchoolaccountId <= 0)
        {
            return BadRequest("SchoolaccountId is verplicht.");
        }

        var schoolaccount = await _context.Schoolaccounts
            .Include(s => s.Account)
                .ThenInclude(a => a!.IdentityUser)
            .Include(s => s.School)
            .FirstOrDefaultAsync(s => s.AccountId == aanvraag.SchoolaccountId);

        if (schoolaccount is null)
        {
            return BadRequest("Het opgegeven schoolaccount bestaat niet.");
        }

        if (schoolaccount.Account?.IdentityUser is null)
        {
            return BadRequest(
                "Het schoolaccount heeft geen gekoppelde Identity-gebruiker.");
        }

        if (schoolaccount.Account.IdentityUserId != user.Id)
        {
            return Forbid();
        }

        var heeftOpenAanvraag = await _context.SchoolaccountAanvragen
            .AnyAsync(a =>
                a.SchoolaccountId == aanvraag.SchoolaccountId &&
                a.Status == SchoolaccountAanvraagStatus.InBehandeling);

        if (heeftOpenAanvraag)
        {
            return Conflict(
                "Voor dit schoolaccount bestaat al een open aanvraag.");
        }

        aanvraag.AanvraagId = 0;
        aanvraag.AanvraagDatum = DateTime.UtcNow;
        aanvraag.Status = SchoolaccountAanvraagStatus.InBehandeling;

        schoolaccount.Account.Actief = false;
        schoolaccount.Account.IdentityUser!.Actief = false;

        _context.SchoolaccountAanvragen.Add(aanvraag);
        await _context.SaveChangesAsync();

        var response = await AanvragenQuery()
            .FirstAsync(a => a.AanvraagId == aanvraag.AanvraagId);

        return CreatedAtAction(
            nameof(GetById),
            new { id = aanvraag.AanvraagId },
            response);
    }

    [HttpPost("{id:int}/goedkeuren")]
    [Authorize(Policy = Permissions.schoolaccountAanvragenBeoordelen)]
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

        if (aanvraag.Schoolaccount.Account.IdentityUser is not null)
        {
            aanvraag.Schoolaccount.Account.IdentityUser.Actief = true;
            await _userManager.UpdateAsync(
                aanvraag.Schoolaccount.Account.IdentityUser);
        }

        await _context.SaveChangesAsync();

        return Ok(await AanvragenQuery()
            .FirstAsync(a => a.AanvraagId == id));
    }

    [HttpPost("{id:int}/afwijzen")]
    [Authorize(Policy = Permissions.schoolaccountAanvragenBeoordelen)]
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
        

        if (aanvraag.Schoolaccount.Account.IdentityUser is not null)
        {
            aanvraag.Schoolaccount.Account.IdentityUser.Actief = false;
            await _userManager.UpdateAsync(
                aanvraag.Schoolaccount.Account.IdentityUser);
        }

        await _context.SaveChangesAsync();

        return Ok(await AanvragenQuery()
            .FirstAsync(a => a.AanvraagId == id));
    }

    [HttpDelete("{id:int}")]
    [Authorize(Policy = Permissions.schoolaccountAanvragenBeoordelen)]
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

    private async Task<SchoolaccountAanvraag?> AanvraagMetAccount(int id)
    {
        return await _context.SchoolaccountAanvragen
            .Include(a => a.Schoolaccount)
                .ThenInclude(s => s!.Account)
                    .ThenInclude(a => a!.IdentityUser)
            .FirstOrDefaultAsync(a => a.AanvraagId == id);
    }

    private bool IsBeheerder()
    {
        return User.HasClaim(
            "permission",
            Permissions.schoolaccountAanvragenBeoordelen);
    }

    private bool IsEigenAanvraag(SchoolaccountAanvraag aanvraag)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? User.FindFirstValue("sub");

        return Guid.TryParse(userId, out var parsedUserId) &&
            aanvraag.Schoolaccount?.Account?.IdentityUserId == parsedUserId;
    }

    private static SchoolaccountAanvraagResponse ToResponse(
        SchoolaccountAanvraag aanvraag)
    {
        return new SchoolaccountAanvraagResponse
        {
            AanvraagId = aanvraag.AanvraagId,
            SchoolaccountId = aanvraag.SchoolaccountId,
            AanvraagDatum = aanvraag.AanvraagDatum,
            Status = aanvraag.Status,
            Voornaam = aanvraag.Schoolaccount?.Account?.Voornaam ?? string.Empty,
            Achternaam = aanvraag.Schoolaccount?.Account?.Achternaam ?? string.Empty,
            Emailadres = aanvraag.Schoolaccount?.Account?.Emailadres ?? string.Empty,
            Telefoonnummer = aanvraag.Schoolaccount?.Account?.Telefoonnummer ?? string.Empty,
            Schoolnaam = aanvraag.Schoolaccount?.School?.NaamSchool ?? string.Empty
        };
    }
}
