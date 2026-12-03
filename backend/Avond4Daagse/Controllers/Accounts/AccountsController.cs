using Avond4Daagse.Data;
using Avond4Daagse.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Avond4Daagse.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AccountsController : ControllerBase
{
    private readonly Avond4DaagseDbContext _context;

    public AccountsController(Avond4DaagseDbContext context)
    {
        _context = context;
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

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] Account account)
    {
        var emailBestaat = await _context.Accounts
            .AnyAsync(a => a.Emailadres == account.Emailadres);

        if (emailBestaat)
        {
            return Conflict("Dit e-mailadres is al in gebruik.");
        }

        _context.Accounts.Add(account);
        await _context.SaveChangesAsync();

        return CreatedAtAction(
            nameof(GetById),
            new { id = account.AccountId },
            account);
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(
        int id,
        [FromBody] Account updatedAccount)
    {
        var account = await _context.Accounts.FindAsync(id);

        if (account is null)
        {
            return NotFound("Het account bestaat niet.");
        }

        var emailBestaat = await _context.Accounts
            .AnyAsync(a =>
                a.AccountId != id &&
                a.Emailadres == updatedAccount.Emailadres);

        if (emailBestaat)
        {
            return Conflict("Dit e-mailadres is al in gebruik.");
        }

        account.Voornaam = updatedAccount.Voornaam;
        account.Achternaam = updatedAccount.Achternaam;
        account.Emailadres = updatedAccount.Emailadres;
        account.Telefoonnummer = updatedAccount.Telefoonnummer;
        account.Geboortedatum = updatedAccount.Geboortedatum;
        account.Actief = updatedAccount.Actief;

        await _context.SaveChangesAsync();

        return Ok(account);
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var account = await _context.Accounts.FindAsync(id);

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

        _context.Accounts.Remove(account);
        await _context.SaveChangesAsync();

        return NoContent();
    }
}