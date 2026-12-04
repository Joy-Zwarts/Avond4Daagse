using System.Text.Json.Serialization;

namespace Avond4Daagse.Models;

public class Voorziening
{
    public int VoorzieningId { get; set; }

    public string VoorzieningNaam { get; set; } = string.Empty;

    public string Beschrijving { get; set; } = string.Empty;

    public string Icoon { get; set; } = string.Empty;

    [JsonIgnore]
    public ICollection<RouteVoorziening> RouteVoorzieningen { get; set; }
        = new List<RouteVoorziening>();
}