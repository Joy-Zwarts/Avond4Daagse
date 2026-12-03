using System.Text.Json.Serialization;

namespace Avond4Daagse.Models;

public class Contactpersoon
{
    public int ContactpersoonId { get; set; }
    public string Voornaam { get; set; } = string.Empty;
    public string Achternaam { get; set; } = string.Empty;
    public string Emailadres { get; set; } = string.Empty;
    public string Telefoonnummer { get; set; } = string.Empty;
    public string Postcode { get; set; } = string.Empty;
    public bool NieuwsbriefRegistratie { get; set; }

    [JsonIgnore]
    public ICollection<Kind> Kinderen { get; set; } = new List<Kind>();
}