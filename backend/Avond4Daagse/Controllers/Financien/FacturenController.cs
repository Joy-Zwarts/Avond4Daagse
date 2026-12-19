using Avond4Daagse.Authorization;
using Avond4Daagse.Data;
using Avond4Daagse.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Avond4Daagse.Controllers;

[ApiController]
[Route("api/[controller]")]
public class FacturenController : ControllerBase
{
    private readonly Avond4DaagseDbContext _context;

    public FacturenController(Avond4DaagseDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    [Authorize(Policy = Permissions.FacturenBekijken)]
    public async Task<IActionResult> GetAll()
    {
        var facturen = await _context.Facturen
            .Include(f => f.Medewerkersaccount)
                .ThenInclude(m => m!.Account)
            .AsNoTracking()
            .OrderByDescending(f => f.FactuurDatum)
            .ToListAsync();

        return Ok(facturen);
    }

    [HttpGet("{id:int}")]
    [Authorize(Policy = Permissions.FacturenBekijken)]
    public async Task<IActionResult> GetById(int id)
    {
        var factuur = await _context.Facturen
            .Include(f => f.Medewerkersaccount)
                .ThenInclude(m => m!.Account)
            .AsNoTracking()
            .FirstOrDefaultAsync(f => f.FactuurId == id);

        if (factuur is null)
        {
            return NotFound("De factuur bestaat niet.");
        }

        return Ok(factuur);
    }

    [HttpPost]
    [Authorize(Policy = Permissions.FacturenAanpassen)]
    public async Task<IActionResult> Create(
        [FromBody] Factuur factuur)
    {
        var overzichtBestaat = await _context.FinancieleOverzichten
            .AnyAsync(o => o.OverzichtId == factuur.OverzichtId);

        if (!overzichtBestaat)
        {
            return BadRequest(
                "Het financiële overzicht bestaat niet.");
        }

        var medewerkerBestaat = await _context.Medewerkersaccounts
            .AnyAsync(m =>
                m.AccountId == factuur.MedewerkersaccountId);

        if (!medewerkerBestaat)
        {
            return BadRequest(
                "Het medewerkersaccount bestaat niet.");
        }

        if (factuur.Vervaldatum < factuur.FactuurDatum)
        {
            return BadRequest(
                "De vervaldatum mag niet vóór de factuurdatum liggen.");
        }

        var factuurnummerBestaat = await _context.Facturen
            .AnyAsync(f =>
                f.Factuurnummer == factuur.Factuurnummer);

        if (factuurnummerBestaat)
        {
            return Conflict(
                "Dit factuurnummer bestaat al.");
        }

        _context.Facturen.Add(factuur);
        await _context.SaveChangesAsync();

        return CreatedAtAction(
            nameof(GetById),
            new { id = factuur.FactuurId },
            factuur);
    }

    [HttpPut("{id:int}")]
    [Authorize(Policy = Permissions.FacturenAanpassen)]
    public async Task<IActionResult> Update(
        int id,
        [FromBody] Factuur updatedFactuur)
    {
        var factuur = await _context.Facturen
            .FindAsync(id);

        if (factuur is null)
        {
            return NotFound("De factuur bestaat niet.");
        }

        var overzichtBestaat = await _context.FinancieleOverzichten
            .AnyAsync(o =>
                o.OverzichtId == updatedFactuur.OverzichtId);

        if (!overzichtBestaat)
        {
            return BadRequest(
                "Het financiële overzicht bestaat niet.");
        }

        var medewerkerBestaat = await _context.Medewerkersaccounts
            .AnyAsync(m =>
                m.AccountId ==
                updatedFactuur.MedewerkersaccountId);

        if (!medewerkerBestaat)
        {
            return BadRequest(
                "Het medewerkersaccount bestaat niet.");
        }

        if (updatedFactuur.Vervaldatum <
            updatedFactuur.FactuurDatum)
        {
            return BadRequest(
                "De vervaldatum mag niet vóór de factuurdatum liggen.");
        }

        var factuurnummerBestaat = await _context.Facturen
            .AnyAsync(f =>
                f.FactuurId != id &&
                f.Factuurnummer ==
                updatedFactuur.Factuurnummer);

        if (factuurnummerBestaat)
        {
            return Conflict(
                "Dit factuurnummer bestaat al.");
        }

        factuur.OverzichtId =
            updatedFactuur.OverzichtId;

        factuur.Factuurnummer =
            updatedFactuur.Factuurnummer;

        factuur.FactuurPdf =
            updatedFactuur.FactuurPdf;

        factuur.Leverancier =
            updatedFactuur.Leverancier;

        factuur.Categorie =
            updatedFactuur.Categorie;

        factuur.FactuurDatum =
            updatedFactuur.FactuurDatum;

        factuur.Vervaldatum =
            updatedFactuur.Vervaldatum;

        factuur.BedragInclusiefBtw =
            updatedFactuur.BedragInclusiefBtw;

        factuur.BtwTarief =
            updatedFactuur.BtwTarief;

        factuur.BetaalStatus =
            updatedFactuur.BetaalStatus;

        factuur.Betaaldatum =
            updatedFactuur.Betaaldatum;

        factuur.MedewerkersaccountId =
            updatedFactuur.MedewerkersaccountId;

        await _context.SaveChangesAsync();

        return Ok(factuur);
    }

    [HttpDelete("{id:int}")]
    [Authorize(Policy = Permissions.FacturenAanpassen)]
    public async Task<IActionResult> Delete(int id)
    {
        var factuur = await _context.Facturen
            .FindAsync(id);

        if (factuur is null)
        {
            return NotFound("De factuur bestaat niet.");
        }

        _context.Facturen.Remove(factuur);
        await _context.SaveChangesAsync();

        return NoContent();
    }
}