using System.Text.Json.Serialization;

namespace Avond4Daagse.Models;

public class Klas
{
    public int KlasId { get; set; }
    public int GroepId { get; set; }
    public string KlasNaam { get; set; } = string.Empty;

    [JsonIgnore]
    public Groep? Groep { get; set; }

    [JsonIgnore]
    public ICollection<Kind> Kinderen { get; set; } = new List<Kind>();
}