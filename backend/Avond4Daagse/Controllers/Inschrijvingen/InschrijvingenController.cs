using Avond4Daagse.Data;
using Avond4Daagse.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Avond4Daagse.Controllers;

[ApiController]
[Route("api/[controller]")]
public class InschrijvingenController : ControllerBase
{
    private const decimal PrijsPerKind = 5.50m;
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

    [HttpGet("{id:int}/bedrag")]
    public async Task<IActionResult> GetAmount(int id)
    {
        var inschrijving = await _context.Inschrijvingen
            .Include(i => i.Kinderen)
            .Include(i => i.Betaling)
            .AsNoTracking()
            .FirstOrDefaultAsync(i => i.InschrijvingId == id);

        if (inschrijving is null)
        {
            return NotFound("De inschrijving bestaat niet.");
        }

        var bedrag = inschrijving.Betaling is not null
            ? inschrijving.Betaling.TeBetalenBedrag
            : inschrijving.Kinderen.Count * PrijsPerKind;

        return Ok(new
        {
            inschrijvingId = inschrijving.InschrijvingId,
            aantalKinderen = inschrijving.Kinderen.Count,
            teBetalenBedrag = bedrag
        });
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

        if (kindIds.GroupBy(id => id).Any(g => g.Count() > 1))
        {
            return BadRequest("Hetzelfde kind mag niet meerdere keren in één inschrijving staan.");
        }

        var kindAlIngeschreven = await _context.InschrijvingKinderen
            .AnyAsync(ik =>
                kindIds.Contains(ik.KindId) &&
                ik.Inschrijving!.Avond4DaagseId == inschrijving.Avond4DaagseId);

        if (kindAlIngeschreven)
        {
            return Conflict("Eén of meerdere kinderen zijn al ingeschreven voor deze Avond4Daagse.");
        }

        if (HeeftOngeldigDeelnameNummer(inschrijving))
        {
            return BadRequest("Het deelname nummer moet tussen 1 en 10 liggen.");
        }

        inschrijving.Aanmelddatum = DateTime.UtcNow;
        inschrijving.Status = "Ingediend";
        inschrijving.Betaling = null;

        _context.Inschrijvingen.Add(inschrijving);
        await _context.SaveChangesAsync();

        return CreatedAtAction(nameof(GetById), new { id = inschrijving.InschrijvingId }, inschrijving);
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

        inschrijving.Status = "BetalingOpenstaand";
        inschrijving.Betaling = new Betaling
        {
            InschrijvingId = inschrijving.InschrijvingId,
            TeBetalenBedrag = inschrijving.Kinderen.Count * PrijsPerKind,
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
            return BadRequest("Er is nog geen betaling voor deze inschrijving aangemaakt.");
        }

        if (inschrijving.Betaling.BetaalStatus == "Betaald")
        {
            return Conflict("Deze betaling is al verwerkt.");
        }

        var overzichtBestaat = await _context.FinancieleOverzichten
            .AnyAsync(o => o.OverzichtId == overzichtId);

        if (!overzichtBestaat)
        {
            return BadRequest("Het financiële overzicht bestaat niet.");
        }

        var medewerkerBestaat = await _context.Medewerkersaccounts
            .AnyAsync(m => m.AccountId == medewerkersaccountId);

        if (!medewerkerBestaat)
        {
            return BadRequest("Het medewerkersaccount bestaat niet.");
        }

        inschrijving.Betaling.BetaalStatus = "Betaald";
        inschrijving.Betaling.BetaalDatum = DateTime.UtcNow;
        inschrijving.Betaling.Betaalwijze = paymentData.Betaalwijze;
        inschrijving.Betaling.Transactienummer = paymentData.Transactienummer;
        inschrijving.Status = "Betaald";

        var financieleTransactie = new FinancieleTransactie
        {
            OverzichtId = overzichtId,
            BetalingId = inschrijving.Betaling.BetalingId,
            Omschrijving = $"Inschrijfgeld Avond4Daagse - inschrijving {id}",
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

    [HttpPost("{id:int}/bewerken")]
    public async Task<IActionResult> StartEditing(int id)
    {
        var inschrijving = await _context.Inschrijvingen
            .Include(i => i.Betaling)
            .FirstOrDefaultAsync(i => i.InschrijvingId == id);

        if (inschrijving is null)
        {
            return NotFound("De inschrijving bestaat niet.");
        }

        if (inschrijving.Status == "Betaald" || inschrijving.Betaling?.BetaalStatus == "Betaald")
        {
            return Conflict("Een betaalde inschrijving kan niet meer worden aangepast.");
        }

        if (inschrijving.Betaling is not null)
        {
            _context.Betalingen.Remove(inschrijving.Betaling);
            inschrijving.Betaling = null;
        }

        inschrijving.Status = "In behandeling";
        await _context.SaveChangesAsync();

        return Ok(inschrijving);
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var inschrijving = await _context.Inschrijvingen
            .Include(i => i.Kinderen)
            .Include(i => i.Betaling)
            .FirstOrDefaultAsync(i => i.InschrijvingId == id);

        if (inschrijving is null)
        {
            return NotFound("De inschrijving bestaat niet.");
        }

        // Eerst financiële transacties verwijderen die naar de betaling verwijzen.
        // Dit is nodig wanneer de inschrijving al betaald is.
        if (inschrijving.Betaling is not null)
        {
            var financieleTransacties = await _context.FinancieleTransacties
                .Where(ft => ft.BetalingId == inschrijving.Betaling.BetalingId)
                .ToListAsync();

            _context.FinancieleTransacties.RemoveRange(financieleTransacties);
        }

        // Daarna afhankelijke records verwijderen om foreign-keyproblemen te voorkomen.
        _context.InschrijvingKinderen.RemoveRange(inschrijving.Kinderen);

        if (inschrijving.Betaling is not null)
        {
            _context.Betalingen.Remove(inschrijving.Betaling);
        }

        _context.Inschrijvingen.Remove(inschrijving);
        await _context.SaveChangesAsync();

        return NoContent();
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, [FromBody] Inschrijving gewijzigdeInschrijving)
    {
        var bestaandeInschrijving = await _context.Inschrijvingen
            .Include(i => i.Kinderen)
            .Include(i => i.Betaling)
            .FirstOrDefaultAsync(i => i.InschrijvingId == id);

        if (bestaandeInschrijving is null)
        {
            return NotFound("De inschrijving bestaat niet.");
        }

        if (bestaandeInschrijving.Status == "Betaald" ||
            bestaandeInschrijving.Betaling?.BetaalStatus == "Betaald")
        {
            return Conflict("Een betaalde inschrijving kan niet meer worden aangepast.");
        }

        if (gewijzigdeInschrijving.Kinderen.Count == 0)
        {
            return BadRequest("Een inschrijving moet minimaal één kind bevatten.");
        }

        var kindIds = gewijzigdeInschrijving.Kinderen.Select(ik => ik.KindId).ToList();

        if (kindIds.Any(idValue => idValue <= 0) || kindIds.Count != kindIds.Distinct().Count())
        {
            return BadRequest("De kinderen moeten geldige, unieke kind-ID's bevatten.");
        }

        var kinderenBestaan = await _context.Kinderen
            .CountAsync(k => kindIds.Contains(k.KindId));

        if (kinderenBestaan != kindIds.Count)
        {
            return BadRequest("Eén of meerdere opgegeven kinderen bestaan niet.");
        }

        if (HeeftOngeldigDeelnameNummer(gewijzigdeInschrijving))
        {
            return BadRequest("Het deelname nummer moet tussen 1 en 10 liggen.");
        }

        var kindAlEldersIngeschreven = await _context.InschrijvingKinderen
            .AnyAsync(ik =>
                kindIds.Contains(ik.KindId) &&
                ik.InschrijvingId != id &&
                ik.Inschrijving!.Avond4DaagseId == bestaandeInschrijving.Avond4DaagseId);

        if (kindAlEldersIngeschreven)
        {
            return Conflict("Eén of meerdere kinderen zijn al ingeschreven voor deze Avond4Daagse.");
        }

        var heeftContactpersoon = gewijzigdeInschrijving.ContactpersoonId.HasValue;
        var heeftSchoolaccount = gewijzigdeInschrijving.SchoolaccountId.HasValue;

        if (heeftContactpersoon == heeftSchoolaccount)
        {
            return BadRequest("Een inschrijving moet precies één indiener hebben.");
        }

        bestaandeInschrijving.ContactpersoonId = gewijzigdeInschrijving.ContactpersoonId;
        bestaandeInschrijving.SchoolaccountId = gewijzigdeInschrijving.SchoolaccountId;
        bestaandeInschrijving.Inschrijvingswijze = gewijzigdeInschrijving.Inschrijvingswijze;
        bestaandeInschrijving.Status = "Ingediend";
        bestaandeInschrijving.Aanmelddatum = DateTime.UtcNow;

        if (bestaandeInschrijving.Betaling is not null)
        {
            _context.Betalingen.Remove(bestaandeInschrijving.Betaling);
            bestaandeInschrijving.Betaling = null;
        }

        _context.InschrijvingKinderen.RemoveRange(bestaandeInschrijving.Kinderen);

        foreach (var kind in gewijzigdeInschrijving.Kinderen)
        {
            bestaandeInschrijving.Kinderen.Add(new InschrijvingKind
            {
                InschrijvingId = id,
                KindId = kind.KindId,
                GekozenAfstand = kind.GekozenAfstand,
                DeelnameNummer = kind.DeelnameNummer,
                Opmerkingen = kind.Opmerkingen
            });
        }

        await _context.SaveChangesAsync();
        return await GetById(id);
    }

    private static bool HeeftOngeldigDeelnameNummer(Inschrijving inschrijving)
    {
        return inschrijving.Kinderen.Any(k =>
            k.DeelnameNummer < 1 || k.DeelnameNummer > 10);
    }
}
