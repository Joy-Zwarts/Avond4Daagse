using Avond4Daagse.Authorization;
using Avond4Daagse.Data;
using Avond4Daagse.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Avond4Daagse.Controllers;

[ApiController]
[Route("api/[controller]")]
public class FinancieleOverzichtenController : ControllerBase
{
    private readonly Avond4DaagseDbContext _context;

    public FinancieleOverzichtenController(
        Avond4DaagseDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    [Authorize(Policy = Permissions.FinancieleOverzichtenBekijken)]
    public async Task<IActionResult> GetAll()
    {
        var overzichten = await _context.FinancieleOverzichten
            .Include(o => o.Facturen)
            .Include(o => o.Transacties)
            .Include(o => o.Saldohistorie)
            .AsNoTracking()
            .ToListAsync();

        return Ok(overzichten);
    }

    [HttpGet("{id:int}")]
    [Authorize(Policy = Permissions.FinancieleOverzichtenBekijken)]
    public async Task<IActionResult> GetById(int id)
    {
        var overzicht = await _context.FinancieleOverzichten
            .Include(o => o.Facturen)
            .Include(o => o.Transacties)
            .Include(o => o.Saldohistorie)
            .AsNoTracking()
            .FirstOrDefaultAsync(o => o.OverzichtId == id);

        if (overzicht is null)
        {
            return NotFound(
                "Het financiële overzicht bestaat niet.");
        }

        return Ok(overzicht);
    }

    [HttpPost]
    [Authorize(Policy = Permissions.FinancieleOverzichtenAanpassen)]
    public async Task<IActionResult> Create(
        [FromBody] FinancieelOverzicht overzicht)
    {
        overzicht.OverzichtId = 0;
        overzicht.LaatsteBijwerking = DateTime.UtcNow;

        _context.FinancieleOverzichten.Add(overzicht);
        await _context.SaveChangesAsync();

        return CreatedAtAction(
            nameof(GetById),
            new { id = overzicht.OverzichtId },
            overzicht);
    }

    [HttpPut("{id:int}")]
    [Authorize(Policy = Permissions.FinancieleOverzichtenAanpassen)]
    public async Task<IActionResult> Update(
        int id,
        [FromBody] FinancieelOverzicht updatedOverzicht)
    {
        var overzicht = await _context.FinancieleOverzichten
            .FindAsync(id);

        if (overzicht is null)
        {
            return NotFound(
                "Het financiële overzicht bestaat niet.");
        }

        overzicht.HuidigSaldo = updatedOverzicht.HuidigSaldo;
        overzicht.LaatsteBijwerking = DateTime.UtcNow;

        await _context.SaveChangesAsync();

        return Ok(overzicht);
    }

    [HttpDelete("{id:int}")]
    [Authorize(Policy = Permissions.FinancieleOverzichtenAanpassen)]
    public async Task<IActionResult> Delete(int id)
    {
        var overzicht = await _context.FinancieleOverzichten
            .FindAsync(id);

        if (overzicht is null)
        {
            return NotFound(
                "Het financiële overzicht bestaat niet.");
        }

        var heeftFacturen = await _context.Facturen
            .AnyAsync(f => f.OverzichtId == id);

        var heeftTransacties = await _context.FinancieleTransacties
            .AnyAsync(t => t.OverzichtId == id);

        var heeftSaldoHistorie = await _context.SaldoHistorie
            .AnyAsync(s => s.OverzichtId == id);

        if (heeftFacturen ||
            heeftTransacties ||
            heeftSaldoHistorie)
        {
            return Conflict(
                "Dit financiële overzicht kan niet worden verwijderd zolang er facturen, transacties of saldohistorie aan gekoppeld zijn.");
        }

        _context.FinancieleOverzichten.Remove(overzicht);
        await _context.SaveChangesAsync();

        return NoContent();
    }
}