using System.Text.Json.Serialization;

namespace Avond4Daagse.Models;

public class Certificaat
{
    public int CertificaatId { get; set; }

    public int MedewerkersaccountId { get; set; }

    public string Titel { get; set; } = string.Empty;

    public string Bestand { get; set; } = string.Empty;

    public DateTime UploadDatum { get; set; }

    public string StatusGoedkeuring { get; set; } = "Nog geen besluit";

    public DateOnly? GeldigTot { get; set; }

    public int? BeoordeeldDoor { get; set; }

    public DateTime? BeoordelingsDatum { get; set; }

    [JsonIgnore]
    public Medewerkersaccount? Medewerkersaccount { get; set; }

    [JsonIgnore]
    public Medewerkersaccount? Beoordelaar { get; set; }
}