using System.Text.Json.Serialization;

namespace Avond4Daagse.Models;

public class FinancieleTransactie
{
    public int TransactieId { get; set; }

    public int OverzichtId { get; set; }

    public int? BetalingId { get; set; }

    public string Omschrijving { get; set; } = string.Empty;

    public decimal Bedrag { get; set; }

    public string TypeTransactie { get; set; } = string.Empty;

    public DateTime Datum { get; set; }

    public string Categorie { get; set; } = string.Empty;

    public int MedewerkersaccountId { get; set; }

    [JsonIgnore]
    public FinancieelOverzicht? FinancieelOverzicht { get; set; }

    [JsonIgnore]
    public Betaling? Betaling { get; set; }

    [JsonIgnore]
    public Medewerkersaccount? Medewerkersaccount { get; set; }
}