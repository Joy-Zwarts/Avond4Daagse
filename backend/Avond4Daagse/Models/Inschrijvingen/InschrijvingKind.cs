using System.Text.Json.Serialization;

namespace Avond4Daagse.Models;

public class InschrijvingKind
{
    public int InschrijvingId { get; set; }

    public int KindId { get; set; }

    public decimal GekozenAfstand { get; set; }

    public int DeelnameNummer { get; set; }

    public string Opmerkingen { get; set; } = string.Empty;

    [JsonIgnore]
    public Inschrijving? Inschrijving { get; set; }

    [JsonIgnore]
    public Kind? Kind { get; set; }
}