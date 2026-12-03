using System.Text.Json.Serialization;

namespace Avond4Daagse.Models;

public class Kind
{
    public int KindId { get; set; }
    public int ContactpersoonId { get; set; }
    public int? KlasId { get; set; }
    public string Voornaam { get; set; } = string.Empty;
    public string Achternaam { get; set; } = string.Empty;

    [JsonIgnore]
    public Contactpersoon? Contactpersoon { get; set; }

    [JsonIgnore]
    public Klas? Klas { get; set; }
}