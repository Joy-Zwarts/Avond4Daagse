using System.Text.Json.Serialization;

namespace Avond4Daagse.Models;

public class Taak
{
    public int TaakId { get; set; }

    public int MedewerkersaccountId { get; set; }

    public string TaakTitel { get; set; } = string.Empty;

    public string Beschrijving { get; set; } = string.Empty;

    public DateTime DatumAanmaak { get; set; }

    public DateTime? DatumDeadline { get; set; }

    public bool Afgevinkt { get; set; }

    [JsonIgnore]
    public Medewerkersaccount? Medewerkersaccount { get; set; }
}