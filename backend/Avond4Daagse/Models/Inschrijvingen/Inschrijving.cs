using System.Text.Json.Serialization;

namespace Avond4Daagse.Models;

public class Inschrijving
{
    public int InschrijvingId { get; set; }

    public int Avond4DaagseId { get; set; }
    public int? ContactpersoonId { get; set; }
    public int? SchoolaccountId { get; set; }

    public DateTime Aanmelddatum { get; set; }

    public string Inschrijvingswijze { get; set; } = string.Empty;

    public string Status { get; set; } = "In behandeling";

    [JsonIgnore]
    public Avond4Daagse? Avond4Daagse { get; set; }

    [JsonIgnore]
    public Contactpersoon? Contactpersoon { get; set; }

    [JsonIgnore]
    public Schoolaccount? Schoolaccount { get; set; }

    public ICollection<InschrijvingKind> Kinderen { get; set; }
        = new List<InschrijvingKind>();

    [JsonIgnore]
    public Betaling? Betaling { get; set; }
}