using System.Text.Json.Serialization;

namespace Avond4Daagse.Models;

public class SaldoHistorie
{   
    public int SaldoHistorieId { get; set; }

    public int OverzichtId { get; set; }

    public decimal Saldo { get; set; }

    public DateTime Datum { get; set; }

    [JsonIgnore]
    public FinancieelOverzicht? FinancieelOverzicht { get; set; }
}