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
public class ContactreactiesController : ControllerBase
{
    private readonly Avond4DaagseDbContext _context;
    private readonly UserManager<User> _userManager;

    public ContactreactiesController(
        Avond4DaagseDbContext context,
        UserManager<User> userManager)
    {
        _context = context;
        _userManager = userManager;
    }

    [HttpGet]
    [Authorize(Policy = Permissions.ContactreactiesBekijken)]
    public async Task<IActionResult> GetAll()
    {
        var reacties = await _context.Contactreacties
            .AsNoTracking()
            .OrderByDescending(r => r.Datum)
            .ToListAsync();

        return Ok(reacties);
    }

    [HttpGet("{id:int}")]
    [Authorize(Policy = Permissions.ContactreactiesBekijken)]
    public async Task<IActionResult> GetById(int id)
    {
        var reactie = await _context.Contactreacties
            .AsNoTracking()
            .FirstOrDefaultAsync(r =>
                r.ContactreactieId == id);

        if (reactie is null)
        {
            return NotFound("De contactreactie bestaat niet.");
        }

        return Ok(reactie);
    }

    [HttpPost]
    [Authorize(Policy = Permissions.contactreactiesAanpassen)]
    public async Task<IActionResult> Create(
        [FromBody] Contactreactie reactie)
    {
        var aanvraagBestaat = await _context.Contactaanvragen
            .AnyAsync(a =>
                a.ContactaanvraagId == reactie.ContactaanvraagId);

        if (!aanvraagBestaat)
        {
            return BadRequest(
                "De contactaanvraag bestaat niet.");
        }

        var user = await _userManager.GetUserAsync(User);

        if (user is null)
        {
            return Unauthorized();
        }

        var medewerkersaccount = await _context.Accounts
            .Where(a => a.IdentityUserId == user.Id)
            .Select(a => a.Medewerkersaccount)
            .FirstOrDefaultAsync();

        if (medewerkersaccount is null)
        {
            return BadRequest(
                "De ingelogde gebruiker heeft geen medewerkersaccount.");
        }

        // Het medewerkersaccount wordt bepaald door de ingelogde gebruiker.
        // De client kan hierdoor niet namens een andere medewerker reageren.
        reactie.MedewerkersaccountId =
            medewerkersaccount.AccountId;

        reactie.Datum = DateTime.UtcNow;

        _context.Contactreacties.Add(reactie);

        var aanvraag = await _context.Contactaanvragen
            .FirstAsync(a =>
                a.ContactaanvraagId == reactie.ContactaanvraagId);

        aanvraag.Status = "Beantwoord";

        await _context.SaveChangesAsync();

        return CreatedAtAction(
            nameof(GetById),
            new { id = reactie.ContactreactieId },
            reactie);
    }

    [HttpDelete("{id:int}")]
    [Authorize(Policy = Permissions.contactreactiesAanpassen)]
    public async Task<IActionResult> Delete(int id)
    {
        var reactie = await _context.Contactreacties
            .FindAsync(id);

        if (reactie is null)
        {
            return NotFound("De contactreactie bestaat niet.");
        }

        _context.Contactreacties.Remove(reactie);
        await _context.SaveChangesAsync();

        return NoContent();
    }
}