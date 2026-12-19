using Avond4Daagse.Authorization;
using Avond4Daagse.Data;
using Avond4Daagse.Models;
using Avond4Daagse.Models.AuthIdentity;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Avond4Daagse.Controllers;

[Authorize(Policy = Permissions.AccountsBeheren)]
[ApiController]
[Route("api/[controller]")]
public class AccountsController : ControllerBase
{
    private readonly Avond4DaagseDbContext _context;
    private readonly UserManager<User> _userManager;

    public AccountsController(
        Avond4DaagseDbContext context,
        UserManager<User> userManager)
    {
        _context = context;
        _userManager = userManager;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var accounts = await _context.Accounts
            .AsNoTracking()
            .ToListAsync();

        return Ok(accounts);
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(int id)
    {
        var account = await _context.Accounts
            .AsNoTracking()
            .FirstOrDefaultAsync(a => a.AccountId == id);

        if (account is null)
        {
            return NotFound("Het account bestaat niet.");
        }

        return Ok(account);
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(
        int id,
        [FromBody] UpdateAccountRequest request)
    {
        var account = await _context.Accounts
            .FirstOrDefaultAsync(a => a.AccountId == id);

        if (account is null)
        {
            return NotFound("Het account bestaat niet.");
        }

        var identityUser = await _userManager.FindByIdAsync(
            account.IdentityUserId.ToString());

        if (identityUser is null)
        {
            return BadRequest(
                "Het gekoppelde Identity-gebruikersaccount bestaat niet.");
        }

        var email = request.Emailadres.Trim();

        var emailBestaat = await _context.Accounts
            .AnyAsync(a =>
                a.AccountId != id &&
                a.Emailadres == email);

        if (emailBestaat)
        {
            return Conflict("Dit e-mailadres is al in gebruik.");
        }

        var identityEmailBestaat = await _userManager.Users
            .AnyAsync(u =>
                u.Id != identityUser.Id &&
                u.NormalizedEmail == email.ToUpper());

        if (identityEmailBestaat)
        {
            return Conflict("Dit e-mailadres is al in gebruik.");
        }

        account.Voornaam = request.Voornaam;
        account.Achternaam = request.Achternaam;
        account.Emailadres = email;
        account.Telefoonnummer = request.Telefoonnummer;
        account.Geboortedatum = request.Geboortedatum;
        account.Actief = request.Actief;

        identityUser.Voornaam = request.Voornaam;
        identityUser.Achternaam = request.Achternaam;
        identityUser.Email = email;
        identityUser.UserName = email;
        identityUser.NormalizedEmail = email.ToUpperInvariant();
        identityUser.NormalizedUserName = email.ToUpperInvariant();
        identityUser.PhoneNumber = request.Telefoonnummer;
        identityUser.Geboortedatum = request.Geboortedatum;
        identityUser.Actief = request.Actief;

        var identityResult = await _userManager.UpdateAsync(identityUser);

        if (!identityResult.Succeeded)
        {
            return BadRequest(
                identityResult.Errors.Select(error => error.Description));
        }

        await _context.SaveChangesAsync();

        return Ok(account);
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var account = await _context.Accounts
            .FirstOrDefaultAsync(a => a.AccountId == id);

        if (account is null)
        {
            return NotFound("Het account bestaat niet.");
        }

        var isMedewerker = await _context.Medewerkersaccounts
            .AnyAsync(m => m.AccountId == id);

        var isSchoolaccount = await _context.Schoolaccounts
            .AnyAsync(s => s.AccountId == id);

        if (isMedewerker || isSchoolaccount)
        {
            return Conflict(
                "Dit account kan niet worden verwijderd zolang het een medewerkersaccount of schoolaccount is.");
        }

        var identityUser = await _userManager.FindByIdAsync(
            account.IdentityUserId.ToString());

        if (identityUser is null)
        {
            return BadRequest(
                "Het gekoppelde Identity-gebruikersaccount bestaat niet.");
        }

        // Eerst Account verwijderen, omdat Account een foreign key naar User heeft.
        _context.Accounts.Remove(account);
        await _context.SaveChangesAsync();

        var deleteUserResult = await _userManager.DeleteAsync(identityUser);

        if (!deleteUserResult.Succeeded)
        {
            return BadRequest(
                deleteUserResult.Errors.Select(error => error.Description));
        }

        return NoContent();
    }
}

public sealed record UpdateAccountRequest(
    string Voornaam,
    string Achternaam,
    string Emailadres,
    string Telefoonnummer,
    DateOnly Geboortedatum,
    bool Actief);
