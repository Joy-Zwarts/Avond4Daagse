using System.Text.Json.Serialization;

namespace Avond4Daagse.Models;

public class Betaling
{
    public int BetalingId { get; set; }

    public int InschrijvingId { get; set; }

    public decimal TeBetalenBedrag { get; set; }

    public string BetaalStatus { get; set; } = "Openstaand";

    public DateTime? BetaalDatum { get; set; }

    public string Betaalwijze { get; set; } = string.Empty;

    public string Transactienummer { get; set; } = string.Empty;

    [JsonIgnore]
    public Inschrijving? Inschrijving { get; set; }

    [JsonIgnore]
    public FinancieleTransactie? FinancieleTransactie { get; set; }
}