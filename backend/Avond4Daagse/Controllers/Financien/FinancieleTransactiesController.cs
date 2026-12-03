using Avond4Daagse.Data;
using Avond4Daagse.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Avond4Daagse.Controllers;

[ApiController]
[Route("api/[controller]")]
public class FinancieleTransactiesController : ControllerBase
{
    private readonly Avond4DaagseDbContext _context;

    public FinancieleTransactiesController(
        Avond4DaagseDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var transacties = await _context.FinancieleTransacties
            .Include(t => t.Betaling)
            .AsNoTracking()
            .OrderByDescending(t => t.Datum)
            .ToListAsync();

        return Ok(transacties);
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(int id)
    {
        var transactie = await _context.FinancieleTransacties
            .Include(t => t.Betaling)
            .AsNoTracking()
            .FirstOrDefaultAsync(t => t.TransactieId == id);

        if (transactie is null)
        {
            return NotFound("De financiële transactie bestaat niet.");
        }

        return Ok(transactie);
    }

    [HttpPost]
    public async Task<IActionResult> Create(
        [FromBody] FinancieleTransactie transactie)
    {
        var overzichtBestaat = await _context.FinancieleOverzichten
            .AnyAsync(o => o.OverzichtId == transactie.OverzichtId);

        if (!overzichtBestaat)
        {
            return BadRequest(
                "Het financiële overzicht bestaat niet.");
        }

        var medewerkerBestaat = await _context.Medewerkersaccounts
            .AnyAsync(m =>
                m.AccountId == transactie.MedewerkersaccountId);

        if (!medewerkerBestaat)
        {
            return BadRequest(
                "Het medewerkersaccount bestaat niet.");
        }

        if (transactie.BetalingId.HasValue)
        {
            var betalingBestaat = await _context.Betalingen
                .AnyAsync(b =>
                    b.BetalingId == transactie.BetalingId.Value);

            if (!betalingBestaat)
            {
                return BadRequest(
                    "De opgegeven betaling bestaat niet.");
            }

            var betalingIsAlGekoppeld =
                await _context.FinancieleTransacties
                    .AnyAsync(t =>
                        t.BetalingId == transactie.BetalingId);

            if (betalingIsAlGekoppeld)
            {
                return Conflict(
                    "Deze betaling is al als financiële transactie geregistreerd.");
            }
        }

        if (transactie.Bedrag <= 0)
        {
            return BadRequest(
                "Het bedrag moet groter zijn dan 0.");
        }

        if (transactie.TypeTransactie != "Inkomst" &&
            transactie.TypeTransactie != "Uitgave")
        {
            return BadRequest(
                "TypeTransactie moet Inkomst of Uitgave zijn.");
        }

        transactie.Datum = DateTime.UtcNow;

        _context.FinancieleTransacties.Add(transactie);
        await _context.SaveChangesAsync();

        return CreatedAtAction(
            nameof(GetById),
            new { id = transactie.TransactieId },
            transactie);
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(
        int id,
        [FromBody] FinancieleTransactie updatedTransactie)
    {
        var transactie = await _context.FinancieleTransacties
            .FindAsync(id);

        if (transactie is null)
        {
            return NotFound(
                "De financiële transactie bestaat niet.");
        }

        var overzichtBestaat = await _context.FinancieleOverzichten
            .AnyAsync(o =>
                o.OverzichtId == updatedTransactie.OverzichtId);

        if (!overzichtBestaat)
        {
            return BadRequest(
                "Het financiële overzicht bestaat niet.");
        }

        var medewerkerBestaat = await _context.Medewerkersaccounts
            .AnyAsync(m =>
                m.AccountId == updatedTransactie.MedewerkersaccountId);

        if (!medewerkerBestaat)
        {
            return BadRequest(
                "Het medewerkersaccount bestaat niet.");
        }

        if (updatedTransactie.Bedrag <= 0)
        {
            return BadRequest(
                "Het bedrag moet groter zijn dan 0.");
        }

        if (updatedTransactie.TypeTransactie != "Inkomst" &&
            updatedTransactie.TypeTransactie != "Uitgave")
        {
            return BadRequest(
                "TypeTransactie moet Inkomst of Uitgave zijn.");
        }

        transactie.OverzichtId = updatedTransactie.OverzichtId;
        transactie.BetalingId = updatedTransactie.BetalingId;
        transactie.Omschrijving = updatedTransactie.Omschrijving;
        transactie.Bedrag = updatedTransactie.Bedrag;
        transactie.TypeTransactie = updatedTransactie.TypeTransactie;
        transactie.Categorie = updatedTransactie.Categorie;
        transactie.MedewerkersaccountId =
            updatedTransactie.MedewerkersaccountId;

        await _context.SaveChangesAsync();

        return Ok(transactie);
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var transactie = await _context.FinancieleTransacties
            .FindAsync(id);

        if (transactie is null)
        {
            return NotFound(
                "De financiële transactie bestaat niet.");
        }

        _context.FinancieleTransacties.Remove(transactie);
        await _context.SaveChangesAsync();

        return NoContent();
    }
}