using Avond4Daagse.Data;
using Avond4Daagse.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Avond4Daagse.Controllers;

[ApiController]
[Route("api/[controller]")]
public class InschrijvingenController : ControllerBase
{
    private readonly Avond4DaagseDbContext _context;

    public InschrijvingenController(Avond4DaagseDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var inschrijvingen = await _context.Inschrijvingen
            .Include(i => i.Kinderen)
                .ThenInclude(ik => ik.Kind)
            .Include(i => i.Betaling)
            .AsNoTracking()
            .ToListAsync();

        return Ok(inschrijvingen);
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(int id)
    {
        var inschrijving = await _context.Inschrijvingen
            .Include(i => i.Kinderen)
                .ThenInclude(ik => ik.Kind)
            .Include(i => i.Betaling)
            .AsNoTracking()
            .FirstOrDefaultAsync(i => i.InschrijvingId == id);

        if (inschrijving is null)
        {
            return NotFound("De inschrijving bestaat niet.");
        }

        return Ok(inschrijving);
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] Inschrijving inschrijving)
    {
        var avond4DaagseBestaat = await _context.Avond4Daagses
            .AnyAsync(a => a.Avond4DaagseId == inschrijving.Avond4DaagseId);

        if (!avond4DaagseBestaat)
        {
            return BadRequest("De opgegeven Avond4Daagse bestaat niet.");
        }

        var heeftContactpersoon = inschrijving.ContactpersoonId.HasValue;
        var heeftSchoolaccount = inschrijving.SchoolaccountId.HasValue;

        if (heeftContactpersoon == heeftSchoolaccount)
        {
            return BadRequest(
                "Een inschrijving moet precies één indiener hebben: een contactpersoon of een schoolaccount.");
        }

        if (inschrijving.Kinderen.Count == 0)
        {
            return BadRequest("Een inschrijving moet minimaal één kind bevatten.");
        }

        if (heeftContactpersoon)
        {
            var contactpersoonBestaat = await _context.Contactpersonen
                .AnyAsync(c => c.ContactpersoonId == inschrijving.ContactpersoonId);

            if (!contactpersoonBestaat)
            {
                return BadRequest("De opgegeven contactpersoon bestaat niet.");
            }
        }

        if (heeftSchoolaccount)
        {
            var schoolaccountBestaat = await _context.Schoolaccounts
                .AnyAsync(s => s.AccountId == inschrijving.SchoolaccountId);

            if (!schoolaccountBestaat)
            {
                return BadRequest("Het opgegeven schoolaccount bestaat niet.");
            }
        }

        var kindIds = inschrijving.Kinderen
            .Select(ik => ik.KindId)
            .ToList();

        var aantalBestaandeKinderen = await _context.Kinderen
            .CountAsync(k => kindIds.Contains(k.KindId));

        if (aantalBestaandeKinderen != kindIds.Count)
        {
            return BadRequest("Eén of meerdere opgegeven kinderen bestaan niet.");
        }

        var dubbeleKinderen = kindIds
            .GroupBy(id => id)
            .Any(g => g.Count() > 1);

        if (dubbeleKinderen)
        {
            return BadRequest(
                "Hetzelfde kind mag niet meerdere keren in één inschrijving staan.");
        }

        var kindAlIngeschreven = await _context.InschrijvingKinderen
            .AnyAsync(ik =>
                kindIds.Contains(ik.KindId) &&
                ik.Inschrijving!.Avond4DaagseId == inschrijving.Avond4DaagseId);

        if (kindAlIngeschreven)
        {
            return Conflict(
                "Eén of meerdere kinderen zijn al ingeschreven voor deze Avond4Daagse.");
        }

        if (inschrijving.Kinderen.Any(k =>
            k.DeelnameNummer < 1 || k.DeelnameNummer > 10))
        {
            return BadRequest(
                "Het deelname nummer moet tussen 1 en 10 liggen.");
        }

        inschrijving.Aanmelddatum = DateTime.UtcNow;
        inschrijving.Status = "Ingediend";
        inschrijving.Betaling = null;

        _context.Inschrijvingen.Add(inschrijving);
        await _context.SaveChangesAsync();

        return CreatedAtAction(
            nameof(GetById),
            new { id = inschrijving.InschrijvingId },
            inschrijving);
    }

    [HttpPost("{id:int}/bevestigen")]
    public async Task<IActionResult> Confirm(int id)
    {
        var inschrijving = await _context.Inschrijvingen
            .Include(i => i.Kinderen)
            .Include(i => i.Betaling)
            .FirstOrDefaultAsync(i => i.InschrijvingId == id);

        if (inschrijving is null)
        {
            return NotFound("De inschrijving bestaat niet.");
        }

        if (inschrijving.Status == "Betaald")
        {
            return Conflict("Deze inschrijving is al betaald.");
        }

        if (inschrijving.Betaling is not null)
        {
            return Conflict("Voor deze inschrijving bestaat al een betaling.");
        }

        const decimal prijsPerKind = 8.50m;

        inschrijving.Status = "BetalingOpenstaand";
        inschrijving.Betaling = new Betaling
        {
            InschrijvingId = inschrijving.InschrijvingId,
            TeBetalenBedrag = inschrijving.Kinderen.Count * prijsPerKind,
            BetaalStatus = "Openstaand"
        };

        await _context.SaveChangesAsync();

        return Ok(inschrijving);
    }

    [HttpGet("{id:int}/betaling")]
    public async Task<IActionResult> GetPayment(int id)
    {
        var betaling = await _context.Betalingen
            .AsNoTracking()
            .FirstOrDefaultAsync(b => b.InschrijvingId == id);

        if (betaling is null)
        {
            return NotFound("Voor deze inschrijving bestaat nog geen betaling.");
        }

        return Ok(betaling);
    }

    [HttpPost("{id:int}/betaling/betaald")]
    public async Task<IActionResult> MarkAsPaid(
        int id,
        [FromQuery] int overzichtId,
        [FromQuery] int medewerkersaccountId,
        [FromBody] Betaling paymentData)
    {
        var inschrijving = await _context.Inschrijvingen
            .Include(i => i.Betaling)
            .FirstOrDefaultAsync(i => i.InschrijvingId == id);

        if (inschrijving is null)
        {
            return NotFound("De inschrijving bestaat niet.");
        }

        if (inschrijving.Betaling is null)
        {
            return BadRequest(
                "Er is nog geen betaling voor deze inschrijving aangemaakt.");
        }

        if (inschrijving.Betaling.BetaalStatus == "Betaald")
        {
            return Conflict("Deze betaling is al verwerkt.");
        }

        var overzichtBestaat = await _context.FinancieleOverzichten
            .AnyAsync(o => o.OverzichtId == overzichtId);

        if (!overzichtBestaat)
        {
            return BadRequest(
                "Het financiële overzicht bestaat niet.");
        }

        var medewerkerBestaat = await _context.Medewerkersaccounts
            .AnyAsync(m => m.AccountId == medewerkersaccountId);

        if (!medewerkerBestaat)
        {
            return BadRequest(
                "Het medewerkersaccount bestaat niet.");
        }

        inschrijving.Betaling.BetaalStatus = "Betaald";
        inschrijving.Betaling.BetaalDatum = DateTime.UtcNow;
        inschrijving.Betaling.Betaalwijze = paymentData.Betaalwijze;
        inschrijving.Betaling.Transactienummer =
            paymentData.Transactienummer;

        inschrijving.Status = "Betaald";

        var financieleTransactie = new FinancieleTransactie
        {
            OverzichtId = overzichtId,
            BetalingId = inschrijving.Betaling.BetalingId,
            Omschrijving =
                $"Inschrijfgeld Avond4Daagse - inschrijving {id}",
            Bedrag = inschrijving.Betaling.TeBetalenBedrag,
            TypeTransactie = "Inkomst",
            Datum = DateTime.UtcNow,
            Categorie = "Inschrijfgeld",
            MedewerkersaccountId = medewerkersaccountId
        };

        _context.FinancieleTransacties.Add(financieleTransactie);

        await _context.SaveChangesAsync();

        return Ok(new
        {
            inschrijving,
            betaling = inschrijving.Betaling,
            financieleTransactie
        });
    }
}