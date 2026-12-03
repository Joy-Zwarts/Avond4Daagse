using System.Text.Json.Serialization;

namespace Avond4Daagse.Models;

public class Factuur
{
    public int FactuurId { get; set; }

    public int OverzichtId { get; set; }

    public string Factuurnummer { get; set; } = string.Empty;

    public string FactuurPdf { get; set; } = string.Empty;

    public string Leverancier { get; set; } = string.Empty;

    public string Categorie { get; set; } = string.Empty;

    public DateOnly FactuurDatum { get; set; }

    public DateOnly Vervaldatum { get; set; }

    public decimal BedragInclusiefBtw { get; set; }

    public decimal BtwTarief { get; set; }

    public string BetaalStatus { get; set; } = "Openstaand";

    public DateOnly? Betaaldatum { get; set; }

    public int MedewerkersaccountId { get; set; }

    [JsonIgnore]
    public FinancieelOverzicht? FinancieelOverzicht { get; set; }

    [JsonIgnore]
    public Medewerkersaccount? Medewerkersaccount { get; set; }
}