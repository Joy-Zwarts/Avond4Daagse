using System.Text.Json.Serialization;

namespace Avond4Daagse.Models;

public class Contactreactie
{
    public int ContactreactieId { get; set; }

    public int ContactaanvraagId { get; set; }

    public int MedewerkersaccountId { get; set; }

    public string Inhoud { get; set; } = string.Empty;

    public DateTime Datum { get; set; }

    [JsonIgnore]
    public Contactaanvraag? Contactaanvraag { get; set; }

    [JsonIgnore]
    public Medewerkersaccount? Medewerkersaccount { get; set; }
}