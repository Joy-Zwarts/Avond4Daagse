using System.Text.Json.Serialization;

namespace Avond4Daagse.Models;

public class AvondRoute
{
    public int AvondId { get; set; }

    public int RouteId { get; set; }

    public TimeOnly Starttijd { get; set; }

    public TimeOnly Eindtijd { get; set; }

    [JsonIgnore]
    public Avond? Avond { get; set; }

    [JsonIgnore]
    public Routes? Route { get; set; }
}