using System.Text.Json.Serialization;

namespace Avond4Daagse.Models;

public class FinancieelOverzicht
{
    public int OverzichtId { get; set; }

    public decimal HuidigSaldo { get; set; }

    public DateTime LaatsteBijwerking { get; set; }

    [JsonIgnore]
    public ICollection<Factuur> Facturen { get; set; } = new List<Factuur>();

    [JsonIgnore]
    public ICollection<FinancieleTransactie> Transacties { get; set; }
        = new List<FinancieleTransactie>();

    [JsonIgnore]
    public ICollection<SaldoHistorie> Saldohistorie { get; set; }
        = new List<SaldoHistorie>();
}