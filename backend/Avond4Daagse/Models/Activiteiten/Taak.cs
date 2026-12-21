using System.Text.Json.Serialization;

namespace Avond4Daagse.Models;

public class Taak
{
    public int TaakId { get; set; }

    public int MedewerkersaccountId { get; set; }

    public string TaakTitel { get; set; } = string.Empty;

    public string Beschrijving { get; set; } = string.Empty;

    // Dit bevat datum én tijd en moet UTC zijn bij het opslaan.
    public DateTime DatumAanmaak { get; set; }

    // Alleen een datum, zonder tijdzone.
    public DateOnly? DatumDeadline { get; set; }

    public bool Afgevinkt { get; set; }

    [JsonIgnore]
    public Medewerkersaccount? Medewerkersaccount { get; set; }
}