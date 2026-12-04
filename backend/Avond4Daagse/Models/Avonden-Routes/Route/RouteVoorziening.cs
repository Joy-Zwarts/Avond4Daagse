using System.Text.Json.Serialization;

namespace Avond4Daagse.Models;

public class RouteVoorziening
{
    public int RouteId { get; set; }

    public int VoorzieningId { get; set; }

    [JsonIgnore]
    public Routes? Route { get; set; }

    [JsonIgnore]
    public Voorziening? Voorziening { get; set; }
}