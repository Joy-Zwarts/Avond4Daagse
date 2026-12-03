using Avond4Daagse.Data;
using Avond4Daagse.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Avond4Daagse.Controllers;

[ApiController]
[Route("api/[controller]")]
public class SaldoHistorieController : ControllerBase
{
    private readonly Avond4DaagseDbContext _context;

    public SaldoHistorieController(Avond4DaagseDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var historie = await _context.SaldoHistorie
            .AsNoTracking()
            .OrderByDescending(s => s.Datum)
            .ToListAsync();

        return Ok(historie);
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(int id)
    {
        var saldo = await _context.SaldoHistorie
            .AsNoTracking()
            .FirstOrDefaultAsync(s =>
                s.SaldoHistorieId == id);

        if (saldo is null)
        {
            return NotFound("De saldohistorie bestaat niet.");
        }

        return Ok(saldo);
    }

    [HttpGet("overzicht/{overzichtId:int}")]
    public async Task<IActionResult> GetForOverzicht(int overzichtId)
    {
        var overzichtBestaat = await _context.FinancieleOverzichten
            .AnyAsync(o => o.OverzichtId == overzichtId);

        if (!overzichtBestaat)
        {
            return NotFound(
                "Het financiële overzicht bestaat niet.");
        }

        var historie = await _context.SaldoHistorie
            .Where(s => s.OverzichtId == overzichtId)
            .AsNoTracking()
            .OrderByDescending(s => s.Datum)
            .ToListAsync();

        return Ok(historie);
    }

    [HttpPost]
    public async Task<IActionResult> Create(
        [FromBody] SaldoHistorie saldoHistorie)
    {
        var overzichtBestaat = await _context.FinancieleOverzichten
            .AnyAsync(o =>
                o.OverzichtId == saldoHistorie.OverzichtId);

        if (!overzichtBestaat)
        {
            return BadRequest(
                "Het financiële overzicht bestaat niet.");
        }

        saldoHistorie.Datum = DateTime.UtcNow;

        _context.SaldoHistorie.Add(saldoHistorie);
        await _context.SaveChangesAsync();

        return CreatedAtAction(
            nameof(GetById),
            new { id = saldoHistorie.SaldoHistorieId },
            saldoHistorie);
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(
        int id,
        [FromBody] SaldoHistorie updatedSaldo)
    {
        var saldo = await _context.SaldoHistorie
            .FindAsync(id);

        if (saldo is null)
        {
            return NotFound("De saldohistorie bestaat niet.");
        }

        var overzichtBestaat = await _context.FinancieleOverzichten
            .AnyAsync(o =>
                o.OverzichtId == updatedSaldo.OverzichtId);

        if (!overzichtBestaat)
        {
            return BadRequest(
                "Het financiële overzicht bestaat niet.");
        }

        saldo.OverzichtId = updatedSaldo.OverzichtId;
        saldo.Saldo = updatedSaldo.Saldo;
        saldo.Datum = DateTime.UtcNow;

        await _context.SaveChangesAsync();

        return Ok(saldo);
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var saldo = await _context.SaldoHistorie
            .FindAsync(id);

        if (saldo is null)
        {
            return NotFound("De saldohistorie bestaat niet.");
        }

        _context.SaldoHistorie.Remove(saldo);
        await _context.SaveChangesAsync();

        return NoContent();
    }
}