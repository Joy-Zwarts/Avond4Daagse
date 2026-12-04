using System.Text.Json.Serialization;

namespace Avond4Daagse.Models;

public class Tussenstop
{
    public int TussenstopId { get; set; }

    public int RouteId { get; set; }

    public int Volgorde { get; set; }

    public string Locatie { get; set; } = string.Empty;

    [JsonIgnore]
    public Routes? Route { get; set; }
}